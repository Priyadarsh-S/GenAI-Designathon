from datetime import UTC, datetime, timedelta

from app.models.execution_run import ExecutionRun
from app.models.revision import PromptRevision
from app.models.session import AssessmentSession
from app.models.token_usage_log import TokenUsageLog
from app.services.scoring.engine import calculate_explainable_scorecard


def test_explainable_scoring_40_10_30_20():
    now = datetime.now(UTC)
    buggy = (
        "def solve(items):\n"
        "    if not items:\n"
        "        return 0\n"
        "    total = 0\n"
        "    for x in items:\n"
        "        if x < 0:\n"
        "            total += x\n"
        "    return total\n"
    )
    fixed = buggy.replace("if x < 0:", "if x > 0:")

    sess = AssessmentSession(
        id="sess-score-1",
        challenge_id="chal-1",
        candidate_id="cand-1",
        language="python",
        phase="SUBMITTED",
        status="completed",
        started_at=now - timedelta(minutes=20),
        expires_at=now + timedelta(minutes=25),
        tokens_used=800,
        tokens_saved=1200,
        token_budget=10000,
        injected_bug_id="bug-1",
        buggy_code=buggy,
    )
    revs = [
        PromptRevision(
            session_id=sess.id,
            revision_number=1,
            phase="CODING",
            prompt_text="Implement solve returning O(n) output and handle empty edge cases.",
            ai_response_text="Done.",
            created_at=now - timedelta(minutes=15),
        ),
        PromptRevision(
            session_id=sess.id,
            revision_number=2,
            phase="DEBUGGING",
            prompt_text="Fix the failing test assertion for boundary condition in solve.",
            ai_response_text="Fixed.",
            created_at=now - timedelta(minutes=5),
        ),
    ]
    runs = [
        ExecutionRun(
            session_id=sess.id,
            run_type="public",
            language="python",
            code_submitted="def solve():\n    return 0\n",
            passed_count=1,
            total_count=2,
            created_at=now - timedelta(minutes=14),
        ),
        ExecutionRun(
            session_id=sess.id,
            run_type="submit",
            language="python",
            code_submitted=fixed,
            passed_count=5,
            total_count=5,
            created_at=now - timedelta(minutes=10),
        ),
        ExecutionRun(
            session_id=sess.id,
            run_type="debug",
            language="python",
            code_submitted=fixed,
            passed_count=2,
            total_count=2,
            created_at=now - timedelta(minutes=3),
        ),
    ]
    logs = [
        TokenUsageLog(
            session_id=sess.id,
            provider="gemini",
            model="gemini-2.5-flash",
            total_tokens=800,
            estimated_cost_usd=0.0003,
        )
    ]

    card = calculate_explainable_scorecard(
        session=sess,
        revisions=revs,
        runs=runs,
        token_logs=logs,
    )

    assert 0 <= card.prompt_quality_score <= 40
    assert 0 <= card.prompt_improvement_score <= 10
    assert card.test_cases_score == 30.0
    assert card.debug_test_cases_score == 20.0
    assert card.total_score > 75.0
    assert len(card.explanation["components"]) == 4
