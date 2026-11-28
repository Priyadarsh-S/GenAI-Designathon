from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "AI-Assisted Coding Challenge Assessment Platform"
    environment: str = "development"
    debug: bool = True
    secret_key: str = "dev-secret-key-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 720

    database_url: str = "sqlite+aiosqlite:///./assessment_platform.db"
    redis_url: str = ""

    default_ai_provider: Literal["mock", "gemini", "openai"] = "mock"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    sandbox_mode: Literal["local", "docker"] = "local"
    queue_mode: Literal["inline", "celery"] = "inline"
    execution_timeout_seconds: int = 5
    max_memory_mb: int = 256

    default_session_token_budget: int = 12000
    token_warning_threshold_pct: int = 75
    token_critical_threshold_pct: int = 90
    max_recent_turns: int = 4

    auto_seed_demo_data: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()
