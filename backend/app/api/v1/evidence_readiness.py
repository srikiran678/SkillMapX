"""Evidence verification and Career Readiness Engine endpoints (/api/v1/evidence, /api/v1/readiness)."""

from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, get_current_profile
from app.core.exceptions import AppError
from app.core.rate_limit import enforce_standard_rate_limit
from app.db.session import get_db
from app.engines.evidence import EvidenceEngine
from app.models.assessment import SkillEvidence
from app.models.catalog import Skill
from app.models.identity import Profile
from app.schemas.api import EvidenceCreateIn
from app.services.audit import record_audit_log
from app.services.readiness_service import compute_and_optionally_snapshot_readiness

evidence_router = APIRouter(prefix="/evidence", tags=["Evidence"])
readiness_router = APIRouter(prefix="/readiness", tags=["Readiness"])


@evidence_router.get("")
async def list_evidence(
    skill_id: str | None = Query(default=None),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(SkillEvidence).where(SkillEvidence.student_id == profile.id)
    if skill_id:
        stmt = stmt.where(SkillEvidence.skill_id == skill_id)
    rows = list((await db.execute(stmt.order_by(SkillEvidence.created_at.desc()))).scalars().all())
    skills = {s.id: s.name for s in (await db.execute(select(Skill))).scalars().all()}
    return {
        "items": [
            {
                "id": e.id,
                "skill_id": e.skill_id,
                "skill_name": skills.get(e.skill_id, ""),
                "evidence_type": e.evidence_type,
                "submission": e.submission,
                "evaluation": e.evaluation,
                "score": float(e.score),
                "normalized_score": float(e.normalized_score),
                "verification_status": e.verification_status,
                "verification_tier": e.verification_tier,
                "evaluation_criteria": e.evaluation_criteria,
                "created_at": e.created_at,
            }
            for e in rows
        ]
    }


@evidence_router.post("", status_code=201)
async def submit_evidence(
    payload: EvidenceCreateIn,
    request: Request,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    skill = (await db.execute(select(Skill).where(Skill.id == payload.skill_id))).scalar_one_or_none()
    if skill is None:
        raise AppError("skill_not_found", "Skill not found.", 404)

    # Note: external verification requires an instructor/admin review; student-submitted artifacts
    # with valid links/notes are recorded as assessment_demonstrated (or pending if unsubstantiated).
    has_artifact = bool(payload.url or (payload.notes and len(payload.notes.strip()) >= 15))
    status_val = "verified" if has_artifact else "pending"
    tier = "assessment_demonstrated" if has_artifact else "self_reported"
    norm = round(min(0.85, payload.self_score), 3) if has_artifact else 0.0

    ev = await EvidenceEngine.record_and_update_skill(
        db,
        student_id=profile.id,
        skill_id=skill.id,
        evidence_type=payload.evidence_type,
        submission={"title": payload.title, "url": payload.url, "notes": payload.notes},
        evaluation={
            "method": "artifact_verification",
            "note": "Artifact recorded; instructor/external verification requires admin sign-off.",
        },
        score=round(norm * 100.0, 2),
        normalized_score=norm,
        evaluation_criteria=["Artifact URL or detailed technical writeup provided"],
        verification_status=status_val,
        verification_tier=tier,
    )

    readiness = None
    if profile.target_career_id and status_val == "verified":
        readiness = await compute_and_optionally_snapshot_readiness(
            db,
            profile=profile,
            career_id=profile.target_career_id,
            create_snapshot=True,
            snapshot_reason="evidence_submitted",
        )

    await record_audit_log(
        db,
        actor_id=profile.id,
        action="evidence.created",
        resource_type="skill_evidence",
        resource_id=ev.id,
        metadata={"skill_id": skill.id, "evidence_type": payload.evidence_type},
        ip_address=get_client_ip(request),
    )

    return {
        "id": ev.id,
        "skill_id": ev.skill_id,
        "verification_status": ev.verification_status,
        "verification_tier": ev.verification_tier,
        "normalized_score": float(ev.normalized_score),
        "readiness": readiness,
    }


@evidence_router.get("/{evidence_id}")
async def get_evidence_detail(
    evidence_id: str,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    ev = (
        await db.execute(
            select(SkillEvidence).where(
                SkillEvidence.id == evidence_id,
                SkillEvidence.student_id == profile.id,
            )
        )
    ).scalar_one_or_none()
    if ev is None:
        raise AppError("evidence_not_found", "Evidence record not found.", 404)
    return {
        "id": ev.id,
        "skill_id": ev.skill_id,
        "evidence_type": ev.evidence_type,
        "submission": ev.submission,
        "evaluation": ev.evaluation,
        "score": float(ev.score),
        "normalized_score": float(ev.normalized_score),
        "verification_status": ev.verification_status,
        "verification_tier": ev.verification_tier,
        "evaluation_criteria": ev.evaluation_criteria,
        "created_at": ev.created_at,
    }


@readiness_router.get("")
async def get_readiness(
    career_id: str | None = Query(default=None),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    return await compute_and_optionally_snapshot_readiness(
        db,
        profile=profile,
        career_id=career_id,
        create_snapshot=False,
    )


@readiness_router.post("/recalculate")
async def recalculate_readiness(
    career_id: str | None = Query(default=None),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    return await compute_and_optionally_snapshot_readiness(
        db,
        profile=profile,
        career_id=career_id,
        create_snapshot=True,
        snapshot_reason="manual_recalculation",
    )
