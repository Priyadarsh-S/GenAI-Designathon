from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.common import ORMBase


class TestCaseCreate(BaseModel):
    name: str
    visibility: Literal["public", "hidden", "debug"] = "public"
    input_data: dict[str, Any] = Field(default_factory=dict)
    expected_output: dict[str, Any] = Field(default_factory=dict)
    weight: float = 1.0
    timeout_seconds: int = 3
    order_index: int = 0


class TestCaseOut(ORMBase):
    id: str
    name: str
    visibility: str
    input_data: dict[str, Any]
    expected_output: dict[str, Any]
    weight: float
    timeout_seconds: int
    order_index: int


class BugTemplateCreate(BaseModel):
    language: str = "python"
    title: str
    description: str
    bug_type: str = "logic_regression"
    target_pattern: str
    replacement_code: str
    fallback_buggy_code: str = ""
    expected_behavior_hint: str = ""
    debug_test_cases: list[dict[str, Any]] = Field(default_factory=list)


class BugTemplateOut(ORMBase):
    id: str
    language: str
    title: str
    description: str
    bug_type: str
    expected_behavior_hint: str


class RubricSchema(ORMBase):
    prompt_quality_max: int = 40
    prompt_improvement_max: int = 10
    test_cases_max: int = 30
    debug_test_cases_max: int = 20
    criteria: list[dict[str, Any]] = Field(default_factory=list)


class ChallengeCreate(BaseModel):
    slug: str
    title: str
    description: str
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    supported_languages: list[str] = Field(default_factory=lambda: ["python"])
    starter_code: dict[str, str] = Field(default_factory=dict)
    reference_solution: dict[str, str] = Field(default_factory=dict)
    entry_function: str = "solve"
    time_limit_minutes: int = 45
    token_budget: int = 12000
    system_instruction: str = (
        "You are a concise coding assistant. Return clean code in a single fenced block "
        "plus a 1-2 line explanation."
    )
    is_published: bool = True
    test_cases: list[TestCaseCreate] = Field(default_factory=list)
    bug_templates: list[BugTemplateCreate] = Field(default_factory=list)
    rubric: RubricSchema = Field(default_factory=RubricSchema)


class ChallengeUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    difficulty: Literal["easy", "medium", "hard"] | None = None
    time_limit_minutes: int | None = None
    token_budget: int | None = None
    is_published: bool | None = None


class ChallengeOut(ORMBase):
    id: str
    slug: str
    title: str
    description: str
    difficulty: str
    supported_languages: list[str]
    starter_code: dict[str, str]
    entry_function: str
    time_limit_minutes: int
    token_budget: int
    is_published: bool
    created_at: datetime
    test_cases: list[TestCaseOut] = Field(default_factory=list)
    bug_templates: list[BugTemplateOut] = Field(default_factory=list)
    rubric: RubricSchema | None = None
