from app.models.revision import PromptRevision
from app.services.token_optimizer.prompt_advisor import analyze_prompt_efficiency


def test_prompt_advisor_flags_verbose_and_repeated_prompts():
    verbose_prompt = " ".join(["constraint"] * 195)
    advice = analyze_prompt_efficiency(
        prompt_text=verbose_prompt,
        challenge_description="Build a cache.",
        previous_revisions=[],
        last_error=None,
    )
    assert any("verbose" in h.lower() for h in advice.hints)
    assert advice.compression_suggestion is not None

    prev = PromptRevision(
        session_id="s1",
        revision_number=1,
        phase="CODING",
        prompt_text="Implement evaluate_requests using deque",
        ai_response_text="ok",
    )
    dup_advice = analyze_prompt_efficiency(
        prompt_text="Implement evaluate_requests using deque",
        challenge_description="Build a rate limiter",
        previous_revisions=[prev],
        last_error=None,
    )
    assert any("repeats" in h.lower() for h in dup_advice.hints)


def test_prompt_advisor_flags_vague_debug_without_error():
    advice = analyze_prompt_efficiency(
        prompt_text="fix the bug please",
        challenge_description="Rate limiter",
        previous_revisions=[],
        last_error=None,
    )
    assert any("failing test" in h.lower() for h in advice.hints)
