"""Pydantic v2 request and response schemas for SkillMap X v1 REST API."""

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class AuthRegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class ProfileOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    education_level: str | None = None
    degree: str | None = None
    branch: str | None = None
    academic_year: str | None = None
    college_name: str | None = None
    location: str | None = None
    graduation_year: int | None = None
    experience_summary: str | None = None
    bio: str | None = None
    github_url: str | None = None
    portfolio_url: str | None = None
    onboarding_completed: bool
    target_career_id: str | None = None
    model_config = ConfigDict(from_attributes=True)


class ProfileUpdateIn(BaseModel):
    full_name: str | None = Field(default=None, max_length=255)
    education_level: str | None = Field(default=None, max_length=120)
    degree: str | None = Field(default=None, max_length=150)
    branch: str | None = Field(default=None, max_length=150)
    academic_year: str | None = Field(default=None, max_length=64)
    college_name: str | None = Field(default=None, max_length=200)
    location: str | None = Field(default=None, max_length=160)
    graduation_year: int | None = Field(default=None, ge=1990, le=2040)
    experience_summary: str | None = Field(default=None, max_length=4000)
    bio: str | None = Field(default=None, max_length=2000)
    github_url: str | None = Field(default=None, max_length=512)
    portfolio_url: str | None = Field(default=None, max_length=512)
    target_career_id: str | None = None


class PreferencesOut(BaseModel):
    id: str
    user_id: str
    weekly_study_hours: int
    experience_level: str | None = None
    development_experience: str | None = None
    programming_languages: list[str] = Field(default_factory=list)
    preferred_programming_language: str | None = None
    preferred_learning_methods: list[str]
    interests: list[str]
    career_goals: str | None = None
    target_companies: list[str] = Field(default_factory=list)
    target_salary: str | None = None
    preferred_industries: list[str] = Field(default_factory=list)
    post_grad_preference: str | None = None
    current_projects: list[dict[str, Any]]
    existing_certifications: list[str]
    notification_settings: dict[str, Any]
    model_config = ConfigDict(from_attributes=True)


class PreferencesUpdateIn(BaseModel):
    weekly_study_hours: int | None = Field(default=None, ge=1, le=100)
    experience_level: str | None = Field(default=None, max_length=64)
    development_experience: str | None = Field(default=None, max_length=120)
    programming_languages: list[str] | None = None
    preferred_programming_language: str | None = Field(default=None, max_length=64)
    preferred_learning_methods: list[str] | None = None
    interests: list[str] | None = None
    career_goals: str | None = Field(default=None, max_length=4000)
    target_companies: list[str] | None = None
    target_salary: str | None = Field(default=None, max_length=120)
    preferred_industries: list[str] | None = None
    post_grad_preference: str | None = Field(default=None, max_length=64)
    current_projects: list[dict[str, Any]] | None = None
    existing_certifications: list[str] | None = None
    notification_settings: dict[str, Any] | None = None


class OnboardingSkillInput(BaseModel):
    skill_id: str
    self_reported_level: float = Field(ge=0.0, le=1.0)


class OnboardingSubmitIn(BaseModel):
    full_name: str | None = Field(default=None, max_length=255)
    education_level: str | None = Field(default=None, max_length=120)
    degree: str | None = Field(default=None, max_length=150)
    branch: str | None = Field(default=None, max_length=150)
    academic_year: str | None = Field(default=None, max_length=64)
    college_name: str | None = Field(default=None, max_length=200)
    location: str | None = Field(default=None, max_length=160)
    graduation_year: int | None = Field(default=None, ge=1990, le=2040)
    experience_level: str | None = Field(default=None, max_length=64)
    development_experience: str | None = Field(default=None, max_length=120)
    programming_languages: list[str] = Field(default_factory=list)
    preferred_programming_language: str | None = Field(default=None, max_length=64)
    weekly_study_hours: int = Field(default=10, ge=1, le=100)
    interests: list[str] = Field(default_factory=list)
    career_goals: str | None = None
    target_companies: list[str] = Field(default_factory=list)
    target_salary: str | None = Field(default=None, max_length=120)
    preferred_industries: list[str] = Field(default_factory=list)
    post_grad_preference: str | None = Field(default=None, max_length=64)
    target_career_id: str | None = None
    preferred_learning_methods: list[str] = Field(default_factory=list)
    current_projects: list[dict[str, Any]] = Field(default_factory=list)
    existing_certifications: list[str] = Field(default_factory=list)
    skills: list[OnboardingSkillInput] = Field(default_factory=list)
    generate_ai_recommendations: bool = True


class CareerCompareIn(BaseModel):
    career_ids: list[str] = Field(min_length=2, max_length=4)


