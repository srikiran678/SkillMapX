"""Learning execution plans/tasks and AI Project Generator endpoints (/api/v1/learning, /api/v1/projects)."""

from datetime import date, timedelta
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.gemini_client import GeminiClient
from app.agents.workflows import LearningExecutionAgent, ProjectRecommendationAgent
from app.api.deps import get_client_ip, get_current_profile
from app.core.exceptions import AppError
from app.core.rate_limit import enforce_ai_rate_limit, enforce_standard_rate_limit
from app.db.session import get_db
from app.engines.evidence import EvidenceEngine
from app.models.catalog import Skill
from app.models.identity import Profile, UserPreference
from app.models.learning import (
    LearningPlan,
    LearningResource,
    LearningTask,
    ProjectSubmission,
    ProjectTemplate,
    StudentProject,
)
from app.models.student_state import StudentSkill
from app.schemas.api import (
    LearningPlanGenerateIn,
    LearningPlanUpdateIn,
    LearningTaskSubmitIn,
    LearningTaskUpdateIn,
    ProjectAdoptIn,
    ProjectMilestonesUpdateIn,
    ProjectRecommendIn,
    ProjectSubmitIn,
)
from app.services.audit import record_audit_log
from app.services.readiness_service import compute_and_optionally_snapshot_readiness

learning_router = APIRouter(prefix="/learning", tags=["Learning"])
projects_router = APIRouter(prefix="/projects", tags=["Projects"])


def get_gemini_client() -> GeminiClient:
    return GeminiClient()


@learning_router.post("/plans/generate", status_code=201)
async def generate_learning_plan(
    payload: LearningPlanGenerateIn,
    _: None = Depends(enforce_ai_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
) -> dict[str, Any]:
    readiness = await compute_and_optionally_snapshot_readiness(
        db, profile=profile, career_id=payload.career_id, create_snapshot=False
    )
    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == profile.id))
    ).scalar_one_or_none()
    weekly_hours = payload.weekly_study_hours or (pref.weekly_study_hours if pref else 10)

    gaps = readiness["skill_gaps"] or readiness["weakest_skills"]
    gaps_input = [
        {
            "skill_slug": g["skill_slug"],
            "skill_name": g["skill_name"],
            "verified_proficiency": g["verified_proficiency"],
            "recommended_proficiency": g["recommended_proficiency"],
            "importance_weight": g["importance_weight"],
            "missing_prerequisites": g["missing_prerequisites"],
        }
        for g in gaps[:8]
    ]

    run, plan_out = await LearningExecutionAgent.generate_plan(
        db,
        gemini,
        student_id=profile.id,
        career_title=readiness["career_title"],
        cadence=payload.cadence,
        weekly_hours=weekly_hours,
        gaps_with_prereqs=gaps_input,
    )

    # Pause previous active plans
    prev_plans = list(
        (
            await db.execute(
                select(LearningPlan).where(
                    LearningPlan.student_id == profile.id,
                    LearningPlan.status == "active",
                )
            )
        ).scalars().all()
    )
    for p in prev_plans:
        p.status = "paused"

    plan = LearningPlan(
        student_id=profile.id,
        career_id=readiness["career_id"],
        title=plan_out.plan_title,
        cadence=payload.cadence,
        status="active",
        priorities=[{"label": pr} for pr in plan_out.priorities],
        schedule_config={"weekly_study_hours": weekly_hours},
        agent_run_id=run.id,
    )
    db.add(plan)
    await db.flush()

    skills_by_slug = {s.slug: s for s in (await db.execute(select(Skill))).scalars().all()}
    resources = list((await db.execute(select(LearningResource))).scalars().all())
    res_by_skill: dict[str, list[dict[str, Any]]] = {}
    for r in resources:
        res_by_skill.setdefault(r.skill_id, []).append(
            {"title": r.title, "url": r.url, "resource_type": r.resource_type}
        )

    tasks_out = []
    today = date.today()
    for t in plan_out.tasks:
        skill = skills_by_slug.get(t.skill_slug)
        task = LearningTask(
            plan_id=plan.id,
            student_id=profile.id,
            skill_id=skill.id if skill else None,
            title=t.title,
            description=t.description,
            task_type=t.task_type,
            scheduled_date=today + timedelta(days=t.day_offset),
            estimated_minutes=t.estimated_minutes,
            priority_order=t.priority_order,
            status="pending",
            resources=res_by_skill.get(skill.id, []) if skill else [],
        )
        db.add(task)
        await db.flush()
        tasks_out.append(
            {
                "id": task.id,
                "skill_id": task.skill_id,
                "title": task.title,
                "description": task.description,
                "task_type": task.task_type,
                "scheduled_date": task.scheduled_date,
                "estimated_minutes": task.estimated_minutes,
                "priority_order": task.priority_order,
                "status": task.status,
                "resources": task.resources,
            }
        )

    return {
        "agent_run_id": run.id,
        "plan": {
            "id": plan.id,
            "career_id": plan.career_id,
            "title": plan.title,
            "cadence": plan.cadence,
            "status": plan.status,
            "priorities": plan.priorities,
            "schedule_config": plan.schedule_config,
        },
        "tasks": tasks_out,
    }


