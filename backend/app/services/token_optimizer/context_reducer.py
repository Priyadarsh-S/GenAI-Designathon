import difflib
from dataclasses import dataclass

from app.core.config import get_settings
from app.models.revision import PromptRevision
from app.services.ai.base import estimate_tokens
from app.services.token_optimizer.summarizer import summarize_older_revisions


@dataclass(slots=True)
class ReducedContext:
    system_instruction: str
    messages: list[dict[str, str]]
    updated_summary: str
    last_summarized_revision: int
    context_strategy: str
    raw_prompt_tokens: int
    optimized_prompt_tokens: int
    tokens_saved: int


def _compute_code_context(previous_code: str, current_code: str) -> tuple[str, str]:
    if not current_code.strip():
        return "", "no_code"
    if not previous_code.strip():
        return f"Current code:\n```\n{current_code.strip()}\n```", "full_initial_code"

    diff_lines = list(
        difflib.unified_diff(
            previous_code.splitlines(),
            current_code.splitlines(),
            fromfile="prev",
            tofile="curr",
            lineterm="",
            n=2,
        )
    )
    if not diff_lines:
        return "[Code unchanged since previous turn]", "unchanged_code_omitted"

    diff_text = "\n".join(diff_lines)
    if len(diff_text) < len(current_code) * 0.8:
        return f"Code diff since last turn:\n```diff\n{diff_text}\n```", "unified_diff"
    return f"Current code:\n```\n{current_code.strip()}\n```", "full_code_compact"


def build_optimized_context(
    *,
    system_instruction: str,
    challenge_title: str,
    challenge_description: str,
    revisions: list[PromptRevision],
    existing_summary: str,
    user_prompt: str,
    current_code: str,
    last_error: str | None = None,
) -> ReducedContext:
    settings = get_settings()
    keep_recent = max(1, settings.max_recent_turns)

    # Estimate naive baseline tokens (repeating full problem + full history + full code every turn)
    naive_history_text = "".join(
        f"{r.prompt_text}\n{r.ai_response_text}\n{r.code_snapshot}\n" for r in revisions
    )
    naive_text = (
        f"{system_instruction}\n{challenge_title}\n{challenge_description}\n"
        f"{naive_history_text}\n{current_code}\n{user_prompt}\n{last_error or ''}"
    )
    raw_prompt_tokens = estimate_tokens(naive_text)

    # Optimization 1: Reusable compact system instruction (problem brief included once via summary/pin)
    pinned_system = (
        f"{system_instruction}\nChallenge: {challenge_title}. "
        "Keep outputs concise and avoid repeating unchanged boilerplate."
    )

    # Optimization 2: Summarize older turns beyond sliding window
    summary, cutoff_idx = summarize_older_revisions(existing_summary, revisions, keep_recent)
    recent_revisions = revisions[cutoff_idx:]

    messages: list[dict[str, str]] = []
    if summary:
        messages.append({"role": "user", "content": f"Prior session summary:\n{summary}"})
    elif not revisions:
        # Include concise challenge brief only on first turn
        brief = " ".join(challenge_description.split())[:500]
        messages.append({"role": "user", "content": f"Problem brief: {brief}"})

    for rev in recent_revisions:
        messages.append({"role": "user", "content": rev.prompt_text})
        # Omit full code block in older assistant echo; keep concise summary
        short_reply = rev.ai_response_text.splitlines()[-1] if rev.ai_response_text else "Code updated."
        messages.append({"role": "assistant", "content": short_reply[:240]})

    # Optimization 3: Code-diff injection instead of full code repetition
    previous_code = revisions[-1].code_snapshot if revisions else ""
    code_ctx, code_strategy = _compute_code_context(previous_code, current_code)

    turn_parts = [user_prompt.strip()]
    if code_ctx:
        turn_parts.append(code_ctx)
    if last_error:
        turn_parts.append(f"Latest test/execution feedback:\n{last_error.strip()[:500]}")

    messages.append({"role": "user", "content": "\n\n".join(turn_parts)})

    optimized_text = pinned_system + "".join(m["content"] for m in messages)
    optimized_prompt_tokens = estimate_tokens(optimized_text)
    tokens_saved = max(0, raw_prompt_tokens - optimized_prompt_tokens)
    strategy = f"sliding_window({keep_recent})+{code_strategy}"

    return ReducedContext(
        system_instruction=pinned_system,
        messages=messages,
        updated_summary=summary,
        last_summarized_revision=cutoff_idx,
        context_strategy=strategy,
        raw_prompt_tokens=raw_prompt_tokens,
        optimized_prompt_tokens=optimized_prompt_tokens,
        tokens_saved=tokens_saved,
    )
