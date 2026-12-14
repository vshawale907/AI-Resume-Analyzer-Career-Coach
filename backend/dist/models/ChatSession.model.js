"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatSessionModel = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const ChatMessageSchema = new mongoose_1.Schema({
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    structured: { type: mongoose_1.Schema.Types.Mixed },
    metadata: { type: mongoose_1.Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now },
}, { _id: false });
const InterviewScoreSchema = new mongoose_1.Schema({
    questionNumber: { type: Number, required: true },
    star: { type: Number, required: true },
    technical: { type: Number, required: true },
    communication: { type: Number, required: true },
}, { _id: false });
const InterviewStateSchema = new mongoose_1.Schema({
    questionNumber: { type: Number, default: 0 },
    scores: { type: [InterviewScoreSchema], default: [] },
    askedQuestions: { type: [String], default: [] },
    completed: { type: Boolean, default: false },
}, { _id: false });
const ChatSessionSchema = new mongoose_1.Schema({
    user: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resume: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Resume' },
    title: { type: String, default: 'New Chat Session', maxlength: 200 },
    activeMode: { type: String, default: 'general' },
    summary: { type: String, default: '' },
    summaryMessageCount: { type: Number, default: 0 },
    interviewState: { type: InterviewStateSchema, default: () => ({ questionNumber: 0, scores: [], askedQuestions: [], completed: false }) },
    messages: [ChatMessageSchema],
    totalTokensUsed: { type: Number, default: 0 },
}, { timestamps: true });
ChatSessionSchema.index({ user: 1, updatedAt: -1 });
exports.ChatSessionModel = mongoose_1.default.model('ChatSession', ChatSessionSchema);
//# sourceMappingURL=ChatSession.model.js.map