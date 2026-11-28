from app.models.execution_run import ExecutionRun
from app.models.revision import PromptRevision
from app.services.scoring.prompt_quality import ComponentScore


def score_prompt_improvement(
    revisions: list[PromptRevision],
    runs: list[ExecutionRun],
    max_score: float = 10.0,
) -> ComponentScore:
    if not revisions:
        return ComponentScore(
            score=0.0,
            max_score=max_score,
            rationale="No prompt revisions available to measure refinement.",
            evidence=[],
        )

    evidence: list[str] = []
    pass_rates = [
        (r.passed_count / r.total_count) if r.total_count > 0 else 0.0
        for r in sorted(runs, key=lambda x: x.created_at)
    ]

    if len(revisions) == 1:
        # Reward efficient 1-shot prompts that passed tests immediately
        if pass_rates and pass_rates[0] >= 1.0:
            score = round(max_score * 0.9, 2)
            return ComponentScore(
                score=score,
                max_score=max_score,
                rationale="Achieved full test pass on initial prompt without wasteful retries.",
                evidence=["Single-turn 100% test pass"],
            )
        return ComponentScore(
            score=round(max_score * 0.4, 2),
            max_score=max_score,
            rationale="Only one prompt turn recorded; limited iterative refinement observed.",
            evidence=["1 prompt revision recorded"],
        )

    # Multi-turn refinement checks
    delta_score = 0.0
    if len(pass_rates) >= 2:
        improvement = max(0.0, max(pass_rates) - pass_rates[0])
        delta_score += improvement * (max_score * 0.5)
        evidence.append(f"Test pass rate progressed from {pass_rates[0]*100:.0f}% to {max(pass_rates)*100:.0f}%.")
    elif pass_rates and max(pass_rates) >= 1.0:
        delta_score += max_score * 0.4
        evidence.append("Reached 100% pass rate after iterative prompting.")

    # Check whether later prompts incorporated feedback / debug context
    feedback_refs = 0
    debug_refs = 0
    for rev in revisions[1:]:
        low = rev.prompt_text.lower()
        if any(w in low for w in ("fail", "error", "edge", "test", "expected", "assert", "instead")):
            feedback_refs += 1
        if rev.phase in {"BUG_INJECTED", "DEBUGGING"} or any(w in low for w in ("bug", "fix", "regression")):
            debug_refs += 1

    refinement_score = min(1.0, feedback_refs / max(1, len(revisions) - 1)) * (max_score * 0.35)
    debug_focus_score = (max_score * 0.15) if debug_refs > 0 else 0.0

    final = round(max(0.0, min(max_score, delta_score + refinement_score + debug_focus_score)), 2)
    evidence.append(f"Feedback-aware follow-ups: {feedback_refs}/{len(revisions)-1}.")
    rationale = (
        f"Measured iterative progression across {len(revisions)} revisions and "
        f"{len(runs)} execution run(s)."
    )
    return ComponentScore(score=final, max_score=max_score, rationale=rationale, evidence=evidence)
