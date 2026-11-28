from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import NotFoundError, SessionExpiredError, ValidationDomainError
from app.models.challenge import Challenge
from app.models.execution_run import ExecutionRun
from app.models.revision import PromptRevision
from app.models.scorecard import Scorecard
from app.models.session import AssessmentSession
from app.services.ai.gateway import ai_gateway
from app.services.challenge_service import get_challenge_by_id
from app.services.sandbox.bug_injector import inject_controlled_bug
from app.services.sandbox.docker_runner import get_sandbox_runner
from app.services.scoring.engine import calculate_explainable_scorecard
from app.services.token_optimizer.context_reducer import build_optimized_context
from app.services.token_optimizer.meter import build_token_meter, publish_token_meter_update
from app.services.token_optimizer.prompt_advisor import analyze_prompt_efficiency
from app.services.token_optimizer.tracker import ensure_budget_available, record_token_usage


def _ensure_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt


def check_session_active(session: AssessmentSession) -> int:
    now = datetime.now(UTC)
    expires_at = _ensure_utc(session.expires_at)
    remaining = int((expires_at - now).total_seconds())
    if session.status == "completed" or session.phase == "SUBMITTED":
        raise ValidationDomainError("Assessment session has already been submitted")
    if remaining <= 0 or session.status == "expired":
        session.status = "expired"
        session.phase = "EXPIRED"
        raise SessionExpiredError("Assessment session time limit has expired")
    return remaining


async def load_session_full(db: AsyncSession, session_id: str) -> AssessmentSession:
    stmt = (
        select(AssessmentSession)
        .where(AssessmentSession.id == session_id)
        .options(
            selectinload(AssessmentSession.challenge).selectinload(Challenge.test_cases),
            selectinload(AssessmentSession.challenge).selectinload(Challenge.bug_templates),
            selectinload(AssessmentSession.challenge).selectinload(Challenge.rubric),
            selectinload(AssessmentSession.revisions),
            selectinload(AssessmentSession.execution_runs),
            selectinload(AssessmentSession.token_logs),
            selectinload(AssessmentSession.integrity_logs),
            selectinload(AssessmentSession.scorecard),
        )
    )
    res = await db.execute(stmt)
    session = res.scalar_one_or_none()
    if session is None:
        raise NotFoundError(f"Session '{session_id}' not found")
    return session


async def start_session(
    db: AsyncSession, *, challenge_id: str, candidate_id: str, language: str
) -> AssessmentSession:
    challenge = await get_challenge_by_id(db, challenge_id)
    if language not in challenge.supported_languages:
        raise ValidationDomainError(
            f"Language '{language}' is not supported for this challenge. "
            f"Supported: {challenge.supported_languages}"
        )

    now = datetime.now(UTC)
    starter = challenge.starter_code.get(language, "")
    session = AssessmentSession(
        challenge_id=challenge.id,
        candidate_id=candidate_id,
        language=language,
        phase="CODING",
        status="active",
        started_at=now,
        expires_at=now + timedelta(minutes=challenge.time_limit_minutes),
        current_code=starter,
        token_budget=challenge.token_budget,
    )
    db.add(session)
    await db.commit()
    return await load_session_full(db, session.id)


