from fastapi import Depends, Header
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    db: AsyncSession = Depends(get_db),
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    x_demo_email: str | None = Header(default=None),
) -> User:
    if creds is not None:
        payload = decode_access_token(creds.credentials)
        user_id = payload.get("sub")
        res = await db.execute(select(User).where(User.id == user_id))
        user = res.scalar_one_or_none()
        if user is None:
            raise UnauthorizedError("User not found for token")
        return user

    settings = get_settings()
    if settings.environment == "development" and x_demo_email:
        res = await db.execute(select(User).where(User.email == x_demo_email))
        user = res.scalar_one_or_none()
        if user is not None:
            return user

    raise UnauthorizedError("Authentication required")


def require_roles(*allowed_roles: str):
    async def _guard(user: User = Depends(get_current_user)) -> User:
        if user.role not in allowed_roles:
            raise ForbiddenError(f"Role '{user.role}' does not have access to this resource")
        return user

    return _guard
