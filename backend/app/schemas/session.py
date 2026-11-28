from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.schemas.common import ORMBase
from app.schemas.token_meter import TokenMeterOut


class SessionStartRequest(BaseModel):
    challenge_id: str
    language: str = "python"


class AutosaveRequest(BaseModel):
    current_code: str
    autosave_notes: str = ""


class RevisionOut(ORMBase):
    id: str
    revision_number: int
    phase: str
    prompt_text: str
    ai_response_text: str
    generated_code: str
    code_snapshot: str
    ai_provider: str
    ai_model: str
    context_strategy: str
    prompt_tokens: int
    completion_tokens: int
    saved_tokens: int
    efficiency_hints: list[str]
    created_at: datetime


class SessionOut(ORMBase):
    id: str
    challenge_id: str
    candidate_id: str
    language: str
    phase: str
    status: str
    started_at: datetime
    expires_at: datetime
    submitted_at: datetime | None
    last_autosave_at: datetime | None
    current_code: str
    autosave_notes: str
    conversation_summary: str
    injected_bug_id: str | None
    bug_injected_at: datetime | None
    tokens_used: int
    tokens_saved: int
    token_budget: int
    is_synthetic: bool


class SessionDetailOut(SessionOut):
    remaining_seconds: int
    token_meter: TokenMeterOut
    revisions: list[RevisionOut] = Field(default_factory=list)
    bug_description: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
