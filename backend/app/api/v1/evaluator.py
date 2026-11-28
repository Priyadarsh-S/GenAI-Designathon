from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import require_roles
from app.core.database import get_db
from app.core.exceptions import NotFoundError
from app.models.scorecard import Scorecard
from app.models.session import AssessmentSession
from app.models.user import User
from app.schemas.analytics import CostAnalyticsSummary
from app.schemas.scoring import EvaluatorReviewRequest, ScorecardOut
from app.services.analytics_service import get_cost_analytics_summary

router = APIRouter(prefix="/evaluator", tags=["Evaluator & Analytics"])


def _enrich_scorecard(card: Scorecard) -> ScorecardOut:
    sess = card.session
    out = ScorecardOut.model_validate(card)
    if sess:
        out.candidate_name = sess.candidate.full_name if sess.candidate else None
        out.candidate_email = sess.candidate.email if sess.candidate else None
        out.challenge_title = sess.challenge.title if sess.challenge else None
    return out


@router.get("/scorecards", response_model=list[ScorecardOut])
async def list_all_scorecards(
    db: AsyncSession = Depends(get_db),
    _reviewer: User = Depends(require_roles("admin", "evaluator")),
) -> list[ScorecardOut]:
    stmt = (
        select(Scorecard)
        .options(
            selectinload(Scorecard.session).selectinload(AssessmentSession.candidate),
            selectinload(Scorecard.session).selectinload(AssessmentSession.challenge),
        )
        .order_by(Scorecard.total_score.desc())
    )
    res = await db.execute(stmt)
    return [_enrich_scorecard(c) for c in res.scalars().all()]


@router.get("/scorecards/{session_id}", response_model=ScorecardOut)
async def get_scorecard_by_session(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    _reviewer: User = Depends(require_roles("admin", "evaluator")),
) -> ScorecardOut:
    stmt = (
        select(Scorecard)
        .where(Scorecard.session_id == session_id)
        .options(
            selectinload(Scorecard.session).selectinload(AssessmentSession.candidate),
            selectinload(Scorecard.session).selectinload(AssessmentSession.challenge),
        )
    )
    res = await db.execute(stmt)
    card = res.scalar_one_or_none()
    if card is None:
        raise NotFoundError(f"Scorecard for session '{session_id}' not found")
    return _enrich_scorecard(card)


@router.patch("/scorecards/{session_id}/review", response_model=ScorecardOut)
async def review_and_override_scorecard(
    session_id: str,
    payload: EvaluatorReviewRequest,
    db: AsyncSession = Depends(get_db),
    reviewer: User = Depends(require_roles("admin", "evaluator")),
) -> ScorecardOut:
    stmt = (
        select(Scorecard)
        .where(Scorecard.session_id == session_id)
        .options(
            selectinload(Scorecard.session).selectinload(AssessmentSession.candidate),
            selectinload(Scorecard.session).selectinload(AssessmentSession.challenge),
        )
    )
    res = await db.execute(stmt)
    card = res.scalar_one_or_none()
    if card is None:
        raise NotFoundError(f"Scorecard for session '{session_id}' not found")

    card.evaluator_notes = payload.evaluator_notes
    card.evaluator_override_score = payload.evaluator_override_score
    card.reviewed_by = reviewer.email
    await db.commit()
    await db.refresh(card)
    return _enrich_scorecard(card)


@router.get("/analytics", response_model=CostAnalyticsSummary)
async def get_cost_efficiency_analytics(
    db: AsyncSession = Depends(get_db),
    _reviewer: User = Depends(require_roles("admin", "evaluator")),
) -> CostAnalyticsSummary:
    return await get_cost_analytics_summary(db)
