"""Student profile and intelligent onboarding endpoints (/api/v1/profiles)."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_profile
from app.core.exceptions import AppError
from app.core.rate_limit import enforce_standard_rate_limit
from app.db.session import get_db
from app.models.catalog import CareerRole, Skill
from app.models.identity import Profile, UserPreference
from app.models.student_state import StudentSkill
from app.schemas.api import (
    OnboardingSubmitIn,
    PreferencesOut,
    PreferencesUpdateIn,
    ProfileOut,
    ProfileUpdateIn,
)
from app.services.audit import record_audit_log
from app.services.readiness_service import compute_and_optionally_snapshot_readiness

router = APIRouter(prefix="/profiles", tags=["Profiles"])


@router.get("/me", response_model=ProfileOut)
async def get_my_profile(
    profile: Profile = Depends(get_current_profile),
) -> ProfileOut:
    return ProfileOut.model_validate(profile)


@router.patch("/me", response_model=ProfileOut)
async def update_my_profile(
    payload: ProfileUpdateIn,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> ProfileOut:
    data = payload.model_dump(exclude_unset=True)
    if "target_career_id" in data and data["target_career_id"]:
        exists = (
            await db.execute(select(CareerRole).where(CareerRole.id == data["target_career_id"]))
        ).scalar_one_or_none()
        if exists is None:
            raise AppError("career_not_found", "Selected target career does not exist.", 404)
    for k, v in data.items():
        setattr(profile, k, v)
    await db.flush()
    return ProfileOut.model_validate(profile)


@router.get("/me/preferences", response_model=PreferencesOut)
async def get_my_preferences(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> PreferencesOut:
    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == profile.id))
    ).scalar_one_or_none()
    if pref is None:
        pref = UserPreference(user_id=profile.id)
        db.add(pref)
        await db.flush()
    return PreferencesOut.model_validate(pref)


@router.patch("/me/preferences", response_model=PreferencesOut)
async def update_my_preferences(
    payload: PreferencesUpdateIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> PreferencesOut:
    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == profile.id))
    ).scalar_one_or_none()
    if pref is None:
        pref = UserPreference(user_id=profile.id)
        db.add(pref)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(pref, k, v)
    await db.flush()
    return PreferencesOut.model_validate(pref)


@router.post("/onboarding")
async def complete_onboarding(
    payload: OnboardingSubmitIn,
    request: Request,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict:
    if payload.full_name:
        profile.full_name = payload.full_name
    profile.education_level = payload.education_level
    profile.degree = payload.degree
    profile.branch = payload.branch
    profile.academic_year = payload.academic_year
    if payload.target_career_id:
        career = (
            await db.execute(select(CareerRole).where(CareerRole.id == payload.target_career_id))
        ).scalar_one_or_none()
        if career is None:
            raise AppError("career_not_found", "Target career not found.", 404)
        profile.target_career_id = career.id
    profile.onboarding_completed = True

    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == profile.id))
    ).scalar_one_or_none()
    if pref is None:
        pref = UserPreference(user_id=profile.id)
        db.add(pref)
    pref.weekly_study_hours = payload.weekly_study_hours
    pref.experience_level = payload.experience_level
    pref.preferred_learning_methods = payload.preferred_learning_methods
    pref.interests = payload.interests
    pref.career_goals = payload.career_goals
    pref.current_projects = payload.current_projects
    pref.existing_certifications = payload.existing_certifications

    # Initialize self-reported skills (never marked as verified)
    valid_skills = {
        s.id for s in (await db.execute(select(Skill))).scalars().all()
    }
    initialized = 0
    for item in payload.skills:
        if item.skill_id not in valid_skills:
            continue
        ss = (
            await db.execute(
                select(StudentSkill).where(
                    StudentSkill.student_id == profile.id,
                    StudentSkill.skill_id == item.skill_id,
                )
            )
        ).scalar_one_or_none()
        if ss is None:
            ss = StudentSkill(
                student_id=profile.id,
                skill_id=item.skill_id,
                self_reported_level=round(item.self_reported_level, 3),
                verified_proficiency=0.0,
                confidence_score=0.0,
                verification_tier="self_reported",
            )
            db.add(ss)
        else:
            ss.self_reported_level = round(item.self_reported_level, 3)
        initialized += 1

    await db.flush()
    readiness = None
    if profile.target_career_id:
        readiness = await compute_and_optionally_snapshot_readiness(
            db,
            profile=profile,
            career_id=profile.target_career_id,
            create_snapshot=True,
            snapshot_reason="onboarding_completed",
        )

    await record_audit_log(
        db,
        actor_id=profile.id,
        action="profile.onboarding_completed",
        resource_type="profile",
        resource_id=profile.id,
        metadata={"initialized_skills": initialized},
        ip_address=get_client_ip(request),
    )
    return {
        "profile": ProfileOut.model_validate(profile).model_dump(),
        "initialized_skills_count": initialized,
        "readiness": readiness,
    }
