import type { NLPAnalysisResult } from './nlp.client';
import { CoachingMode } from './coachSchemas';
import { type VerificationMeta } from './coachVerifier';
export declare const PROMPT_VERSION = "2.0.0";
export interface GenerationCallMeta {
    modelUsed: string;
    provider: string;
    degradedFallback: boolean;
    latencyMs: number;
    tokensUsed: number;
}
export interface CallGPTOptions {
    maxTokens?: number;
    temperature?: number;
    thinkingBudget?: number;
}
export declare const extractNLPDataFallback: (resumeText: string, jobDescription?: string) => Promise<NLPAnalysisResult>;
export interface ATSScoreResult {
    atsScore: number;
    qualityScore: number;
    overallScore: number;
    strengths: string[];
    weaknesses: string[];
    improvements: string[];
    summary: string;
    bulletImpactScores: {
        bullet: string;
        score: number;
        rewritten: string;
    }[];
}
export declare const scoreResume: (resumeText: string, nlpData: NLPAnalysisResult, jobDescription?: string) => Promise<ATSScoreResult>;
export interface InterviewQuestion {
    id: number;
    question: string;
    type: "behavioral" | "technical" | "situational";
    difficulty: "easy" | "medium" | "hard";
    hint: string;
    answer: string;
}
export interface InterviewQuestionsResult {
    behavioural: InterviewQuestion[];
    technical: InterviewQuestion[];
    situational: InterviewQuestion[];
}
export declare const generateInterviewQuestions: (resumeText: string, nlpData: NLPAnalysisResult, jobTitle: string, jobDescription?: string, previousQuestions?: string[]) => Promise<InterviewQuestionsResult>;
export interface CoverLetterResult {
    coverLetter: string;
    wordCount: number;
}
export declare const generateCoverLetter: (resumeText: string, nlpData: NLPAnalysisResult, jobTitle: string, company: string, jobDescription?: string) => Promise<CoverLetterResult>;
export interface CustomCoverLetterParams {
    fullName: string;
    email: string;
    phone: string;
    jobTitle: string;
    company: string;
    skills: string;
    experience: string;
    projectTitle: string;
    projectDesc: string;
    education: string;
    whyInterested: string;
}
export declare const generateCustomCoverLetter: (params: CustomCoverLetterParams) => Promise<CoverLetterResult>;
export interface CareerRoadmapResult {
    currentLevel: string;
    targetRole: string;
    shortTerm: string[];
    mediumTerm: string[];
    longTerm: string[];
    certifications: string[];
    courses: string[];
}
export declare const generateCareerRoadmap: (nlpData: NLPAnalysisResult, targetRole: string) => Promise<CareerRoadmapResult>;
export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    structured?: Record<string, unknown>;
}
export declare const MODE_GENERATION_CONFIG: Record<CoachingMode, {
    temperature: number;
    thinkingBudget: number;
    maxOutputTokens: number;
}>;
export type { CoachingMode } from './coachSchemas';
export type CoachStructuredResponse = Record<string, any> & {
    mode: CoachingMode;
};
export interface InterviewSimState {
    questionNumber: number;
    scores: Array<{
        questionNumber: number;
        star: number;
        technical: number;
        communication: number;
    }>;
    askedQuestions: string[];
    completed: boolean;
}
export interface RunCoachTurnParams {
    messages: ChatMessage[];
    conversationSummary?: string;
    mode: CoachingMode;
    resumeId?: string;
    resumeText?: string;
    nlpData?: NLPAnalysisResult;
    analysisStatus?: AnalysisContextStatus;
    analysisJobDescriptionText?: string;
    bulletText?: string;
    targetRole?: string;
    jobPosting?: string;
    interviewState?: InterviewSimState;
}
export interface RunCoachTurnResult {
    reply: string;
    structured: CoachStructuredResponse;
    updatedInterviewState?: InterviewSimState;
    meta: {
        promptVersion: string;
        modelUsed: string;
        provider: string;
        degradedFallback: boolean;
        latencyMs: number;
        tokensUsed: number;
        validationRetried: boolean;
        validationFallback: boolean;
        ragPath?: 'qdrant' | 'full_text_fallback';
        verification: VerificationMeta;
    };
}
export declare function formatAssistantStructuredForHistory(msg: ChatMessage): string;
export declare function summarizeOlderChatMessages(olderMessages: ChatMessage[], existingSummary?: string): Promise<{
    summary: string;
    tokensUsed: number;
}>;
export type AnalysisContextStatus = 'ready' | 'missing' | 'stale' | 'none';
export interface StructuredResumeContextResult {
    hasResume: boolean;
    analysisStatus: AnalysisContextStatus;
    truncated: boolean;
    omittedSections: string[];
    fullSkills: string[];
    softSkills: string[];
    experienceYears: number;
    bullets: string[];
    certifications: string[];
    sections: {
        present: string[];
        weak: string[];
        missing: string[];
    };
    contextBlock: string;
    sanitizedResumeText: string;
}
export declare function buildStructuredResumeContext(params: {
    resumeText?: string;
    nlpData?: NLPAnalysisResult;
    analysisStatus?: AnalysisContextStatus;
    targetRole?: string;
    jobPosting?: string;
    analysisJobDescriptionText?: string;
}): StructuredResumeContextResult;
export declare const runCoachTurn: (params: RunCoachTurnParams) => Promise<RunCoachTurnResult>;
export declare const chatWithCoachStructured: (messages: ChatMessage[], mode: CoachingMode, resumeContext?: string, nlpData?: NLPAnalysisResult, bulletText?: string, targetRole?: string, jobPosting?: string, analysisStatus?: AnalysisContextStatus, analysisJobDescriptionText?: string) => Promise<CoachStructuredResponse>;
//# sourceMappingURL=openai.service.d.ts.map