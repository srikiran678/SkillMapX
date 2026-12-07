"""FastAPI dependencies for authentication, RBAC, and DB sessions."""


from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import TokenPrincipal, decode_supabase_jwt
from app.db.session import get_db
from app.models.identity import Profile, UserPreference

bearer_scheme = HTTPBearer(auto_error=False)


async def get_token_principal(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> TokenPrincipal:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization bearer token required",
        )
    return decode_supabase_jwt(credentials.credentials)


async def get_current_profile(
    principal: TokenPrincipal = Depends(get_token_principal),
    db: AsyncSession = Depends(get_db),
) -> Profile:
    """Loads the authenticated user's profile (auto-provisioning on first authenticated call)."""
    result = await db.execute(select(Profile).where(Profile.id == principal.user_id))
    profile = result.scalar_one_or_none()
    if profile is None:
        email = principal.email or f"{principal.user_id}@placeholder.local"
        fallback_name = email.split("@")[0] if "@" in email else "Student"
        profile = Profile(
            id=principal.user_id,
            email=email,
            full_name=principal.full_name.strip() or fallback_name,
            role="student",
        )
        db.add(profile)
        await db.flush()
        db.add(UserPreference(user_id=profile.id))
        await db.flush()
    return profile


async def require_admin(
    profile: Profile = Depends(get_current_profile),
) -> Profile:
    """Enforces server-side administrator RBAC."""
    if profile.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required",
        )
    return profile


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
