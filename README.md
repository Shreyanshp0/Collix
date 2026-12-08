# Collix

Collix is a group chat platform with a group scoped AI assistant. It runs as
four components: MongoDB Cloud, a FastAPI AI service, an Express and
Socket.IO backend, and a React/Vite frontend. RAG vectors live in Qdrant
Cloud collection `collix_vectors`.

## Local addresses

| Component | Local address |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend REST API | `http://localhost:5000/api/v1` |
| Backend health check | `http://localhost:5000/api/v1/health` |
| Backend Socket.IO | `http://localhost:5000` |
| AI service | `http://localhost:8000` |
| AI health check | `http://localhost:8000/health` |
| AI readiness check | `http://localhost:8000/ready` |
| MongoDB | MongoDB Cloud cluster from `MONGODB_URI` in `Server/.env` |

Vite prints its local URL when it starts. Keep the default ports below so the
frontend and backend CORS settings match. If Vite reports another port, use
the shown URL and update `CLIENT_URL` in `Server/.env` to match.

## Requirements

- Node.js 20 or newer and npm
- Python 3.12
- A MongoDB Cloud cluster and its connection string
- A Groq API key for AI responses and document processing
- ImageKit credentials for document upload and storage

## First time setup

Open a terminal at the repository root and create the three local environment
files:

```bash
cp -n Server/.env.example Server/.env
cp -n Client/.env.example Client/.env
cp -n ai-service/.env.example ai-service/.env
```

Edit `ai-service/.env` and set `GROQ_API_KEY`, `QDRANT_URL`, and
`QDRANT_API_KEY`. The Qdrant collection must be `collix_vectors`, with one
384-dimensional cosine vector and a `groupId` keyword tenant index enabled
with `is_tenant=true`. Generate a shared service secret with
`openssl rand -hex 32`; set the resulting value as `AI_SERVICE_TOKEN` in
both `Server/.env` and `ai-service/.env`. Set the three ImageKit values in
`Server/.env` (`IMAGEKIT_PUBLIC_KEY`,
`IMAGEKIT_PRIVATE_KEY`, and `IMAGEKIT_URL_ENDPOINT`) to enable document
uploads. The frontend and AI endpoint URLs in the examples are already set
for local development. Keep `.env` files private; they are ignored by Git.

Install Node dependencies:

```bash
cd Server && npm ci
cd ../Client && npm ci
```

Create the Python environment and install the AI service dependencies:

```bash
cd ../ai-service
python3.12 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/pip install -r requirements.txt
cd ..
```

## Start the services

Set `MONGODB_URI` in `Server/.env` to your MongoDB Cloud connection string,
including the database name, and ensure the cluster allows connections from
your current IP. Then run each app component in its own terminal from the
repository root.

**Terminal 1 — AI service:**

```bash
cd ai-service
.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Check it at `http://localhost:8000/health`.

**Terminal 2 — backend:**

```bash
cd Server
npm run dev
```

Check it at `http://localhost:5000/api/v1/health`.

**Terminal 3 — frontend:**

```bash
cd Client
npm run dev
```

Open `http://localhost:5173` in your browser. Sign up for an account, then
create or join a group to use chat and the group AI assistant.

## URLs used by the app

`Client/.env` points the browser to the backend:

```dotenv
VITE_API_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000
```

`Server/.env` points the backend to MongoDB, the frontend origin, and the AI
service:

```dotenv
MONGODB_URI=<your MongoDB Cloud connection string>
CLIENT_URL=http://localhost:5173
AI_SERVICE_URL=http://localhost:8000
```

The AI service listens on port `8000`; its endpoints include `/health`,
`/ready`, `/ask`, `/ingest`, `/delete-document`, and `/workspace-prompt`.
The browser only calls the backend API; the backend makes authenticated
requests to the AI service.

## Project layout

- `Client/` — React and Vite frontend
- `Server/` — Express API and Socket.IO backend
- `ai-service/` — FastAPI document ingestion and RAG service
- `SRS.md`, `FLOW.md`, `CHAT-IMPLEMENTATION.md`, `RAG-IMPLEMENTATION.md` —
  project requirements and design notes
- `LOCAL-RUN-REMAINING-FIXES.md` — remaining local setup and feature fixes
