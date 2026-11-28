from pydantic import BaseModel


class CandidateCostComparisonItem(BaseModel):
    session_id: str
    candidate_name: str
    candidate_email: str
    challenge_title: str
    total_score: float
    prompt_quality_score: float
    prompt_improvement_score: float
    test_cases_score: float
    debug_test_cases_score: float
    total_tokens_used: int
    tokens_saved: int
    estimated_cost_usd: float
    efficiency_ratio: float
    is_synthetic: bool


class CostAnalyticsSummary(BaseModel):
    total_sessions_scored: int
    average_score: float
    average_tokens_used: float
    average_tokens_saved: float
    total_estimated_cost_usd: float
    candidates: list[CandidateCostComparisonItem]
