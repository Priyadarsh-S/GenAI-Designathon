import os
from pathlib import Path

import httpx
import pytest
import pytest_asyncio


@pytest.fixture(scope="session", autouse=True)
def configure_test_env(tmp_path_factory: pytest.TempPathFactory):
    db_dir = tmp_path_factory.mktemp("db")
    db_file = Path(db_dir) / "test_assessment.db"
    os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{db_file.as_posix()}"
    os.environ["ENVIRONMENT"] = "development"
    os.environ["DEFAULT_AI_PROVIDER"] = "mock"
    os.environ["AUTO_SEED_DEMO_DATA"] = "true"
    os.environ["SANDBOX_MODE"] = "local"
    os.environ["QUEUE_MODE"] = "inline"

    from app.core.config import get_settings

    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest_asyncio.fixture
async def client():
    from app.core.database import close_db, init_db
    from app.main import app
    from app.seeds.seed_runner import seed_demo_data_if_empty

    await init_db()
    await seed_demo_data_if_empty()

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac

    await close_db()
