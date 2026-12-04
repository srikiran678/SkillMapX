"""Catalog ORM models: career_roles, skills, career_requirements, skill_dependencies."""

from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDTimestampMixin
from app.db.types import GUID, JSONType


class CareerRole(Base, UUIDTimestampMixin):
    __tablename__ = "career_roles"

    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    assessment_requirements: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    portfolio_suggestions: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    is_seeded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)


class Skill(Base, UUIDTimestampMixin):
    __tablename__ = "skills"
    __table_args__ = (
        CheckConstraint("difficulty IN ('beginner', 'intermediate', 'advanced')", name="ck_skills_difficulty"),
    )

    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), nullable=False, default="beginner")
    proficiency_scale: Mapped[dict[str, str]] = mapped_column(JSONType(), nullable=False, default=dict)
    assessment_criteria: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    career_relevance: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_seeded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)


class CareerRequirement(Base, UUIDTimestampMixin):
    __tablename__ = "career_requirements"
    __table_args__ = (
        UniqueConstraint("career_id", "skill_id", name="uq_career_req_pair"),
        CheckConstraint(
            "requirement_type IN ('required', 'foundational', 'optional')",
            name="ck_career_req_type",
        ),
        CheckConstraint(
            "recommended_proficiency >= 0 AND recommended_proficiency <= 1",
            name="ck_career_req_prof",
        ),
        CheckConstraint("importance_weight > 0", name="ck_career_req_weight"),
    )

    career_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("career_roles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    skill_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    requirement_type: Mapped[str] = mapped_column(String(32), nullable=False, default="required")
    recommended_proficiency: Mapped[float] = mapped_column(Numeric(4, 3), nullable=False, default=0.75)
    importance_weight: Mapped[float] = mapped_column(Numeric(5, 2), nullable=False, default=1.0)


class SkillDependency(Base, UUIDTimestampMixin):
    __tablename__ = "skill_dependencies"
    __table_args__ = (
        UniqueConstraint("skill_id", "prerequisite_skill_id", "relationship_type", name="uq_skill_dep"),
        CheckConstraint("skill_id <> prerequisite_skill_id", name="ck_skill_dep_no_self_loop"),
        CheckConstraint(
            "relationship_type IN ('prerequisite', 'related')",
            name="ck_skill_dep_type",
        ),
    )

    skill_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    prerequisite_skill_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("skills.id", ondelete="CASCADE"), nullable=False, index=True
    )
    relationship_type: Mapped[str] = mapped_column(String(32), nullable=False, default="prerequisite")
