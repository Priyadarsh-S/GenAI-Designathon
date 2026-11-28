from app.core.config import get_settings
from app.services.ai.base import AICallResult, AIProvider, estimate_tokens, extract_code_block


class GeminiAIProvider(AIProvider):
    name = "gemini"

    async def generate(
        self,
        *,
        system_instruction: str,
        messages: list[dict[str, str]],
        language: str,
        context_meta: dict | None = None,
    ) -> AICallResult:
        settings = get_settings()
        if not settings.gemini_api_key:
            raise RuntimeError("GEMINI_API_KEY is not configured")

        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.gemini_api_key)
        contents = [
            types.Content(
                role="model" if m["role"] == "assistant" else "user",
                parts=[types.Part.from_text(text=m["content"])],
            )
            for m in messages
        ]

        response = await client.aio.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.2,
            ),
        )
        text = response.text or ""
        usage = getattr(response, "usage_metadata", None)
        prompt_tokens = (
            getattr(usage, "prompt_token_count", None)
            or estimate_tokens(system_instruction + "".join(m["content"] for m in messages))
        )
        completion_tokens = getattr(usage, "candidates_token_count", None) or estimate_tokens(text)

        return AICallResult(
            response_text=text,
            generated_code=extract_code_block(text, language=language),
            provider=self.name,
            model=settings.gemini_model,
            prompt_tokens=int(prompt_tokens),
            completion_tokens=int(completion_tokens),
        )
