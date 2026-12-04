"""Career intelligence exploration and comparison endpoints (/api/v1/careers)."""

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_profile
from app.core.exceptions import AppError
from app.db.session import get_db
from app.models.catalog import CareerRequirement, CareerRole, Skill
from app.models.identity import Profile
from app.schemas.api import CareerCompareIn, CareerSelectIn
from app.services.readiness_service import compute_and_optionally_snapshot_readiness

router = APIRouter(prefix="/careers", tags=["Careers"])


@router.get("")
async def list_careers(
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(CareerRole).where(CareerRole.is_active.is_(True))
    if category:
        stmt = stmt.where(CareerRole.category == category)
    if q:
        stmt = stmt.where(CareerRole.title.ilike(f"%{q}%"))
    all_rows = list((await db.execute(stmt.order_by(CareerRole.title))).scalars().all())
    total = len(all_rows)
    start = (page - 1) * page_size
    items = all_rows[start : start + page_size]

    reqs_all = list((await db.execute(select(CareerRequirement))).scalars().all())
    req_counts: dict[str, int] = {}
    for r in reqs_all:
        req_counts[r.career_id] = req_counts.get(r.career_id, 0) + 1

    return {
        "items": [
            {
                "id": c.id,
                "slug": c.slug,
                "title": c.title,
                "category": c.category,
                "description": c.description,
                "assessment_requirements": c.assessment_requirements,
                "portfolio_suggestions": c.portfolio_suggestions,
                "is_seeded": c.is_seeded,
                "skill_count": req_counts.get(c.id, 0),
                "benchmark_disclaimer": "Reference benchmark curated by SkillMap X; editable by administrators.",
            }
            for c in items
        ],
        "meta": {"page": page, "page_size": page_size, "total": total},
    }


@router.get("/{career_id}")
async def get_career_detail(
    career_id: str,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    career = (
        await db.execute(select(CareerRole).where(CareerRole.id == career_id))
    ).scalar_one_or_none()
    if career is None:
        raise AppError("career_not_found", "Career role not found.", 404)

    reqs = list(
        (await db.execute(select(CareerRequirement).where(CareerRequirement.career_id == career.id))).scalars().all()
    )
    skills = {s.id: s for s in (await db.execute(select(Skill))).scalars().all()}

    requirements_out: list[dict[str, Any]] = []
    for r in reqs:
        s = skills.get(r.skill_id)
        if not s:
            continue
        requirements_out.append(
            {
                "id": r.id,
                "skill_id": s.id,
                "skill_slug": s.slug,
                "skill_name": s.name,
                "skill_category": s.category,
                "difficulty": s.difficulty,
                "requirement_type": r.requirement_type,
                "recommended_proficiency": float(r.recommended_proficiency),
                "importance_weight": float(r.importance_weight),
            }
        )
    requirements_out.sort(key=lambda x: (-x["importance_weight"], x["skill_name"]))

    return {
        "id": career.id,
        "slug": career.slug,
        "title": career.title,
        "category": career.category,
        "description": career.description,
        "assessment_requirements": career.assessment_requirements,
        "portfolio_suggestions": career.portfolio_suggestions,
        "is_seeded": career.is_seeded,
        "benchmark_disclaimer": "Curated SkillMap X career reference; not an authoritative universal standard.",
        "requirements": requirements_out,
    }


@router.post("/compare")
async def compare_careers(
    payload: CareerCompareIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    comparisons = []
    for cid in payload.career_ids:
        readiness = await compute_and_optionally_snapshot_readiness(
            db, profile=profile, career_id=cid, create_snapshot=False
        )
        comparisons.append(readiness)

    # Compute overlapping vs unique skill requirements
    skill_sets = {
        c["career_id"]: {b["skill_name"] for b in c["breakdown"]} for c in comparisons
    }
    shared_skills = sorted(set.intersection(*skill_sets.values())) if skill_sets else []
    return {
        "comparisons": comparisons,
        "shared_skills": shared_skills,
    }


@router.post("/select-target")
async def select_target_career(
    payload: CareerSelectIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    career = (
        await db.execute(select(CareerRole).where(CareerRole.id == payload.career_id))
    ).scalar_one_or_none()
    if career is None:
        raise AppError("career_not_found", "Career role not found.", 404)
    profile.target_career_id = career.id
    await db.flush()
    readiness = await compute_and_optionally_snapshot_readiness(
        db,
        profile=profile,
        career_id=career.id,
        create_snapshot=True,
        snapshot_reason="target_career_selected",
    )
    return {"target_career_id": career.id, "career_title": career.title, "readiness": readiness}
