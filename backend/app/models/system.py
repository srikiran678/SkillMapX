"""System, analytics, AI agent telemetry, audit log, and admin setting ORM models."""

from datetime import datetime
from typing import Any

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDTimestampMixin, utc_now
from app.db.types import GUID, JSONType


class ProgressSnapshot(Base, UUIDTimestampMixin):
    __tablename__ = "progress_snapshots"

    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    career_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("career_roles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    readiness_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    technical_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    foundational_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    evidence_confidence: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    skills_mastered_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    skills_gap_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    snapshot_reason: Mapped[str] = mapped_column(String(120), nullable=False, default="recalculation")
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)


class AgentRun(Base, UUIDTimestampMixin):
    __tablename__ = "agent_runs"
    __table_args__ = (
        CheckConstraint("status IN ('queued', 'running', 'completed', 'failed')", name="ck_agent_run_status"),
    )

    student_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    agent_name: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="queued", index=True)
    input_payload: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    output_payload: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    model_name: Mapped[str] = mapped_column(String(80), nullable=False, default="gemini-2.5-flash")
    token_usage: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    latency_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AgentEvent(Base, UUIDTimestampMixin):
    __tablename__ = "agent_events"

    run_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("agent_runs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    step_name: Mapped[str] = mapped_column(String(120), nullable=False)
    details: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)


class AuditLog(Base, UUIDTimestampMixin):
    __tablename__ = "audit_logs"

    actor_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    action: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    resource_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    resource_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True)


class AdminSetting(Base, UUIDTimestampMixin):
    __tablename__ = "admin_settings"

    key: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    value: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_by: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True
    )
