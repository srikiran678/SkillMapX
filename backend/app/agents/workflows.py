"""Six specialized SkillMap X AI agents grounded in DB context and typed schemas."""

from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.gemini_client import GeminiClient, GeminiResult
from app.agents.orchestrator import AgentOrchestrator
from app.agents.prompts.v1 import PROMPT_VERSION, SYSTEM_GUARDRAIL, detect_and_sanitize_untrusted
from app.models.system import AgentRun
from app.schemas.ai import (
    CareerGuidanceOutput,
    GeneratedAssessmentOutput,
    LearningPlanOutput,
    OnboardingAnalysisOutput,
    ProgressAnalysisOutput,
    ProjectRecommendationsOutput,
    ResumeAnalysisOutput,
    SubjectiveEvaluationOutput,
)


class ResumeAnalysisAgent:
    AGENT_NAME = "resume_analysis_agent"

    @classmethod
    async def run(
        cls,
        db: AsyncSession,
        client: GeminiClient,
        *,
        student_id: str,
        resume_text: str,
        taxonomy_skills: list[dict[str, str]],
    ) -> tuple[AgentRun, ResumeAnalysisOutput]:
        wrapped_text, flagged = detect_and_sanitize_untrusted(resume_text, label="resume_text")
        taxonomy_str = "\n".join(f"- {s['slug']}: {s['name']} ({s['category']})" for s in taxonomy_skills)
        prompt = (
            f"PromptVersion: {PROMPT_VERSION}\n"
            f"Map skills found in the resume to the canonical taxonomy below. Use 'unmapped' if no match.\n"
            f"Taxonomy:\n{taxonomy_str}\n\n"
            f"Extract skills, education, projects, experience, certifications, tools, practical work evidence, "
            f"and missing information.\n{wrapped_text}"
        )

        async def _exec(_: AgentRun) -> GeminiResult:
            return await client.generate_structured(
                system_instruction=SYSTEM_GUARDRAIL,
                user_prompt=prompt,
                response_schema=ResumeAnalysisOutput,
                temperature=0.1,
            )

        run, res = await AgentOrchestrator.execute_run(
            db,
            student_id=student_id,
            agent_name=cls.AGENT_NAME,
            input_payload={"taxonomy_count": len(taxonomy_skills), "text_chars": len(resume_text)},
            model_name=client.model_name,
            workflow=_exec,
            injection_flagged=flagged,
        )
        return run, res.parsed


class SkillAssessmentAgent:
    AGENT_NAME = "skill_assessment_agent"

    @classmethod
    async def generate_assessment(
        cls,
        db: AsyncSession,
        client: GeminiClient,
        *,
        student_id: str,
        skill_name: str,
        skill_description: str,
        difficulty: str,
        question_count: int = 5,
    ) -> tuple[AgentRun, GeneratedAssessmentOutput]:
        prompt = (
            f"PromptVersion: {PROMPT_VERSION}\n"
            f"Generate a practical {difficulty}-level assessment for skill '{skill_name}'.\n"
            f"Description: {skill_description}\n"
            f"Include {question_count} questions mixing mcq, multi_select, short_answer, and coding_challenge/practical_task.\n"
            f"For mcq and multi_select: provide 4 options and exact correct_answer list.\n"
            f"For subjective/coding/practical questions: provide explicit rubric items and max_score."
        )

        async def _exec(_: AgentRun) -> GeminiResult:
            return await client.generate_structured(
                system_instruction=SYSTEM_GUARDRAIL,
                user_prompt=prompt,
                response_schema=GeneratedAssessmentOutput,
                temperature=0.3,
            )

        run, res = await AgentOrchestrator.execute_run(
            db,
            student_id=student_id,
            agent_name=cls.AGENT_NAME,
            input_payload={"skill": skill_name, "difficulty": difficulty, "count": question_count},
            model_name=client.model_name,
            workflow=_exec,
        )
        return run, res.parsed

    @classmethod
    async def evaluate_subjective(
        cls,
        db: AsyncSession,
        client: GeminiClient,
        *,
        student_id: str,
        question_prompt: str,
        rubric: list[str],
        student_answer: str,
    ) -> tuple[AgentRun, SubjectiveEvaluationOutput]:
        wrapped_ans, flagged = detect_and_sanitize_untrusted(student_answer, label="student_input")
        prompt = (
            f"PromptVersion: {PROMPT_VERSION}\n"
            f"Evaluate the student's response strictly against the rubric.\n"
            f"Question: {question_prompt}\n"
            f"Rubric: {rubric}\n"
            f"Return score_ratio between 0.0 and 1.0.\n"
            f"{wrapped_ans}"
        )

        async def _exec(_: AgentRun) -> GeminiResult:
            return await client.generate_structured(
                system_instruction=SYSTEM_GUARDRAIL,
                user_prompt=prompt,
                response_schema=SubjectiveEvaluationOutput,
                temperature=0.1,
            )

        run, res = await AgentOrchestrator.execute_run(
            db,
            student_id=student_id,
            agent_name=f"{cls.AGENT_NAME}_evaluator",
            input_payload={"rubric_items": len(rubric), "injection_flagged": flagged},
            model_name=client.model_name,
            workflow=_exec,
            injection_flagged=flagged,
        )
        return run, res.parsed