class CareerSelectIn(BaseModel):
    career_id: str


class ResumeExtractionCorrectionIn(BaseModel):
    extracted_skills: list[dict[str, Any]] | None = None
    education: list[dict[str, Any]] | None = None
    projects: list[dict[str, Any]] | None = None
    experience: list[dict[str, Any]] | None = None
    certifications: list[str] | None = None
    tools: list[str] | None = None
    confirm: bool = True


class SelfReportSkillIn(BaseModel):
    self_reported_level: float = Field(ge=0.0, le=1.0)


class AssessmentGenerateIn(BaseModel):
    skill_id: str
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    question_count: int = Field(default=5, ge=3, le=10)


class AssessmentAnswerIn(BaseModel):
    question_id: str
    response: Any


class AssessmentSubmitIn(BaseModel):
    answers: list[AssessmentAnswerIn] = Field(min_length=1)


class EvidenceCreateIn(BaseModel):
    skill_id: str
    evidence_type: Literal[
        "github_project",
        "portfolio_link",
        "certification",
        "project_demo",
        "practical_assignment",
        "coding_submission",
    ]
    title: str = Field(min_length=2, max_length=200)
    url: str | None = Field(default=None, max_length=512)
    notes: str | None = Field(default=None, max_length=4000)
    self_score: float = Field(default=0.7, ge=0.0, le=1.0)


class LearningPlanGenerateIn(BaseModel):
    career_id: str | None = None
    cadence: Literal["daily", "weekly", "monthly"] = "weekly"
    weekly_study_hours: int | None = Field(default=None, ge=1, le=100)


class LearningPlanUpdateIn(BaseModel):
    cadence: Literal["daily", "weekly", "monthly"] | None = None
    status: Literal["active", "paused", "completed"] | None = None
    priorities: list[dict[str, Any]] | None = None
    schedule_config: dict[str, Any] | None = None


class LearningTaskUpdateIn(BaseModel):
    status: Literal["pending", "in_progress", "submitted", "completed", "skipped"] | None = None
    scheduled_date: date | None = None
    priority_order: int | None = Field(default=None, ge=1, le=100)


class LearningTaskSubmitIn(BaseModel):
    notes: str = Field(min_length=5, max_length=5000)
    artifact_url: str | None = Field(default=None, max_length=512)


class ProjectRecommendIn(BaseModel):
    career_id: str | None = None


class ProjectAdoptIn(BaseModel):
    template_id: str | None = None
    title: str | None = None
    career_id: str | None = None
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    spec: dict[str, Any] = Field(default_factory=dict)


class ProjectMilestonesUpdateIn(BaseModel):
    milestone_progress: list[dict[str, Any]]


class ProjectSubmitIn(BaseModel):
    repo_url: str | None = Field(default=None, max_length=512)
    demo_url: str | None = Field(default=None, max_length=512)
    notes: str = Field(min_length=5, max_length=4000)


class CareerGuidanceIn(BaseModel):
    career_id: str | None = None
    question: str = Field(min_length=3, max_length=2000)


class AdminCareerCreateIn(BaseModel):
    slug: str = Field(min_length=2, max_length=120)
    title: str = Field(min_length=2, max_length=160)
    category: str = Field(min_length=2, max_length=100)
    description: str = Field(min_length=10, max_length=4000)
    is_active: bool = True


class AdminSkillCreateIn(BaseModel):
    slug: str = Field(min_length=2, max_length=120)
    name: str = Field(min_length=2, max_length=160)
    category: str = Field(min_length=2, max_length=100)
    description: str = Field(min_length=10, max_length=4000)
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    career_relevance: str | None = None


class AdminDependencyCreateIn(BaseModel):
    skill_id: str
    prerequisite_skill_id: str
    relationship_type: Literal["prerequisite", "related"] = "prerequisite"


class AdminSettingUpdateIn(BaseModel):
    key: str = Field(min_length=2, max_length=120)
    value: dict[str, Any]
    description: str | None = None


class PaginatedMeta(BaseModel):
    page: int
    page_size: int
    total: int


class SnapshotOut(BaseModel):
    id: str
    career_id: str | None
    readiness_score: float
    technical_score: float
    foundational_score: float
    evidence_confidence: float
    skills_mastered_count: int
    skills_gap_count: int
    snapshot_reason: str
    recorded_at: datetime
    model_config = ConfigDict(from_attributes=True)


class CareerRecommendationOut(BaseModel):
    id: str
    career_id: str | None
    career_name: str
    compatibility_score: float
    explanation: str
    recommended_skills: list[str]
    roadmap_summary: str
    is_ai_generated: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
