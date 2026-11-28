from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.api.v1.sessions import _check_session_owner
from app.core.database import get_db
from app.models.user import User
from app.schemas.ai_chat import PromptRequest, PromptResponse
from app.schemas.token_meter import TokenMeterOut
from app.services.session_workflow import load_session_full, process_ai_prompt
from app.services.token_optimizer.meter import build_token_meter

router = APIRouter(prefix="/sessions", tags=["AI Assistant & Token Meter"])


@router.post("/{session_id}/prompt", response_model=PromptResponse)
async def send_prompt_to_ai(
    session_id: str,
    payload: PromptRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PromptResponse:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)

    result = await process_ai_prompt(
        db,
        session_id=session_id,
        prompt_text=payload.prompt,
        current_code=payload.current_code,
        provider=payload.provider,
        include_last_error=payload.include_last_error,
    )
    return PromptResponse(**result)


@router.get("/{session_id}/token-meter", response_model=TokenMeterOut)
async def get_live_token_meter(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> TokenMeterOut:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)
    return build_token_meter(session)
