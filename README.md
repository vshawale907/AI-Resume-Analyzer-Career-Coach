# 🎯 TalentLens — AI-Powered Smart Resume Analyzer

A **production-ready SaaS** built with a TypeScript/Node.js backend, Python FastAPI NLP microservice, and a React frontend. TalentLens gives job seekers deep resume analysis, semantic job matching, career coaching, and AI-driven content generation — powered by a **multi-provider AI fallback chain** (Gemini → Groq → OpenAI).

---

## ✨ Features

| Feature | Description |
|---|---|
| **ATS Scoring** | Rates resume against ATS systems (0–100) |
| **Quality Score** | Overall resume quality + writing style analysis |
| **Skill Extraction** | spaCy NER + curated 180+ tech & 20+ soft skill taxonomy |
| **Skill Gap Analysis** | Matched vs missing skills vs job description |
| **TF-IDF Similarity** | Cosine similarity between resume & JD |
| **Bullet Point Rewriter** | AI rewrites weak bullets using the XYZ formula + metric placeholders |
| **Interview Coach** | 10 tailored Behavioral / Technical / Situational questions |
| **Cover Letter Generator** | Role-tailored & custom cover letter generation in seconds |
| **AI Chat Resume Coach** | 8-mode structured coach with Zod validation, anti-hallucination verifier, rolling memory, & Qdrant RAG |
| **Mock Interview Simulator** | Deterministic 5-question interview loop with STAR/Technical/Communication scoring & debrief |
| **Career Roadmap** | AI-generated 30/60/90-day skill path for target roles |
| **Analytics Dashboard** | Recharts score history & upload trends |
| **Admin Dashboard** | User management, platform stats |
| **Stripe Subscriptions** | Free / Pro / Enterprise tiers |
| **Background Processing** | BullMQ job queue for async AI analysis |
| **Cloud File Storage** | AWS S3 / Cloudflare R2 / MinIO (with graceful local skip when unconfigured) |

---

## 🏗 Architecture

```
┌──────────────────────────────────────────────────────────┐
│                     Nginx (port 80)                      │
│   /          → React Frontend (SPA)                      │
│   /api/      → Node.js Backend (port 5000)               │
└──────────────────────────────────────────────────────────┘
              │                          │
    ┌─────────────────┐    ┌──────────────────────────┐
    │  Node.js Backend│    │   Python FastAPI (:8000)  │
    │  Express + TS   │───▶│   spaCy + TF-IDF NLP     │
    │  Mongoose + JWT │    │   Skill Extraction        │
    │  BullMQ Workers │    │   Cosine Similarity       │
    │  AWS S3 Uploads │    └──────────────────────────┘
    └────────┬────────┘
             │
    ┌────────┴───────────────────────┐
    │  MongoDB  │  Redis  │  Qdrant  │
    │  (data)   │  (cache │  (vector │
    │           │  queue) │  search) │
    └────────────────────────────────┘
```

**AI Provider Fallback Chain (`openai.service.ts`):**
```
Gemini (gemini-3.5-flash → gemini-3.6-flash → gemini-3-flash-preview → flash-lite tiers)
  → Groq (llama-3.3-70b-versatile)
  → OpenAI (gpt-4o / OPENAI_MODEL)
```
Any provider that is unavailable, rate-limited, or exhausts daily free quota is automatically skipped (with a 15-minute cooldown cache for exhausted daily quotas).

**Data Flow:**
1. User uploads PDF/DOCX (with optional Job Description) in a single `POST /api/v1/resumes/upload` request → file stored in **AWS S3** (when configured); text extracted via `pdf-parse` / `mammoth`
2. Resume analysis job is **enqueued via BullMQ** (Redis-backed queue, avoiding competing no-JD vs JD race conditions)
3. Background **Worker** (`resumeWorker.ts`) picks up the job: calls Python NLP service (with LLM fallback) → AI scoring → stores `Analysis` in MongoDB
4. Worker **indexes resume vector** in Qdrant (non-fatal) and caches the analysis in Redis
5. React frontend polls `/resumes/:id/status` and renders interactive charts, skill badges, bullet rewrites, and JD match results

