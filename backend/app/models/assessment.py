"""Assessment and evidence ORM models."""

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
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDTimestampMixin, utc_now
from app.db.types import GUID, JSONType


class Assessment(Base, UUIDTimestampMixin):
    __tablename__ = "assessments"
    __table_args__ = (
        CheckConstraint("difficulty IN ('beginner', 'intermediate', 'advanced')", name="ck_assess_diff"),
        CheckConstraint("status IN ('draft', 'ready', 'archived')", name="ck_assess_status"),
    )

    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    skill_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), nullable=False, default="intermediate")
    assessment_type: Mapped[str] = mapped_column(String(48), nullable=False, default="mixed")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="ready")
    generated_by_agent_run_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("agent_runs.id", ondelete="SET NULL"), nullable=True
    )


class AssessmentQuestion(Base, UUIDTimestampMixin):
    __tablename__ = "assessment_questions"
    __table_args__ = (
        CheckConstraint(
            "question_type IN ('mcq', 'multi_select', 'short_answer', 'technical_explanation', 'coding_challenge', 'practical_task', 'project_based')",
            name="ck_assess_q_type",
        ),
        CheckConstraint("max_score > 0", name="ck_assess_q_max"),
    )

    assessment_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    question_type: Mapped[str] = mapped_column(String(48), nullable=False)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    options: Mapped[list[str] | None] = mapped_column(JSONType(), nullable=True)
    correct_answer: Mapped[Any | None] = mapped_column(JSONType(), nullable=True)
    rubric: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    max_score: Mapped[float] = mapped_column(Numeric(6, 2), nullable=False, default=10.0)


class AssessmentAttempt(Base, UUIDTimestampMixin):
    __tablename__ = "assessment_attempts"
    __table_args__ = (
        CheckConstraint("status IN ('in_progress', 'submitted', 'evaluated')", name="ck_attempt_status"),
    )

    assessment_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("assessments.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="in_progress")
    total_score: Mapped[float] = mapped_column(Numeric(7, 2), nullable=False, default=0.0)
    max_score: Mapped[float] = mapped_column(Numeric(7, 2), nullable=False, default=0.0)
    percentage: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    overall_feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    evaluated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AssessmentAnswer(Base, UUIDTimestampMixin):
    __tablename__ = "assessment_answers"
    __table_args__ = (
        CheckConstraint(
            "evaluation_method IN ('deterministic', 'rubric_ai')",
            name="ck_answer_eval_method",
        ),
    )

    attempt_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("assessment_attempts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("assessment_questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_response: Mapped[Any] = mapped_column(JSONType(), nullable=False)
    is_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    score_awarded: Mapped[float] = mapped_column(Numeric(6, 2), nullable=False, default=0.0)
    evaluation_feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    evaluation_method: Mapped[str] = mapped_column(String(32), nullable=False, default="deterministic")


class SkillEvidence(Base, UUIDTimestampMixin):
    __tablename__ = "skill_evidence"
    __table_args__ = (
        CheckConstraint("normalized_score >= 0 AND normalized_score <= 1", name="ck_evidence_norm_score"),
        CheckConstraint(
            "verification_status IN ('pending', 'verified', 'rejected')",
            name="ck_evidence_status",
        ),
        CheckConstraint(
            "verification_tier IN ('self_reported', 'ai_inferred', 'assessment_demonstrated', 'externally_verified')",
            name="ck_evidence_tier",
        ),
    )

    student_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    skill_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    evidence_type: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    submission: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    evaluation: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
    score: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=0.0)
    normalized_score: Mapped[float] = mapped_column(Numeric(4, 3), nullable=False, default=0.0)
    verification_status: Mapped[str] = mapped_column(String(32), nullable=False, default="verified")
    verification_tier: Mapped[str] = mapped_column(String(40), nullable=False, default="assessment_demonstrated")
    evaluation_criteria: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    source_attempt_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("assessment_attempts.id", ondelete="SET NULL"), nullable=True
    )
    source_submission_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("project_submissions.id", ondelete="SET NULL"), nullable=True
    )
