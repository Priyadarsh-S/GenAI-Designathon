from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.integrity_log import IntegrityLog


async def log_integrity_event(
    db: AsyncSession,
    *,
    session_id: str,
    event_type: str,
    severity: str = "info",
    metadata_json: dict | None = None,
) -> IntegrityLog:
    entry = IntegrityLog(
        session_id=session_id,
        event_type=event_type,
        severity=severity,
        metadata_json=metadata_json or {},
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry


async def list_integrity_events(db: AsyncSession, session_id: str) -> list[IntegrityLog]:
    stmt = (
        select(IntegrityLog)
        .where(IntegrityLog.session_id == session_id)
        .order_by(IntegrityLog.created_at.asc())
    )
    res = await db.execute(stmt)
    return list(res.scalars().all())
