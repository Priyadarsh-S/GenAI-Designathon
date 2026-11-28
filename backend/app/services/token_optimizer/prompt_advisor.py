import difflib
import re
from dataclasses import dataclass

from app.models.revision import PromptRevision


@dataclass(slots=True)
class PromptAdvice:
    hints: list[str]
    compression_suggestion: str | None


def analyze_prompt_efficiency(
    *,
    prompt_text: str,
    challenge_description: str,
    previous_revisions: list[PromptRevision],
    last_error: str | None,
) -> PromptAdvice:
    hints: list[str] = []
    cleaned = prompt_text.strip()
    words = cleaned.split()

    if len(words) > 180:
        hints.append(
            "Prompt is verbose (>180 words). Use bulleted constraints instead of narrative prose to cut input tokens."
        )

    # Detect pasting problem description back into prompt
    if challenge_description and len(cleaned) > 80:
        sim = difflib.SequenceMatcher(None, cleaned.lower()[:400], challenge_description.lower()[:400]).ratio()
        if sim > 0.55:
            hints.append(
                "Avoid pasting the problem statement repeatedly; the platform already caches challenge context."
            )

    # Detect pasting large raw code blocks manually into prompt text
    if "```" in cleaned and len(cleaned) > 400:
        hints.append(
            "Avoid pasting entire files in chat; the optimizer automatically sends only code diffs from your editor."
        )

    # Detect vague debugging prompt without error details
    lowered = cleaned.lower()
    if any(k in lowered for k in ("fix", "broken", "doesn't work", "error", "bug")) and not last_error and len(words) < 12:
        hints.append(
            "Include the failing test name or assertion message so the AI fixes it in 1 turn instead of guessing."
        )

    # Detect near-duplicate prompt compared to previous turn
    if previous_revisions:
        prev_prompt = previous_revisions[-1].prompt_text.strip().lower()
        if difflib.SequenceMatcher(None, lowered, prev_prompt).ratio() > 0.85:
            hints.append(
                "This prompt closely repeats your previous turn. State only what changed or what specific edge case failed."
            )

    if not hints:
        hints.append("Good prompt efficiency: concise request leveraging diff-based workspace context.")

    compression_suggestion: str | None = None
    if len(words) > 90:
        condensed = re.sub(r"\s+", " ", cleaned)
        sentences = [s.strip() for s in re.split(r"[.!?]+", condensed) if s.strip()]
        top_points = "; ".join(sentences[:3])
        compression_suggestion = f"Suggested compact prompt: {top_points[:240]}"

    return PromptAdvice(hints=hints, compression_suggestion=compression_suggestion)
