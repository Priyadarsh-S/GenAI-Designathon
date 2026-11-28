from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.session import AssessmentSession
from app.services.session_workflow import check_session_active, load_session_full


async def autosave_session_state(
    db: AsyncSession,
    *,
    session_id: str,
    current_code: str,
    autosave_notes: str = "",
) -> AssessmentSession:
    session = await load_session_full(db, session_id)
    check_session_active(session)
    session.current_code = current_code
    session.autosave_notes = autosave_notes
    session.last_autosave_at = datetime.now(UTC)
    await db.commit()
    await db.refresh(session)
    return session
