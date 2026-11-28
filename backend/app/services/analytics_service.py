from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.scorecard import Scorecard
from app.models.session import AssessmentSession
from app.schemas.analytics import CandidateCostComparisonItem, CostAnalyticsSummary


async def get_cost_analytics_summary(db: AsyncSession) -> CostAnalyticsSummary:
    stmt = (
        select(Scorecard)
        .options(
            selectinload(Scorecard.session).selectinload(AssessmentSession.candidate),
            selectinload(Scorecard.session).selectinload(AssessmentSession.challenge),
        )
        .order_by(Scorecard.total_score.desc())
    )
    res = await db.execute(stmt)
    cards = list(res.scalars().all())

    items: list[CandidateCostComparisonItem] = []
    for card in cards:
        sess = card.session
        items.append(
            CandidateCostComparisonItem(
                session_id=card.session_id,
                candidate_name=sess.candidate.full_name if sess and sess.candidate else "Candidate",
                candidate_email=sess.candidate.email if sess and sess.candidate else "",
                challenge_title=sess.challenge.title if sess and sess.challenge else "",
                total_score=card.evaluator_override_score
                if card.evaluator_override_score is not None
                else card.total_score,
                prompt_quality_score=card.prompt_quality_score,
                prompt_improvement_score=card.prompt_improvement_score,
                test_cases_score=card.test_cases_score,
                debug_test_cases_score=card.debug_test_cases_score,
                total_tokens_used=card.total_tokens_used,
                tokens_saved=card.tokens_saved,
                estimated_cost_usd=card.estimated_cost_usd,
                efficiency_ratio=card.efficiency_ratio,
                is_synthetic=sess.is_synthetic if sess else False,
            )
        )

    n = len(items)
    return CostAnalyticsSummary(
        total_sessions_scored=n,
        average_score=round(sum(i.total_score for i in items) / n, 2) if n else 0.0,
        average_tokens_used=round(sum(i.total_tokens_used for i in items) / n, 2) if n else 0.0,
        average_tokens_saved=round(sum(i.tokens_saved for i in items) / n, 2) if n else 0.0,
        total_estimated_cost_usd=round(sum(i.estimated_cost_usd for i in items), 6),
        candidates=items,
    )
