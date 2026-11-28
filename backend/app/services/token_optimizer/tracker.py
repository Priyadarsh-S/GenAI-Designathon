from app.core.config import get_settings
from app.core.exceptions import BudgetExceededError
from app.models.session import AssessmentSession
from app.models.token_usage_log import TokenUsageLog
from app.services.ai.gateway import estimate_cost_usd


def compute_warning_level(tokens_used: int, token_budget: int) -> tuple[str, float, str | None]:
    settings = get_settings()
    budget = max(1, token_budget)
    pct = round((tokens_used / budget) * 100, 2)

    if tokens_used >= budget:
        return (
            "exceeded",
            pct,
            f"Token budget exhausted ({tokens_used}/{budget}). Submit or review your current solution.",
        )
    if pct >= settings.token_critical_threshold_pct:
        return (
            "critical",
            pct,
            f"Critical token usage ({pct}%). Keep follow-up prompts ultra-concise and focus on failing tests.",
        )
    if pct >= settings.token_warning_threshold_pct:
        return (
            "warning",
            pct,
            f"High token usage ({pct}%). Avoid repeating code or problem text in prompts.",
        )
    return "normal", pct, None


def ensure_budget_available(session: AssessmentSession) -> None:
    if session.tokens_used >= session.token_budget:
        raise BudgetExceededError(
            "Session token budget exceeded",
            details={"tokens_used": session.tokens_used, "token_budget": session.token_budget},
        )


def record_token_usage(
    *,
    session: AssessmentSession,
    revision_id: str | None,
    provider: str,
    model: str,
    raw_prompt_tokens: int,
    optimized_prompt_tokens: int,
    completion_tokens: int,
    tokens_saved: int,
) -> TokenUsageLog:
    total_tokens = optimized_prompt_tokens + completion_tokens
    session.tokens_used += total_tokens
    session.tokens_saved += tokens_saved

    cost_usd = estimate_cost_usd(model, optimized_prompt_tokens, completion_tokens)
    warning_level, budget_pct, _ = compute_warning_level(session.tokens_used, session.token_budget)

    return TokenUsageLog(
        session_id=session.id,
        revision_id=revision_id,
        provider=provider,
        model=model,
        raw_prompt_tokens=raw_prompt_tokens,
        optimized_prompt_tokens=optimized_prompt_tokens,
        completion_tokens=completion_tokens,
        total_tokens=total_tokens,
        tokens_saved=tokens_saved,
        estimated_cost_usd=cost_usd,
        cumulative_tokens=session.tokens_used,
        budget_pct=budget_pct,
        warning_level=warning_level,
    )
