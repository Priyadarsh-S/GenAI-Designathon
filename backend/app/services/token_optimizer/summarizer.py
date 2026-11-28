from app.models.revision import PromptRevision


def summarize_older_revisions(
    existing_summary: str,
    revisions: list[PromptRevision],
    keep_recent: int,
) -> tuple[str, int]:
    """Compress turns older than `keep_recent` into a compact bullet state."""
    if len(revisions) <= keep_recent:
        return existing_summary, len(revisions)

    cutoff = len(revisions) - keep_recent
    to_summarize = revisions[:cutoff]
    bullets: list[str] = []
    if existing_summary:
        bullets.append(existing_summary.strip())

    for rev in to_summarize:
        short_prompt = " ".join(rev.prompt_text.split())[:120]
        code_lines = len(rev.generated_code.splitlines()) if rev.generated_code else 0
        bullets.append(f"- Rev#{rev.revision_number} ({rev.phase}): '{short_prompt}' -> {code_lines} LOC")

    # Keep summary bounded under ~600 chars to prevent summary bloat
    combined = "\n".join(bullets[-6:])
    return combined[:600], cutoff
