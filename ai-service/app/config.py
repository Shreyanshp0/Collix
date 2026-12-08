from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    qdrant_url: str = ""
    qdrant_api_key: str = ""
    qdrant_collection: str = "collix_vectors"
    ai_service_token: str = ""
    groq_api_key: str = ""
    groq_model: str = "llama-3.1-8b-instant"
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    ai_temperature: float = 0.2
    ai_max_tokens: int = 1024
    ai_top_p: float = 1.0
    ai_similarity_threshold: float = 0.5
    ai_candidate_limit: int = 10
    ai_context_chunk_limit: int = 4
    prompt_version: str = "v1.0"


settings = Settings()

GLOBAL_SYSTEM_PROMPT = """You are Collix AI, workspace assistant in Collix.
Directives:
1. Tone: Professional, helpful, concise.
2. Formatting: Use Markdown (headings, lists, code blocks, tables).
3. Grounding: Never fabricate facts or citations. Prioritize provided document context.
4. Transparency: Clearly distinguish document facts from general domain knowledge. If document context is missing or partial, state so directly before providing general advice.
5. Safety: Maintain strict data privacy and safety rules."""

MODEL_LIMITS = {
    "llama-3.1-8b-instant": {"context_window": 8192, "reserve_output": 1024, "max_prompt_tokens": 7168},
    "llama-3.3-70b-versatile": {"context_window": 32768, "reserve_output": 2048, "max_prompt_tokens": 30720},
    "llama3-8b-8192": {"context_window": 8192, "reserve_output": 1024, "max_prompt_tokens": 7168},
    "llama3-70b-8192": {"context_window": 8192, "reserve_output": 1024, "max_prompt_tokens": 7168},
    "mixtral-8x7b-32768": {"context_window": 32768, "reserve_output": 2048, "max_prompt_tokens": 30720},
    "default": {"context_window": 8192, "reserve_output": 1024, "max_prompt_tokens": 7168},
}


def get_model_limits(model_name: str | None = None) -> dict[str, int]:
    key = (model_name or settings.groq_model).lower()
    return MODEL_LIMITS.get(key) or MODEL_LIMITS.get(settings.groq_model.lower()) or MODEL_LIMITS["default"]
