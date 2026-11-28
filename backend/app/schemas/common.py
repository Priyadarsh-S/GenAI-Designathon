from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class ORMBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class HealthResponse(BaseModel):
    status: str = "ok"
    app_name: str
    environment: str
    sandbox_mode: str
    queue_mode: str
    default_ai_provider: str
    timestamp: datetime


class MessageResponse(BaseModel):
    message: str
    details: dict[str, Any] = {}
