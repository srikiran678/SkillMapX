"""Practical Skill Assessment endpoints (/api/v1/assessments)."""

from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.gemini_client import GeminiClient
from app.agents.workflows import SkillAssessmentAgent
from app.api.deps import get_client_ip, get_current_profile
from app.core.exceptions import AppError
from app.core.rate_limit import enforce_ai_rate_limit, enforce_standard_rate_limit
from app.db.session import get_db
from app.engines.evidence import EvidenceEngine
from app.models.assessment import (
    Assessment,
    AssessmentAnswer,
    AssessmentAttempt,
    AssessmentQuestion,
)
from app.models.catalog import Skill
from app.models.identity import Profile
from app.schemas.api import AssessmentGenerateIn, AssessmentSubmitIn
from app.services.audit import record_audit_log
from app.services.readiness_service import compute_and_optionally_snapshot_readiness

router = APIRouter(prefix="/assessments", tags=["Assessments"])


def get_gemini_client() -> GeminiClient:
    return GeminiClient()


def _grade_objective(q_type: str, correct_answer: Any, response: Any, max_score: float) -> tuple[bool, float, str]:
    expected = {str(x).strip().lower() for x in (correct_answer or [])}
    if q_type == "mcq":
        ans = {str(response).strip().lower()} if response is not None else set()
        is_ok = bool(expected) and ans == expected
        return is_ok, (max_score if is_ok else 0.0), (
            "Correct option selected." if is_ok else f"Expected: {', '.join(correct_answer or [])}."
        )

    # multi_select
    if isinstance(response, list):
        ans_set = {str(x).strip().lower() for x in response}
    elif response is not None:
        ans_set = {str(response).strip().lower()}
    else:
        ans_set = set()
    is_ok = bool(expected) and ans_set == expected
    if is_ok:
        return True, max_score, "All correct selections matched."
    if not expected:
        return False, 0.0, "No reference key available."
    overlap = len(ans_set & expected)
    wrong = len(ans_set - expected)
    partial = max(0.0, (overlap - wrong) / len(expected)) * max_score
    return False, round(partial, 2), f"Partial match ({overlap}/{len(expected)} expected selected)."


