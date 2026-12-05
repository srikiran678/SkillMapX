"""Pytest fixtures for SkillMap X isolated DB, JWT auth, and Gemini test doubles."""

import os
import sys
import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import jwt
import pytest
from httpx import ASGITransport, AsyncClient

# Configure isolated test environment before importing app modules
TEST_DB_PATH = Path(__file__).resolve().parent / "test_skillmap.db"
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["SUPABASE_JWT_SECRET"] = "test-super-secret-jwt-key-32bytes-min"
os.environ["SUPABASE_URL"] = ""
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = ""
os.environ["GEMINI_API_KEY"] = "test-fixture-key"

ROOT_DIR = Path(__file__).resolve().parents[3]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from database.seed.catalog_seed import seed_catalog  # noqa: E402

from app.agents.gemini_client import GeminiClient, GeminiResult  # noqa: E402
from app.api.v1 import agents_analytics, assessments, learning_projects, profiles, resumes  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import get_engine, get_session_factory, reset_engine  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models.identity import Profile, UserPreference  # noqa: E402
from app.schemas.ai import (  # noqa: E402
    CareerGuidanceOutput,
    ExtractedSkillItem,
    GeneratedAssessmentOutput,
    GeneratedQuestionSchema,
    LearningPlanOutput,
    LearningTaskPlanItem,
    OnboardingAnalysisOutput,
    OnboardingCareerRecItem,
    ProgressAnalysisOutput,
    ProjectRecommendationItem,
    ProjectRecommendationsOutput,
    ResumeAnalysisOutput,
    ResumeEducationItem,
    ResumeExperienceItem,
    ResumeProjectItem,
    SubjectiveEvaluationOutput,
)


def mint_test_jwt(user_id: str, email: str, expired: bool = False) -> str:
    now = datetime.now(UTC)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(hours=2)
    payload = {
        "sub": user_id,
        "email": email,
        "role": "authenticated",
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, get_settings().SUPABASE_JWT_SECRET, algorithm="HS256")


