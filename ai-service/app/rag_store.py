import base64
import hashlib
import io
import os
import tempfile
from functools import lru_cache

import docx2txt
import httpx
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pypdf import PdfReader

from app.config import settings


@lru_cache(maxsize=1)
def get_embeddings() -> HuggingFaceEmbeddings:
    return HuggingFaceEmbeddings(
        model_name=settings.embedding_model,
        encode_kwargs={"normalize_embeddings": True},
    )


@lru_cache(maxsize=1)
def get_vector_store() -> Chroma:
    return Chroma(
        collection_name="collix_rag",
        embedding_function=get_embeddings(),
        persist_directory=settings.chroma_dir,
        collection_metadata={"hnsw:space": "cosine"},
    )


async def _fetch_bytes(storage_url: str | None, content_base64: str | None) -> bytes:
    if content_base64:
        return base64.b64decode(content_base64)
    if not storage_url:
        raise ValueError("Either storageUrl or contentBase64 is required")
    if storage_url.startswith("data:"):
        _, b64 = storage_url.split(",", 1)
        return base64.b64decode(b64)
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(storage_url)
        resp.raise_for_status()
        return resp.content


def _extract_pages(raw_bytes: bytes, filename: str, mime_type: str) -> list[tuple[str, int | None]]:
    lower_name = (filename or "").lower()
    lower_mime = (mime_type or "").lower()

    if "pdf" in lower_mime or lower_name.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(raw_bytes))
        pages = []
        for idx, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append((text, idx))
        return pages

    if "word" in lower_mime or "officedocument" in lower_mime or lower_name.endswith((".docx", ".doc")):
        with tempfile.NamedTemporaryFile(suffix=".docx", delete=False) as tmp:
            tmp.write(raw_bytes)
            tmp_path = tmp.name
        try:
            text = (docx2txt.process(tmp_path) or "").strip()
        finally:
            os.unlink(tmp_path)
        return [(text, None)] if text else []

    text = raw_bytes.decode("utf-8", errors="replace").strip()
    return [(text, None)] if text else []


async def ingest_document(
    *,
    document_id: str,
    group_id: str,
    filename: str,
    mime_type: str = "",
    storage_url: str | None = None,
    content_base64: str | None = None,
) -> dict:
    raw_bytes = await _fetch_bytes(storage_url, content_base64)
    pages = _extract_pages(raw_bytes, filename, mime_type)
    if not pages:
        raise ValueError("Document parser returned no text content")

    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=150)
    docs: list[Document] = []
    ids: list[str] = []
    chunk_idx = 0

    for page_text, page_num in pages:
        for chunk in splitter.split_text(page_text):
            if not chunk.strip():
                continue
            vec_id = hashlib.sha1(f"{group_id}:{document_id}:{chunk_idx}".encode()).hexdigest()
            meta = {
                "groupId": str(group_id),
                "documentId": str(document_id),
                "sourceId": str(document_id),
                "sourceType": "document",
                "filename": filename,
                "mimeType": mime_type,
                "chunkIndex": chunk_idx,
            }
            if page_num is not None:
                meta["page"] = page_num
            docs.append(Document(page_content=chunk, metadata=meta))
            ids.append(vec_id)
            chunk_idx += 1

    if not docs:
        raise ValueError("No non-empty chunks produced from document")

    store = get_vector_store()
    # Replace any prior vectors for this document idempotently.
    store.delete(where={"documentId": str(document_id)})
    store.add_documents(documents=docs, ids=ids)

    return {
        "documentId": str(document_id),
        "chunkCount": len(docs),
        "vectorIds": ids,
        "embeddingVersion": settings.embedding_model,
    }
