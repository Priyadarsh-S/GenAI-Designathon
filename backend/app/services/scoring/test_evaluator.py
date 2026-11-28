from app.models.execution_run import ExecutionRun
from app.services.scoring.prompt_quality import ComponentScore


def score_test_cases(runs: list[ExecutionRun], max_score: float = 30.0) -> ComponentScore:
    pre_debug_runs = [r for r in runs if r.run_type in {"public", "submit"}]
    if not pre_debug_runs:
        return ComponentScore(
            score=0.0,
            max_score=max_score,
            rationale="No public or submission test runs recorded.",
            evidence=[],
        )

    # Prefer final submit run; otherwise best public run
    submit_runs = [r for r in pre_debug_runs if r.run_type == "submit"]
    chosen = submit_runs[-1] if submit_runs else max(
        pre_debug_runs, key=lambda r: (r.passed_count / r.total_count) if r.total_count else 0.0
    )

    ratio = (chosen.passed_count / chosen.total_count) if chosen.total_count > 0 else 0.0
    score = round(ratio * max_score, 2)
    evidence = [
        f"{chosen.run_type.upper()} run passed {chosen.passed_count}/{chosen.total_count} test cases ({ratio*100:.0f}%)."
    ]
    rationale = f"Awarded {score}/{max_score} based on {chosen.run_type} test execution pass rate."
    return ComponentScore(score=score, max_score=max_score, rationale=rationale, evidence=evidence)
