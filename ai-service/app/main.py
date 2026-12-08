import json
import secrets
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.config import settings
from app.graph import compute_confidence, rag_graph, stream_rag_ask
from app.rag_store import get_embeddings, ingest_document
from app.qdrant_store import (
    QdrantConfigurationError,
    QdrantUnavailableError,
    check_qdrant_ready,
    close_qdrant_client,
    delete_document_vectors,
    initialize_qdrant,
    VECTOR_DIMENSION,
)
from app.workspace_prompt import generate_workspace_prompt


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if not settings.ai_service_token:
        raise RuntimeError("AI_SERVICE_TOKEN must be configured")
    if not settings.groq_api_key:
        raise RuntimeError("GROQ_API_KEY must be configured")
    initialize_qdrant()
    probe_vector = get_embeddings().embed_query("Collix embedding dimension check")
    if len(probe_vector) != VECTOR_DIMENSION:
        raise RuntimeError(
            f"Embedding model returned {len(probe_vector)} dimensions; expected {VECTOR_DIMENSION}"
        )
    try:
        yield
    finally:
        close_qdrant_client()


app = FastAPI(title="Collix AI RAG Service", version="1.0.0", lifespan=lifespan)


def require_backend_token(x_ai_service_token: str | None = Header(default=None)):
    expected = settings.ai_service_token
    if not expected:
        raise HTTPException(status_code=503, detail="AI service authentication is not configured")
    if not x_ai_service_token or not secrets.compare_digest(x_ai_service_token, expected):
        raise HTTPException(status_code=401, detail="Unauthorized AI service request")


class IngestRequest(BaseModel):
    documentId: str
    groupId: str
    filename: str
    mimeType: str = ""
    storageUrl: str | None = None
    contentBase64: str | None = None


class AskRequest(BaseModel):
    groupId: str
    question: str
    groupName: str = ""
    workspacePrompt: str = ""
    recentMessages: list[dict[str, Any]] = Field(default_factory=list)
    stream: bool = False
    options: dict[str, Any] = Field(default_factory=dict)


class WorkspacePromptRequest(BaseModel):
    aiConfiguration: dict[str, Any] = Field(default_factory=dict)


class DeleteDocumentRequest(BaseModel):
    documentId: str
    groupId: str


@app.get("/health")
def health():
    return {"status": "ok", "model": settings.groq_model}


@app.get("/ready")
def ready():
    if not settings.groq_api_key:
        raise HTTPException(status_code=503, detail="GROQ_API_KEY is not configured")
    if not check_qdrant_ready():
        raise HTTPException(status_code=503, detail="Qdrant is not ready")
    return {"status": "ready", "vectorStore": "qdrant"}


@app.post("/ingest")
async def ingest(req: IngestRequest, _auth: None = Depends(require_backend_token)):
    try:
        return await ingest_document(
            document_id=req.documentId,
            group_id=req.groupId,
            filename=req.filename,
            mime_type=req.mimeType,
            storage_url=req.storageUrl,
            content_base64=req.contentBase64,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except QdrantConfigurationError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except QdrantUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {exc}") from exc


@app.post("/ask")
async def ask(req: AskRequest, _auth: None = Depends(require_backend_token)):
    if not req.question.strip():
        raise HTTPException(status_code=400, detail="question is required")

    opts = req.options or {}
    initial_state = {
        "group_id": req.groupId,
        "question": req.question.strip(),
        "group_name": req.groupName,
        "workspace_prompt": req.workspacePrompt,
        "recent_messages": req.recentMessages,
        "model": opts.get("model") or settings.groq_model,
        "temperature": opts.get("temperature", settings.ai_temperature),
        "max_tokens": opts.get("maxTokens", settings.ai_max_tokens),
        "similarity_threshold": opts.get("similarityThreshold", settings.ai_similarity_threshold),
        "candidate_limit": opts.get("candidateLimit", settings.ai_candidate_limit),
        "context_chunk_limit": opts.get("contextChunkLimit", settings.ai_context_chunk_limit),
    }

    if req.stream:
        async def event_stream():
            try:
                async for item in stream_rag_ask(initial_state):
                    yield f"event: {item['event']}\ndata: {json.dumps(item['data'])}\n\n"
            except Exception as exc:
                yield f"event: error\ndata: {json.dumps({'message': str(exc)})}\n\n"

        return StreamingResponse(event_stream(), media_type="text/event-stream")

    try:
        result = await rag_graph.ainvoke(initial_state)
    except QdrantConfigurationError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except QdrantUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    citations = result.get("citations", [])
    confidence = compute_confidence(citations, result.get("passing_count", 0))
    return {
        "answer": result.get("answer", ""),
        "confidence": confidence,
        "sources": citations,
        "model": initial_state["model"],
        "provider": "groq",
        "promptVersion": settings.prompt_version,
        "contextTrimmed": bool(result.get("was_trimmed")),
        "retryAttempts": result.get("retry_attempts", 0),
        "usage": result.get("usage", {}),
    }


@app.post("/workspace-prompt")
async def workspace_prompt(req: WorkspacePromptRequest, _auth: None = Depends(require_backend_token)):
    return await generate_workspace_prompt(req.aiConfiguration)


@app.post("/delete-document")
async def delete_document(req: DeleteDocumentRequest, _auth: None = Depends(require_backend_token)):
    try:
        deleted_count = delete_document_vectors(
            group_id=req.groupId,
            document_id=req.documentId,
        )
        return {"documentId": req.documentId, "deletedCount": deleted_count}
    except QdrantConfigurationError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except QdrantUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