---

## 🚀 Quick Start (Docker)

```bash
# 1. Clone the repo
git clone https://github.com/yourname/talentlens.git
cd talentlens

# 2. Copy and fill environment variables
cp backend/.env.example backend/.env
# Edit backend/.env — add at least one AI key + Mongo URI

# 3. Start all services
docker-compose up --build

# App is live at http://localhost
```

---

## 💻 Local Development

### Backend (Node.js)

```bash
cd backend
npm install
cp .env.example .env   # fill in values
npm run dev            # starts on port 5000
```

### Python AI Service

```bash
# 1. Navigate to the directory
cd ai-service

# 2. Create the virtual environment
python -m venv venv

# 3. Activate the virtual environment
.\venv\Scripts\activate

# 4. Install dependencies
pip install -r requirements.txt

# 5. Download the Spacy model directly (the corrected command)
python -m pip install "https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.7.1/en_core_web_sm-3.7.1.tar.gz"

# 6. Start the FastAPI server
uvicorn main:app --reload --port 8000

```

### Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev    # starts on port 3000 (proxies /api → localhost:5000)
```

> **Note:** You need at least one AI API key (Gemini, Groq, or OpenAI) set in `backend/.env` for AI features to work. The service will automatically try them in order.

---

## 📁 Project Structure

```
talentlens/
├── docker-compose.yml              # 6 services: mongo, redis, ai-service, qdrant, backend, frontend
├── nginx.conf
│
├── backend/                        # Node.js / TypeScript
│   └── src/
│       ├── app.ts                  # Express app + middleware
│       ├── server.ts               # Entry point + graceful shutdown
│       ├── config/
│       │   ├── env.ts              # Zod-validated env config
│       │   ├── database.ts         # MongoDB connection
│       │   ├── redis.ts            # ioredis cache client
│       │   ├── qdrant.ts           # Qdrant vector DB client
│       │   ├── s3.ts               # AWS S3 / R2 / MinIO client
│       │   └── logger.ts           # Winston logger
│       ├── domains/                # Domain-driven design
│       │   ├── Job/
│       │   ├── Resume/
│       │   ├── Matching/           # Barrel export: vector search + embeddings
│       │   └── User/
│       ├── jobs/
│       │   └── resumeQueue.ts      # BullMQ queue definition
│       ├── workers/
│       │   └── resumeWorker.ts     # Background AI processing worker
│       ├── middleware/             # auth, rateLimiter, errorHandler, apiResponse
│       ├── models/                 # User, Resume, Analysis, Job, ChatSession
│       ├── routes/                 # auth, resume, analysis, chat, admin, subscription, user
│       ├── scripts/
│       │   └── calibration.ts
│       ├── utils/
│       │   └── resumeParser.ts     # Section parsing, bullet/cert extraction, deterministic match
│       └── services/
│           ├── auth.service.ts
│           ├── email.service.ts
│           ├── resume.service.ts
│           ├── openai.service.ts   # Multi-provider AI + structured coach orchestration
│           ├── coachSchemas.ts     # Mode-specific Zod schemas & prompt schemas
│           ├── coachVerifier.ts    # Deterministic anti-hallucination verifier
│           ├── embedding.service.ts# OpenAI / Gemini embeddings for vector search
│           ├── vectorSearch.service.ts # Qdrant: job matching & chunk-level JD RAG
│           ├── nlp.client.ts       # Python NLP microservice client
│           └── job.service.ts
│   └── tests/
│       ├── unit/                   # coachSchemas.test.ts, verifyResponse.test.ts
│       └── chat-eval/              # Multi-case AI coach evaluation harness
│
├── ai-service/                     # Python / FastAPI
│   ├── main.py                     # FastAPI app with lifespan
│   ├── app/
│   │   ├── core/nlp_engine.py      # spaCy + TF-IDF + skill extraction
│   │   ├── routes/analyze.py       # POST /analyze
│   │   ├── routes/health.py        # GET /health
│   │   └── schemas/                # Pydantic request/response models
│   └── requirements.txt
│
└── frontend/                       # React 18 / Vite / TypeScript
    └── src/
        ├── App.tsx                  # Router (ProtectedRoute, AdminRoute)
        ├── main.tsx                 # Entry + React Query provider
        ├── components/
        │   └── Layout.tsx           # Sidebar navigation + animated shell
        ├── pages/
        │   ├── LoginPage.tsx
        │   ├── RegisterPage.tsx
        │   ├── ForgotPasswordPage.tsx
        │   ├── ResetPasswordPage.tsx
        │   ├── DashboardPage.tsx   # Score history charts (Recharts)
        │   ├── UploadPage.tsx      # Drag-and-drop upload + optional JD + polling
        │   ├── AnalysisPage.tsx    # Full analysis report
        │   ├── InterviewCoachPage.tsx
        │   ├── CoverLetterPage.tsx
        │   ├── ChatCoachPage.tsx   # Multi-turn structured AI career coach
        │   └── AdminPage.tsx
        ├── stores/
        │   ├── authStore.ts        # Zustand (persisted JWT)
        │   └── resumeStore.ts      # Zustand (resume + analysis state)
        └── lib/
            ├── api.ts              # Axios client + typed API helpers
            └── resumeAnalysis.ts   # Client-side section, bullet, readability & formatting checks
