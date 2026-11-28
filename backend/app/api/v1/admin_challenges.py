from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_roles
from app.core.database import get_db
from app.models.user import User
from app.schemas.challenge import ChallengeCreate, ChallengeOut, ChallengeUpdate
from app.services.challenge_service import (
    create_challenge,
    get_challenge_by_id,
    list_challenges,
    update_challenge,
)

router = APIRouter(prefix="/admin/challenges", tags=["Admin - Challenges"])


@router.post("", response_model=ChallengeOut, status_code=201)
async def create_new_challenge(
    payload: ChallengeCreate,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles("admin")),
) -> ChallengeOut:
    challenge = await create_challenge(db, payload)
    return ChallengeOut.model_validate(challenge)


@router.get("", response_model=list[ChallengeOut])
async def list_all_challenges(
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles("admin", "evaluator")),
) -> list[ChallengeOut]:
    challenges = await list_challenges(db, include_unpublished=True)
    return [ChallengeOut.model_validate(c) for c in challenges]


@router.get("/{challenge_id}", response_model=ChallengeOut)
async def get_challenge_detail(
    challenge_id: str,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles("admin", "evaluator")),
) -> ChallengeOut:
    challenge = await get_challenge_by_id(db, challenge_id)
    return ChallengeOut.model_validate(challenge)


@router.patch("/{challenge_id}", response_model=ChallengeOut)
async def patch_challenge(
    challenge_id: str,
    payload: ChallengeUpdate,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles("admin")),
) -> ChallengeOut:
    challenge = await update_challenge(db, challenge_id, payload)
    return ChallengeOut.model_validate(challenge)
