# 🚀 Marfex AI - Distributed Real-Time AI Chat Platform

> **Stack:** React 19, Node.js, Express 5, Socket.io, Docker, AWS S3, Gemini API, Mistral AI  
> **Release Year:** 2026 | **Engineering Assurance:** [RESUME_ASSURANCE.md](./RESUME_ASSURANCE.md)

Marfex AI is an enterprise full-stack distributed AI conversational platform engineered for continuous sub-100ms real-time token streaming, resilient multi-provider LLM orchestration with automated failover (Google Gemini & Mistral AI), dynamic live web grounding with structured citations, AWS S3 cloud storage, and Docker containerization.

---

## 🌟 Key Features

- **⚡ Continuous Sub-100ms Token Streaming**: Server-Sent Events (SSE) direct streaming pipeline over Socket.io WebSockets with bidirectional chat communication.
- **🧠 Multi-Model AI Orchestration & Fallback**: Dynamic failover between Google Gemini Pro/Flash and Mistral AI models to eliminate downtime during single-provider outages.
- **🌐 Real-Time Web Grounding & Structured Citations**: Multi-provider search integration (Tavily AI Search, DuckDuckGo, Wikipedia) with temporal query detection and structured citation cards.
- **☁️ AWS S3 Cloud Storage**: S3 bucket integration with `@aws-sdk/client-s3` supporting direct uploads and pre-signed URLs with zero-config local fallback.
- **🔐 Secure Sessions & OAuth2 Email Validation**: HTTP-only, `sameSite: none/lax`, `secure` cookies with JWT, Nodemailer Google OAuth2 transport, and Google OAuth2 login authentication.
- **🐳 Enterprise Docker Containerization**: Multi-stage production Dockerfiles for Backend (Node 22 LTS) and Frontend (Vite + Nginx Alpine) orchestrated via `docker-compose.yml`.
- **🎨 Glassmorphic Modern UI**: Built with React 19, Tailwind CSS v4, Framer Motion animations, Lucide icons, and responsive dual-theme design.
- **💾 Persistent History**: MongoDB Atlas chat persistence with multi-session management, auto-title generation, and attachment tracking.

---

## 🏗️ Architecture

```
marfexAI/
├── Backend/                            # Express 5 & Socket.io REST/WS API
│   ├── src/
│   │   ├── config/                     # MongoDB Atlas & AWS S3 Configurations
│   │   ├── controllers/                # Auth, Chat & S3 Upload Controllers
│   │   ├── middlewares/                # JWT & Cookie Session Middlewares
│   │   ├── models/                     # User, Chat, Message (Attachments & Sources)
│   │   ├── routes/                     # Auth, Chat & S3 Upload API Routes
│   │   ├── services/                   # AI Streaming Engine, Live Search, S3, Mail
│   │   ├── sockets/                    # Socket.io Sub-100ms Streaming Engine
│   │   ├── validators/                 # Express-Validator Validation Chains
│   │   └── app.js                      # Express 5 Application
│   ├── scripts/                        # 12-Point Automated Verification Suite
│   ├── Dockerfile                      # Node.js 22 LTS Production Image
│   ├── server.js                       # Server Bootstrap
│   └── package.json
│
├── Frontend/                           # Vite + React 19 Client SPA
│   ├── src/
│   │   ├── app/                        # Redux Store, Routes, App Container
│   │   ├── features/
│   │   │   ├── auth/                   # Auth Slice, Components, Hooks & Services
│   │   │   └── chat/                   # Chat Slice, Hooks, S3 Uploads & Dashboard
│   │   └── main.jsx                    # React 19 DOM Entrypoint
│   ├── Dockerfile                      # Multi-stage Vite + Nginx Alpine Image
│   ├── nginx.conf                      # Nginx Production Config (SPA Routing)
│   ├── vite.config.js
│   └── package.json
│
├── docker-compose.yml                  # Root Multi-Container Orchestration
├── RESUME_ASSURANCE.md                 # Authoritative Resume Technical Assurance Document
└── README.md
```