```

---

## 🗄️ Core Database Schemas & Models
To understand the data flow, here are the core MongoDB models defining the backend structure:

### User Model (`User.model.ts`)
- **Roles:** `user`, `recruiter`, `admin`
- **Tiers:** `free`, `pro`, `enterprise`
- **Key Fields:** `email`, `password` (bcrypt, `select: false`), `isActive`, `theme` (light/dark), usage counters (`resumeCount`, `analysisCount`), `stripeCustomerId`, `stripeSubscriptionId`, `resetPasswordToken`, `resetPasswordExpire`.

### Resume Model (`Resume.model.ts`)
- **Status:** `uploading`, `processing`, `analyzed`, `error`
- **Key Fields:** `title`, `originalFilename`, `fileType` (pdf/docx), `fileKey`, `s3Url`, `rawText`, `cleanedText`, `tags`, `isOptimized`.

### Analysis Model (`Analysis.model.ts`)
Composed of two heavy sub-documents depending on the analysis stage:
- **NLP Result (From Python Service):** `extractedSkills`, `softSkills`, `experienceYears`, `similarityScore`, `matchedSkills`, `missingSkills`, `keywordDensity`, `quantificationScore`, `bulletCount`.
- **OpenAI Result (From AI Fallback Chain):** `atsScore`, `qualityScore`, `overallScore`, `strengths`, `weaknesses`, `improvements`, Array of `bulletImpactScores` (original vs. rewritten), `interviewQuestions`, `coverLetter`, `careerRoadmap`.

### Job Model (`Job.model.ts`)
- **Key Fields:** `title`, `company`, `type`, `experienceLevel`, `requirements`, `preferredSkills`, `salaryMin/Max`, `embedding` (retained in backend domain/service; job-matching API routes are not currently mounted in `app.ts`).

### ChatSession Model (`ChatSession.model.ts`)
- **Key Fields:** `resume` ref, `activeMode`, `summary` & `summaryMessageCount` (rolling summary of turns older than the last 10), `interviewState` (`questionNumber`, `scores[]`, `askedQuestions[]`, `completed`), `messages[]` (`role`, `content`, `structured`, `metadata`, `timestamp`), `totalTokensUsed`.

---

## 🧠 AI System Prompts, Coach Grounding & Verification
`openai.service.ts`, `coachSchemas.ts`, and `coachVerifier.ts` coordinate generation with structural prompt-injection defense and post-generation guardrails:
- **Structural Delimiters & Truncation:** `sanitizeInput()` strips control characters while preserving resume text up to 20,000 chars (`truncateResumeBySections()` trims by whole sections when needed). Untrusted inputs are wrapped in XML tags (`<resume>`, `<resume_context>`, `<job_posting>`, `<bullet>`, `<user_message>`).
- **Capabilities:**
  1. **NLP Fallback Extraction:** Extracts tech/soft skills, experience years, and calculates JD similarity (0–100).
  2. **ATS + Quality Scoring:** Strict deduction-based rubric scoring ATS compatibility, writing quality, weaknesses, and bullet rewrites.
  3. **Interview Question Generator:** Generates 10 personalized questions (4 Behavioral, 4 Technical, 2 Situational) anchored to resume evidence.
  4. **Cover Letter Generator:** Tailored cover letters from resume analysis or custom form input.
  5. **Career Roadmap:** Short/medium/long-term goals, certifications, and courses.
  6. **Structured AI Chat Coach (8 Modes):** Validated per mode via Zod (`MODE_SCHEMAS`) with one automatic validation retry, per-mode `temperature` / `thinkingBudget` settings (`MODE_GENERATION_CONFIG`), and deterministic post-generation verification (`verifyResponse()` drops unverified quotes below ~85% fuzzy match, strips invented bullet metrics into `[X%]`/`[N]` placeholders, and checks `haveSkills` against the resume):
     - `general`: Grounded career advice.
     - `resume_review`: Findings paired with verbatim `evidenceQuote`s and XYZ fixes.
     - `skill_gap`: Grounded `haveSkills`, `gapSkills`, and 30/60/90-day roadmap (asks clarifying questions if no target role/JD exists).
     - `interview_prep`: Questions anchored to resume evidence.
     - `career_guidance`: Strategic guidance with labeled estimate ranges.
     - `bullet_rewrite`: 3 XYZ rewrites with bracketed metric placeholders (`[X%]`, `[N users]`) + `questionsForUser`.
     - `interview_sim`: Code-controlled 5-question mock interview tracking STAR/Technical/Communication scores and triggering debrief after Q5.
     - `job_rag_coach`: Deterministic NLP match (`similarityScore`, matched/missing skills) + Qdrant `resume_chunks` RAG retrieval (with full-text fallback when Qdrant is offline).

---

## 🎨 UI Theme & Frontend State Management

### Brand Kit & Aesthetics
- Features a **Black & Gold** dark UI theme with Tailwind CSS, Framer Motion animations, and Recharts visualizations.
- Client-side resume inspection helpers (`frontend/src/lib/resumeAnalysis.ts`) compute real bullet counts, quantification ratios, readability metrics, section completeness, and formatting criteria.

### State Management (`Zustand`)
- **`authStore`**: Persists user session, JWT tokens (`accessToken`, `refreshToken`), and user profile data (including theme preferences).
- **`resumeStore`**: Manages the list of uploaded resumes, the currently selected resume, analysis results (`nlpResult`, `openAIResult`), and loading states (`isAnalyzing`, `isUploading`). Keeps the UI perfectly synced with the backend BullMQ job ticks.

---

## 🔧 Environment Variables

### `backend/.env`

```env
# ── Core ─────────────────────────────────────────────────
NODE_ENV=development
PORT=5000

