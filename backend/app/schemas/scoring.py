from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.schemas.common import ORMBase


class CriterionExplanation(BaseModel):
    category: str
    score: float
    max_score: float
    rationale: str
    evidence: list[str] = Field(default_factory=list)


class ScorecardOut(ORMBase):
    id: str
    session_id: str
    candidate_name: str | None = None
    candidate_email: str | None = None
    challenge_title: str | None = None
    prompt_quality_score: float
    prompt_improvement_score: float
    test_cases_score: float
    debug_test_cases_score: float
    total_score: float
    total_tokens_used: int
    tokens_saved: int
    estimated_cost_usd: float
    efficiency_ratio: float
    explanation: dict[str, Any]
    evaluator_notes: str
    evaluator_override_score: float | None
    reviewed_by: str | None
    created_at: datetime
    updated_at: datetime


class EvaluatorReviewRequest(BaseModel):
    evaluator_notes: str = ""
    evaluator_override_score: float | None = Field(default=None, ge=0, le=100)
