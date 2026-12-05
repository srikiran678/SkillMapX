"""Student profile and intelligent onboarding endpoints (/api/v1/profiles)."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.gemini_client import GeminiClient
from app.agents.workflows import OnboardingAnalysisAgent
from app.api.deps import get_client_ip, get_current_profile
from app.core.exceptions import AppError
from app.core.rate_limit import enforce_ai_rate_limit, enforce_standard_rate_limit
from app.db.session import get_db
from app.models.catalog import CareerRole, Skill
from app.models.identity import Profile, UserPreference
from app.models.student_state import CareerRecommendation, StudentSkill
from app.schemas.api import (
    CareerRecommendationOut,
    OnboardingSubmitIn,
    PreferencesOut,
    PreferencesUpdateIn,
    ProfileOut,
    ProfileUpdateIn,
)
from app.services.audit import record_audit_log
from app.services.readiness_service import compute_and_optionally_snapshot_readiness

router = APIRouter(prefix="/profiles", tags=["Profiles"])


def get_gemini_client() -> GeminiClient:
    return GeminiClient()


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


async def _generate_and_save_recommendations(
    db: AsyncSession,
    *,
    gemini: GeminiClient,
    profile: Profile,
    pref: UserPreference,
) -> list[CareerRecommendation]:
    careers = list((await db.execute(select(CareerRole).where(CareerRole.is_active.is_(True)))).scalars().all())
    career_by_slug = {c.slug: c for c in careers}
    run, ai_out = await OnboardingAnalysisAgent.recommend(
        db,
        gemini,
        student_id=profile.id,
        profile_context={
            "degree": profile.degree,
            "department": profile.branch,
            "college_name": profile.college_name,
            "graduation_year": profile.graduation_year,
            "experience_level": pref.experience_level,
            "development_experience": pref.development_experience,
            "programming_languages": pref.programming_languages,
            "interests": pref.interests,
            "career_goals": pref.career_goals,
            "preferred_industries": pref.preferred_industries,
            "post_grad_preference": pref.post_grad_preference,
            "weekly_study_hours": pref.weekly_study_hours,
            "preferred_learning_methods": pref.preferred_learning_methods,
        },
        available_careers=[{"slug": c.slug, "title": c.title, "category": c.category} for c in careers],
    )
    await db.execute(delete(CareerRecommendation).where(CareerRecommendation.student_id == profile.id))
    saved: list[CareerRecommendation] = []
    for item in ai_out.recommended_careers:
        matched = career_by_slug.get(item.career_slug)
        rec = CareerRecommendation(
            student_id=profile.id,
            career_id=matched.id if matched else None,
            career_name=matched.title if matched else item.career_name,
            compatibility_score=round(float(item.compatibility_score), 2),
            explanation=item.explanation,
            recommended_skills=item.recommended_skills,
            roadmap_summary=item.roadmap_summary,
            is_ai_generated=True,
            agent_run_id=run.id,
        )
        db.add(rec)
        saved.append(rec)
    await db.flush()
    return saved


@router.get("/me/recommendations", response_model=list[CareerRecommendationOut])
async def list_my_recommendations(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> list[CareerRecommendationOut]:
    rows = list(
        (
            await db.execute(
                select(CareerRecommendation)
                .where(CareerRecommendation.student_id == profile.id)
                .order_by(CareerRecommendation.compatibility_score.desc())
            )
        ).scalars().all()
    )
    return [CareerRecommendationOut.model_validate(r) for r in rows]


@router.post("/me/recommendations/generate", response_model=list[CareerRecommendationOut])
async def generate_my_recommendations(
    _: None = Depends(enforce_ai_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
) -> list[CareerRecommendationOut]:
    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == profile.id))
    ).scalar_one_or_none()
    if pref is None:
        pref = UserPreference(user_id=profile.id)
        db.add(pref)
        await db.flush()
    saved = await _generate_and_save_recommendations(db, gemini=gemini, profile=profile, pref=pref)
    return [CareerRecommendationOut.model_validate(r) for r in saved]


@router.post("/onboarding")
async def complete_onboarding(
    payload: OnboardingSubmitIn,
    request: Request,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
) -> dict:
    if payload.full_name:
        profile.full_name = payload.full_name
    profile.education_level = payload.education_level
    profile.degree = payload.degree
    profile.branch = payload.branch
    profile.academic_year = payload.academic_year
    profile.college_name = payload.college_name
    profile.location = payload.location
    profile.graduation_year = payload.graduation_year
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
    pref.development_experience = payload.development_experience
    pref.programming_languages = payload.programming_languages
    pref.preferred_programming_language = payload.preferred_programming_language
    pref.preferred_learning_methods = payload.preferred_learning_methods
    pref.interests = payload.interests
    pref.career_goals = payload.career_goals
    pref.target_companies = payload.target_companies
    pref.target_salary = payload.target_salary
    pref.preferred_industries = payload.preferred_industries
    pref.post_grad_preference = payload.post_grad_preference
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

    recommendations_out: list[dict] = []
    ai_status = "skipped"
    if payload.generate_ai_recommendations:
        if gemini._client is not None or type(gemini) is not GeminiClient:
            saved_recs = await _generate_and_save_recommendations(
                db, gemini=gemini, profile=profile, pref=pref
            )
            recommendations_out = [
                CareerRecommendationOut.model_validate(r).model_dump() for r in saved_recs
            ]
            ai_status = "generated"
        else:
            ai_status = "gemini_not_configured"

    await record_audit_log(
        db,
        actor_id=profile.id,
        action="profile.onboarding_completed",
        resource_type="profile",
        resource_id=profile.id,
        metadata={"initialized_skills": initialized, "ai_status": ai_status},
        ip_address=get_client_ip(request),
    )
    return {
        "profile": ProfileOut.model_validate(profile).model_dump(),
        "preferences": PreferencesOut.model_validate(pref).model_dump(),
        "initialized_skills_count": initialized,
        "readiness": readiness,
        "recommendations": recommendations_out,
        "ai_status": ai_status,
    }
