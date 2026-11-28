from app.core.redis import event_bus
from app.models.revision import PromptRevision
from app.models.session import AssessmentSession
from app.models.token_usage_log import TokenUsageLog
from app.schemas.token_meter import TokenMeterOut, TokenTrendPoint
from app.services.token_optimizer.tracker import compute_warning_level


def build_token_meter(
    session: AssessmentSession,
    revisions: list[PromptRevision] | None = None,
    logs: list[TokenUsageLog] | None = None,
) -> TokenMeterOut:
    warning_level, usage_pct, warning_message = compute_warning_level(
        session.tokens_used, session.token_budget
    )
    remaining = max(0, session.token_budget - session.tokens_used)

    revs = revisions if revisions is not None else list(session.revisions or [])
    usage_logs = logs if logs is not None else list(session.token_logs or [])

    trend: list[TokenTrendPoint] = []
    running = 0
    for rev in revs:
        running += rev.prompt_tokens + rev.completion_tokens
        trend.append(
            TokenTrendPoint(
                revision_number=rev.revision_number,
                prompt_tokens=rev.prompt_tokens,
                completion_tokens=rev.completion_tokens,
                tokens_saved=rev.saved_tokens,
                cumulative_tokens=running,
            )
        )

    latest_hints = revs[-1].efficiency_hints if revs else [
        "Start with a focused prompt specifying function signature, edge cases, and complexity."
    ]
    total_cost = round(sum(log.estimated_cost_usd for log in usage_logs), 6)

    return TokenMeterOut(
        session_id=session.id,
        token_budget=session.token_budget,
        tokens_used=session.tokens_used,
        tokens_remaining=remaining,
        tokens_saved=session.tokens_saved,
        usage_pct=usage_pct,
        warning_level=warning_level,
        warning_message=warning_message,
        estimated_cost_usd=total_cost,
        actionable_hints=list(latest_hints),
        trend=trend,
    )


async def publish_token_meter_update(meter: TokenMeterOut) -> None:
    await event_bus.publish(
        f"session:{meter.session_id}",
        {"event": "token_meter_update", "data": meter.model_dump()},
    )
