import json
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.config import settings
from app.graph import compute_confidence, rag_graph, stream_rag_ask
from app.rag_store import ingest_document
from app.workspace_prompt import generate_workspace_prompt

app = FastAPI(title="Collix AI RAG Service", version="1.0.0")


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


@app.get("/health")
def health():
    return {"status": "ok", "model": settings.groq_model}


@app.post("/ingest")
async def ingest(req: IngestRequest):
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
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {exc}") from exc


@app.post("/ask")
async def ask(req: AskRequest):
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

    result = await rag_graph.ainvoke(initial_state)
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
async def workspace_prompt(req: WorkspacePromptRequest):
    return await generate_workspace_prompt(req.aiConfiguration)