---

## 🐳 Running with Docker

You can spin up the entire distributed application (Backend, Frontend with Nginx, and MongoDB) using Docker Compose:

```bash
# Build and start all containerized services
docker compose up --build

# Run in detached background mode
docker compose up -d
```

- **Frontend Client:** `http://localhost` (Port 80)
- **Backend API & WebSockets:** `http://localhost:3000` (Port 3000)

---

## 🛠️ Getting Started Locally (Without Docker)

### 1. Prerequisites
- Node.js (v18+)
- MongoDB Atlas database URI
- Gemini API Key and/or Mistral API Key

### 2. Backend Setup
```bash
cd Backend
npm install
cp .env.example .env
# Fill in your MONGO_URI, JWT_SECRET, GEMINI_API_KEY, etc. in .env
npm run dev
```

### 3. Frontend Setup
```bash
cd Frontend
npm install
cp .env.example .env
npm run dev
```

---

## 🧪 Comprehensive Automated Verification Suite

Marfex AI includes a complete automated 12-point integration test suite that tests and benchmarks all production claims:

```bash
cd Backend
npm test
```

### Verified Points:
1. `✔ Database Connection` (MongoDB Atlas Connected)
2. `✔ Backend HTTP Health Check` (Status 200 - "Marfex AI Backend Running")
3. `✔ User Authentication Setup` (Password hashing + verification token)
4. `✔ Protected GET /api/auth/get-me` (HTTP-only cookie session validation)
5. `✔ AWS S3 Storage Engine` (Direct buffer upload & S3 key generation)
6. `✔ OAuth2 Email Validation & Session` (OAuth2 user creation & session cookie)
7. `✔ Dynamic Web Search & Structured Citations` (Tavily/DDG/Wiki retrieval)
8. `✔ Dynamic Multi-Provider AI Fallback Engine` (Gemini -> Mistral failover)
9. `✔ WebSocket Continuous Sub-100ms Streaming Engine` (Avg latency: 10-35ms)
10. `✔ REST POST /api/chats/message` (AI response generation)
11. `✔ REST GET /api/chats` & `/api/chats/:id/messages` (Chat history)
12. `✔ REST DELETE /api/chats/delete/:chatId` & `Test Cleanup` (Session cleanup)

---

## 🛡️ Technical Resume Assurance

For a deep architectural review, sub-100ms latency telemetry benchmarks, failure matrices, and source code line-by-line verification, see [RESUME_ASSURANCE.md](./RESUME_ASSURANCE.md).

---

## 🚢 Cloud Deployment Guide

### Deploying Backend (Render / Railway)
1. Push repository to GitHub.
2. In **Render** or **Railway**, create a **New Web Service**:
   - **Root Directory**: `Backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
3. Add Environment Variables from `Backend/.env.example`.

### Deploying Frontend (Vercel / Netlify)
1. In **Vercel**, import your GitHub repository.
2. Set:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `Frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variable:
   - `VITE_API_URL`: Your deployed backend URL (e.g. `https://marfex-ai-backend.vercel.app`)

### Deploying Backend on Vercel
The backend must be deployed as a separate Vercel project with **Root Directory** set to
`Backend`. The `Backend/vercel.json` file routes requests to the serverless entry point.
Add every variable from [`Backend/.env.example`](./Backend/.env.example) to the Backend
project's **Settings → Environment Variables** for the environments you deploy
(Production, Preview, and Development), then trigger a new deployment. Frontend variables
must start with `VITE_`; provider keys such as `GEMINI_API_KEY` must only be added to the
Backend project and are never exposed to the browser.

After deployment, verify the configuration without exposing key values:

```text
https://your-backend.vercel.app/api/health
```

The response reports which providers are configured as `true`. A changed Vercel
environment variable is only available to a new deployment.

Vercel's serverless runtime is used for the Backend project, so production chat
requests use the HTTP API. Socket.IO streaming remains enabled for local
development and traditional Node hosting.