# ── Database ──────────────────────────────────────────────
MONGO_URI=mongodb://localhost:27017/talentlens
REDIS_URL=redis://localhost:6379

# ── Auth ──────────────────────────────────────────────────
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_REFRESH_SECRET=your-refresh-secret-key-min-32-chars
JWT_EXPIRES_IN=7d
JWT_REFRESH_EXPIRES_IN=30d

# ── AI Providers (at least one required) ──────────────────
GEMINI_API_KEY=AIza...          # Google Gemini (primary)
GROQ_API_KEY=gsk_...            # Groq / Llama-3.3 (first fallback)
OPENAI_API_KEY=sk-...           # OpenAI GPT-4o (last fallback)
OPENAI_MODEL=gpt-4o

# ── Python NLP Microservice ────────────────────────────────
AI_SERVICE_URL=http://localhost:8000

# ── Vector Search ─────────────────────────────────────────
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=                 # Optional for local Qdrant

# ── File Storage (AWS S3 / Cloudflare R2 / MinIO) ─────────
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_S3_BUCKET=talentlens-resumes
AWS_S3_ENDPOINT=                # Set for R2/MinIO: https://xxx.r2.cloudflarestorage.com

# ── Stripe ────────────────────────────────────────────────
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_PRO=price_...
STRIPE_PRICE_ENTERPRISE=price_...

