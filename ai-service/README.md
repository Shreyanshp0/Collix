# Collix AI Service

Standalone **FastAPI + LangChain + LangGraph** RAG microservice. It handles document ingestion, vector retrieval, token-budgeted prompt assembly, and Groq LLM generation (JSON + SSE streaming), leaving auth, MongoDB, and Socket.IO to the main backend.

## Architecture

```text
Main Backend (Node/Express)
   │
   ├── POST /ingest            ──▶ app/rag_store.py (fetch → parse PDF/DOCX/TXT → split → embed → Chroma)
   ├── POST /ask               ──▶ app/graph.py     (LangGraph StateGraph + SSE streaming via ChatGroq)
   └── POST /workspace-prompt  ──▶ app/workspace_prompt.py (ChatGroq structured output)
```

### LangGraph Flow (`/ask`)

```text
retrieve (Chroma similarity + threshold)
   │
   ▼
build_prompt (GLOBAL_SYSTEM_PROMPT + workspacePrompt + tiktoken budget trim)
   │
   ▼
generate (ChatGroq) ──[413 / prompt too large, first attempt]──▶ shrink_and_retry ──┐
   │                                                                                 │
   ▼                                                                                 │
  END ◀──────────────────────────────────────────────────────────────────────────────┘
```

### Files

- `app/main.py` — FastAPI routes (`/health`, `/ingest`, `/ask`, `/workspace-prompt`).
- `app/graph.py` — LangGraph `StateGraph`, `tiktoken` prompt budgeting, and `stream_rag_ask` SSE generator.
- `app/rag_store.py` — `HuggingFaceEmbeddings` (`sentence-transformers/all-MiniLM-L6-v2`), persistent `Chroma` store, `RecursiveCharacterTextSplitter`, and `pypdf` / `docx2txt` loaders.
- `app/workspace_prompt.py` — Generates structured workspace persona prompts with `ChatGroq.with_structured_output`.
- `app/config.py` — `pydantic-settings` config, `GLOBAL_SYSTEM_PROMPT`, and `MODEL_LIMITS`.

## Run in Terminal (Local)

### 1. Environment

```bash
cd ai-service
cp .env.example .env   # skip if .env already exists; set GROQ_API_KEY
```

### 2. Install Dependencies (Python 3.12)

Skip this if `.venv` is already set up.

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

### 3. Start the Server

```bash
.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4. Quick Check

```bash
curl http://127.0.0.1:8000/health
```

> Make sure `Server/.env` has `AI_SERVICE_URL=http://localhost:8000`.

## Run with Docker Compose

From the repo root (requires `.env.ai` and `.env.server`):

```bash
docker compose -f docker-compose.prod.yml up --build
```
