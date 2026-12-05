"""Typed Pydantic v2 schemas for Gemini structured outputs."""

from typing import Literal

from pydantic import BaseModel, Field


class ExtractedSkillItem(BaseModel):
    skill_slug: str = Field(description="Matching canonical skill slug from taxonomy, or 'unmapped'")
    skill_name: str
    confidence: float = Field(ge=0.0, le=1.0)
    evidence_excerpt: str
    has_practical_evidence: bool = False


class ResumeProjectItem(BaseModel):
    title: str
    summary: str
    technologies: list[str] = Field(default_factory=list)


class ResumeExperienceItem(BaseModel):
    role: str
    organization: str
    duration: str = ""
    highlights: list[str] = Field(default_factory=list)


class ResumeEducationItem(BaseModel):
    degree: str
    institution: str
    year: str = ""


class ResumeAnalysisOutput(BaseModel):
    extracted_skills: list[ExtractedSkillItem] = Field(default_factory=list)
    education: list[ResumeEducationItem] = Field(default_factory=list)
    projects: list[ResumeProjectItem] = Field(default_factory=list)
    experience: list[ResumeExperienceItem] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    tools: list[str] = Field(default_factory=list)
    practical_evidence: list[str] = Field(default_factory=list)
    missing_info: list[str] = Field(default_factory=list)


class GeneratedQuestionSchema(BaseModel):
    question_type: Literal[
        "mcq",
        "multi_select",
        "short_answer",
        "technical_explanation",
        "coding_challenge",
        "practical_task",
    ]
    prompt: str
    options: list[str] | None = None
    correct_answer: list[str] | None = Field(
        default=None,
        description="For mcq/multi_select: list containing exact correct option string(s).",
    )
    rubric: list[str] = Field(default_factory=list)
    max_score: float = Field(default=10.0, ge=1.0, le=100.0)


class GeneratedAssessmentOutput(BaseModel):
    title: str
    questions: list[GeneratedQuestionSchema] = Field(min_length=1, max_length=12)


class SubjectiveEvaluationOutput(BaseModel):
    score_ratio: float = Field(ge=0.0, le=1.0, description="Fraction of max_score earned (0.0 to 1.0)")
    strengths: list[str] = Field(default_factory=list)
    gaps: list[str] = Field(default_factory=list)
    feedback: str


class LearningTaskPlanItem(BaseModel):
    skill_slug: str
    title: str
    description: str
    task_type: Literal["mission", "exercise", "reassessment", "project"]
    estimated_minutes: int = Field(ge=15, le=240)
    priority_order: int = Field(ge=1, le=50)
    day_offset: int = Field(ge=0, le=30)


class LearningPlanOutput(BaseModel):
    plan_title: str
    priorities: list[str] = Field(default_factory=list)
    tasks: list[LearningTaskPlanItem] = Field(min_length=1, max_length=15)


class ProjectRecommendationItem(BaseModel):
    title: str
    problem_statement: str
    difficulty: Literal["beginner", "intermediate", "advanced"]
    required_skill_slugs: list[str] = Field(default_factory=list)
    learning_objectives: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    milestones: list[str] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    suggested_tech: list[str] = Field(default_factory=list)
    deliverables: list[str] = Field(default_factory=list)
    prerequisite_notes: list[str] = Field(default_factory=list)


class ProjectRecommendationsOutput(BaseModel):
    recommendations: list[ProjectRecommendationItem] = Field(min_length=1, max_length=6)


class CareerGuidanceOutput(BaseModel):
    verified_facts_summary: list[str] = Field(default_factory=list)
    gap_explanation: str
    recommended_priorities: list[str] = Field(default_factory=list)
    preparation_plan_summary: str
    distinction_note: str = "Recommendations are advisory and distinct from verified assessment metrics."


class ProgressAnalysisOutput(BaseModel):
    observed_trends: list[str] = Field(default_factory=list)
    bottlenecks: list[str] = Field(default_factory=list)
    next_actions: list[str] = Field(default_factory=list)
    summary: str


class OnboardingCareerRecItem(BaseModel):
    career_slug: str
    career_name: str
    compatibility_score: float = Field(ge=0.0, le=100.0)
    explanation: str
    recommended_skills: list[str] = Field(default_factory=list)
    roadmap_summary: str


class OnboardingAnalysisOutput(BaseModel):
    recommended_careers: list[OnboardingCareerRecItem] = Field(min_length=1, max_length=4)
    skill_recommendations: list[str] = Field(default_factory=list)
    initial_roadmap_summary: str
    distinction_note: str = (
        "AI career recommendations are advisory based on your onboarding profile and distinct from verified assessment scores."
    )