# ── App ───────────────────────────────────────────────────
FRONTEND_URL=http://localhost:3000
ADMIN_EMAIL=admin@talentlens.com
LOG_LEVEL=debug

```

---

## 🔌 API Reference

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Register new user |
| POST | `/api/v1/auth/login` | Login + get JWT tokens |
| POST | `/api/v1/auth/refresh` | Refresh access token |
| GET | `/api/v1/auth/me` | Get current user |
| PATCH | `/api/v1/auth/profile` | Update profile |
| POST | `/api/v1/auth/change-password` | Change account password |
| POST | `/api/v1/auth/forgot-password` | Send password reset email |
| POST | `/api/v1/auth/reset-password/:token` | Reset password with token |

### Resumes
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/resumes/upload` | Upload PDF/DOCX (+ optional `jobDescriptionText`) and queue single analysis job |
| POST | `/api/v1/resumes/:id/analyze` | Re-enqueue NLP + AI analysis job with optional JD |
| GET | `/api/v1/resumes/:id/status` | Poll background analysis status & latest analysis |
| GET | `/api/v1/resumes` | List user resumes |
| DELETE | `/api/v1/resumes/:id` | Delete resume + cached/analysis records |

### Analysis
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/analysis/:resumeId/latest` | Latest analysis result |
| GET | `/api/v1/analysis/:resumeId/history` | All analysis versions for a resume |
| POST | `/api/v1/analysis/:resumeId/interview-questions` | Generate 10 interview questions |
| POST | `/api/v1/analysis/:resumeId/cover-letter` | Generate resume-grounded cover letter |
| POST | `/api/v1/analysis/custom-cover-letter` | Generate cover letter from custom form fields |
| POST | `/api/v1/analysis/:resumeId/roadmap` | Generate career roadmap |

### Chat
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/chat/sessions` | Create chat session (with optional `resumeId`) |
| GET | `/api/v1/chat/sessions` | List user's chat sessions |
| GET | `/api/v1/chat/sessions/:id` | Get session with messages & state |
| PATCH | `/api/v1/chat/sessions/:id` | Attach/switch resume or coaching mode |
| POST | `/api/v1/chat/sessions/:id/message` | Send message to structured AI coach |
| DELETE | `/api/v1/chat/sessions/:id` | Delete chat session |

### Python NLP Service
| Method | Endpoint | Description |
|---|---|---|
| POST | `http://localhost:8000/analyze` | Run NLP pipeline |
| GET | `http://localhost:8000/health` | Health check |

---

## 🛡 Security

- **JWT** access tokens (default `7d`) + refresh tokens (default `30d`)
- **bcrypt** password hashing (`saltRounds=12`)
- **Helmet** security headers & **CORS** origin allowlist
- **Rate limiting** per endpoint category (`auth`: 10/15min, `forgotPassword`: 5/hr, `upload`: 10/hr, `analysis`: 20/hr, `chat`: 60/hr, `general`: 2000/15min)
- **Zod** input validation on routes, environment config, and structured AI responses
- **XSS & Prompt Injection protection:** `xss()` cleans extracted text; untrusted LLM inputs are stripped of control chars (`sanitizeInput`) and isolated in XML data delimiters
- **Non-root Docker users** in containers
- **S3 pre-signed URLs** for secure file access when S3 is configured

