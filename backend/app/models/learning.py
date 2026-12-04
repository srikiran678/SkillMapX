"""Learning plans, tasks, resources, and project ORM models."""

from datetime import date
from typing import Any

from sqlalchemy import Boolean, CheckConstraint, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDTimestampMixin
from app.db.types import GUID, JSONType


class LearningPlan(Base, UUIDTimestampMixin):
    __tablename__ = "learning_plans"
    __table_args__ = (
        CheckConstraint("cadence IN ('daily', 'weekly', 'monthly')", name="ck_plan_cadence"),
        CheckConstraint("status IN ('active', 'paused', 'completed')", name="ck_plan_status"),
    )

    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    career_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("career_roles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    cadence: Mapped[str] = mapped_column(String(24), nullable=False, default="weekly")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="active")
    priorities: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    schedule_config: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    agent_run_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("agent_runs.id", ondelete="SET NULL"), nullable=True
    )


class LearningTask(Base, UUIDTimestampMixin):
    __tablename__ = "learning_tasks"
    __table_args__ = (
        CheckConstraint(
            "task_type IN ('mission', 'exercise', 'reassessment', 'project')",
            name="ck_task_type",
        ),
        CheckConstraint(
            "status IN ('pending', 'in_progress', 'submitted', 'completed', 'skipped')",
            name="ck_task_status",
        ),
    )

    plan_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("learning_plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    skill_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("skills.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    task_type: Mapped[str] = mapped_column(String(32), nullable=False, default="mission")
    scheduled_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    estimated_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=45)
    priority_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="pending")
    resources: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    submission_payload: Mapped[dict[str, Any] | None] = mapped_column(JSONType(), nullable=True)
    evaluation_feedback: Mapped[str | None] = mapped_column(Text, nullable=True)


class LearningResource(Base, UUIDTimestampMixin):
    __tablename__ = "learning_resources"
    __table_args__ = (
        CheckConstraint("difficulty IN ('beginner', 'intermediate', 'advanced')", name="ck_res_diff"),
    )

    skill_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(32), nullable=False, default="docs")
    url: Mapped[str] = mapped_column(String(512), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), nullable=False, default="beginner")
    estimated_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    is_seeded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class ProjectTemplate(Base, UUIDTimestampMixin):
    __tablename__ = "project_templates"
    __table_args__ = (
        CheckConstraint("difficulty IN ('beginner', 'intermediate', 'advanced')", name="ck_proj_tpl_diff"),
    )

    career_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("career_roles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    problem_statement: Mapped[str] = mapped_column(Text, nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), nullable=False, default="intermediate")
    required_skill_ids: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    learning_objectives: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    features: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    milestones: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    acceptance_criteria: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    suggested_tech: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    deliverables: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    is_seeded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class StudentProject(Base, UUIDTimestampMixin):
    __tablename__ = "student_projects"
    __table_args__ = (
        CheckConstraint(
            "status IN ('recommended', 'active', 'submitted', 'completed')",
            name="ck_student_proj_status",
        ),
    )

    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    template_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("project_templates.id", ondelete="SET NULL"), nullable=True
    )
    career_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("career_roles.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), nullable=False, default="intermediate")
    spec: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    prerequisite_warnings: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="recommended")
    milestone_progress: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)


class ProjectSubmission(Base, UUIDTimestampMixin):
    __tablename__ = "project_submissions"
    __table_args__ = (
        CheckConstraint("status IN ('submitted', 'evaluated')", name="ck_proj_sub_status"),
    )

    student_project_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("student_projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    repo_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    demo_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    artifacts: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    evaluation_result: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="submitted")
