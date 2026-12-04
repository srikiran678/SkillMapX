"""Skill taxonomy and React Flow skill dependency map endpoints (/api/v1/skills, /api/v1/skill-map)."""

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_profile
from app.core.exceptions import AppError
from app.db.session import get_db
from app.engines.skill_graph import SkillGraphEngine
from app.models.assessment import SkillEvidence
from app.models.catalog import CareerRequirement, Skill, SkillDependency
from app.models.identity import Profile
from app.models.student_state import StudentSkill
from app.schemas.api import SelfReportSkillIn

skills_router = APIRouter(prefix="/skills", tags=["Skills"])
skill_map_router = APIRouter(prefix="/skill-map", tags=["Skill Map"])


@skills_router.get("")
async def list_skills(
    category: str | None = Query(default=None),
    difficulty: str | None = Query(default=None),
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(Skill)
    if category:
        stmt = stmt.where(Skill.category == category)
    if difficulty:
        stmt = stmt.where(Skill.difficulty == difficulty)
    if q:
        stmt = stmt.where(Skill.name.ilike(f"%{q}%"))
    rows = list((await db.execute(stmt.order_by(Skill.category, Skill.name))).scalars().all())
    total = len(rows)
    start = (page - 1) * page_size
    items = rows[start : start + page_size]

    return {
        "items": [
            {
                "id": s.id,
                "slug": s.slug,
                "name": s.name,
                "category": s.category,
                "description": s.description,
                "difficulty": s.difficulty,
                "proficiency_scale": s.proficiency_scale,
                "assessment_criteria": s.assessment_criteria,
                "career_relevance": s.career_relevance,
                "is_seeded": s.is_seeded,
            }
            for s in items
        ],
        "meta": {"page": page, "page_size": page_size, "total": total},
    }


@skills_router.get("/me")
async def get_my_skills(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list(
        (await db.execute(select(StudentSkill).where(StudentSkill.student_id == profile.id))).scalars().all()
    )
    skills = {s.id: s for s in (await db.execute(select(Skill))).scalars().all()}
    return {
        "items": [
            {
                "id": r.id,
                "skill_id": r.skill_id,
                "skill_name": skills[r.skill_id].name if r.skill_id in skills else "",
                "category": skills[r.skill_id].category if r.skill_id in skills else "",
                "self_reported_level": float(r.self_reported_level),
                "verified_proficiency": float(r.verified_proficiency),
                "confidence_score": float(r.confidence_score),
                "verification_tier": r.verification_tier,
                "last_assessed_at": r.last_assessed_at,
            }
            for r in rows
        ]
    }


@skills_router.get("/{skill_id}")
async def get_skill_detail(
    skill_id: str,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    skill = (await db.execute(select(Skill).where(Skill.id == skill_id))).scalar_one_or_none()
    if skill is None:
        raise AppError("skill_not_found", "Skill not found.", 404)

    deps = list(
        (
            await db.execute(
                select(SkillDependency).where(SkillDependency.skill_id == skill.id)
            )
        ).scalars().all()
    )
    all_skills = {s.id: s for s in (await db.execute(select(Skill))).scalars().all()}
    student_skill = (
        await db.execute(
            select(StudentSkill).where(
                StudentSkill.student_id == profile.id,
                StudentSkill.skill_id == skill.id,
            )
        )
    ).scalar_one_or_none()
    evidence = list(
        (
            await db.execute(
                select(SkillEvidence)
                .where(
                    SkillEvidence.student_id == profile.id,
                    SkillEvidence.skill_id == skill.id,
                )
                .order_by(SkillEvidence.created_at.desc())
            )
        ).scalars().all()
    )

    return {
        "skill": {
            "id": skill.id,
            "slug": skill.slug,
            "name": skill.name,
            "category": skill.category,
            "description": skill.description,
            "difficulty": skill.difficulty,
            "proficiency_scale": skill.proficiency_scale,
            "assessment_criteria": skill.assessment_criteria,
            "career_relevance": skill.career_relevance,
        },
        "prerequisites": [
            {
                "id": d.prerequisite_skill_id,
                "name": all_skills[d.prerequisite_skill_id].name,
                "relationship_type": d.relationship_type,
            }
            for d in deps
            if d.prerequisite_skill_id in all_skills
        ],
        "student_state": (
            {
                "self_reported_level": float(student_skill.self_reported_level),
                "verified_proficiency": float(student_skill.verified_proficiency),
                "confidence_score": float(student_skill.confidence_score),
                "verification_tier": student_skill.verification_tier,
                "last_assessed_at": student_skill.last_assessed_at,
            }
            if student_skill
            else None
        ),
        "evidence": [
            {
                "id": e.id,
                "evidence_type": e.evidence_type,
                "score": float(e.score),
                "normalized_score": float(e.normalized_score),
                "verification_status": e.verification_status,
                "verification_tier": e.verification_tier,
                "created_at": e.created_at,
            }
            for e in evidence
        ],
    }


@skills_router.put("/me/{skill_id}")
async def upsert_self_reported_skill(
    skill_id: str,
    payload: SelfReportSkillIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    skill = (await db.execute(select(Skill).where(Skill.id == skill_id))).scalar_one_or_none()
    if skill is None:
        raise AppError("skill_not_found", "Skill not found.", 404)

    ss = (
        await db.execute(
            select(StudentSkill).where(
                StudentSkill.student_id == profile.id,
                StudentSkill.skill_id == skill.id,
            )
        )
    ).scalar_one_or_none()
    if ss is None:
        ss = StudentSkill(
            student_id=profile.id,
            skill_id=skill.id,
            self_reported_level=round(payload.self_reported_level, 3),
            verified_proficiency=0.0,
            confidence_score=0.0,
            verification_tier="self_reported",
        )
        db.add(ss)
    else:
        ss.self_reported_level = round(payload.self_reported_level, 3)
    await db.flush()
    return {
        "skill_id": skill.id,
        "self_reported_level": float(ss.self_reported_level),
        "verified_proficiency": float(ss.verified_proficiency),
        "verification_tier": ss.verification_tier,
    }


@skill_map_router.get("")
async def get_skill_map(
    career_id: str | None = Query(default=None),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    target_career_id = career_id or profile.target_career_id
    skills = list((await db.execute(select(Skill))).scalars().all())
    deps = list((await db.execute(select(SkillDependency))).scalars().all())
    student_skills = list(
        (await db.execute(select(StudentSkill).where(StudentSkill.student_id == profile.id))).scalars().all()
    )
    reqs = (
        list(
            (
                await db.execute(
                    select(CareerRequirement).where(CareerRequirement.career_id == target_career_id)
                )
            ).scalars().all()
        )
        if target_career_id
        else []
    )
    graph = SkillGraphEngine.build_student_skill_map(
        skills=skills,
        dependencies=deps,
        student_skills=student_skills,
        career_requirements=reqs,
    )
    graph["career_id"] = target_career_id
    return graph
