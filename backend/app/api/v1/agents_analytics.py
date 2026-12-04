"""AI Agents and Student Analytics / Career Report endpoints (/api/v1/agents, /api/v1/analytics)."""

from typing import Any

from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.gemini_client import GeminiClient
from app.agents.workflows import CareerIntelligenceAgent, ProgressAnalysisAgent
from app.api.deps import get_current_profile
from app.core.exceptions import AppError
from app.core.rate_limit import enforce_ai_rate_limit
from app.db.session import get_db
from app.models.assessment import AssessmentAttempt, SkillEvidence
from app.models.catalog import Skill
from app.models.identity import Profile
from app.models.learning import LearningTask, StudentProject
from app.models.system import AgentEvent, AgentRun, ProgressSnapshot
from app.schemas.api import CareerGuidanceIn
from app.services.readiness_service import compute_and_optionally_snapshot_readiness

agents_router = APIRouter(prefix="/agents", tags=["AI Agents"])
analytics_router = APIRouter(prefix="/analytics", tags=["Analytics"])


def get_gemini_client() -> GeminiClient:
    return GeminiClient()


@agents_router.post("/career-guidance")
async def run_career_guidance(
    payload: CareerGuidanceIn,
    _: None = Depends(enforce_ai_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
) -> dict[str, Any]:
    readiness = await compute_and_optionally_snapshot_readiness(
        db, profile=profile, career_id=payload.career_id, create_snapshot=False
    )
    run, guidance = await CareerIntelligenceAgent.advise(
        db,
        gemini,
        student_id=profile.id,
        question=payload.question,
        readiness_snapshot=readiness,
    )
    return {
        "agent_run_id": run.id,
        "guidance": guidance.model_dump(),
    }


@agents_router.post("/progress-analysis")
async def run_progress_analysis(
    _: None = Depends(enforce_ai_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
) -> dict[str, Any]:
    snaps = list(
        (
            await db.execute(
                select(ProgressSnapshot)
                .where(ProgressSnapshot.student_id == profile.id)
                .order_by(ProgressSnapshot.recorded_at.asc())
            )
        ).scalars().all()
    )
    ev = list(
        (
            await db.execute(
                select(SkillEvidence)
                .where(SkillEvidence.student_id == profile.id)
                .order_by(SkillEvidence.created_at.desc())
                .limit(20)
            )
        ).scalars().all()
    )
    run, analysis = await ProgressAnalysisAgent.analyze(
        db,
        gemini,
        student_id=profile.id,
        snapshots=[
            {
                "readiness_score": float(s.readiness_score),
                "evidence_confidence": float(s.evidence_confidence),
                "recorded_at": s.recorded_at.isoformat(),
                "reason": s.snapshot_reason,
            }
            for s in snaps
        ],
        evidence_summary=[
            {
                "evidence_type": e.evidence_type,
                "score": float(e.score),
                "tier": e.verification_tier,
                "created_at": e.created_at.isoformat(),
            }
            for e in ev
        ],
    )
    return {"agent_run_id": run.id, "analysis": analysis.model_dump()}


@agents_router.get("/runs")
async def list_my_agent_runs(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list(
        (
            await db.execute(
                select(AgentRun)
                .where(AgentRun.student_id == profile.id)
                .order_by(AgentRun.started_at.desc())
                .limit(30)
            )
        ).scalars().all()
    )
    return {
        "items": [
            {
                "id": r.id,
                "agent_name": r.agent_name,
                "status": r.status,
                "model_name": r.model_name,
                "token_usage": r.token_usage,
                "latency_ms": r.latency_ms,
                "error_message": r.error_message,
                "started_at": r.started_at,
                "completed_at": r.completed_at,
            }
            for r in rows
        ]
    }


@agents_router.get("/runs/{run_id}")
async def get_agent_run_detail(
    run_id: str,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    run = (
        await db.execute(
            select(AgentRun).where(AgentRun.id == run_id, AgentRun.student_id == profile.id)
        )
    ).scalar_one_or_none()
    if run is None:
        raise AppError("agent_run_not_found", "Agent run not found.", 404)
    events = list(
        (
            await db.execute(
                select(AgentEvent).where(AgentEvent.run_id == run.id).order_by(AgentEvent.created_at)
            )
        ).scalars().all()
    )
    return {
        "run": {
            "id": run.id,
            "agent_name": run.agent_name,
            "status": run.status,
            "model_name": run.model_name,
            "token_usage": run.token_usage,
            "latency_ms": run.latency_ms,
            "output_payload": run.output_payload,
            "error_message": run.error_message,
        },
        "events": [
            {
                "id": e.id,
                "event_type": e.event_type,
                "step_name": e.step_name,
                "details": e.details,
                "created_at": e.created_at,
            }
            for e in events
        ],
    }


# ---------------- ANALYTICS & CAREER REPORT ----------------

@analytics_router.get("/overview")
async def get_analytics_overview(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    readiness = await compute_and_optionally_snapshot_readiness(
        db, profile=profile, career_id=profile.target_career_id, create_snapshot=False
    )
    snapshots = list(
        (
            await db.execute(
                select(ProgressSnapshot)
                .where(ProgressSnapshot.student_id == profile.id)
                .order_by(ProgressSnapshot.recorded_at.asc())
            )
        ).scalars().all()
    )
    attempts = list(
        (
            await db.execute(
                select(AssessmentAttempt)
                .where(AssessmentAttempt.student_id == profile.id)
                .order_by(AssessmentAttempt.created_at.desc())
            )
        ).scalars().all()
    )
    tasks = list(
        (await db.execute(select(LearningTask).where(LearningTask.student_id == profile.id))).scalars().all()
    )
    projects = list(
        (await db.execute(select(StudentProject).where(StudentProject.student_id == profile.id))).scalars().all()
    )
    evidence = list(
        (
            await db.execute(
                select(SkillEvidence)
                .where(SkillEvidence.student_id == profile.id)
                .order_by(SkillEvidence.created_at.desc())
            )
        ).scalars().all()
    )
    skills = {s.id: s for s in (await db.execute(select(Skill))).scalars().all()}

    # Category distribution derived from real verified skill proficiency
    cat_agg: dict[str, list[float]] = {}
    for b in readiness["breakdown"]:
        cat_agg.setdefault(b["category"], []).append(b["verified_proficiency"] * 100.0)
    category_distribution = [
        {"category": cat, "score": round(sum(vals) / len(vals), 1)}
        for cat, vals in sorted(cat_agg.items())
    ]

    return {
        "readiness": readiness,
        "snapshots": [
            {
                "id": s.id,
                "readiness_score": float(s.readiness_score),
                "technical_score": float(s.technical_score),
                "foundational_score": float(s.foundational_score),
                "evidence_confidence": float(s.evidence_confidence),
                "snapshot_reason": s.snapshot_reason,
                "recorded_at": s.recorded_at,
            }
            for s in snapshots
        ],
        "category_distribution": category_distribution,
        "activity_summary": {
            "assessments_completed": sum(1 for a in attempts if a.status == "evaluated"),
            "learning_tasks_completed": sum(1 for t in tasks if t.status == "completed"),
            "learning_tasks_total": len(tasks),
            "projects_completed": sum(1 for p in projects if p.status == "completed"),
            "projects_active": sum(1 for p in projects if p.status == "active"),
            "evidence_records": len(evidence),
        },
        "recent_evidence": [
            {
                "id": e.id,
                "skill_name": skills[e.skill_id].name if e.skill_id in skills else "",
                "evidence_type": e.evidence_type,
                "score": float(e.score),
                "verification_tier": e.verification_tier,
                "created_at": e.created_at,
            }
            for e in evidence[:10]
        ],
    }


@analytics_router.get("/snapshots")
async def list_snapshots(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list(
        (
            await db.execute(
                select(ProgressSnapshot)
                .where(ProgressSnapshot.student_id == profile.id)
                .order_by(ProgressSnapshot.recorded_at.asc())
            )
        ).scalars().all()
    )
    return {
        "items": [
            {
                "id": s.id,
                "career_id": s.career_id,
                "readiness_score": float(s.readiness_score),
                "technical_score": float(s.technical_score),
                "foundational_score": float(s.foundational_score),
                "evidence_confidence": float(s.evidence_confidence),
                "skills_mastered_count": s.skills_mastered_count,
                "skills_gap_count": s.skills_gap_count,
                "snapshot_reason": s.snapshot_reason,
                "recorded_at": s.recorded_at,
            }
            for s in rows
        ]
    }


@analytics_router.get("/report")
async def download_career_report(
    format: str = Query(default="json", pattern="^(json|markdown)$"),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> Any:
    overview = await get_analytics_overview(profile=profile, db=db)
    readiness = overview["readiness"]

    if format == "markdown":
        lines = [
            "# SkillMap X — Career Readiness Report",
            f"**Student:** {profile.full_name} ({profile.email})",
            f"**Target Career:** {readiness['career_title']}",
            f"**Overall Career Readiness:** {readiness['overall_readiness']}%",
            f"**Evidence Confidence:** {readiness['evidence_confidence']}%",
            f"**Technical Competency:** {readiness['technical_competency']}%",
            f"**Foundational Competency:** {readiness['foundational_competency']}%",
            "",
            "## Skill Breakdown",
        ]
        for b in readiness["breakdown"]:
            lines.append(
                f"- **{b['skill_name']}** ({b['requirement_type']}): "
                f"{int(b['verified_proficiency']*100)}% / {int(b['recommended_proficiency']*100)}% target "
                f"[{b['verification_tier']}]"
            )
        lines.append("")
        lines.append("## Recommended Next Actions")
        for act in readiness["recommended_next_actions"]:
            lines.append(f"- {act}")
        content = "\n".join(lines)
        return PlainTextResponse(
            content=content,
            media_type="text/markdown",
            headers={"Content-Disposition": "attachment; filename=skillmap-x-career-report.md"},
        )

    return {
        "student": {
            "id": profile.id,
            "full_name": profile.full_name,
            "email": profile.email,
            "education_level": profile.education_level,
            "degree": profile.degree,
            "branch": profile.branch,
        },
        **overview,
    }
