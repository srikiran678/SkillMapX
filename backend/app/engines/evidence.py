"""Evidence-based competency verification engine."""

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.assessment import SkillEvidence
from app.models.student_state import StudentSkill


class EvidenceEngine:
    """Persists evidence records and recalculates verified proficiency deterministically."""

    @staticmethod
    def determine_tier(evidence_type: str, verified_by_admin: bool = False) -> str:
        if evidence_type == "instructor_verification" and verified_by_admin:
            return "externally_verified"
        if evidence_type in {
            "assessment_result",
            "coding_submission",
            "practical_assignment",
            "project_demo",
            "github_project",
            "portfolio_link",
            "certification",
        }:
            return "assessment_demonstrated"
        return "self_reported"

    @classmethod
    async def record_and_update_skill(
        cls,
        db: AsyncSession,
        *,
        student_id: str,
        skill_id: str,
        evidence_type: str,
        submission: dict[str, Any],
        evaluation: dict[str, Any],
        score: float,
        normalized_score: float,
        evaluation_criteria: list[str],
        verification_status: str = "verified",
        verification_tier: str | None = None,
        source_attempt_id: str | None = None,
        source_submission_id: str | None = None,
    ) -> SkillEvidence:
        norm = min(1.0, max(0.0, float(normalized_score)))
        tier = verification_tier or cls.determine_tier(evidence_type)

        evidence = SkillEvidence(
            student_id=student_id,
            skill_id=skill_id,
            evidence_type=evidence_type,
            submission=submission,
            evaluation=evaluation,
            score=round(float(score), 2),
            normalized_score=round(norm, 3),
            verification_status=verification_status,
            verification_tier=tier,
            evaluation_criteria=evaluation_criteria,
            source_attempt_id=source_attempt_id,
            source_submission_id=source_submission_id,
        )
        db.add(evidence)
        await db.flush()

        if verification_status == "verified":
            await cls.recalculate_student_skill(db, student_id=student_id, skill_id=skill_id)
        return evidence

    @classmethod
    async def recalculate_student_skill(
        cls,
        db: AsyncSession,
        *,
        student_id: str,
        skill_id: str,
    ) -> StudentSkill:
        """Aggregates verified SkillEvidence records into StudentSkill proficiency & confidence."""
        result = await db.execute(
            select(SkillEvidence)
            .where(
                SkillEvidence.student_id == student_id,
                SkillEvidence.skill_id == skill_id,
                SkillEvidence.verification_status == "verified",
            )
            .order_by(SkillEvidence.created_at.desc())
        )
        records = list(result.scalars().all())

        ss_result = await db.execute(
            select(StudentSkill).where(
                StudentSkill.student_id == student_id,
                StudentSkill.skill_id == skill_id,
            )
        )
        ss = ss_result.scalar_one_or_none()
        if ss is None:
            ss = StudentSkill(student_id=student_id, skill_id=skill_id)
            db.add(ss)

        if not records:
            await db.flush()
            return ss

        # Weight most recent evidence highest (exponentially decaying weights 1.0, 0.7, 0.49...)
        weighted_sum = 0.0
        weight_total = 0.0
        for idx, rec in enumerate(records[:10]):
            w = 0.7**idx
            weighted_sum += float(rec.normalized_score) * w
            weight_total += w

        prof = round(min(1.0, max(0.0, weighted_sum / weight_total)), 3)
        tiers = {r.verification_tier for r in records}
        best_tier = (
            "externally_verified"
            if "externally_verified" in tiers
            else "assessment_demonstrated"
        )
        unique_types = len({r.evidence_type for r in records})
        confidence = round(min(100.0, 55.0 + len(records) * 10.0 + unique_types * 8.0), 2)

        ss.verified_proficiency = prof
        ss.verification_tier = best_tier
        ss.confidence_score = confidence
        ss.last_assessed_at = datetime.now(UTC)
        await db.flush()
        return ss
