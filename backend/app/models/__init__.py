"""Barrel export of all 25 SQLAlchemy ORM models."""

from app.models.assessment import (
    Assessment,
    AssessmentAnswer,
    AssessmentAttempt,
    AssessmentQuestion,
    SkillEvidence,
)
from app.models.catalog import CareerRequirement, CareerRole, Skill, SkillDependency
from app.models.identity import Profile, UserPreference
from app.models.learning import (
    LearningPlan,
    LearningResource,
    LearningTask,
    ProjectSubmission,
    ProjectTemplate,
    StudentProject,
)
from app.models.student_state import CareerRecommendation, Resume, ResumeExtraction, StudentSkill
from app.models.system import AdminSetting, AgentEvent, AgentRun, AuditLog, ProgressSnapshot

__all__ = [
    "AdminSetting",
    "AgentEvent",
    "AgentRun",
    "Assessment",
    "AssessmentAnswer",
    "AssessmentAttempt",
    "AssessmentQuestion",
    "AuditLog",
    "CareerRecommendation",
    "CareerRequirement",
    "CareerRole",
    "LearningPlan",
    "LearningResource",
    "LearningTask",
    "Profile",
    "ProgressSnapshot",
    "ProjectSubmission",
    "ProjectTemplate",
    "Resume",
    "ResumeExtraction",
    "Skill",
    "SkillDependency",
    "SkillEvidence",
    "StudentProject",
    "StudentSkill",
    "UserPreference",
]
