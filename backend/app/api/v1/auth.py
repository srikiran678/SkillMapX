"""Health check and authentication session endpoints (/api/v1/auth, /api/v1/health)."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_profile
from app.core.rate_limit import enforce_standard_rate_limit
from app.db.session import get_db
from app.models.identity import Profile
from app.schemas.api import ProfileOut
from app.services.audit import record_audit_log

health_router = APIRouter(tags=["Health"])
auth_router = APIRouter(prefix="/auth", tags=["Auth"])


@health_router.get("/health")
async def api_health(db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    await db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected", "version": "v1"}


@auth_router.get("/session", response_model=ProfileOut)
async def get_session(
    request: Request,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
) -> ProfileOut:
    return ProfileOut.model_validate(profile)


@auth_router.post("/verify-token", response_model=ProfileOut)
async def verify_token(
    request: Request,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    await record_audit_log(
        db,
        actor_id=profile.id,
        action="auth.verify_token",
        resource_type="profile",
        resource_id=profile.id,
        ip_address=get_client_ip(request),
    )
    return ProfileOut.model_validate(profile)


@auth_router.post("/logout")
async def logout_audit(
    request: Request,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    await record_audit_log(
        db,
        actor_id=profile.id,
        action="auth.logout",
        resource_type="profile",
        resource_id=profile.id,
        ip_address=get_client_ip(request),
    )
    return {"status": "logged_out"}