async def process_ai_prompt(
    db: AsyncSession,
    *,
    session_id: str,
    prompt_text: str,
    current_code: str | None = None,
    provider: str | None = None,
    include_last_error: str | None = None,
) -> dict:
    session = await load_session_full(db, session_id)
    check_session_active(session)
    ensure_budget_available(session)

    if current_code is not None:
        session.current_code = current_code

    revisions = list(session.revisions)
    challenge = session.challenge

    advice = analyze_prompt_efficiency(
        prompt_text=prompt_text,
        challenge_description=challenge.description,
        previous_revisions=revisions,
        last_error=include_last_error,
    )

    reduced = build_optimized_context(
        system_instruction=challenge.system_instruction,
        challenge_title=challenge.title,
        challenge_description=challenge.description,
        revisions=revisions,
        existing_summary=session.conversation_summary,
        user_prompt=prompt_text,
        current_code=session.current_code,
        last_error=include_last_error,
    )

    ai_result = await ai_gateway.generate_code(
        provider_name=provider,
        system_instruction=reduced.system_instruction,
        messages=reduced.messages,
        language=session.language,
        context_meta={
            "phase": session.phase,
            "raw_user_prompt": prompt_text,
            "entry_function": challenge.entry_function,
            "starter_code": challenge.starter_code.get(session.language, ""),
            "reference_solution": challenge.reference_solution.get(session.language, ""),
        },
    )

    session.conversation_summary = reduced.updated_summary
    session.last_summarized_revision = reduced.last_summarized_revision
    if ai_result.generated_code:
        session.current_code = ai_result.generated_code
    if session.phase == "BUG_INJECTED":
        session.phase = "DEBUGGING"

    rev = PromptRevision(
        session_id=session.id,
        revision_number=len(revisions) + 1,
        phase=session.phase,
        prompt_text=prompt_text,
        ai_response_text=ai_result.response_text,
        generated_code=ai_result.generated_code,
        code_snapshot=session.current_code,
        ai_provider=ai_result.provider,
        ai_model=ai_result.model,
        context_strategy=reduced.context_strategy,
        prompt_tokens=reduced.optimized_prompt_tokens,
        completion_tokens=ai_result.completion_tokens,
        saved_tokens=reduced.tokens_saved,
        efficiency_hints=advice.hints,
    )
    db.add(rev)
    await db.flush()

    usage_log = record_token_usage(
        session=session,
        revision_id=rev.id,
        provider=ai_result.provider,
        model=ai_result.model,
        raw_prompt_tokens=reduced.raw_prompt_tokens,
        optimized_prompt_tokens=reduced.optimized_prompt_tokens,
        completion_tokens=ai_result.completion_tokens,
        tokens_saved=reduced.tokens_saved,
    )
    db.add(usage_log)
    await db.commit()

    updated_session = await load_session_full(db, session.id)
    meter = build_token_meter(updated_session)
    await publish_token_meter_update(meter)

    return {
        "revision_id": rev.id,
        "revision_number": rev.revision_number,
        "phase": updated_session.phase,
        "ai_response": ai_result.response_text,
        "generated_code": ai_result.generated_code,
        "provider": ai_result.provider,
        "model": ai_result.model,
        "context_strategy": reduced.context_strategy,
        "raw_prompt_tokens": reduced.raw_prompt_tokens,
        "optimized_prompt_tokens": reduced.optimized_prompt_tokens,
        "completion_tokens": ai_result.completion_tokens,
        "tokens_saved": reduced.tokens_saved,
        "efficiency_hints": advice.hints,
        "compression_suggestion": advice.compression_suggestion,
        "token_meter": meter,
    }


