from fastapi import APIRouter

from app.api.v1 import (
    admin_challenges,
    ai_chat,
    auth,
    evaluator,
    executions,
    exports,
    integrity,
    sessions,
    ws_telemetry,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(admin_challenges.router)
api_router.include_router(sessions.router)
api_router.include_router(ai_chat.router)
api_router.include_router(executions.router)
api_router.include_router(integrity.router)
api_router.include_router(evaluator.router)
api_router.include_router(exports.router)
api_router.include_router(ws_telemetry.router)
