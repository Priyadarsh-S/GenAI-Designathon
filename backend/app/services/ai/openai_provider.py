from app.core.config import get_settings
from app.services.ai.base import AICallResult, AIProvider, estimate_tokens, extract_code_block


class OpenAIProvider(AIProvider):
    name = "openai"

    async def generate(
        self,
        *,
        system_instruction: str,
        messages: list[dict[str, str]],
        language: str,
        context_meta: dict | None = None,
    ) -> AICallResult:
        settings = get_settings()
        if not settings.openai_api_key:
            raise RuntimeError("OPENAI_API_KEY is not configured")

        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=settings.openai_api_key)
        chat_messages = [{"role": "system", "content": system_instruction}, *messages]
        response = await client.chat.completions.create(
            model=settings.openai_model,
            messages=chat_messages,
            temperature=0.2,
        )
        text = response.choices[0].message.content or ""
        usage = response.usage
        prompt_tokens = (
            usage.prompt_tokens
            if usage and usage.prompt_tokens is not None
            else estimate_tokens(system_instruction + "".join(m["content"] for m in messages))
        )
        completion_tokens = (
            usage.completion_tokens if usage and usage.completion_tokens is not None else estimate_tokens(text)
        )

        return AICallResult(
            response_text=text,
            generated_code=extract_code_block(text, language=language),
            provider=self.name,
            model=settings.openai_model,
            prompt_tokens=int(prompt_tokens),
            completion_tokens=int(completion_tokens),
        )
