from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


@dataclass(slots=True)
class SandboxResult:
    status: str  # completed | failed | timeout
    passed_count: int
    total_count: int
    test_results: list[dict[str, Any]] = field(default_factory=list)
    stdout: str = ""
    stderr: str = ""
    duration_ms: int = 0


class SandboxRunner(ABC):
    @abstractmethod
    async def execute(
        self,
        *,
        language: str,
        code: str,
        entry_function: str,
        test_cases: list[dict[str, Any]],
        timeout_seconds: int = 5,
    ) -> SandboxResult:
        raise NotImplementedError
