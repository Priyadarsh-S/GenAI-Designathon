import asyncio
import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal, init_db
from app.core.security import hash_password
from app.models.bug_template import BugTemplate
from app.models.challenge import Challenge
from app.models.execution_run import ExecutionRun
from app.models.integrity_log import IntegrityLog
from app.models.revision import PromptRevision
from app.models.rubric import Rubric
from app.models.session import AssessmentSession
from app.models.test_case import TestCase
from app.models.user import User
from app.services.scoring.engine import calculate_explainable_scorecard
from app.services.token_optimizer.tracker import record_token_usage

SEEDS_DIR = Path(__file__).resolve().parent


async def _ensure_default_users(db: AsyncSession) -> None:
    defaults = [
        ("admin@hirepro-demo.local", "Platform Admin", "admin"),
        ("evaluator@hirepro-demo.local", "Lead Evaluator", "evaluator"),
        ("candidate@hirepro-demo.local", "Demo Candidate", "candidate"),
    ]
    for email, name, role in defaults:
        res = await db.execute(select(User).where(User.email == email))
        if res.scalar_one_or_none() is None:
            db.add(
                User(
                    email=email,
                    full_name=name,
                    role=role,
                    hashed_password=hash_password("demo1234"),
                )
            )
    await db.flush()


async def _seed_challenges(db: AsyncSession) -> dict[str, Challenge]:
    challenges_by_slug: dict[str, Challenge] = {}
    for file_path in sorted((SEEDS_DIR / "challenges").glob("*.json")):
        data = json.loads(file_path.read_text(encoding="utf-8"))
        res = await db.execute(select(Challenge).where(Challenge.slug == data["slug"]))
        existing = res.scalar_one_or_none()
        if existing is not None:
            challenges_by_slug[existing.slug] = existing
            continue

        challenge = Challenge(
            slug=data["slug"],
            title=data["title"],
            description=data["description"],
            difficulty=data["difficulty"],
            supported_languages=data["supported_languages"],
            starter_code=data["starter_code"],
            reference_solution=data["reference_solution"],
            entry_function=data["entry_function"],
            time_limit_minutes=data["time_limit_minutes"],
            token_budget=data["token_budget"],
            is_published=True,
        )
        db.add(challenge)
        await db.flush()

        for tc in data.get("test_cases", []):
            db.add(
                TestCase(
                    challenge_id=challenge.id,
                    name=tc["name"],
                    visibility=tc.get("visibility", "public"),
                    input_data=tc.get("input_data", {}),
                    expected_output=tc.get("expected_output", {}),
                    order_index=tc.get("order_index", 0),
                )
            )

        for bt in data.get("bug_templates", []):
            db.add(
                BugTemplate(
                    challenge_id=challenge.id,
                    language=bt.get("language", "python"),
                    title=bt["title"],
                    description=bt["description"],
                    bug_type=bt.get("bug_type", "logic_regression"),
                    target_pattern=bt["target_pattern"],
                    replacement_code=bt["replacement_code"],
                    fallback_buggy_code=bt.get("fallback_buggy_code", ""),
                    expected_behavior_hint=bt.get("expected_behavior_hint", ""),
                    debug_test_cases=bt.get("debug_test_cases", []),
                )
            )

        db.add(Rubric(challenge_id=challenge.id))
        challenges_by_slug[challenge.slug] = challenge

    await db.flush()
    return challenges_by_slug


