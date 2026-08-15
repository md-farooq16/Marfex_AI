# 🚀 Marfex AI - Full Stack Autonomous Intelligence Platform

Marfex AI is a real-time full-stack conversational AI platform built with modern web technologies, real-time token streaming via WebSockets, multi-provider LLM orchestration with automated failover (Google Gemini & Mistral AI), and live web data grounding.

---

## 🌟 Key Features

- **⚡ Real-time Token Streaming**: Low-latency WebSocket bidirectional chat communication with typing indicators.
- **🧠 Multi-Model AI Orchestration**: Seamless failover between Google Gemini Pro/Flash and Mistral AI models.
- **🌐 Real-Time Web Grounding**: Live search context integration for current facts and web citations.
- **🔐 Secure Authentication**: JWT session handling with HTTP-only cookies, password hashing (Bcrypt), and email verification.
- **🎨 Glassmorphic Modern UI**: Responsive design with Tailwind CSS v4, Framer Motion animations, and Lucide icons.
- **💾 Persistent History**: MongoDB Atlas chat persistence with multi-session management and title generation.

---

## 🏗️ Architecture

```
marfexAI/
├── Backend/                 # Express 5 & Socket.io REST/WS API
│   ├── src/
│   │   ├── config/          # MongoDB Atlas & Server Config
│   │   ├── controllers/     # Auth & Chat Controllers
│   │   ├── middlewares/     # JWT Auth Middlewares
│   │   ├── models/          # User, Chat, Message Models
│   │   ├── routes/          # Express API Routes
│   │   ├── services/        # AI Service, Live Search, Nodemailer
│   │   └── sockets/         # Socket.io Event Handlers
│   ├── scripts/             # End-to-end full-stack integration test suite
│   ├── server.js            # Server entrypoint
│   └── package.json
│
└── Frontend/                # Vite + React 19 Client SPA
    ├── src/
    │   ├── app/             # Redux Store, Routes, App Container
    │   ├── features/        # Auth & Chat Slices, API & Socket Services
    │   └── main.jsx         # React DOM Entrypoint
    ├── vite.config.js
    └── package.json
```

---

## 🛠️ Getting Started Locally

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

## 🧪 Running Full-Stack Tests

Marfex AI includes a complete automated 10-point integration test suite that exercises:
- Database connectivity
- Health check endpoints
- User authentication & verification
- Session cookies & protected routes
- REST chat & AI completion
- WebSocket real-time token streaming
- Chat deletion & cleanup

```bash
cd Backend
npm test
```

---

## 🚢 Deployment Guide

### Deploying Backend (Render / Railway)
1. Push this repository to GitHub.
2. In **Render** or **Railway**, create a **New Web Service**.
3. Set:
   - **Root Directory**: `Backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Add Environment Variables from `Backend/.env.example`:
   - `MONGO_URI`
   - `JWT_SECRET`
   - `GEMINI_API_KEY`
   - `MISTRAL_API_KEY`
   - `CLIENT_URL` (Your frontend Vercel URL)
   - `NODE_ENV=production`

### Deploying Frontend (Vercel / Netlify)
1. In **Vercel**, import your GitHub repository.
2. Set:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `Frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variable:
   - `VITE_API_URL`: Your deployed backend URL (e.g. `https://marfex-backend.onrender.com`)