class LearningExecutionAgent:
    AGENT_NAME = "learning_execution_agent"

    @classmethod
    async def generate_plan(
        cls,
        db: AsyncSession,
        client: GeminiClient,
        *,
        student_id: str,
        career_title: str,
        cadence: str,
        weekly_hours: int,
        gaps_with_prereqs: list[dict[str, Any]],
    ) -> tuple[AgentRun, LearningPlanOutput]:
        prompt = (
            f"PromptVersion: {PROMPT_VERSION}\n"
            f"Create a {cadence} personalized learning mission plan for target career '{career_title}' "
            f"with {weekly_hours} hours/week budget.\n"
            f"Prioritize missing prerequisites first. Skill gaps (ordered by priority):\n{gaps_with_prereqs}"
        )

        async def _exec(_: AgentRun) -> GeminiResult:
            return await client.generate_structured(
                system_instruction=SYSTEM_GUARDRAIL,
                user_prompt=prompt,
                response_schema=LearningPlanOutput,
                temperature=0.25,
            )

        run, res = await AgentOrchestrator.execute_run(
            db,
            student_id=student_id,
            agent_name=cls.AGENT_NAME,
            input_payload={"career": career_title, "cadence": cadence, "weekly_hours": weekly_hours},
            model_name=client.model_name,
            workflow=_exec,
        )
        return run, res.parsed


class ProjectRecommendationAgent:
    AGENT_NAME = "project_recommendation_agent"

    @classmethod
    async def recommend(
        cls,
        db: AsyncSession,
        client: GeminiClient,
        *,
        student_id: str,
        career_title: str,
        missing_skills: list[str],
        verified_skills: list[str],
        weekly_hours: int,
    ) -> tuple[AgentRun, ProjectRecommendationsOutput]:
        prompt = (
            f"PromptVersion: {PROMPT_VERSION}\n"
            f"Recommend 3 practical portfolio projects (one beginner, one intermediate, one advanced) "
            f"for target career '{career_title}' ({weekly_hours} hrs/week).\n"
            f"Verified skills: {verified_skills}\n"
            f"Missing skills: {missing_skills}\n"
            f"If a project uses skills not yet verified, explicitly explain prerequisites in prerequisite_notes."
        )

        async def _exec(_: AgentRun) -> GeminiResult:
            return await client.generate_structured(
                system_instruction=SYSTEM_GUARDRAIL,
                user_prompt=prompt,
                response_schema=ProjectRecommendationsOutput,
                temperature=0.3,
            )

        run, res = await AgentOrchestrator.execute_run(
            db,
            student_id=student_id,
            agent_name=cls.AGENT_NAME,
            input_payload={"career": career_title, "missing_count": len(missing_skills)},
            model_name=client.model_name,
            workflow=_exec,
        )
        return run, res.parsed


