from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.exceptions import ForbiddenError
from app.models.session import AssessmentSession
from app.models.user import User
from app.schemas.challenge import ChallengeOut
from app.schemas.scoring import ScorecardOut
from app.schemas.session import AutosaveRequest, RevisionOut, SessionDetailOut, SessionStartRequest
from app.services.autosave_service import autosave_session_state
from app.services.challenge_service import list_challenges
from app.services.session_workflow import (
    finalize_and_score_session,
    load_session_full,
    start_session,
    trigger_manual_bug_injection,
)
from app.services.token_optimizer.meter import build_token_meter

router = APIRouter(prefix="/sessions", tags=["Candidate Sessions"])


def _check_session_owner(session: AssessmentSession, user: User) -> None:
    if user.role in {"admin", "evaluator"}:
        return
    if session.candidate_id != user.id:
        raise ForbiddenError("You do not have access to this assessment session")


def _to_session_detail(session: AssessmentSession) -> SessionDetailOut:
    now = datetime.now(UTC)
    exp = session.expires_at.replace(tzinfo=UTC) if session.expires_at.tzinfo is None else session.expires_at
    remaining = max(0, int((exp - now).total_seconds()))
    bug_desc = None
    if session.injected_bug_id and session.challenge:
        bug = next((b for b in session.challenge.bug_templates if b.id == session.injected_bug_id), None)
        if bug:
            bug_desc = f"{bug.title}: {bug.description}"

    return SessionDetailOut(
        id=session.id,
        challenge_id=session.challenge_id,
        candidate_id=session.candidate_id,
        language=session.language,
        phase=session.phase,
        status=session.status,
        started_at=session.started_at,
        expires_at=session.expires_at,
        submitted_at=session.submitted_at,
        last_autosave_at=session.last_autosave_at,
        current_code=session.current_code,
        autosave_notes=session.autosave_notes,
        conversation_summary=session.conversation_summary,
        injected_bug_id=session.injected_bug_id,
        bug_injected_at=session.bug_injected_at,
        tokens_used=session.tokens_used,
        tokens_saved=session.tokens_saved,
        token_budget=session.token_budget,
        is_synthetic=session.is_synthetic,
        remaining_seconds=remaining,
        token_meter=build_token_meter(session),
        revisions=[RevisionOut.model_validate(r) for r in session.revisions],
        bug_description=bug_desc,
        metadata={"challenge_title": session.challenge.title if session.challenge else ""},
    )


@router.get("/challenges", response_model=list[ChallengeOut])
async def list_available_challenges(
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[ChallengeOut]:
    challenges = await list_challenges(db, include_unpublished=False)
    result = []
    for c in challenges:
        out = ChallengeOut.model_validate(c)
        # Hide hidden test cases from candidates
        out.test_cases = [tc for tc in out.test_cases if tc.visibility == "public"]
        result.append(out)
    return result


@router.post("/start", response_model=SessionDetailOut, status_code=201)
async def begin_assessment_session(
    payload: SessionStartRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SessionDetailOut:
    session = await start_session(
        db, challenge_id=payload.challenge_id, candidate_id=user.id, language=payload.language
    )
    return _to_session_detail(session)


@router.get("/{session_id}", response_model=SessionDetailOut)
async def get_session_workspace(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SessionDetailOut:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)
    return _to_session_detail(session)


@router.post("/{session_id}/autosave", response_model=SessionDetailOut)
async def autosave_workspace(
    session_id: str,
    payload: AutosaveRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SessionDetailOut:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)
    updated = await autosave_session_state(
        db,
        session_id=session_id,
        current_code=payload.current_code,
        autosave_notes=payload.autosave_notes,
    )
    return _to_session_detail(updated)


@router.post("/{session_id}/inject-bug", response_model=SessionDetailOut)
async def inject_bug_now(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SessionDetailOut:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)
    updated = await trigger_manual_bug_injection(db, session_id)
    return _to_session_detail(updated)


@router.post("/{session_id}/submit", response_model=ScorecardOut)
async def submit_and_score(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ScorecardOut:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)
    card = await finalize_and_score_session(db, session_id)
    return ScorecardOut.model_validate(card)
