"""Identity and preference ORM models: profiles and user_preferences."""

from typing import Any

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDTimestampMixin
from app.db.types import GUID, JSONType


class Profile(Base, UUIDTimestampMixin):
    __tablename__ = "profiles"
    __table_args__ = (
        CheckConstraint("role IN ('student', 'admin')", name="ck_profiles_role"),
    )

    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="student", index=True)
    education_level: Mapped[str | None] = mapped_column(String(120), nullable=True)
    degree: Mapped[str | None] = mapped_column(String(150), nullable=True)
    branch: Mapped[str | None] = mapped_column(String(150), nullable=True)
    academic_year: Mapped[str | None] = mapped_column(String(64), nullable=True)
    college_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    location: Mapped[str | None] = mapped_column(String(160), nullable=True)
    graduation_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    experience_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    github_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    portfolio_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    target_career_id: Mapped[str | None] = mapped_column(
        GUID(), ForeignKey("career_roles.id", ondelete="SET NULL"), nullable=True, index=True
    )


class UserPreference(Base, UUIDTimestampMixin):
    __tablename__ = "user_preferences"
    __table_args__ = (
        CheckConstraint("weekly_study_hours >= 1 AND weekly_study_hours <= 100", name="ck_prefs_hours"),
    )

    user_id: Mapped[str] = mapped_column(
        GUID(), ForeignKey("profiles.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    weekly_study_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    experience_level: Mapped[str | None] = mapped_column(String(64), nullable=True)
    development_experience: Mapped[str | None] = mapped_column(String(120), nullable=True)
    programming_languages: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    preferred_programming_language: Mapped[str | None] = mapped_column(String(64), nullable=True)
    preferred_learning_methods: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    interests: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    career_goals: Mapped[str | None] = mapped_column(Text, nullable=True)
    target_companies: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    target_salary: Mapped[str | None] = mapped_column(String(120), nullable=True)
    preferred_industries: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    post_grad_preference: Mapped[str | None] = mapped_column(String(64), nullable=True)
    current_projects: Mapped[list[dict[str, Any]]] = mapped_column(JSONType(), nullable=False, default=list)
    existing_certifications: Mapped[list[str]] = mapped_column(JSONType(), nullable=False, default=list)
    notification_settings: Mapped[dict[str, Any]] = mapped_column(JSONType(), nullable=False, default=dict)
