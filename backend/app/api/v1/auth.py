"""Health check and authentication session endpoints (/api/v1/auth, /api/v1/health)."""

import httpx
from fastapi import APIRouter, Depends, Request
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_profile
from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.rate_limit import enforce_standard_rate_limit
from app.db.session import get_db
from app.models.identity import Profile, UserPreference
from app.schemas.api import AuthRegisterIn, ProfileOut
from app.services.audit import record_audit_log

health_router = APIRouter(tags=["Health"])
auth_router = APIRouter(prefix="/auth", tags=["Auth"])


@health_router.get("/health")
async def api_health(db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    await db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected", "version": "v1"}


@auth_router.post("/register", status_code=201)
async def register_without_email_verification(
    payload: AuthRegisterIn,
    request: Request,
    _: None = Depends(enforce_standard_rate_limit),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str | bool]:
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise AppError(
            "supabase_admin_not_configured",
            "Server-side registration requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
            503,
        )

    admin_url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/admin/users"
    headers = {
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
    }
    normalized_email = payload.email.strip().lower()
    body = {
        "email": normalized_email,
        "password": payload.password,
        "email_confirm": True,
        "user_metadata": {"full_name": payload.full_name.strip()},
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(admin_url, json=body, headers=headers)

    if resp.status_code >= 400:
        detail = ""
        try:
            err_json = resp.json()
            detail = str(err_json.get("msg") or err_json.get("message") or err_json)
        except Exception:
            detail = resp.text
        low = detail.lower()
        if "already" in low or "exists" in low or resp.status_code == 422:
            raise AppError(
                "email_exists",
                "An account with this email already exists. Please sign in instead.",
                409,
            )
        raise AppError("registration_failed", detail or "Account creation failed.", resp.status_code)

    created_user = resp.json()
    uid = str(created_user.get("id") or "")
    if not uid:
        raise AppError("registration_failed", "Supabase did not return a valid user ID.", 502)

    existing_profile = (
        await db.execute(select(Profile).where(Profile.id == uid))
    ).scalar_one_or_none()
    if existing_profile is None:
        db.add(
            Profile(
                id=uid,
                email=normalized_email,
                full_name=payload.full_name.strip(),
                role="student",
            )
        )
        await db.flush()
        db.add(UserPreference(user_id=uid))
        await db.flush()

    await record_audit_log(
        db,
        actor_id=uid,
        action="auth.register",
        resource_type="profile",
        resource_id=uid,
        ip_address=get_client_ip(request),
    )
    return {"user_id": uid, "email": normalized_email, "email_confirmed": True}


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
