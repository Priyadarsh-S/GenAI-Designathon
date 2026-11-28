from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel

from app.schemas.common import ORMBase


class ExecutionRequest(BaseModel):
    code: str | None = None
    run_type: Literal["public", "submit", "debug"] = "public"
    auto_inject_bug_on_pass: bool = True


class TestCaseResultOut(BaseModel):
    test_name: str
    visibility: str
    passed: bool
    actual_output: Any = None
    expected_output: Any = None
    error: str | None = None
    duration_ms: int = 0


class ExecutionRunOut(ORMBase):
    id: str
    session_id: str
    run_type: str
    language: str
    status: str
    passed_count: int
    total_count: int
    test_results: list[TestCaseResultOut]
    stdout: str
    stderr: str
    duration_ms: int
    created_at: datetime
    bug_injected: bool = False
    bug_title: str | None = None
    bug_description: str | None = None
    new_phase: str | None = None
