from app.services.ai.base import AICallResult, AIProvider, estimate_tokens, extract_code_block


class MockAIProvider(AIProvider):
    """Deterministic offline AI coder for zero-dependency demos and tests.

    Simulates realistic prompt sensitivity:
    - Vague prompts produce a partial/naive solution (encouraging prompt refinement).
    - Specific prompts mentioning requirements/edge-cases produce the working solution.
    - Debug prompts produce a targeted fix for the injected bug.
    """

    name = "mock"
    model_name = "mock-coder-v1"

    async def generate(
        self,
        *,
        system_instruction: str,
        messages: list[dict[str, str]],
        language: str,
        context_meta: dict | None = None,
    ) -> AICallResult:
        meta = context_meta or {}
        user_prompt = str(
            meta.get("raw_user_prompt") or (messages[-1]["content"] if messages else "")
        ).lower()
        phase = meta.get("phase", "CODING")
        ref_solution = meta.get("reference_solution", "")
        starter_code = meta.get("starter_code", "")
        entry_fn = meta.get("entry_function", "solve")

        prompt_tokens = estimate_tokens(system_instruction) + sum(
            estimate_tokens(m["content"]) for m in messages
        )

        if phase in {"BUG_INJECTED", "DEBUGGING"} or "bug" in user_prompt or "fix" in user_prompt:
            if ref_solution:
                code = ref_solution
                explanation = "Fixed the edge-case regression while preserving existing behavior."
            else:
                code = starter_code or f"def {entry_fn}(*args, **kwargs):\n    return None\n"
                explanation = "Applied targeted bug fix to restore expected behavior."
        elif len(user_prompt.split()) < 6 and "implement" not in user_prompt and "rate" not in user_prompt:
            # Deliberately incomplete first draft when prompt lacks specificity
            code = (
                starter_code
                or f"def {entry_fn}(*args, **kwargs):\n    # Draft implementation - refine prompt with edge cases\n    return []\n"
            )
            explanation = (
                "Generated an initial stub. Specify exact constraints, edge cases, and expected "
                "return types in your next prompt to complete the solution."
            )
        else:
            code = ref_solution or starter_code or f"def {entry_fn}(*args, **kwargs):\n    return None\n"
            explanation = "Implemented solution satisfying requirements and edge-case constraints."

        response_text = f"```{language}\n{code.strip()}\n```\n\n{explanation}"
        completion_tokens = estimate_tokens(response_text)
        extracted = extract_code_block(response_text, language=language)

        return AICallResult(
            response_text=response_text,
            generated_code=extracted,
            provider=self.name,
            model=self.model_name,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
        )
