"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("express-async-errors");
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const compression_1 = __importDefault(require("compression"));
const morgan_1 = __importDefault(require("morgan"));
const env_1 = require("./config/env");
const logger_1 = require("./config/logger");
const errorHandler_1 = require("./middleware/errorHandler");
const rateLimiter_1 = require("./middleware/rateLimiter");
const apiResponse_1 = require("./middleware/apiResponse");
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const resume_routes_1 = __importDefault(require("./routes/resume.routes"));
const analysis_routes_1 = __importDefault(require("./routes/analysis.routes"));
const user_routes_1 = __importDefault(require("./routes/user.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin.routes"));
const subscription_routes_1 = __importDefault(require("./routes/subscription.routes"));
const chat_routes_1 = __importDefault(require("./routes/chat.routes"));
const app = (0, express_1.default)();
app.set('trust proxy', 1);
app.use((0, helmet_1.default)({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'blob:'],
        },
    },
    crossOriginEmbedderPolicy: false,
}));
const normalizeOrigin = (url) => url.trim().replace(/\/+$/, '');
const configuredOrigins = env_1.config.FRONTEND_URL
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
const allowedOrigins = new Set([
    ...configuredOrigins,
    'https://talentlens-zeta.vercel.app',
    'http://localhost',
    'http://localhost:80',
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1',
    'http://127.0.0.1:80',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:5173',
]);
// Allow Vercel preview deployments only for this project (e.g., https://talentlens-*.vercel.app)
const isAllowedVercelPreview = (origin) => /^https:\/\/talentlens(?:-[a-z0-9-]+)*\.vercel\.app$/i.test(origin);
const corsOptions = {
    origin: (origin, callback) => {
        if (!origin) {
            callback(null, true);
            return;
        }
        const normalized = normalizeOrigin(origin);
        if (allowedOrigins.has(normalized) || isAllowedVercelPreview(normalized)) {
            callback(null, true);
            return;
        }
        logger_1.logger.error(`CORS REJECTED: Origin [${origin}] not in allowed list: ${Array.from(allowedOrigins).join(', ')}`);
        callback(null, false);
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
};
app.use((0, cors_1.default)(corsOptions));
app.options('*', (0, cors_1.default)(corsOptions));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
app.use((0, compression_1.default)());
app.use((0, morgan_1.default)('combined', {
    stream: { write: (msg) => logger_1.logger.http(msg.trim()) },
}));
app.use(apiResponse_1.apiResponseMiddleware);
app.use('/api/', rateLimiter_1.rateLimiter.general);
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' });
});
app.use('/api/v1/auth', auth_routes_1.default);
app.use('/api/v1/resumes', resume_routes_1.default);
app.use('/api/v1/analysis', analysis_routes_1.default);
app.use('/api/v1/users', user_routes_1.default);
app.use('/api/v1/admin', admin_routes_1.default);
app.use('/api/v1/subscriptions', subscription_routes_1.default);
app.use('/api/v1/chat', chat_routes_1.default);
app.use(errorHandler_1.errorHandler);
exports.default = app;
//# sourceMappingURL=app.js.map