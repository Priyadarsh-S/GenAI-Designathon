from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import ConflictError, NotFoundError
from app.models.bug_template import BugTemplate
from app.models.challenge import Challenge
from app.models.rubric import Rubric
from app.models.test_case import TestCase
from app.schemas.challenge import ChallengeCreate, ChallengeUpdate


async def list_challenges(db: AsyncSession, include_unpublished: bool = False) -> list[Challenge]:
    stmt = (
        select(Challenge)
        .options(
            selectinload(Challenge.test_cases),
            selectinload(Challenge.bug_templates),
            selectinload(Challenge.rubric),
        )
        .order_by(Challenge.created_at.desc())
    )
    if not include_unpublished:
        stmt = stmt.where(Challenge.is_published.is_(True))
    res = await db.execute(stmt)
    return list(res.scalars().all())


async def get_challenge_by_id(db: AsyncSession, challenge_id: str) -> Challenge:
    stmt = (
        select(Challenge)
        .where(Challenge.id == challenge_id)
        .options(
            selectinload(Challenge.test_cases),
            selectinload(Challenge.bug_templates),
            selectinload(Challenge.rubric),
        )
    )
    res = await db.execute(stmt)
    challenge = res.scalar_one_or_none()
    if challenge is None:
        raise NotFoundError(f"Challenge '{challenge_id}' not found")
    return challenge


async def create_challenge(db: AsyncSession, payload: ChallengeCreate) -> Challenge:
    existing = await db.execute(select(Challenge).where(Challenge.slug == payload.slug))
    if existing.scalar_one_or_none() is not None:
        raise ConflictError(f"Challenge slug '{payload.slug}' already exists")

    challenge = Challenge(
        slug=payload.slug,
        title=payload.title,
        description=payload.description,
        difficulty=payload.difficulty,
        supported_languages=payload.supported_languages,
        starter_code=payload.starter_code,
        reference_solution=payload.reference_solution,
        entry_function=payload.entry_function,
        time_limit_minutes=payload.time_limit_minutes,
        token_budget=payload.token_budget,
        system_instruction=payload.system_instruction,
        is_published=payload.is_published,
    )
    db.add(challenge)
    await db.flush()

    for idx, tc in enumerate(payload.test_cases):
        db.add(
            TestCase(
                challenge_id=challenge.id,
                name=tc.name,
                visibility=tc.visibility,
                input_data=tc.input_data,
                expected_output=tc.expected_output,
                weight=tc.weight,
                timeout_seconds=tc.timeout_seconds,
                order_index=tc.order_index or idx,
            )
        )

    for bt in payload.bug_templates:
        db.add(
            BugTemplate(
                challenge_id=challenge.id,
                language=bt.language,
                title=bt.title,
                description=bt.description,
                bug_type=bt.bug_type,
                target_pattern=bt.target_pattern,
                replacement_code=bt.replacement_code,
                fallback_buggy_code=bt.fallback_buggy_code,
                expected_behavior_hint=bt.expected_behavior_hint,
                debug_test_cases=bt.debug_test_cases,
            )
        )

    db.add(
        Rubric(
            challenge_id=challenge.id,
            prompt_quality_max=payload.rubric.prompt_quality_max,
            prompt_improvement_max=payload.rubric.prompt_improvement_max,
            test_cases_max=payload.rubric.test_cases_max,
            debug_test_cases_max=payload.rubric.debug_test_cases_max,
            criteria=payload.rubric.criteria,
        )
    )

    await db.commit()
    return await get_challenge_by_id(db, challenge.id)


async def update_challenge(
    db: AsyncSession, challenge_id: str, payload: ChallengeUpdate
) -> Challenge:
    challenge = await get_challenge_by_id(db, challenge_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(challenge, field, value)
    await db.commit()
    return await get_challenge_by_id(db, challenge.id)
