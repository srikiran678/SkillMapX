"""Student skill state and resume intelligence ORM models."""

from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDTimestampMixin
from app.db.types import GUID, JSONType


class StudentSkill(Base, UUIDTimestampMixin):
    __tablename__ = "student_skills"
    __table_args__ = (
        UniqueConstraint("student_id", "skill_id", name="uq_student_skill_pair"),
        CheckConstraint(
            "self_reported_level >= 0 AND self_reported_level <= 1",
            name="ck_student_skill_self_level",
        ),
        CheckConstraint(
            "verified_proficiency >= 0 AND verified_proficiency <= 1",
            name="ck_student_skill_verified_prof",
        ),
        CheckConstraint(
            "confidence_score >= 0 AND confidence_score <= 100",
            name="ck_student_skill_conf",
        ),
        CheckConstraint(
            "verification_tier IN ('self_reported', 'ai_inferred', 'assessment_demonstrated', 'externally_verified')",
            name="ck_student_skill_tier",
        ),
    )

    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    skill_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    self_reported_level: Mapped[float] = mapped_column(Numeric(4, 3), nullable=False, default=0.0)
    verified_proficiency: Mapped[float] = mapped_column(Numeric(4, 3), nullable=False, default=0.0)
    confidence_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    verification_tier: Mapped[str] = mapped_column(String(40), nullable=False, default="self_reported")
    last_assessed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Resume(Base, UUIDTimestampMixin):
    __tablename__ = "resumes"
    __table_args__ = (
        CheckConstraint(
            "parse_status IN ('uploaded', 'parsing', 'parsed', 'failed')",
            name="ck_resume_parse_status",
        ),
    )

    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_path: Mapped[str] = mapped_column(String(512), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False, default="application/pdf")
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    parse_status: Mapped[str] = mapped_column(String(32), nullable=False, default="uploaded")
    raw_text_length: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class ResumeExtraction(Base, UUIDTimestampMixin):
    __tablename__ = "resume_extractions"

    resume_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("resumes.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    extracted_skills: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    education: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    projects: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    experience: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    certifications: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    tools: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    practical_evidence: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    missing_info: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    user_corrected_data: Mapped[dict[str, Any] | None] = mapped_column(JSONType(), nullable=True)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CareerRecommendation(Base, UUIDTimestampMixin):
    __tablename__ = "career_recommendations"
    __table_args__ = (
        CheckConstraint(
            "compatibility_score >= 0 AND compatibility_score <= 100",
            name="ck_career_rec_score",
        ),
    )

    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    career_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("career_roles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    career_name: Mapped[str] = mapped_column(String(160), nullable=False)
    compatibility_score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    explanation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    recommended_skills: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    roadmap_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_ai_generated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    agent_run_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("agent_runs.id", ondelete="SET NULL"), nullable=True
    )
