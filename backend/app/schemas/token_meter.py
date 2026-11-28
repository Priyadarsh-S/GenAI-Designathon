from pydantic import BaseModel


class TokenTrendPoint(BaseModel):
    revision_number: int
    prompt_tokens: int
    completion_tokens: int
    tokens_saved: int
    cumulative_tokens: int


class TokenMeterOut(BaseModel):
    session_id: str
    token_budget: int
    tokens_used: int
    tokens_remaining: int
    tokens_saved: int
    usage_pct: float
    warning_level: str  # normal | warning | critical | exceeded
    warning_message: str | None = None
    estimated_cost_usd: float
    actionable_hints: list[str]
    trend: list[TokenTrendPoint]