async def _seed_synthetic_candidates(
    db: AsyncSession, challenges_by_slug: dict[str, Challenge]
) -> None:
    pack_path = SEEDS_DIR / "synthetic_candidates" / "candidates_5_pack.json"
    entries = json.loads(pack_path.read_text(encoding="utf-8"))

    for item in entries:
        res = await db.execute(select(User).where(User.email == item["email"]))
        user = res.scalar_one_or_none()
        if user is None:
            user = User(
                email=item["email"],
                full_name=item["full_name"],
                role="candidate",
                hashed_password=hash_password("synthetic1234"),
            )
            db.add(user)
            await db.flush()

        existing_sess = await db.execute(
            select(AssessmentSession).where(
                AssessmentSession.candidate_id == user.id,
                AssessmentSession.is_synthetic.is_(True),
            )
        )
        if existing_sess.scalar_one_or_none() is not None:
            continue

        challenge = challenges_by_slug.get(item["challenge_slug"])
        if challenge is None:
            continue

        lang = item.get("language", "python")
        ref_code = challenge.reference_solution.get(lang, "")
        bug_tpl_res = await db.execute(
            select(BugTemplate).where(BugTemplate.challenge_id == challenge.id)
        )
        bug_tpl = bug_tpl_res.scalars().first()
        buggy_code = (
            bug_tpl.fallback_buggy_code if bug_tpl and bug_tpl.fallback_buggy_code else ref_code
        )

        now = datetime.now(UTC)
        sess = AssessmentSession(
            challenge_id=challenge.id,
            candidate_id=user.id,
            language=lang,
            phase="SUBMITTED",
            status="completed",
            started_at=now - timedelta(minutes=30),
            expires_at=now + timedelta(minutes=15),
            submitted_at=now,
            current_code=ref_code,
            pre_bug_code=ref_code if item.get("bug_injected") else "",
            buggy_code=buggy_code if item.get("bug_injected") else "",
            injected_bug_id=bug_tpl.id if (item.get("bug_injected") and bug_tpl) else None,
            token_budget=item.get("token_budget", challenge.token_budget),
            is_synthetic=True,
        )
        db.add(sess)
        await db.flush()

        revs: list[PromptRevision] = []
        logs = []
        for idx, rev_data in enumerate(item["revisions"], start=1):
            code_snap = buggy_code if rev_data["phase"] == "DEBUGGING" and idx == len(item["revisions"]) - 1 else ref_code
            rev = PromptRevision(
                session_id=sess.id,
                revision_number=idx,
                phase=rev_data["phase"],
                prompt_text=rev_data["prompt_text"],
                ai_response_text=f"```{lang}\n{ref_code}\n```\nUpdated code.",
                generated_code=ref_code,
                code_snapshot=code_snap,
                ai_provider="gemini",
                ai_model="gemini-2.5-flash",
                context_strategy="sliding_window(4)+unified_diff",
                prompt_tokens=rev_data["prompt_tokens"],
                completion_tokens=rev_data["completion_tokens"],
                saved_tokens=rev_data["saved_tokens"],
                efficiency_hints=rev_data["efficiency_hints"],
            )
            db.add(rev)
            await db.flush()
            revs.append(rev)

            log = record_token_usage(
                session=sess,
                revision_id=rev.id,
                provider="gemini",
                model="gemini-2.5-flash",
                raw_prompt_tokens=rev_data["prompt_tokens"] + rev_data["saved_tokens"],
                optimized_prompt_tokens=rev_data["prompt_tokens"],
                completion_tokens=rev_data["completion_tokens"],
                tokens_saved=rev_data["saved_tokens"],
            )
            db.add(log)
            logs.append(log)

        runs: list[ExecutionRun] = []
        for r_idx, run_data in enumerate(item["runs"]):
            run = ExecutionRun(
                session_id=sess.id,
                run_type=run_data["run_type"],
                language=lang,
                code_submitted=ref_code,
                status="completed",
                passed_count=run_data["passed_count"],
                total_count=run_data["total_count"],
                test_results=[],
                duration_ms=42,
                created_at=now - timedelta(minutes=20 - r_idx * 5),
            )
            db.add(run)
            runs.append(run)

        db.add(
            IntegrityLog(
                session_id=sess.id,
                event_type="session_started",
                severity="info",
                metadata_json={"synthetic": True},
            )
        )

        rubric_res = await db.execute(select(Rubric).where(Rubric.challenge_id == challenge.id))
        rubric = rubric_res.scalar_one_or_none()
        card = calculate_explainable_scorecard(
            session=sess,
            revisions=revs,
            runs=runs,
            token_logs=logs,
            rubric=rubric,
        )
        card.evaluator_notes = item.get("evaluator_notes", "")
        db.add(card)


async def seed_demo_data_if_empty() -> None:
    async with AsyncSessionLocal() as db:
        await _ensure_default_users(db)
        challenges_by_slug = await _seed_challenges(db)
        await _seed_synthetic_candidates(db, challenges_by_slug)
        await db.commit()


if __name__ == "__main__":
    async def _main() -> None:
        await init_db()
        await seed_demo_data_if_empty()

    asyncio.run(_main())
