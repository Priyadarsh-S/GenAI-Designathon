import math
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(slots=True)
class AICallResult:
    response_text: str
    generated_code: str
    provider: str
    model: str
    prompt_tokens: int
    completion_tokens: int


def estimate_tokens(text: str) -> int:
    if not text:
        return 0
    return max(1, math.ceil(len(text) / 4))


def extract_code_block(text: str, language: str = "python") -> str:
    pattern = rf"```(?:{re.escape(language)}|[a-zA-Z0-9_+-]*)\s*\n(.*?)```"
    matches = re.findall(pattern, text, flags=re.DOTALL)
    if matches:
        return matches[0].strip()
    return text.strip()


class AIProvider(ABC):
    name: str

    @abstractmethod
    async def generate(
        self,
        *,
        system_instruction: str,
        messages: list[dict[str, str]],
        language: str,
        context_meta: dict | None = None,
    ) -> AICallResult:
        raise NotImplementedError
