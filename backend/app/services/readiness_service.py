"""Shared readiness calculation and progress snapshot persistence service."""

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError
from app.engines.readiness import ReadinessEngine
from app.models.assessment import SkillEvidence
from app.models.catalog import CareerRequirement, CareerRole, Skill, SkillDependency
from app.models.identity import Profile
from app.models.student_state import StudentSkill
from app.models.system import ProgressSnapshot


async def compute_and_optionally_snapshot_readiness(
    db: AsyncSession,
    *,
    profile: Profile,
    career_id: str | None = None,
    create_snapshot: bool = False,
    snapshot_reason: str = "recalculation",
) -> dict[str, Any]:
    target_id = career_id or profile.target_career_id
    if not target_id:
        first_career = (
            await db.execute(select(CareerRole).where(CareerRole.is_active.is_(True)).limit(1))
        ).scalar_one_or_none()
        if first_career is None:
            raise AppError("no_careers", "No active career roles configured.", 404)
        target_id = first_career.id

    career = (
        await db.execute(select(CareerRole).where(CareerRole.id == target_id))
    ).scalar_one_or_none()
    if career is None:
        raise AppError("career_not_found", "Target career role not found.", 404)

    reqs = list(
        (
            await db.execute(
                select(CareerRequirement).where(CareerRequirement.career_id == career.id)
            )
        ).scalars().all()
    )
    skills = list((await db.execute(select(Skill))).scalars().all())
    skills_by_id = {s.id: s for s in skills}
    deps = list((await db.execute(select(SkillDependency))).scalars().all())

    student_skills = list(
        (
            await db.execute(
                select(StudentSkill).where(StudentSkill.student_id == profile.id)
            )
        ).scalars().all()
    )
    student_skills_by_id = {ss.skill_id: ss for ss in student_skills}

    ev_rows = (
        await db.execute(
            select(SkillEvidence.skill_id, func.count(SkillEvidence.id))
            .where(
                SkillEvidence.student_id == profile.id,
                SkillEvidence.verification_status == "verified",
            )
            .group_by(SkillEvidence.skill_id)
        )
    ).all()
    evidence_count_by_skill = {row[0]: int(row[1]) for row in ev_rows}

    result = ReadinessEngine.calculate(
        career=career,
        requirements=reqs,
        skills_by_id=skills_by_id,
        student_skills_by_id=student_skills_by_id,
        dependencies=deps,
        evidence_count_by_skill=evidence_count_by_skill,
    )

    if create_snapshot:
        snap = ProgressSnapshot(
            student_id=profile.id,
            career_id=career.id,
            readiness_score=result["overall_readiness"],
            technical_score=result["technical_competency"],
            foundational_score=result["foundational_competency"],
            evidence_confidence=result["evidence_confidence"],
            skills_mastered_count=sum(
                1 for item in result["breakdown"] if item["verified_proficiency"] >= 0.80
            ),
            skills_gap_count=len(result["skill_gaps"]),
            snapshot_reason=snapshot_reason,
        )
        db.add(snap)
        await db.flush()

    return result
