from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.api.v1.sessions import _check_session_owner
from app.core.database import get_db
from app.models.user import User
from app.schemas.execution import ExecutionRequest, ExecutionRunOut
from app.services.session_workflow import execute_session_tests, load_session_full

router = APIRouter(prefix="/sessions", tags=["Code Execution & Bug Debugging"])


@router.post("/{session_id}/execute", response_model=ExecutionRunOut)
async def run_code_tests(
    session_id: str,
    payload: ExecutionRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ExecutionRunOut:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)

    res = await execute_session_tests(
        db,
        session_id=session_id,
        code=payload.code,
        run_type=payload.run_type,
        auto_inject_bug_on_pass=payload.auto_inject_bug_on_pass,
    )
    return ExecutionRunOut(**res)


@router.get("/{session_id}/executions", response_model=list[ExecutionRunOut])
async def list_session_executions(
    session_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[ExecutionRunOut]:
    session = await load_session_full(db, session_id)
    _check_session_owner(session, user)
    return [ExecutionRunOut.model_validate(r) for r in session.execution_runs]
