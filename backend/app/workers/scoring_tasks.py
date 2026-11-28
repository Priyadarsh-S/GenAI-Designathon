import asyncio

from app.core.database import AsyncSessionLocal
from app.services.session_workflow import finalize_and_score_session
from app.workers.celery_app import celery_app


async def score_session_async(session_id: str) -> str:
    async with AsyncSessionLocal() as db:
        card = await finalize_and_score_session(db, session_id)
        return card.id


if celery_app is not None:

    @celery_app.task(bind=True, max_retries=2)
    def score_session_task(self, session_id: str) -> str:
        return asyncio.run(score_session_async(session_id))
