import logging

from app.core.config import get_settings
from app.services.ai.base import AICallResult, AIProvider
from app.services.ai.gemini_provider import GeminiAIProvider
from app.services.ai.mock_provider import MockAIProvider
from app.services.ai.openai_provider import OpenAIProvider

logger = logging.getLogger(__name__)

# Blended cost per 1M tokens (USD) for cost-efficiency analytics
MODEL_PRICING_PER_1M: dict[str, tuple[float, float]] = {
    "gemini-2.5-flash": (0.15, 0.60),
    "gpt-4o-mini": (0.15, 0.60),
    "mock-coder-v1": (0.10, 0.40),
}


def estimate_cost_usd(model: str, prompt_tokens: int, completion_tokens: int) -> float:
    in_rate, out_rate = MODEL_PRICING_PER_1M.get(model, (0.15, 0.60))
    return round((prompt_tokens * in_rate + completion_tokens * out_rate) / 1_000_000, 6)


class AIGateway:
    def __init__(self) -> None:
        self._providers: dict[str, AIProvider] = {
            "mock": MockAIProvider(),
            "gemini": GeminiAIProvider(),
            "openai": OpenAIProvider(),
        }

    def available_providers(self) -> list[str]:
        return list(self._providers.keys())

    async def generate_code(
        self,
        *,
        provider_name: str | None,
        system_instruction: str,
        messages: list[dict[str, str]],
        language: str,
        context_meta: dict | None = None,
    ) -> AICallResult:
        settings = get_settings()
        chosen = (provider_name or settings.default_ai_provider or "mock").lower()
        provider = self._providers.get(chosen, self._providers["mock"])

        if chosen != "mock":
            try:
                return await provider.generate(
                    system_instruction=system_instruction,
                    messages=messages,
                    language=language,
                    context_meta=context_meta,
                )
            except Exception as exc:
                logger.warning("Provider '%s' failed (%s); falling back to mock provider", chosen, exc)

        return await self._providers["mock"].generate(
            system_instruction=system_instruction,
            messages=messages,
            language=language,
            context_meta=context_meta,
        )


ai_gateway = AIGateway()