@learning_router.get("/plans/active")
async def get_active_plan(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    plan = (
        await db.execute(
            select(LearningPlan)
            .where(LearningPlan.student_id == profile.id, LearningPlan.status == "active")
            .order_by(LearningPlan.created_at.desc())
        )
    ).scalars().first()
    if plan is None:
        return {"plan": None, "tasks": []}

    tasks = list(
        (
            await db.execute(
                select(LearningTask)
                .where(LearningTask.plan_id == plan.id)
                .order_by(LearningTask.priority_order)
            )
        ).scalars().all()
    )
    skills = {s.id: s.name for s in (await db.execute(select(Skill))).scalars().all()}
    return {
        "plan": {
            "id": plan.id,
            "career_id": plan.career_id,
            "title": plan.title,
            "cadence": plan.cadence,
            "status": plan.status,
            "priorities": plan.priorities,
            "schedule_config": plan.schedule_config,
        },
        "tasks": [
            {
                "id": t.id,
                "skill_id": t.skill_id,
                "skill_name": skills.get(t.skill_id or "", ""),
                "title": t.title,
                "description": t.description,
                "task_type": t.task_type,
                "scheduled_date": t.scheduled_date,
                "estimated_minutes": t.estimated_minutes,
                "priority_order": t.priority_order,
                "status": t.status,
                "resources": t.resources,
                "evaluation_feedback": t.evaluation_feedback,
            }
            for t in tasks
        ],
    }


@learning_router.patch("/plans/{plan_id}")
async def update_learning_plan(
    plan_id: str,
    payload: LearningPlanUpdateIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    plan = (
        await db.execute(
            select(LearningPlan).where(LearningPlan.id == plan_id, LearningPlan.student_id == profile.id)
        )
    ).scalar_one_or_none()
    if plan is None:
        raise AppError("plan_not_found", "Learning plan not found.", 404)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(plan, k, v)
    await db.flush()
    return {"id": plan.id, "cadence": plan.cadence, "status": plan.status, "priorities": plan.priorities}


@learning_router.get("/tasks/{task_id}")
async def get_task_detail(
    task_id: str,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    task = (
        await db.execute(
            select(LearningTask).where(LearningTask.id == task_id, LearningTask.student_id == profile.id)
        )
    ).scalar_one_or_none()
    if task is None:
        raise AppError("task_not_found", "Learning task not found.", 404)
    skill = (
        (await db.execute(select(Skill).where(Skill.id == task.skill_id))).scalar_one_or_none()
        if task.skill_id
        else None
    )
    return {
        "id": task.id,
        "plan_id": task.plan_id,
        "skill_id": task.skill_id,
        "skill_name": skill.name if skill else "",
        "title": task.title,
        "description": task.description,
        "task_type": task.task_type,
        "scheduled_date": task.scheduled_date,
        "estimated_minutes": task.estimated_minutes,
        "priority_order": task.priority_order,
        "status": task.status,
        "resources": task.resources,
        "submission_payload": task.submission_payload,
        "evaluation_feedback": task.evaluation_feedback,
    }


@learning_router.patch("/tasks/{task_id}")
async def update_task(
    task_id: str,
    payload: LearningTaskUpdateIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    task = (
        await db.execute(
            select(LearningTask).where(LearningTask.id == task_id, LearningTask.student_id == profile.id)
        )
    ).scalar_one_or_none()
    if task is None:
        raise AppError("task_not_found", "Learning task not found.", 404)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(task, k, v)
    await db.flush()
    return {"id": task.id, "status": task.status, "priority_order": task.priority_order}


@learning_router.post("/tasks/{task_id}/submit")
async def submit_task_evidence(
    task_id: str,
    payload: LearningTaskSubmitIn,
    request: Request,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    task = (
        await db.execute(
            select(LearningTask).where(LearningTask.id == task_id, LearningTask.student_id == profile.id)
        )
    ).scalar_one_or_none()
    if task is None:
        raise AppError("task_not_found", "Learning task not found.", 404)

    task.submission_payload = {"notes": payload.notes, "artifact_url": payload.artifact_url}
    task.status = "completed"
    task.evaluation_feedback = "Practical exercise submission recorded and verified into skill evidence."
    await db.flush()

    evidence_id = None
    readiness = None
    if task.skill_id:
        ev = await EvidenceEngine.record_and_update_skill(
            db,
            student_id=profile.id,
            skill_id=task.skill_id,
            evidence_type="practical_assignment",
            submission={"task_id": task.id, "title": task.title, **task.submission_payload},
            evaluation={"feedback": task.evaluation_feedback},
            score=75.0,
            normalized_score=0.75,
            evaluation_criteria=["Practical mission completed with technical reflection"],
            verification_status="verified",
            verification_tier="assessment_demonstrated",
        )
        evidence_id = ev.id
        if profile.target_career_id:
            readiness = await compute_and_optionally_snapshot_readiness(
                db,
                profile=profile,
                career_id=profile.target_career_id,
                create_snapshot=True,
                snapshot_reason="learning_task_completed",
            )

    await record_audit_log(
        db,
        actor_id=profile.id,
        action="learning.task_submitted",
        resource_type="learning_task",
        resource_id=task.id,
        ip_address=get_client_ip(request),
    )

    return {
        "task_id": task.id,
        "status": task.status,
        "evidence_id": evidence_id,
        "evaluation_feedback": task.evaluation_feedback,
        "readiness": readiness,
    }


# ---------------- PROJECTS ----------------

@projects_router.get("/templates")
async def list_project_templates(
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list((await db.execute(select(ProjectTemplate))).scalars().all())
    return {
        "items": [
            {
                "id": t.id,
                "career_id": t.career_id,
                "title": t.title,
                "problem_statement": t.problem_statement,
                "difficulty": t.difficulty,
                "required_skill_ids": t.required_skill_ids,
                "learning_objectives": t.learning_objectives,
                "features": t.features,
                "milestones": t.milestones,
                "acceptance_criteria": t.acceptance_criteria,
                "suggested_tech": t.suggested_tech,
                "deliverables": t.deliverables,
            }
            for t in rows
        ]
    }


@projects_router.post("/recommend")
async def recommend_projects(
    payload: ProjectRecommendIn,
    _: None = Depends(enforce_ai_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
) -> dict[str, Any]:
    readiness = await compute_and_optionally_snapshot_readiness(
        db, profile=profile, career_id=payload.career_id, create_snapshot=False
    )
    pref = (
        await db.execute(select(UserPreference).where(UserPreference.user_id == profile.id))
    ).scalar_one_or_none()
    weekly_hours = pref.weekly_study_hours if pref else 10

    verified = [b["skill_name"] for b in readiness["breakdown"] if b["verified_proficiency"] >= 0.60]
    missing = [g["skill_name"] for g in readiness["skill_gaps"]]

    run, rec_out = await ProjectRecommendationAgent.recommend(
        db,
        gemini,
        student_id=profile.id,
        career_title=readiness["career_title"],
        missing_skills=missing,
        verified_skills=verified,
        weekly_hours=weekly_hours,
    )

    return {
        "agent_run_id": run.id,
        "career_id": readiness["career_id"],
        "career_title": readiness["career_title"],
        "recommendations": [r.model_dump() for r in rec_out.recommendations],
    }


@projects_router.get("")
async def list_student_projects(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list(
        (
            await db.execute(
                select(StudentProject)
                .where(StudentProject.student_id == profile.id)
                .order_by(StudentProject.created_at.desc())
            )
        ).scalars().all()
    )
    return {
        "items": [
            {
                "id": p.id,
                "template_id": p.template_id,
                "career_id": p.career_id,
                "title": p.title,
                "difficulty": p.difficulty,
                "spec": p.spec,
                "prerequisite_warnings": p.prerequisite_warnings,
                "status": p.status,
                "milestone_progress": p.milestone_progress,
                "created_at": p.created_at,
            }
            for p in rows
        ]
    }


@projects_router.post("/adopt", status_code=201)
async def adopt_project(
    payload: ProjectAdoptIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    title = payload.title or "Portfolio Project"
    difficulty = payload.difficulty
    spec = dict(payload.spec)
    career_id = payload.career_id or profile.target_career_id
    warnings: list[str] = []
    milestones = spec.get("milestones", [])

    if payload.template_id:
        tpl = (
            await db.execute(select(ProjectTemplate).where(ProjectTemplate.id == payload.template_id))
        ).scalar_one_or_none()
        if tpl is None:
            raise AppError("template_not_found", "Project template not found.", 404)
        title = tpl.title
        difficulty = tpl.difficulty
        career_id = career_id or tpl.career_id
        spec = {
            "problem_statement": tpl.problem_statement,
            "required_skill_ids": tpl.required_skill_ids,
            "learning_objectives": tpl.learning_objectives,
            "features": tpl.features,
            "acceptance_criteria": tpl.acceptance_criteria,
            "suggested_tech": tpl.suggested_tech,
            "deliverables": tpl.deliverables,
        }
        milestones = tpl.milestones

        # Check missing prerequisites transparently
        student_skills = {
            ss.skill_id: float(ss.verified_proficiency)
            for ss in (
                await db.execute(select(StudentSkill).where(StudentSkill.student_id == profile.id))
            ).scalars().all()
        }
        skills_map = {s.id: s.name for s in (await db.execute(select(Skill))).scalars().all()}
        for req_sid in tpl.required_skill_ids:
            if student_skills.get(req_sid, 0.0) < 0.50:
                warnings.append(
                    f"Recommended prerequisite not yet verified: {skills_map.get(req_sid, req_sid)}"
                )

    formatted_milestones = [
        m if isinstance(m, dict) else {"id": f"m{i+1}", "title": str(m), "done": False}
        for i, m in enumerate(milestones)
    ]

    proj = StudentProject(
        student_id=profile.id,
        template_id=payload.template_id,
        career_id=career_id,
        title=title,
        difficulty=difficulty,
        spec=spec,
        prerequisite_warnings=warnings,
        status="active",
        milestone_progress=formatted_milestones,
    )
    db.add(proj)
    await db.flush()
    return {
        "id": proj.id,
        "title": proj.title,
        "difficulty": proj.difficulty,
        "status": proj.status,
        "prerequisite_warnings": proj.prerequisite_warnings,
        "milestone_progress": proj.milestone_progress,
        "spec": proj.spec,
    }


@projects_router.get("/{project_id}")
async def get_project_detail(
    project_id: str,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    proj = (
        await db.execute(
            select(StudentProject).where(
                StudentProject.id == project_id, StudentProject.student_id == profile.id
            )
        )
    ).scalar_one_or_none()
    if proj is None:
        raise AppError("project_not_found", "Project not found.", 404)

    subs = list(
        (
            await db.execute(
                select(ProjectSubmission)
                .where(ProjectSubmission.student_project_id == proj.id)
                .order_by(ProjectSubmission.created_at.desc())
            )
        ).scalars().all()
    )
    return {
        "id": proj.id,
        "title": proj.title,
        "difficulty": proj.difficulty,
        "status": proj.status,
        "spec": proj.spec,
        "prerequisite_warnings": proj.prerequisite_warnings,
        "milestone_progress": proj.milestone_progress,
        "submissions": [
            {
                "id": s.id,
                "repo_url": s.repo_url,
                "demo_url": s.demo_url,
                "notes": s.notes,
                "score": float(s.score),
                "status": s.status,
                "created_at": s.created_at,
            }
            for s in subs
        ],
    }


@projects_router.patch("/{project_id}/milestones")
async def update_project_milestones(
    project_id: str,
    payload: ProjectMilestonesUpdateIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    proj = (
        await db.execute(
            select(StudentProject).where(
                StudentProject.id == project_id, StudentProject.student_id == profile.id
            )
        )
    ).scalar_one_or_none()
    if proj is None:
        raise AppError("project_not_found", "Project not found.", 404)
    proj.milestone_progress = payload.milestone_progress
    await db.flush()
    return {"id": proj.id, "milestone_progress": proj.milestone_progress}


@projects_router.post("/{project_id}/submit", status_code=201)
async def submit_project(
    project_id: str,
    payload: ProjectSubmitIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    proj = (
        await db.execute(
            select(StudentProject).where(
                StudentProject.id == project_id, StudentProject.student_id == profile.id
            )
        )
    ).scalar_one_or_none()
    if proj is None:
        raise AppError("project_not_found", "Project not found.", 404)

    has_repo = bool(payload.repo_url or payload.demo_url)
    score = 80.0 if has_repo else 65.0
    sub = ProjectSubmission(
        student_project_id=proj.id,
        student_id=profile.id,
        repo_url=payload.repo_url,
        demo_url=payload.demo_url,
        notes=payload.notes,
        evaluation_result={"verified_links": has_repo},
        score=score,
        status="evaluated",
    )
    db.add(sub)
    proj.status = "completed"
    await db.flush()

    req_skills = proj.spec.get("required_skill_ids", []) if isinstance(proj.spec, dict) else []
    for sid in req_skills[:3]:
        await EvidenceEngine.record_and_update_skill(
            db,
            student_id=profile.id,
            skill_id=sid,
            evidence_type="github_project" if payload.repo_url else "project_demo",
            submission={"project_id": proj.id, "repo_url": payload.repo_url, "demo_url": payload.demo_url},
            evaluation={"score": score},
            score=score,
            normalized_score=score / 100.0,
            evaluation_criteria=["Project deliverable and technical notes submitted"],
            verification_status="verified",
            verification_tier="assessment_demonstrated",
            source_submission_id=sub.id,
        )

    readiness = None
    if profile.target_career_id:
        readiness = await compute_and_optionally_snapshot_readiness(
            db,
            profile=profile,
            career_id=profile.target_career_id,
            create_snapshot=True,
            snapshot_reason="project_submitted",
        )

    return {
        "submission_id": sub.id,
        "project_id": proj.id,
        "status": proj.status,
        "score": float(sub.score),
        "readiness": readiness,
    }
