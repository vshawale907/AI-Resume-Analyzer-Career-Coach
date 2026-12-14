"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.indexJob = indexJob;
exports.indexResume = indexResume;
exports.findMatchingJobs = findMatchingJobs;
exports.deleteResumeVector = deleteResumeVector;
exports.deleteJobVector = deleteJobVector;
exports.chunkResumeForRag = chunkResumeForRag;
exports.chunkJobRequirements = chunkJobRequirements;
exports.retrieveRelevantResumeChunksForJD = retrieveRelevantResumeChunksForJD;
const qdrant_1 = require("../config/qdrant");
const embedding_service_1 = require("./embedding.service");
const Job_model_1 = require("../models/Job.model");
const Resume_model_1 = require("../models/Resume.model");
const logger_1 = require("../config/logger");
const crypto_1 = __importDefault(require("crypto"));
const resumeParser_1 = require("../utils/resumeParser");
const uuid_1 = require("uuid");
const CHUNK_NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
/**
 * Generates and stores a job embedding in Qdrant.
 * Call this whenever a new job is created or its description is updated.
 */
async function indexJob(jobId) {
    const job = await Job_model_1.JobModel.findById(jobId).lean();
    if (!job) {
        logger_1.logger.warn(`[VectorSearch] Job ${jobId} not found, skipping indexing.`);
        return;
    }
    // Compose a rich text document for the embedding
    const jobText = [
        job.title,
        job.company,
        job.industry,
        job.description,
        ...(job.requirements || []),
        ...(job.preferredSkills || []),
        ...(job.tags || []),
    ].join(' ');
    const vector = await (0, embedding_service_1.generateEmbedding)(jobText);
    await qdrant_1.qdrantClient.upsert(qdrant_1.COLLECTION.JOBS, {
        wait: true,
        points: [
            {
                id: jobId,
                vector,
                payload: {
                    jobId,
                    title: job.title,
                    company: job.company,
                    location: job.location,
                    type: job.type,
                    experienceLevel: job.experienceLevel,
                    industry: job.industry,
                    isActive: job.isActive,
                },
            },
        ],
    });
    logger_1.logger.debug(`[VectorSearch] Indexed job ${jobId} (${job.title})`);
}
/**
 * Generates and stores a resume embedding in Qdrant.
 * Called from the background worker after resume processing is complete.
 */
async function indexResume(resumeId, skills) {
    const resume = await Resume_model_1.ResumeModel.findById(resumeId).lean();
    if (!resume)
        return;
    const resumeText = [resume.cleanedText, ...skills].join(' ');
    const vector = await (0, embedding_service_1.generateEmbedding)(resumeText);
    await qdrant_1.qdrantClient.upsert(qdrant_1.COLLECTION.RESUMES, {
        wait: true,
        points: [
            {
                id: resumeId,
                vector,
                payload: {
                    resumeId,
                    userId: resume.user.toString(),
                    skills,
                },
            },
        ],
    });
    logger_1.logger.debug(`[VectorSearch] Indexed resume ${resumeId}`);
}
/**
 * Uses the user's resume vector to find semantically similar active job postings.
 * Returns the top N jobs sorted by similarity score (0-1).
 */
