import mongoose, { Document, Model } from 'mongoose';
import type { CoachingMode } from '../services/coachSchemas';
export interface IChatMessage {
    role: 'user' | 'assistant';
    content: string;
    structured?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
    timestamp: Date;
}
export interface IInterviewScore {
    questionNumber: number;
    star: number;
    technical: number;
    communication: number;
}
export interface IInterviewState {
    questionNumber: number;
    scores: IInterviewScore[];
    askedQuestions: string[];
    completed: boolean;
}
export interface IChatSession extends Document {
    _id: mongoose.Types.ObjectId;
    user: mongoose.Types.ObjectId;
    resume?: mongoose.Types.ObjectId;
    title: string;
    activeMode?: CoachingMode;
    summary?: string;
    summaryMessageCount?: number;
    interviewState?: IInterviewState;
    messages: IChatMessage[];
    totalTokensUsed: number;
    createdAt: Date;
    updatedAt: Date;
}
export declare const ChatSessionModel: Model<IChatSession>;
//# sourceMappingURL=ChatSession.model.d.ts.map