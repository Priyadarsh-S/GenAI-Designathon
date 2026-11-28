import json

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.redis import event_bus
from app.models.user import User
from app.services.session_workflow import load_session_full
from app.services.token_optimizer.meter import build_token_meter

router = APIRouter(tags=["Live Token Meter Telemetry"])


@router.websocket("/ws/sessions/{session_id}/telemetry")
async def session_telemetry_ws(
    websocket: WebSocket,
    session_id: str,
    db: AsyncSession = Depends(get_db),
) -> None:
    await websocket.accept()
    try:
        session = await load_session_full(db, session_id)
        initial = build_token_meter(session)
        await websocket.send_json({"event": "token_meter_snapshot", "data": initial.model_dump()})

        async for msg in event_bus.subscribe(f"session:{session_id}"):
            await websocket.send_json(msg)
    except WebSocketDisconnect:
        return


@router.get("/sessions/{session_id}/telemetry/stream")
async def session_telemetry_sse(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> StreamingResponse:
    session = await load_session_full(db, session_id)
    initial = build_token_meter(session)

    async def _event_gen():
        yield f"data: {json.dumps({'event': 'token_meter_snapshot', 'data': initial.model_dump()})}\n\n"
        async for msg in event_bus.subscribe(f"session:{session_id}"):
            yield f"data: {json.dumps(msg)}\n\n"

    return StreamingResponse(_event_gen(), media_type="text/event-stream")
