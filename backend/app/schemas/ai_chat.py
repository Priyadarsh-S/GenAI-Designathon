from pydantic import BaseModel, Field

from app.schemas.token_meter import TokenMeterOut


class PromptRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=12000)
    current_code: str | None = None
    provider: str | None = None
    include_last_error: str | None = None


class PromptResponse(BaseModel):
    revision_id: str
    revision_number: int
    phase: str
    ai_response: str
    generated_code: str
    provider: str
    model: str
    context_strategy: str
    raw_prompt_tokens: int
    optimized_prompt_tokens: int
    completion_tokens: int
    tokens_saved: int
    efficiency_hints: list[str]
    compression_suggestion: str | None = None
    token_meter: TokenMeterOut
