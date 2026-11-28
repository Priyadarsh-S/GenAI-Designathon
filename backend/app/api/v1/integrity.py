from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_roles
from app.api.v1.sessions import _check_session_owner
from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ORMBase
from app.services.integrity_service import list_integrity_events, log_integrity_event
from app.services.session_workflow import load_session_full

router = APIRouter(prefix="/sessions", tags=["Integrity & Proctoring Logs"])


class IntegrityEventCreate(BaseModel):
    event_type: str = Field(..., examples=["tab_switch", "paste_detected", "focus_lost"])
    severity: Literal["info", "warning", "flag"] = "info"
    metadata: dict[str, Any] = Field(default_factory=dict)


class IntegrityEventOut(ORMBase):
    id: str
    session_id: str
    event_type: str
    severity: str
    metadata_json: dict[str, Any]
    created_at: datetime


@router.post("/{session_id}/integrity", response_model=IntegrityEventOut, status_code=201)
async def record_integrity_event(
    session_id: str,
    payload: IntegrityEventCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> IntegrityEventOut:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)
    entry = await log_integrity_event(
        db,
        session_id=session_id,
        event_type=payload.event_type,
        severity=payload.severity,
        metadata_json=payload.metadata,
    )
    return IntegrityEventOut.model_validate(entry)


@router.get("/{session_id}/integrity", response_model=list[IntegrityEventOut])
async def get_integrity_audit_trail(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    _reviewer: User = Depends(require_roles("admin", "evaluator")),
) -> list[IntegrityEventOut]:
    events = await list_integrity_events(db, session_id)
    return [IntegrityEventOut.model_validate(e) for e in events]