---

## 🧠 AI & Vector Search Details

### Multi-Provider Fallback
The `openai.service.ts` module implements a **Gemini → Groq → OpenAI** fallback chain:
- Cycles through Gemini models (`gemini-3.5-flash` → `gemini-3.6-flash` → `gemini-3-flash-preview` → `gemini-3.5-flash-lite` / `*-latest` degraded tiers) before falling back to Groq (`llama-3.3-70b-versatile`) and OpenAI (`gpt-4o`)
- Differentiates between transient `429`/`503` errors (2s retry) and daily free quota / billing errors (15-minute cooldown cache)

### Semantic Vector Search & RAG (Qdrant)
- Embeddings use **OpenAI `text-embedding-3-small`** (1536 dims) with **Gemini `gemini-embedding-001`** fallback (sliced/padded to 1536 dims)
- Qdrant collections initialized on startup: `jobs`, `resumes`, and `resume_chunks`
- In `job_rag_coach` mode, `retrieveRelevantResumeChunksForJD()` embeds resume sections & job requirements in `resume_chunks` (with deterministic NLP metrics + full-text fallback if Qdrant is unavailable)

### Background Processing (BullMQ)
- Resume upload returns `201` with `status: 'processing'` while `resumeWorker.ts` processes jobs asynchronously
- `resumeWorker.ts` runs with **concurrency=5** and a global rate limiter (10 jobs/10s)
- Automatic retry with **exponential backoff** (3 attempts: 5s, 10s, 20s)
- Failed jobs are retained in Redis for 24h for debugging

---

## 🧪 Testing & Evaluation

```bash
cd backend
npm run test:unit    # Unit tests for Zod coach schemas & deterministic verifier
npm run eval:chat    # Multi-case AI coach evaluation suite
```

---

## 🚢 Deployment

### Docker (All-in-One)
```bash
docker-compose up --build
```
Starts `mongo`, `redis`, `ai-service`, `qdrant`, `backend`, and `frontend`.

### Railway / Render (Cloud)
1. Create separate services for `backend`, `ai-service`, `frontend`
2. Add MongoDB Atlas + Redis Cloud + Qdrant Cloud connection strings
3. Set all environment variables from `backend/.env.example`

### Vercel (Frontend Only)
```bash
cd frontend && npx vercel --prod
# Set VITE_API_URL env var to your backend URL
```

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS 3, Framer Motion, Recharts, Zustand, React Query |
| **Backend** | Node.js 20, Express, TypeScript, Mongoose, BullMQ, Zod, Winston |
| **AI/NLP** | Python FastAPI, spaCy (`en_core_web_sm`), scikit-learn (TF-IDF), NLTK, NumPy |
| **LLM** | Google Gemini 3.x Flash family, Groq (`llama-3.3-70b-versatile`), OpenAI GPT-4o (fallback chain) |
| **Vector Search** | Qdrant (cosine similarity, 1536-dim embeddings, `resumes`, `jobs`, `resume_chunks`) |
| **Auth** | JWT (`jsonwebtoken`), bcrypt |
| **Job Queue** | BullMQ (Redis-backed async processing) |
| **File Storage** | AWS S3 / Cloudflare R2 / MinIO |
| **Cache** | Redis (`ioredis`) |
| **Payments** | Stripe |
| **Database** | MongoDB, Redis, Qdrant |
| **Infrastructure** | Docker, Docker Compose, Nginx |

---

# gmail: admin@talentlens.com
# pass : Admin@1234
## 📄 License

MIT © 2026 TalentLens
