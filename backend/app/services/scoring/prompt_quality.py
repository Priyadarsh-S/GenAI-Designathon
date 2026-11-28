import difflib
import itertools
from dataclasses import dataclass

from app.models.revision import PromptRevision
from app.models.session import AssessmentSession


@dataclass(slots=True)
class ComponentScore:
    score: float
    max_score: float
    rationale: str
    evidence: list[str]


def score_prompt_quality(
    session: AssessmentSession,
    revisions: list[PromptRevision],
    max_score: float = 40.0,
) -> ComponentScore:
    if not revisions:
        return ComponentScore(
            score=0.0,
            max_score=max_score,
            rationale="No AI prompts were recorded in this session.",
            evidence=[],
        )

    clarity_hits = 0
    constraint_hits = 0
    bloat_penalties = 0
    evidence: list[str] = []

    clarity_keywords = ("return", "input", "output", "edge", "handle", "empty", "error", "invalid", "format")
    constraint_keywords = ("o(", "time", "space", "complexity", "window", "ttl", "thread", "limit", "type", "assert")

    for rev in revisions:
        text = rev.prompt_text.lower()
        words = text.split()
        if 8 <= len(words) <= 160 and any(k in text for k in clarity_keywords):
            clarity_hits += 1
        if any(k in text for k in constraint_keywords):
            constraint_hits += 1
        if len(words) > 220:
            bloat_penalties += 1
            evidence.append(f"Rev#{rev.revision_number}: verbose prompt ({len(words)} words)")

    # Duplicate prompt check
    duplicate_turns = 0
    for prev, curr in itertools.pairwise(revisions):
        if difflib.SequenceMatcher(None, prev.prompt_text.lower(), curr.prompt_text.lower()).ratio() > 0.85:
            duplicate_turns += 1
            evidence.append(f"Rev#{curr.revision_number}: repeated previous prompt (>85% similarity)")

    n = len(revisions)
    clarity_score = (clarity_hits / n) * (max_score * 0.375)  # up to 15
    constraint_score = min(1.0, constraint_hits / max(1, min(n, 2))) * (max_score * 0.375)  # up to 15

    budget = max(1, session.token_budget)
    usage_ratio = session.tokens_used / budget
    savings_ratio = session.tokens_saved / max(1, session.tokens_used + session.tokens_saved)
    efficiency_base = max(0.0, 1.0 - max(0.0, usage_ratio - 0.5) * 0.8)
    efficiency_score = min(1.0, efficiency_base * 0.7 + savings_ratio * 0.5) * (max_score * 0.25)  # up to 10

    raw_total = clarity_score + constraint_score + efficiency_score - (bloat_penalties * 2.0 + duplicate_turns * 2.5)
    final = round(max(0.0, min(max_score, raw_total)), 2)

    evidence.insert(
        0,
        f"Clarity: {clarity_hits}/{n} turns, Constraint framing: {constraint_hits}/{n} turns, "
        f"Tokens used: {session.tokens_used}/{session.token_budget} (saved {session.tokens_saved}).",
    )
    rationale = (
        f"Evaluated {n} prompt(s) on clarity ({clarity_score:.1f}/15), constraint framing "
        f"({constraint_score:.1f}/15), and token efficiency ({efficiency_score:.1f}/10)."
    )
    return ComponentScore(score=final, max_score=max_score, rationale=rationale, evidence=evidence)
