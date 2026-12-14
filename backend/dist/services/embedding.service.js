"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMBEDDING_DIM = void 0;
exports.generateEmbedding = generateEmbedding;
const openai_1 = __importDefault(require("openai"));
const generative_ai_1 = require("@google/generative-ai");
const env_1 = require("../config/env");
const logger_1 = require("../config/logger");
const openai = (env_1.config.OPENAI_API_KEY && env_1.config.OPENAI_API_KEY.trim().length > 0)
    ? new openai_1.default({ apiKey: env_1.config.OPENAI_API_KEY })
    : null;
const genAI = (env_1.config.GEMINI_API_KEY && env_1.config.GEMINI_API_KEY.trim().length > 0)
    ? new generative_ai_1.GoogleGenerativeAI(env_1.config.GEMINI_API_KEY)
    : null;
exports.EMBEDDING_DIM = 1536; // text-embedding-3-small or ada-002
let openaiEmbeddingCooldownUntil = 0;
/**
 * Generates a dense vector embedding for a given text.
 * Tries OpenAI first (text-embedding-3-small), falls back to Gemini embedding.
 *
 * @param text - The text to embed
 * @returns Float32 vector with EMBEDDING_DIM dimensions
 */
async function generateEmbedding(text) {
    // Trim text to avoid token limits — embeddings work well on 512-1024 token chunks
    const truncated = text.slice(0, 6000);
    if (openai && Date.now() >= openaiEmbeddingCooldownUntil) {
        try {
            const response = await openai.embeddings.create({
                model: 'text-embedding-3-small', // 1536 dims, cost-efficient
                input: truncated,
            });
            logger_1.logger.debug('[Embedding] Generated via OpenAI text-embedding-3-small');
            return response.data[0].embedding;
        }
        catch (err) {
            const msg = err?.message || '';
            if (msg.includes('credits') || msg.includes('billing') || msg.includes('quota') || msg.includes('429')) {
                openaiEmbeddingCooldownUntil = Date.now() + 15 * 60 * 1000;
            }
            logger_1.logger.warn(`[Embedding] OpenAI embedding failed: ${msg}. Falling back to Gemini...`);
        }
    }
    if (genAI) {
        try {
            const model = genAI.getGenerativeModel({ model: 'gemini-embedding-001' });
            const result = await model.embedContent({
                content: { role: 'user', parts: [{ text: truncated }] },
                taskType: generative_ai_1.TaskType.SEMANTIC_SIMILARITY,
            });
            const raw = result.embedding.values;
            // gemini-embedding-001 returns 3072 dims; normalize/fit to EMBEDDING_DIM (1536) for Qdrant collection
            const sized = raw.slice(0, exports.EMBEDDING_DIM);
            while (sized.length < exports.EMBEDDING_DIM)
                sized.push(0);
            logger_1.logger.debug(`[Embedding] Generated via Gemini gemini-embedding-001 (${raw.length} -> ${sized.length})`);
            return sized;
        }
        catch (err) {
            logger_1.logger.warn(`[Embedding] Gemini embedding failed: ${err?.message}`);
        }
    }
    // If both fail, return a zero vector to prevent a hard crash.
    // Semantic search will score 0 for this document, which is an acceptable degraded state.
    logger_1.logger.error('[Embedding] All embedding providers failed. Returning zero vector.');
    return new Array(exports.EMBEDDING_DIM).fill(0);
}
//# sourceMappingURL=embedding.service.js.map