async def execute_session_tests(
    db: AsyncSession,
    *,
    session_id: str,
    code: str | None = None,
    run_type: str = "public",
    auto_inject_bug_on_pass: bool = True,
) -> dict:
    session = await load_session_full(db, session_id)
    check_session_active(session)

    if code is not None:
        session.current_code = code

    challenge = session.challenge
    all_tests = sorted(challenge.test_cases, key=lambda t: t.order_index)

    if run_type == "public":
        selected_tests = [t for t in all_tests if t.visibility == "public"]
    elif run_type == "debug":
        selected_tests = [t for t in all_tests if t.visibility in {"public", "hidden", "debug"}]
    else:
        selected_tests = [t for t in all_tests if t.visibility in {"public", "hidden"}]

    test_dicts = [
        {
            "name": t.name,
            "visibility": t.visibility,
            "input_data": t.input_data,
            "expected_output": t.expected_output,
        }
        for t in selected_tests
    ]

    # Append bug-specific debug tests during debug runs if defined on injected bug template
    injected_bug = None
    if session.injected_bug_id:
        injected_bug = next(
            (b for b in challenge.bug_templates if b.id == session.injected_bug_id), None
        )
    if run_type == "debug" and injected_bug and injected_bug.debug_test_cases:
        for idx, dtc in enumerate(injected_bug.debug_test_cases):
            test_dicts.append(
                {
                    "name": dtc.get("name", f"debug_regression_{idx + 1}"),
                    "visibility": "debug",
                    "input_data": dtc.get("input_data", {}),
                    "expected_output": dtc.get("expected_output", {}),
                }
            )

    runner = get_sandbox_runner()
    sandbox_res = await runner.execute(
        language=session.language,
        code=session.current_code,
        entry_function=challenge.entry_function,
        test_cases=test_dicts,
    )

    latest_rev_id = session.revisions[-1].id if session.revisions else None
    run_record = ExecutionRun(
        session_id=session.id,
        revision_id=latest_rev_id,
        run_type=run_type,
        language=session.language,
        code_submitted=session.current_code,
        status=sandbox_res.status,
        passed_count=sandbox_res.passed_count,
        total_count=sandbox_res.total_count,
        test_results=sandbox_res.test_results,
        stdout=sandbox_res.stdout,
        stderr=sandbox_res.stderr,
        duration_ms=sandbox_res.duration_ms,
    )
    db.add(run_record)

    bug_injected = False
    bug_title = None
    bug_description = None

    # Controlled bug injection after initial solution passes all tests in CODING phase
    if (
        auto_inject_bug_on_pass
        and session.phase == "CODING"
        and not session.injected_bug_id
        and sandbox_res.total_count > 0
        and sandbox_res.passed_count == sandbox_res.total_count
    ):
        matching_bugs = [b for b in challenge.bug_templates if b.language == session.language]
        if matching_bugs:
            bug_tpl = matching_bugs[0]
            injected = inject_controlled_bug(session.current_code, bug_tpl)
            session.pre_bug_code = session.current_code
            session.buggy_code = injected.buggy_code
            session.current_code = injected.buggy_code
            session.injected_bug_id = bug_tpl.id
            session.bug_injected_at = datetime.now(UTC)
            session.phase = "BUG_INJECTED"
            bug_injected = True
            bug_title = injected.bug_title
            bug_description = injected.bug_description

    await db.commit()
    await db.refresh(run_record)

    # Mask expected/actual details for hidden tests in candidate response
    visible_results = []
    for item in run_record.test_results:
        if item.get("visibility") == "hidden" and run_type != "debug":
            visible_results.append(
                {
                    "test_name": item["test_name"],
                    "visibility": "hidden",
                    "passed": item["passed"],
                    "actual_output": None,
                    "expected_output": None,
                    "error": "Hidden test failed" if not item["passed"] else None,
                    "duration_ms": item.get("duration_ms", 0),
                }
            )
        else:
            visible_results.append(item)

    return {
        "id": run_record.id,
        "session_id": run_record.session_id,
        "run_type": run_record.run_type,
        "language": run_record.language,
        "status": run_record.status,
        "passed_count": run_record.passed_count,
        "total_count": run_record.total_count,
        "test_results": visible_results,
        "stdout": run_record.stdout,
        "stderr": run_record.stderr,
        "duration_ms": run_record.duration_ms,
        "created_at": run_record.created_at,
        "bug_injected": bug_injected,
        "bug_title": bug_title,
        "bug_description": bug_description,
        "new_phase": session.phase,
    }


async def trigger_manual_bug_injection(db: AsyncSession, session_id: str) -> AssessmentSession:
    session = await load_session_full(db, session_id)
    check_session_active(session)
    if session.injected_bug_id:
        return session

    matching = [b for b in session.challenge.bug_templates if b.language == session.language]
    if not matching:
        raise ValidationDomainError(f"No bug template configured for language '{session.language}'")

    bug_tpl = matching[0]
    injected = inject_controlled_bug(session.current_code, bug_tpl)
    session.pre_bug_code = session.current_code
    session.buggy_code = injected.buggy_code
    session.current_code = injected.buggy_code
    session.injected_bug_id = bug_tpl.id
    session.bug_injected_at = datetime.now(UTC)
    session.phase = "BUG_INJECTED"
    await db.commit()
    return await load_session_full(db, session_id)


async def finalize_and_score_session(db: AsyncSession, session_id: str) -> Scorecard:
    session = await load_session_full(db, session_id)
    if session.status != "completed":
        session.status = "completed"
        session.phase = "SUBMITTED"
        session.submitted_at = datetime.now(UTC)

    card = calculate_explainable_scorecard(
        session=session,
        revisions=list(session.revisions),
        runs=list(session.execution_runs),
        token_logs=list(session.token_logs),
        rubric=session.challenge.rubric,
        existing_scorecard=session.scorecard,
    )
    if session.scorecard is None:
        db.add(card)
    await db.commit()
    await db.refresh(card)
    return card