class FixtureGeminiClient(GeminiClient):
    """Deterministic test fixture returning schema-validated structured outputs."""

    def __init__(self) -> None:
        super().__init__(api_key="test-fixture-key", model_name="gemini-2.5-flash")

    async def generate_structured(
        self,
        *,
        system_instruction: str,
        user_prompt: str,
        response_schema: type[Any],
        temperature: float = 0.2,
    ) -> GeminiResult:
        del system_instruction, temperature
        if response_schema is ResumeAnalysisOutput:
            parsed = ResumeAnalysisOutput(
                extracted_skills=[
                    ExtractedSkillItem(
                        skill_slug="python",
                        skill_name="Python Programming",
                        confidence=0.92,
                        evidence_excerpt="Built FastAPI services in Python",
                        has_practical_evidence=True,
                    ),
                    ExtractedSkillItem(
                        skill_slug="sql-postgresql",
                        skill_name="SQL & PostgreSQL",
                        confidence=0.81,
                        evidence_excerpt="Designed PostgreSQL schemas",
                        has_practical_evidence=True,
                    ),
                ],
                education=[ResumeEducationItem(degree="B.Tech CSE", institution="Tech Univ", year="2026")],
                projects=[
                    ResumeProjectItem(
                        title="RAG Notes Search",
                        summary="Semantic search backend",
                        technologies=["Python", "FastAPI"],
                    )
                ],
                experience=[
                    ResumeExperienceItem(
                        role="Backend Intern",
                        organization="Acme Labs",
                        duration="3 months",
                        highlights=["Implemented REST APIs"],
                    )
                ],
                certifications=["AWS Cloud Practitioner"],
                tools=["Git", "Docker", "Pytest"],
                practical_evidence=["Deployed REST API with automated tests"],
                missing_info=["Quantified latency or scale metrics"],
            )
        elif response_schema is GeneratedAssessmentOutput:
            parsed = GeneratedAssessmentOutput(
                title="Practical Python & Architecture Check",
                questions=[
                    GeneratedQuestionSchema(
                        question_type="mcq",
                        prompt="Which FastAPI feature validates request payloads automatically?",
                        options=["Pydantic models", "CSS Grid", "JSX", "Alembic INI"],
                        correct_answer=["Pydantic models"],
                        rubric=["Select exact mechanism"],
                        max_score=10.0,
                    ),
                    GeneratedQuestionSchema(
                        question_type="multi_select",
                        prompt="Select valid async database patterns in SQLAlchemy 2.0.",
                        options=["AsyncSession", "create_async_engine", "document.write", "SELECT *"],
                        correct_answer=["AsyncSession", "create_async_engine"],
                        rubric=["Both async primitives selected"],
                        max_score=10.0,
                    ),
                    GeneratedQuestionSchema(
                        question_type="short_answer",
                        prompt="Explain why AI-inferred resume skills should not equal verified readiness.",
                        options=None,
                        correct_answer=None,
                        rubric=["Distinguishes unverified claims from demonstrated evidence"],
                        max_score=10.0,
                    ),
                ],
            )
        elif response_schema is SubjectiveEvaluationOutput:
            parsed = SubjectiveEvaluationOutput(
                score_ratio=0.85,
                strengths=["Clear separation between claims and demonstrated proof"],
                gaps=["Could mention recency decay"],
                feedback="Strong technical reasoning grounded in evidence verification.",
            )
        elif response_schema is LearningPlanOutput:
            parsed = LearningPlanOutput(
                plan_title="AI Engineer Priority Execution Plan",
                priorities=["Close Python & FastAPI prerequisites", "Verify LLM Engineering"],
                tasks=[
                    LearningTaskPlanItem(
                        skill_slug="python",
                        title="Async Python & Typing Drill",
                        description="Implement typed async repository helpers with unit tests.",
                        task_type="exercise",
                        estimated_minutes=45,
                        priority_order=1,
                        day_offset=0,
                    ),
                    LearningTaskPlanItem(
                        skill_slug="llm-engineering",
                        title="Structured Output Validation Mission",
                        description="Build a Pydantic-validated JSON extraction prompt.",
                        task_type="mission",
                        estimated_minutes=60,
                        priority_order=2,
                        day_offset=2,
                    ),
                ],
            )
        elif response_schema is ProjectRecommendationsOutput:
            parsed = ProjectRecommendationsOutput(
                recommendations=[
                    ProjectRecommendationItem(
                        title="Verified Skill Portfolio API",
                        problem_statement="Build a typed FastAPI + PostgreSQL skill tracker.",
                        difficulty="beginner",
                        required_skill_slugs=["python", "fastapi-rest"],
                        learning_objectives=["Master Pydantic validation"],
                        features=["REST CRUD", "Pytest coverage"],
                        milestones=["Setup DB", "Build endpoints", "Write tests"],
                        acceptance_criteria=["All pytest cases pass"],
                        suggested_tech=["Python", "FastAPI"],
                        deliverables=["GitHub repo"],
                        prerequisite_notes=["Verify Python fundamentals first"],
                    )
                ]
            )
        elif response_schema is CareerGuidanceOutput:
            parsed = CareerGuidanceOutput(
                verified_facts_summary=["Current readiness is calculated from verified assessments only."],
                gap_explanation="Prioritize missing required competencies before advanced electives.",
                recommended_priorities=["Complete Python assessment", "Build FastAPI project"],
                preparation_plan_summary="Focus 70% on practical assessments and 30% on portfolio integration.",
            )
        elif response_schema is ProgressAnalysisOutput:
            parsed = ProgressAnalysisOutput(
                observed_trends=["Readiness increased following verified assessment submission."],
                bottlenecks=["Unverified AI-inferred skills require assessment."],
                next_actions=["Complete active learning mission #1."],
                summary="Consistent positive trajectory grounded in verified evidence.",
            )
        elif response_schema is OnboardingAnalysisOutput:
            parsed = OnboardingAnalysisOutput(
                recommended_careers=[
                    OnboardingCareerRecItem(
                        career_slug="ai-engineer",
                        career_name="AI Engineer",
                        compatibility_score=78.0,
                        explanation="Aligns with Python experience and AI Systems interests.",
                        recommended_skills=["Python Programming", "LLM Engineering", "RAG & Agentic Workflows"],
                        roadmap_summary="Start with Python verification, then complete FastAPI and RAG projects.",
                    ),
                    OnboardingCareerRecItem(
                        career_slug="backend-developer",
                        career_name="Backend Developer",
                        compatibility_score=74.0,
                        explanation="Strong match with API engineering and database foundations.",
                        recommended_skills=["SQL & PostgreSQL", "FastAPI & REST APIs", "Testing & QA"],
                        roadmap_summary="Verify SQL and API architecture before advancing to distributed scaling.",
                    ),
                ],
                skill_recommendations=["Python Programming", "SQL & PostgreSQL", "FastAPI & REST APIs"],
                initial_roadmap_summary="Focus on practical verification in Python and SQL during Week 1-2.",
            )
        else:
            raise ValueError(f"Unsupported test schema: {response_schema}")

        return GeminiResult(
            parsed=parsed,
            model_name="gemini-2.5-flash",
            token_usage={"prompt_tokens": 120, "completion_tokens": 80, "total_tokens": 200},
            latency_ms=42,
        )


@pytest.fixture()
async def test_app() -> AsyncGenerator[dict[str, Any], None]:
    get_settings.cache_clear()
    reset_engine()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()

    engine = get_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = get_session_factory()
    async with factory() as session:
        await seed_catalog(session)

    # Seed an admin user and two student profiles
    student_a_id = str(uuid.uuid4())
    student_b_id = str(uuid.uuid4())
    admin_id = str(uuid.uuid4())

    async with factory() as session:
        for uid, email, name, role in [
            (student_a_id, "student_a@test.edu", "Student Alpha", "student"),
            (student_b_id, "student_b@test.edu", "Student Beta", "student"),
            (admin_id, "admin@test.edu", "Admin Root", "admin"),
        ]:
            session.add(Profile(id=uid, email=email, full_name=name, role=role))
            session.add(UserPreference(user_id=uid))
        await session.commit()

    app = create_app()
    fixture_gemini = FixtureGeminiClient()
    app.dependency_overrides[resumes.get_gemini_client] = lambda: fixture_gemini
    app.dependency_overrides[assessments.get_gemini_client] = lambda: fixture_gemini
    app.dependency_overrides[learning_projects.get_gemini_client] = lambda: fixture_gemini
    app.dependency_overrides[agents_analytics.get_gemini_client] = lambda: fixture_gemini
    app.dependency_overrides[profiles.get_gemini_client] = lambda: fixture_gemini

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield {
            "client": client,
            "student_a_token": mint_test_jwt(student_a_id, "student_a@test.edu"),
            "student_b_token": mint_test_jwt(student_b_id, "student_b@test.edu"),
            "admin_token": mint_test_jwt(admin_id, "admin@test.edu"),
            "expired_token": mint_test_jwt(student_a_id, "student_a@test.edu", expired=True),
            "student_a_id": student_a_id,
            "student_b_id": student_b_id,
        }

    await engine.dispose()
    reset_engine()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
