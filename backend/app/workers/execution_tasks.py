import asyncio
import logging

from app.core.database import AsyncSessionLocal
from app.services.session_workflow import execute_session_tests
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


async def run_execution_async(
    *,
    session_id: str,
    code: str | None = None,
    run_type: str = "public",
    auto_inject_bug_on_pass: bool = True,
) -> dict:
    async with AsyncSessionLocal() as db:
        return await execute_session_tests(
            db,
            session_id=session_id,
            code=code,
            run_type=run_type,
            auto_inject_bug_on_pass=auto_inject_bug_on_pass,
        )


if celery_app is not None:

    @celery_app.task(bind=True, max_retries=2, default_retry_delay=2)
    def execute_tests_task(
        self,
        session_id: str,
        code: str | None = None,
        run_type: str = "public",
        auto_inject_bug_on_pass: bool = True,
    ) -> dict:
        try:
            return asyncio.run(
                run_execution_async(
                    session_id=session_id,
                    code=code,
                    run_type=run_type,
                    auto_inject_bug_on_pass=auto_inject_bug_on_pass,
                )
            )
        except Exception as exc:
            logger.exception("Execution task failed; retrying")
            raise self.retry(exc=exc) from exc
