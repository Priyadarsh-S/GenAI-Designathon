from datetime import UTC, datetime

from app.models.revision import PromptRevision
from app.services.token_optimizer.context_reducer import build_optimized_context


def _make_rev(num: int, prompt: str, code: str) -> PromptRevision:
    return PromptRevision(
        session_id="sess-1",
        revision_number=num,
        phase="CODING",
        prompt_text=prompt,
        ai_response_text=f"```python\n{code}\n```\nDone.",
        generated_code=code,
        code_snapshot=code,
        ai_provider="mock",
        ai_model="mock-coder-v1",
        created_at=datetime.now(UTC),
    )


def test_context_reducer_saves_tokens_with_summary_and_diff():
    long_desc = "Implement a high-throughput sliding window rate limiter. " * 20
    code_v1 = "\n".join([f"line_{i} = {i}" for i in range(40)])
    code_v2 = code_v1.replace("line_5 = 5", "line_5 = 999")

    revs = [
        _make_rev(1, "First prompt", code_v1),
        _make_rev(2, "Second prompt", code_v1),
        _make_rev(3, "Third prompt", code_v1),
        _make_rev(4, "Fourth prompt", code_v1),
        _make_rev(5, "Fifth prompt", code_v1),
    ]

    reduced = build_optimized_context(
        system_instruction="Return concise code.",
        challenge_title="Sliding Window Rate Limiter",
        challenge_description=long_desc,
        revisions=revs,
        existing_summary="",
        user_prompt="Change line_5 to 999.",
        current_code=code_v2,
    )

    assert reduced.tokens_saved > 0
    assert reduced.optimized_prompt_tokens < reduced.raw_prompt_tokens
    assert "unified_diff" in reduced.context_strategy
    assert "Rev#1" in reduced.updated_summary