@router.post("/generate", status_code=201)
async def generate_assessment(
    payload: AssessmentGenerateIn,
    _: None = Depends(enforce_ai_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
) -> dict[str, Any]:
    skill = (await db.execute(select(Skill).where(Skill.id == payload.skill_id))).scalar_one_or_none()
    if skill is None:
        raise AppError("skill_not_found", "Skill not found.", 404)

    run, generated = await SkillAssessmentAgent.generate_assessment(
        db,
        gemini,
        student_id=profile.id,
        skill_name=skill.name,
        skill_description=skill.description,
        difficulty=payload.difficulty,
        question_count=payload.question_count,
    )

    assessment = Assessment(
        student_id=profile.id,
        skill_id=skill.id,
        title=generated.title,
        difficulty=payload.difficulty,
        assessment_type="mixed",
        status="ready",
        generated_by_agent_run_id=run.id,
    )
    db.add(assessment)
    await db.flush()

    questions_out = []
    for idx, q in enumerate(generated.questions):
        q_row = AssessmentQuestion(
            assessment_id=assessment.id,
            order_index=idx,
            question_type=q.question_type,
            prompt=q.prompt,
            options=q.options,
            correct_answer=q.correct_answer,
            rubric=q.rubric,
            max_score=q.max_score,
        )
        db.add(q_row)
        await db.flush()
        questions_out.append(
            {
                "id": q_row.id,
                "order_index": q_row.order_index,
                "question_type": q_row.question_type,
                "prompt": q_row.prompt,
                "options": q_row.options,
                "rubric": q_row.rubric,
                "max_score": float(q_row.max_score),
            }
        )

    return {
        "id": assessment.id,
        "skill_id": assessment.skill_id,
        "skill_name": skill.name,
        "title": assessment.title,
        "difficulty": assessment.difficulty,
        "agent_run_id": run.id,
        "questions": questions_out,
    }


@router.get("")
async def list_assessments(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list(
        (
            await db.execute(
                select(Assessment)
                .where(Assessment.student_id == profile.id)
                .order_by(Assessment.created_at.desc())
            )
        ).scalars().all()
    )
    skills = {s.id: s.name for s in (await db.execute(select(Skill))).scalars().all()}
    attempts = list(
        (
            await db.execute(
                select(AssessmentAttempt)
                .where(AssessmentAttempt.student_id == profile.id)
                .order_by(AssessmentAttempt.created_at.desc())
            )
        ).scalars().all()
    )
    latest_attempt_by_assessment: dict[str, AssessmentAttempt] = {}
    for att in attempts:
        if att.assessment_id not in latest_attempt_by_assessment:
            latest_attempt_by_assessment[att.assessment_id] = att

    return {
        "items": [
            {
                "id": a.id,
                "skill_id": a.skill_id,
                "skill_name": skills.get(a.skill_id, ""),
                "title": a.title,
                "difficulty": a.difficulty,
                "status": a.status,
                "created_at": a.created_at,
                "latest_attempt": (
                    {
                        "id": latest_attempt_by_assessment[a.id].id,
                        "status": latest_attempt_by_assessment[a.id].status,
                        "percentage": float(latest_attempt_by_assessment[a.id].percentage),
                    }
                    if a.id in latest_attempt_by_assessment
                    else None
                ),
            }
            for a in rows
        ]
    }


@router.get("/{assessment_id}")
async def get_assessment(
    assessment_id: str,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    assessment = (
        await db.execute(
            select(Assessment).where(
                Assessment.id == assessment_id,
                Assessment.student_id == profile.id,
            )
        )
    ).scalar_one_or_none()
    if assessment is None:
        raise AppError("assessment_not_found", "Assessment not found.", 404)

    skill = (await db.execute(select(Skill).where(Skill.id == assessment.skill_id))).scalar_one_or_none()
    questions = list(
        (
            await db.execute(
                select(AssessmentQuestion)
                .where(AssessmentQuestion.assessment_id == assessment.id)
                .order_by(AssessmentQuestion.order_index)
            )
        ).scalars().all()
    )
    # Never leak correct_answer to client before submission
    return {
        "id": assessment.id,
        "skill_id": assessment.skill_id,
        "skill_name": skill.name if skill else "",
        "title": assessment.title,
        "difficulty": assessment.difficulty,
        "status": assessment.status,
        "questions": [
            {
                "id": q.id,
                "order_index": q.order_index,
                "question_type": q.question_type,
                "prompt": q.prompt,
                "options": q.options,
                "rubric": q.rubric,
                "max_score": float(q.max_score),
            }
            for q in questions
        ],
    }


@router.post("/{assessment_id}/attempts", status_code=201)
async def start_attempt(
    assessment_id: str,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    assessment = (
        await db.execute(
            select(Assessment).where(
                Assessment.id == assessment_id,
                Assessment.student_id == profile.id,
            )
        )
    ).scalar_one_or_none()
    if assessment is None:
        raise AppError("assessment_not_found", "Assessment not found.", 404)

    questions = list(
        (
            await db.execute(
                select(AssessmentQuestion).where(AssessmentQuestion.assessment_id == assessment.id)
            )
        ).scalars().all()
    )
    max_score = sum(float(q.max_score) for q in questions)
    attempt = AssessmentAttempt(
        assessment_id=assessment.id,
        student_id=profile.id,
        status="in_progress",
        max_score=round(max_score, 2),
    )
    db.add(attempt)
    await db.flush()
    return {"attempt_id": attempt.id, "assessment_id": assessment.id, "max_score": float(attempt.max_score)}


@router.post("/attempts/{attempt_id}/submit")
async def submit_attempt(
    attempt_id: str,
    payload: AssessmentSubmitIn,
    request: Request,
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
) -> dict[str, Any]:
    attempt = (
        await db.execute(
            select(AssessmentAttempt).where(
                AssessmentAttempt.id == attempt_id,
                AssessmentAttempt.student_id == profile.id,
            )
        )
    ).scalar_one_or_none()
    if attempt is None:
        raise AppError("attempt_not_found", "Assessment attempt not found.", 404)
    if attempt.status == "evaluated":
        raise AppError("already_evaluated", "Attempt has already been submitted and evaluated.", 409)

    assessment = (
        await db.execute(select(Assessment).where(Assessment.id == attempt.assessment_id))
    ).scalar_one()
    questions = list(
        (
            await db.execute(
                select(AssessmentQuestion)
                .where(AssessmentQuestion.assessment_id == assessment.id)
                .order_by(AssessmentQuestion.order_index)
            )
        ).scalars().all()
    )
    answers_by_qid = {a.question_id: a.response for a in payload.answers}

    total_awarded = 0.0
    max_total = 0.0
    evaluated_rows: list[dict[str, Any]] = []

    for q in questions:
        q_max = float(q.max_score)
        max_total += q_max
        resp = answers_by_qid.get(q.id, "")

        if q.question_type in {"mcq", "multi_select"}:
            is_ok, awarded, feedback = _grade_objective(q.question_type, q.correct_answer, resp, q_max)
            method = "deterministic"
        else:
            resp_str = str(resp or "").strip()
            if not resp_str:
                is_ok, awarded, feedback = False, 0.0, "No answer submitted."
            else:
                _, eval_out = await SkillAssessmentAgent.evaluate_subjective(
                    db,
                    gemini,
                    student_id=profile.id,
                    question_prompt=q.prompt,
                    rubric=[str(r) for r in (q.rubric or ["Accuracy", "Completeness"])],
                    student_answer=resp_str,
                )
                awarded = round(eval_out.score_ratio * q_max, 2)
                is_ok = eval_out.score_ratio >= 0.65
                feedback = eval_out.feedback
            method = "rubric_ai"

        total_awarded += awarded
        ans_row = AssessmentAnswer(
            attempt_id=attempt.id,
            question_id=q.id,
            student_response={"answer": resp},
            is_correct=is_ok,
            score_awarded=awarded,
            evaluation_feedback=feedback,
            evaluation_method=method,
        )
        db.add(ans_row)
        evaluated_rows.append(
            {
                "question_id": q.id,
                "question_type": q.question_type,
                "prompt": q.prompt,
                "score_awarded": awarded,
                "max_score": q_max,
                "is_correct": is_ok,
                "evaluation_method": method,
                "feedback": feedback,
            }
        )

    pct = round((total_awarded / max_total) * 100.0, 2) if max_total > 0 else 0.0
    norm = round(min(1.0, max(0.0, pct / 100.0)), 3)

    attempt.status = "evaluated"
    attempt.total_score = round(total_awarded, 2)
    attempt.max_score = round(max_total, 2)
    attempt.percentage = pct
    attempt.submitted_at = datetime.now(UTC)
    attempt.evaluated_at = datetime.now(UTC)
    attempt.overall_feedback = (
        f"Completed {assessment.title} with {pct}% ({attempt.total_score}/{attempt.max_score})."
    )
    await db.flush()

    evidence = await EvidenceEngine.record_and_update_skill(
        db,
        student_id=profile.id,
        skill_id=assessment.skill_id,
        evidence_type="assessment_result",
        submission={"assessment_id": assessment.id, "attempt_id": attempt.id},
        evaluation={"percentage": pct, "difficulty": assessment.difficulty},
        score=pct,
        normalized_score=norm,
        evaluation_criteria=["Deterministic objective grading + rubric-grounded subjective evaluation"],
        verification_status="verified",
        verification_tier="assessment_demonstrated",
        source_attempt_id=attempt.id,
    )

    readiness = None
    if profile.target_career_id:
        readiness = await compute_and_optionally_snapshot_readiness(
            db,
            profile=profile,
            career_id=profile.target_career_id,
            create_snapshot=True,
            snapshot_reason="assessment_evaluated",
        )

    await record_audit_log(
        db,
        actor_id=profile.id,
        action="assessment.evaluated",
        resource_type="assessment_attempt",
        resource_id=attempt.id,
        metadata={"skill_id": assessment.skill_id, "percentage": pct},
        ip_address=get_client_ip(request),
    )

    return {
        "attempt_id": attempt.id,
        "assessment_id": assessment.id,
        "total_score": float(attempt.total_score),
        "max_score": float(attempt.max_score),
        "percentage": float(attempt.percentage),
        "overall_feedback": attempt.overall_feedback,
        "evidence_id": evidence.id,
        "readiness": readiness,
        "answers": evaluated_rows,
    }


@router.get("/attempts/{attempt_id}/results")
async def get_attempt_results(
    attempt_id: str,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    attempt = (
        await db.execute(
            select(AssessmentAttempt).where(
                AssessmentAttempt.id == attempt_id,
                AssessmentAttempt.student_id == profile.id,
            )
        )
    ).scalar_one_or_none()
    if attempt is None:
        raise AppError("attempt_not_found", "Assessment attempt not found.", 404)

    assessment = (
        await db.execute(select(Assessment).where(Assessment.id == attempt.assessment_id))
    ).scalar_one()
    answers = list(
        (
            await db.execute(select(AssessmentAnswer).where(AssessmentAnswer.attempt_id == attempt.id))
        ).scalars().all()
    )
    questions = {
        q.id: q
        for q in (
            await db.execute(select(AssessmentQuestion).where(AssessmentQuestion.assessment_id == assessment.id))
        ).scalars().all()
    }
    return {
        "attempt_id": attempt.id,
        "assessment_id": assessment.id,
        "title": assessment.title,
        "skill_id": assessment.skill_id,
        "status": attempt.status,
        "total_score": float(attempt.total_score),
        "max_score": float(attempt.max_score),
        "percentage": float(attempt.percentage),
        "overall_feedback": attempt.overall_feedback,
        "evaluated_at": attempt.evaluated_at,
        "answers": [
            {
                "id": a.id,
                "question_id": a.question_id,
                "prompt": questions[a.question_id].prompt if a.question_id in questions else "",
                "question_type": questions[a.question_id].question_type if a.question_id in questions else "",
                "student_response": a.student_response,
                "is_correct": a.is_correct,
                "score_awarded": float(a.score_awarded),
                "max_score": float(questions[a.question_id].max_score) if a.question_id in questions else 0.0,
                "evaluation_feedback": a.evaluation_feedback,
                "evaluation_method": a.evaluation_method,
            }
            for a in answers
        ],
    }
