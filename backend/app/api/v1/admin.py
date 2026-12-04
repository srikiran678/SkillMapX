"""Protected Administration Dashboard endpoints (/api/v1/admin)."""

import uuid
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, require_admin
from app.core.exceptions import AppError
from app.db.session import get_db
from app.engines.skill_graph import GraphEdge, SkillGraphEngine
from app.models.catalog import CareerRole, Skill, SkillDependency
from app.models.identity import Profile
from app.models.system import AdminSetting, AgentRun, AuditLog
from app.schemas.api import (
    AdminCareerCreateIn,
    AdminDependencyCreateIn,
    AdminSettingUpdateIn,
    AdminSkillCreateIn,
)
from app.services.audit import record_audit_log

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/overview")
async def admin_overview(
    _: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    students_count = (await db.execute(select(func.count(Profile.id)))).scalar_one()
    careers_count = (await db.execute(select(func.count(CareerRole.id)))).scalar_one()
    skills_count = (await db.execute(select(func.count(Skill.id)))).scalar_one()
    runs_count = (await db.execute(select(func.count(AgentRun.id)))).scalar_one()
    failed_runs = (
        await db.execute(select(func.count(AgentRun.id)).where(AgentRun.status == "failed"))
    ).scalar_one()
    return {
        "students_count": int(students_count),
        "careers_count": int(careers_count),
        "skills_count": int(skills_count),
        "agent_runs_count": int(runs_count),
        "failed_agent_runs": int(failed_runs),
    }


@router.get("/students")
async def list_students(
    _: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list((await db.execute(select(Profile).order_by(Profile.created_at.desc()).limit(100))).scalars().all())
    return {
        "items": [
            {
                "id": p.id,
                "email": p.email,
                "full_name": p.full_name,
                "role": p.role,
                "onboarding_completed": p.onboarding_completed,
                "target_career_id": p.target_career_id,
                "created_at": p.created_at,
            }
            for p in rows
        ]
    }


@router.post("/careers", status_code=201)
async def create_career_role(
    payload: AdminCareerCreateIn,
    request: Request,
    admin: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    existing = (
        await db.execute(select(CareerRole).where(CareerRole.slug == payload.slug))
    ).scalar_one_or_none()
    if existing is not None:
        raise AppError("duplicate_slug", "Career slug already exists.", 409)

    career = CareerRole(
        id=str(uuid.uuid4()),
        slug=payload.slug,
        title=payload.title,
        category=payload.category,
        description=payload.description,
        is_seeded=False,
        is_active=payload.is_active,
    )
    db.add(career)
    await db.flush()
    await record_audit_log(
        db,
        actor_id=admin.id,
        action="admin.career_created",
        resource_type="career_role",
        resource_id=career.id,
        ip_address=get_client_ip(request),
    )
    return {"id": career.id, "slug": career.slug, "title": career.title}


@router.post("/skills", status_code=201)
async def create_skill(
    payload: AdminSkillCreateIn,
    request: Request,
    admin: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    existing = (await db.execute(select(Skill).where(Skill.slug == payload.slug))).scalar_one_or_none()
    if existing is not None:
        raise AppError("duplicate_slug", "Skill slug already exists.", 409)

    skill = Skill(
        id=str(uuid.uuid4()),
        slug=payload.slug,
        name=payload.name,
        category=payload.category,
        description=payload.description,
        difficulty=payload.difficulty,
        career_relevance=payload.career_relevance,
        is_seeded=False,
    )
    db.add(skill)
    await db.flush()
    await record_audit_log(
        db,
        actor_id=admin.id,
        action="admin.skill_created",
        resource_type="skill",
        resource_id=skill.id,
        ip_address=get_client_ip(request),
    )
    return {"id": skill.id, "slug": skill.slug, "name": skill.name}


@router.post("/skill-dependencies", status_code=201)
async def create_skill_dependency(
    payload: AdminDependencyCreateIn,
    admin: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    if payload.skill_id == payload.prerequisite_skill_id:
        raise AppError("self_dependency", "A skill cannot depend on itself.", 400)

    existing = list((await db.execute(select(SkillDependency))).scalars().all())
    edges = [
        GraphEdge(
            skill_id=d.skill_id,
            prerequisite_skill_id=d.prerequisite_skill_id,
            relationship_type=d.relationship_type,
        )
        for d in existing
    ]
    creates_cycle, cycle_path = SkillGraphEngine.would_create_cycle(
        edges,
        payload.skill_id,
        payload.prerequisite_skill_id,
        payload.relationship_type,
    )
    if creates_cycle:
        raise AppError(
            "dag_cycle_detected",
            "Adding this prerequisite creates a circular dependency cycle.",
            400,
            details={"cycle_path": cycle_path},
        )

    dep = SkillDependency(
        id=str(uuid.uuid4()),
        skill_id=payload.skill_id,
        prerequisite_skill_id=payload.prerequisite_skill_id,
        relationship_type=payload.relationship_type,
    )
    db.add(dep)
    await db.flush()
    await record_audit_log(
        db,
        actor_id=admin.id,
        action="admin.dependency_created",
        resource_type="skill_dependency",
        resource_id=dep.id,
    )
    return {"id": dep.id, "status": "created"}


@router.get("/agent-runs")
async def admin_agent_runs(
    _: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list(
        (await db.execute(select(AgentRun).order_by(AgentRun.started_at.desc()).limit(50))).scalars().all()
    )
    return {
        "items": [
            {
                "id": r.id,
                "student_id": r.student_id,
                "agent_name": r.agent_name,
                "status": r.status,
                "model_name": r.model_name,
                "token_usage": r.token_usage,
                "latency_ms": r.latency_ms,
                "error_message": r.error_message,
                "started_at": r.started_at,
            }
            for r in rows
        ]
    }


@router.get("/audit-logs")
async def admin_audit_logs(
    _: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list(
        (await db.execute(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(100))).scalars().all()
    )
    return {
        "items": [
            {
                "id": a.id,
                "actor_id": a.actor_id,
                "action": a.action,
                "resource_type": a.resource_type,
                "resource_id": a.resource_id,
                "metadata": a.metadata_json,
                "ip_address": a.ip_address,
                "created_at": a.created_at,
            }
            for a in rows
        ]
    }


@router.get("/settings")
async def get_admin_settings(
    _: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list((await db.execute(select(AdminSetting))).scalars().all())
    return {
        "items": [
            {"id": s.id, "key": s.key, "value": s.value, "description": s.description}
            for s in rows
        ]
    }


@router.patch("/settings")
async def update_admin_setting(
    payload: AdminSettingUpdateIn,
    admin: Profile = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    setting = (
        await db.execute(select(AdminSetting).where(AdminSetting.key == payload.key))
    ).scalar_one_or_none()
    if setting is None:
        setting = AdminSetting(
            key=payload.key,
            value=payload.value,
            description=payload.description,
            updated_by=admin.id,
        )
        db.add(setting)
    else:
        setting.value = payload.value
        if payload.description is not None:
            setting.description = payload.description
        setting.updated_by = admin.id
    await db.flush()
    return {"key": setting.key, "value": setting.value}