async function findMatchingJobs(resumeId, topN = 20, minScore = 0.55) {
    // Fetch resume vector from Qdrant
    const resumePoints = await qdrant_1.qdrantClient.retrieve(qdrant_1.COLLECTION.RESUMES, {
        ids: [resumeId],
        with_vector: true,
    });
    if (!resumePoints.length || !resumePoints[0].vector) {
        logger_1.logger.warn(`[VectorSearch] No vector found for resume ${resumeId}. Returning empty matches.`);
        return [];
    }
    const resumeVector = resumePoints[0].vector;
    // Semantic similarity search against all active jobs
    const results = await qdrant_1.qdrantClient.search(qdrant_1.COLLECTION.JOBS, {
        vector: resumeVector,
        limit: topN,
        score_threshold: minScore,
        filter: {
            must: [{ key: 'isActive', match: { value: true } }],
        },
        with_payload: true,
    });
    return results.map((r) => ({
        jobId: r.payload?.jobId,
        score: r.score,
        title: r.payload?.title,
        company: r.payload?.company,
        location: r.payload?.location,
        type: r.payload?.type,
        experienceLevel: r.payload?.experienceLevel,
        industry: r.payload?.industry,
    }));
}
async function deleteResumeVector(resumeId) {
    await qdrant_1.qdrantClient.delete(qdrant_1.COLLECTION.RESUMES, {
        wait: true,
        points: [resumeId],
    });
    logger_1.logger.debug(`[VectorSearch] Deleted resume vector ${resumeId}`);
}
async function deleteJobVector(jobId) {
    await qdrant_1.qdrantClient.delete(qdrant_1.COLLECTION.JOBS, {
        wait: true,
        points: [jobId],
    });
    logger_1.logger.debug(`[VectorSearch] Deleted job vector ${jobId}`);
}
function chunkResumeForRag(resumeText) {
    const sections = (0, resumeParser_1.splitResumeIntoSections)(resumeText);
    const chunks = [];
    for (const sec of sections) {
        const paragraphs = sec.content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
        let buffer = '';
        for (const p of paragraphs) {
            if ((buffer + '\n' + p).length > 750 && buffer.length > 0) {
                chunks.push({ heading: sec.heading, text: buffer.trim() });
                buffer = p;
            }
            else {
                buffer = buffer ? `${buffer}\n${p}` : p;
            }
        }
        if (buffer.trim()) {
            chunks.push({ heading: sec.heading, text: buffer.trim() });
        }
    }
    return chunks;
}
function chunkJobRequirements(jobPosting) {
    const lines = jobPosting
        .split('\n')
        .map((l) => l.replace(/^[•\-*–—]\s*/, '').trim())
        .filter((l) => l.length >= 12);
    // Cap at 4 key requirement chunks to keep embedding latency low and preserve free-tier quota
    return lines.slice(0, 4);
}
async function isQdrantHealthy(timeoutMs = 1200) {
    try {
        await Promise.race([
            qdrant_1.qdrantClient.getCollections(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Qdrant timeout')), timeoutMs)),
        ]);
        return true;
    }
    catch {
        return false;
    }
}
async function retrieveRelevantResumeChunksForJD(params) {
    const { resumeId, resumeText, jobPosting, topK = 3 } = params;
    const available = await isQdrantHealthy();
    if (!available) {
        logger_1.logger.info('[RAG] job_rag_coach path=full_text_fallback reason=qdrant_unavailable');
        return { ragPath: 'full_text_fallback', retrievedChunks: [] };
    }
    try {
        const collections = await qdrant_1.qdrantClient.getCollections();
        const exists = collections.collections.some((c) => c.name === qdrant_1.COLLECTION.RESUME_CHUNKS);
        if (!exists) {
            await qdrant_1.qdrantClient.createCollection(qdrant_1.COLLECTION.RESUME_CHUNKS, {
                vectors: { size: qdrant_1.EMBEDDING_DIM, distance: 'Cosine' },
            });
        }
        const docKey = resumeId || (0, uuid_1.v5)(resumeText.slice(0, 200), CHUNK_NAMESPACE);
        const contentHash = crypto_1.default.createHash('sha1').update(resumeText).digest('hex').slice(0, 12);
        // Reuse already-indexed chunks for this exact resume + contentHash to avoid redundant embedding API calls
        const cachedChunks = await qdrant_1.qdrantClient.scroll(qdrant_1.COLLECTION.RESUME_CHUNKS, {
            filter: {
                must: [
                    { key: 'resumeId', match: { value: docKey } },
                    { key: 'contentHash', match: { value: contentHash } },
                ],
            },
            limit: 1,
            with_payload: false,
        });
        let indexedNow = false;
        if (cachedChunks.points.length === 0) {
            const resumeChunks = chunkResumeForRag(resumeText);
            if (resumeChunks.length === 0) {
                logger_1.logger.info('[RAG] job_rag_coach path=full_text_fallback reason=no_chunks');
                return { ragPath: 'full_text_fallback', retrievedChunks: [] };
            }
            // Clear any stale chunks for an older version of this resumeId
            await qdrant_1.qdrantClient.delete(qdrant_1.COLLECTION.RESUME_CHUNKS, {
                wait: true,
                filter: { must: [{ key: 'resumeId', match: { value: docKey } }] },
            }).catch(() => { });
            const points = await Promise.all(resumeChunks.map(async (c, idx) => ({
                id: (0, uuid_1.v5)(`${docKey}:${contentHash}:${idx}:${c.heading}`, CHUNK_NAMESPACE),
                vector: await (0, embedding_service_1.generateEmbedding)(`${c.heading}\n${c.text}`),
                payload: { resumeId: docKey, contentHash, heading: c.heading, text: c.text },
            })));
            await qdrant_1.qdrantClient.upsert(qdrant_1.COLLECTION.RESUME_CHUNKS, { wait: true, points });
            indexedNow = true;
        }
        const reqs = chunkJobRequirements(jobPosting);
        const seenTexts = new Set();
        const retrievedChunks = [];
        const reqVectors = await Promise.all(reqs.map((r) => (0, embedding_service_1.generateEmbedding)(r)));
        const searchResults = await Promise.all(reqVectors.map((reqVec) => qdrant_1.qdrantClient.search(qdrant_1.COLLECTION.RESUME_CHUNKS, {
            vector: reqVec,
            limit: topK,
            filter: { must: [{ key: 'resumeId', match: { value: docKey } }] },
            with_payload: true,
        })));
        searchResults.forEach((hits, idx) => {
            const reqText = reqs[idx];
            for (const hit of hits) {
                const text = String(hit.payload?.text || '');
                if (text && !seenTexts.has(text)) {
                    seenTexts.add(text);
                    retrievedChunks.push({
                        heading: String(hit.payload?.heading || 'Section'),
                        text,
                        requirement: reqText,
                        score: Number(hit.score.toFixed(3)),
                    });
                }
            }
        });
        logger_1.logger.info(`[RAG] job_rag_coach path=qdrant chunks=${retrievedChunks.length} reqs=${reqs.length} cacheHit=${!indexedNow}`);
        return { ragPath: 'qdrant', retrievedChunks };
    }
    catch (err) {
        logger_1.logger.warn(`[RAG] job_rag_coach path=full_text_fallback reason=${err?.message || 'qdrant_error'}`);
        return { ragPath: 'full_text_fallback', retrievedChunks: [] };
    }
}
//# sourceMappingURL=vectorSearch.service.js.map