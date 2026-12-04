"""Deterministic Career Readiness & Explainability Scoring Engine."""

from datetime import UTC, datetime
from typing import Any


class ReadinessEngine:
    """Computes transparent, reproducible career readiness & evidence confidence scores.

    Formula:
      Career Readiness = (Sum of Skill Weight * Effective Verified Proficiency) / (Sum of Skill Weights) * 100
    Never allows LLMs to invent or directly alter numerical scores.
    """

    FOUNDATIONAL_CATEGORIES = {
        "Computer Science Fundamentals",
        "Data Structures and Algorithms",
        "Communication",
        "Problem Solving",
        "Professional Skills",
    }

    TIER_CONFIDENCE_WEIGHT = {
        "externally_verified": 1.0,
        "assessment_demonstrated": 0.85,
        "ai_inferred": 0.25,
        "self_reported": 0.15,
        "unassessed": 0.0,
    }

    @classmethod
    def _recency_multiplier(cls, last_assessed_at: datetime | None, now: datetime) -> float:
        if last_assessed_at is None:
            return 1.0
        if last_assessed_at.tzinfo is None:
            last_assessed_at = last_assessed_at.replace(tzinfo=UTC)
        age_days = max(0.0, (now - last_assessed_at).total_seconds() / 86400.0)
        if age_days <= 90.0:
            return 1.0
        # Gentle decay after 90 days down to floor of 0.75
        decay = 1.0 - min(0.25, ((age_days - 90.0) / 365.0) * 0.25)
        return round(max(0.75, decay), 4)

    @classmethod
    def calculate(
        cls,
        *,
        career: Any,
        requirements: list[Any],
        skills_by_id: dict[str, Any],
        student_skills_by_id: dict[str, Any],
        dependencies: list[Any],
        evidence_count_by_skill: dict[str, int] | None = None,
        now: datetime | None = None,
    ) -> dict[str, Any]:
        now = now or datetime.now(UTC)
        evidence_count_by_skill = evidence_count_by_skill or {}

        prereqs_by_skill: dict[str, list[str]] = {}
        for dep in dependencies:
            if dep.relationship_type == "prerequisite":
                prereqs_by_skill.setdefault(dep.skill_id, []).append(dep.prerequisite_skill_id)

        total_weight = 0.0
        weighted_prof_sum = 0.0

        tech_weight = 0.0
        tech_sum = 0.0
        found_weight = 0.0
        found_sum = 0.0

        confidence_weight_total = 0.0
        confidence_weighted_sum = 0.0

        skill_breakdown: list[dict[str, Any]] = []
        skill_gaps: list[dict[str, Any]] = []
        strongest_skills: list[dict[str, Any]] = []
        weakest_skills: list[dict[str, Any]] = []
        recommended_actions: list[str] = []

        for req in requirements:
            skill = skills_by_id.get(req.skill_id)
            if skill is None:
                continue

            weight = float(req.importance_weight)
            target = float(req.recommended_proficiency)
            ss = student_skills_by_id.get(req.skill_id)

            raw_verified = float(ss.verified_proficiency) if ss else 0.0
            self_reported = float(ss.self_reported_level) if ss else 0.0
            tier = ss.verification_tier if ss else "unassessed"
            last_assessed = ss.last_assessed_at if ss else None

            # Only demonstrated or externally verified skills count as verified proficiency
            is_verified_tier = tier in {"assessment_demonstrated", "externally_verified"}
            base_verified = raw_verified if is_verified_tier else 0.0

            recency_factor = cls._recency_multiplier(last_assessed, now)
            prereq_ids = prereqs_by_skill.get(req.skill_id, [])
            missing_prereqs = []
            for pid in prereq_ids:
                pss = student_skills_by_id.get(pid)
                p_val = (
                    float(pss.verified_proficiency)
                    if pss and pss.verification_tier in {"assessment_demonstrated", "externally_verified"}
                    else 0.0
                )
                if p_val < 0.50:
                    p_skill = skills_by_id.get(pid)
                    missing_prereqs.append(p_skill.name if p_skill else pid)

            prereq_multiplier = 0.85 if (missing_prereqs and base_verified > 0) else 1.0
            effective_proficiency = round(
                min(1.0, max(0.0, base_verified * recency_factor * prereq_multiplier)),
                4,
            )

            total_weight += weight
            weighted_prof_sum += weight * effective_proficiency

            if req.requirement_type == "foundational" or skill.category in cls.FOUNDATIONAL_CATEGORIES:
                found_weight += weight
                found_sum += weight * effective_proficiency
            else:
                tech_weight += weight
                tech_sum += weight * effective_proficiency

            # Evidence confidence computed independently of readiness score
            ev_count = evidence_count_by_skill.get(req.skill_id, 0)
            tier_conf = cls.TIER_CONFIDENCE_WEIGHT.get(tier, 0.0)
            diversity_bonus = min(0.15, ev_count * 0.05) if is_verified_tier else 0.0
            skill_confidence = min(1.0, tier_conf * recency_factor + diversity_bonus)
            confidence_weight_total += weight
            confidence_weighted_sum += weight * skill_confidence

            gap_delta = round(max(0.0, target - effective_proficiency), 3)
            item = {
                "skill_id": skill.id,
                "skill_slug": skill.slug,
                "skill_name": skill.name,
                "category": skill.category,
                "requirement_type": req.requirement_type,
                "importance_weight": weight,
                "recommended_proficiency": target,
                "verified_proficiency": round(effective_proficiency, 3),
                "raw_verified_proficiency": round(raw_verified, 3),
                "self_reported_level": round(self_reported, 3),
                "verification_tier": tier,
                "evidence_count": ev_count,
                "recency_factor": recency_factor,
                "prereq_multiplier": prereq_multiplier,
                "missing_prerequisites": missing_prereqs,
                "gap": gap_delta,
                "contribution_pct": 0.0,  # populated after total_weight known
            }
            skill_breakdown.append(item)

        overall_readiness = round((weighted_prof_sum / total_weight) * 100.0, 2) if total_weight > 0 else 0.0
        technical_competency = round((tech_sum / tech_weight) * 100.0, 2) if tech_weight > 0 else overall_readiness
        foundational_competency = round((found_sum / found_weight) * 100.0, 2) if found_weight > 0 else overall_readiness
        evidence_confidence = (
            round((confidence_weighted_sum / confidence_weight_total) * 100.0, 2)
            if confidence_weight_total > 0
            else 0.0
        )

        for item in skill_breakdown:
            if total_weight > 0:
                item["contribution_pct"] = round(
                    ((item["importance_weight"] * item["verified_proficiency"]) / total_weight) * 100.0,
                    2,
                )
            if item["gap"] > 0.05:
                skill_gaps.append(item)
            if item["verified_proficiency"] >= 0.60:
                strongest_skills.append(item)
            else:
                weakest_skills.append(item)

        skill_gaps.sort(key=lambda x: (-x["importance_weight"] * x["gap"], -x["gap"]))
        strongest_skills.sort(key=lambda x: (-x["verified_proficiency"], -x["importance_weight"]))
        weakest_skills.sort(key=lambda x: (x["verified_proficiency"], -x["importance_weight"]))

        for gap in skill_gaps[:4]:
            if gap["missing_prerequisites"]:
                recommended_actions.append(
                    f"Complete prerequisite(s) {', '.join(gap['missing_prerequisites'])} before assessing {gap['skill_name']}."
                )
            elif gap["verification_tier"] in {"self_reported", "ai_inferred", "unassessed"}:
                recommended_actions.append(
                    f"Verify {gap['skill_name']} via a practical assessment (weight {gap['importance_weight']})."
                )
            else:
                recommended_actions.append(
                    f"Close {gap['skill_name']} gap ({int(gap['verified_proficiency']*100)}% vs {int(gap['recommended_proficiency']*100)}% target) with targeted practice."
                )

        return {
            "career_id": career.id,
            "career_title": career.title,
            "formula": "SUM(importance_weight * effective_verified_proficiency) / SUM(importance_weight) * 100",
            "overall_readiness": overall_readiness,
            "technical_competency": technical_competency,
            "foundational_competency": foundational_competency,
            "evidence_confidence": evidence_confidence,
            "total_weight": round(total_weight, 2),
            "skills_assessed_count": sum(1 for i in skill_breakdown if i["verified_proficiency"] > 0),
            "skills_total_count": len(skill_breakdown),
            "skill_gaps": skill_gaps,
            "strongest_skills": strongest_skills[:5],
            "weakest_skills": weakest_skills[:5],
            "recommended_next_actions": recommended_actions,
            "breakdown": skill_breakdown,
        }
