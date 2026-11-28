from app.models.execution_run import ExecutionRun
from app.models.revision import PromptRevision
from app.models.rubric import Rubric
from app.models.scorecard import Scorecard
from app.models.session import AssessmentSession
from app.models.token_usage_log import TokenUsageLog
from app.services.scoring.debug_evaluator import score_debug_test_cases
from app.services.scoring.prompt_improvement import score_prompt_improvement
from app.services.scoring.prompt_quality import score_prompt_quality
from app.services.scoring.test_evaluator import score_test_cases


def calculate_explainable_scorecard(
    *,
    session: AssessmentSession,
    revisions: list[PromptRevision],
    runs: list[ExecutionRun],
    token_logs: list[TokenUsageLog],
    rubric: Rubric | None = None,
    existing_scorecard: Scorecard | None = None,
) -> Scorecard:
    pq_max = float(rubric.prompt_quality_max if rubric else 40)
    pi_max = float(rubric.prompt_improvement_max if rubric else 10)
    tc_max = float(rubric.test_cases_max if rubric else 30)
    dt_max = float(rubric.debug_test_cases_max if rubric else 20)

    pq = score_prompt_quality(session, revisions, max_score=pq_max)
    pi = score_prompt_improvement(revisions, runs, max_score=pi_max)
    tc = score_test_cases(runs, max_score=tc_max)
    dt = score_debug_test_cases(session, runs, max_score=dt_max)

    total = round(pq.score + pi.score + tc.score + dt.score, 2)
    total_cost = round(sum(log.estimated_cost_usd for log in token_logs), 6)
    tokens_k = max(0.1, session.tokens_used / 1000.0)
    efficiency_ratio = round(total / tokens_k, 2)

    explanation = {
        "weights": {
            "prompt_quality": pq_max,
            "prompt_improvement": pi_max,
            "test_cases": tc_max,
            "debug_test_cases": dt_max,
        },
        "components": [
            {
                "category": "Prompt Quality",
                "score": pq.score,
                "max_score": pq.max_score,
                "rationale": pq.rationale,
                "evidence": pq.evidence,
            },
            {
                "category": "Prompt Improvement",
                "score": pi.score,
                "max_score": pi.max_score,
                "rationale": pi.rationale,
                "evidence": pi.evidence,
            },
            {
                "category": "Test Cases",
                "score": tc.score,
                "max_score": tc.max_score,
                "rationale": tc.rationale,
                "evidence": tc.evidence,
            },
            {
                "category": "Debug Test Cases",
                "score": dt.score,
                "max_score": dt.max_score,
                "rationale": dt.rationale,
                "evidence": dt.evidence,
            },
        ],
        "token_analytics": {
            "tokens_used": session.tokens_used,
            "tokens_saved": session.tokens_saved,
            "token_budget": session.token_budget,
            "estimated_cost_usd": total_cost,
            "score_per_1k_tokens": efficiency_ratio,
        },
    }

    card = existing_scorecard or Scorecard(session_id=session.id)
    card.prompt_quality_score = pq.score
    card.prompt_improvement_score = pi.score
    card.test_cases_score = tc.score
    card.debug_test_cases_score = dt.score
    card.total_score = total
    card.total_tokens_used = session.tokens_used
    card.tokens_saved = session.tokens_saved
    card.estimated_cost_usd = total_cost
    card.efficiency_ratio = efficiency_ratio
    card.explanation = explanation
    return card