class CareerIntelligenceAgent:
    AGENT_NAME = "career_intelligence_agent"

    @classmethod
    async def advise(
        cls,
        db: AsyncSession,
        client: GeminiClient,
        *,
        student_id: str,
        question: str,
        readiness_snapshot: dict[str, Any],
    ) -> tuple[AgentRun, CareerGuidanceOutput]:
        wrapped_q, flagged = detect_and_sanitize_untrusted(question, label="student_input")
        prompt = (
            f"PromptVersion: {PROMPT_VERSION}\n"
            f"Provide evidence-grounded career guidance using ONLY the verified readiness snapshot below.\n"
            f"Clearly distinguish verified facts from recommendations.\n"
            f"Snapshot:\n{readiness_snapshot}\n{wrapped_q}"
        )

        async def _exec(_: AgentRun) -> GeminiResult:
            return await client.generate_structured(
                system_instruction=SYSTEM_GUARDRAIL,
                user_prompt=prompt,
                response_schema=CareerGuidanceOutput,
                temperature=0.2,
            )

        run, res = await AgentOrchestrator.execute_run(
            db,
            student_id=student_id,
            agent_name=cls.AGENT_NAME,
            input_payload={"career": readiness_snapshot.get("career_title"), "injection_flagged": flagged},
            model_name=client.model_name,
            workflow=_exec,
            injection_flagged=flagged,
        )
        return run, res.parsed


class ProgressAnalysisAgent:
    AGENT_NAME = "progress_analysis_agent"

    @classmethod
    async def analyze(
        cls,
        db: AsyncSession,
        client: GeminiClient,
        *,
        student_id: str,
        snapshots: list[dict[str, Any]],
        evidence_summary: list[dict[str, Any]],
    ) -> tuple[AgentRun, ProgressAnalysisOutput]:
        prompt = (
            f"PromptVersion: {PROMPT_VERSION}\n"
            f"Analyze real historical progress snapshots and evidence records. Never fabricate missing points.\n"
            f"Snapshots: {snapshots}\nEvidence summary: {evidence_summary}"
        )

        async def _exec(_: AgentRun) -> GeminiResult:
            return await client.generate_structured(
                system_instruction=SYSTEM_GUARDRAIL,
                user_prompt=prompt,
                response_schema=ProgressAnalysisOutput,
                temperature=0.2,
            )

        run, res = await AgentOrchestrator.execute_run(
            db,
            student_id=student_id,
            agent_name=cls.AGENT_NAME,
            input_payload={"snapshots_count": len(snapshots), "evidence_count": len(evidence_summary)},
            model_name=client.model_name,
            workflow=_exec,
        )
        return run, res.parsed


class OnboardingAnalysisAgent:
    AGENT_NAME = "onboarding_analysis_agent"

    @classmethod
    async def recommend(
        cls,
        db: AsyncSession,
        client: GeminiClient,
        *,
        student_id: str,
        profile_context: dict[str, Any],
        available_careers: list[dict[str, str]],
    ) -> tuple[AgentRun, OnboardingAnalysisOutput]:
        raw_context = str(profile_context)
        wrapped_context, flagged = detect_and_sanitize_untrusted(raw_context, label="onboarding_profile")
        catalog_str = "\n".join(f"- {c['slug']}: {c['title']} ({c['category']})" for c in available_careers)
        prompt = (
            f"PromptVersion: {PROMPT_VERSION}\n"
            f"Analyze the student's onboarding background, interests, and learning preferences.\n"
            f"Recommend 3 matching careers from the catalog below with realistic compatibility scores (0-100), "
            f"key skills to verify first, and a concise roadmap summary.\n"
            f"Catalog:\n{catalog_str}\n\n"
            f"Never fabricate verified skill proficiency; treat self-reported experience as unverified baseline.\n"
            f"{wrapped_context}"
        )

        async def _exec(_: AgentRun) -> GeminiResult:
            return await client.generate_structured(
                system_instruction=SYSTEM_GUARDRAIL,
                user_prompt=prompt,
                response_schema=OnboardingAnalysisOutput,
                temperature=0.25,
            )

        run, res = await AgentOrchestrator.execute_run(
            db,
            student_id=student_id,
            agent_name=cls.AGENT_NAME,
            input_payload={"careers_count": len(available_careers), "injection_flagged": flagged},
            model_name=client.model_name,
            workflow=_exec,
            injection_flagged=flagged,
        )
        return run, res.parsed
