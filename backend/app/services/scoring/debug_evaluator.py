import difflib

from app.models.execution_run import ExecutionRun
from app.models.session import AssessmentSession
from app.services.scoring.prompt_quality import ComponentScore


def score_debug_test_cases(
    session: AssessmentSession,
    runs: list[ExecutionRun],
    max_score: float = 20.0,
) -> ComponentScore:
    debug_runs = [r for r in runs if r.run_type == "debug"]
    if not session.injected_bug_id:
        return ComponentScore(
            score=0.0,
            max_score=max_score,
            rationale="Bug injection phase was not triggered in this session.",
            evidence=[],
        )
    if not debug_runs:
        return ComponentScore(
            score=0.0,
            max_score=max_score,
            rationale="Bug was injected, but no debug verification run was submitted.",
            evidence=[],
        )

    latest_debug = debug_runs[-1]
    pass_ratio = (latest_debug.passed_count / latest_debug.total_count) if latest_debug.total_count else 0.0
    correctness_pts = pass_ratio * (max_score * 0.8)  # 16 pts for passing debug + regression tests

    # Reward surgical fix (small diff vs. buggy_code, preserving structure)
    surgical_pts = 0.0
    evidence = [
        f"Debug run passed {latest_debug.passed_count}/{latest_debug.total_count} test cases ({pass_ratio*100:.0f}%)."
    ]
    if pass_ratio > 0 and session.buggy_code and latest_debug.code_submitted:
        similarity = difflib.SequenceMatcher(
            None, session.buggy_code.splitlines(), latest_debug.code_submitted.splitlines()
        ).ratio()
        # High similarity (e.g. >0.6) with passing tests means targeted bug fix rather than wholesale rewrite
        surgical_pts = min(1.0, similarity / 0.7) * (max_score * 0.2)
        evidence.append(f"Targeted patch similarity vs. buggy baseline: {similarity*100:.0f}%.")

    final = round(max(0.0, min(max_score, correctness_pts + surgical_pts)), 2)
    rationale = (
        f"Evaluated debugging correctness ({correctness_pts:.1f}/16) and surgical fix precision "
        f"({surgical_pts:.1f}/4)."
    )
    return ComponentScore(score=final, max_score=max_score, rationale=rationale, evidence=evidence)
