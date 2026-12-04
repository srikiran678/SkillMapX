"""Resume Intelligence endpoints: secure PDF upload, Gemini extraction, and user review (/api/v1/resumes)."""

import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, File, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.gemini_client import GeminiClient
from app.agents.workflows import ResumeAnalysisAgent
from app.api.deps import get_client_ip, get_current_profile
from app.core.exceptions import AppError
from app.core.rate_limit import enforce_ai_rate_limit, enforce_standard_rate_limit
from app.db.session import get_db
from app.engines.pdf_parser import PDFParserEngine
from app.models.catalog import Skill
from app.models.identity import Profile
from app.models.student_state import Resume, ResumeExtraction, StudentSkill
from app.schemas.api import ResumeExtractionCorrectionIn
from app.services.audit import record_audit_log
from app.services.supabase_client import StorageService

router = APIRouter(prefix="/resumes", tags=["Resumes"])


def get_gemini_client() -> GeminiClient:
    return GeminiClient()


def get_storage_service() -> StorageService:
    return StorageService()


@router.post("/upload", status_code=201)
async def upload_resume(
    request: Request,
    file: UploadFile = File(...),
    _: None = Depends(enforce_standard_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    storage: StorageService = Depends(get_storage_service),
) -> dict[str, Any]:
    raw_bytes = await file.read()
    safe_name = PDFParserEngine.sanitize_filename(file.filename or "resume.pdf")
    parsed = PDFParserEngine.validate_and_extract(
        content=raw_bytes,
        content_type=file.content_type,
        filename=safe_name,
    )

    resume_id = str(uuid.uuid4())
    storage_path = f"{profile.id}/{resume_id}.pdf"
    await storage.upload_pdf(storage_path, raw_bytes)

    resume = Resume(
        id=resume_id,
        student_id=profile.id,
        file_name=safe_name,
        storage_path=storage_path,
        mime_type="application/pdf",
        file_size_bytes=parsed.file_size_bytes,
        sha256_hash=parsed.sha256_hash,
        parse_status="parsed" if parsed.text else "uploaded",
        raw_text_length=len(parsed.text),
    )
    db.add(resume)
    await db.flush()

    await record_audit_log(
        db,
        actor_id=profile.id,
        action="resume.uploaded",
        resource_type="resume",
        resource_id=resume.id,
        metadata={"file_name": safe_name, "bytes": parsed.file_size_bytes},
        ip_address=get_client_ip(request),
    )

    return {
        "id": resume.id,
        "file_name": resume.file_name,
        "file_size_bytes": resume.file_size_bytes,
        "page_count": parsed.page_count,
        "raw_text_length": resume.raw_text_length,
        "parse_status": resume.parse_status,
        "extracted_text_preview": parsed.text[:500],
    }


@router.get("")
async def list_resumes(
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    rows = list(
        (
            await db.execute(
                select(Resume)
                .where(Resume.student_id == profile.id)
                .order_by(Resume.created_at.desc())
            )
        ).scalars().all()
    )
    return {
        "items": [
            {
                "id": r.id,
                "file_name": r.file_name,
                "file_size_bytes": r.file_size_bytes,
                "parse_status": r.parse_status,
                "raw_text_length": r.raw_text_length,
                "created_at": r.created_at,
            }
            for r in rows
        ]
    }


@router.get("/{resume_id}")
async def get_resume_detail(
    resume_id: str,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    resume = (
        await db.execute(
            select(Resume).where(Resume.id == resume_id, Resume.student_id == profile.id)
        )
    ).scalar_one_or_none()
    if resume is None:
        raise AppError("resume_not_found", "Resume not found.", 404)

    extraction = (
        await db.execute(select(ResumeExtraction).where(ResumeExtraction.resume_id == resume.id))
    ).scalar_one_or_none()

    return {
        "resume": {
            "id": resume.id,
            "file_name": resume.file_name,
            "file_size_bytes": resume.file_size_bytes,
            "parse_status": resume.parse_status,
            "raw_text_length": resume.raw_text_length,
            "created_at": resume.created_at,
        },
        "extraction": (
            {
                "id": extraction.id,
                "extracted_skills": extraction.extracted_skills,
                "education": extraction.education,
                "projects": extraction.projects,
                "experience": extraction.experience,
                "certifications": extraction.certifications,
                "tools": extraction.tools,
                "practical_evidence": extraction.practical_evidence,
                "missing_info": extraction.missing_info,
                "user_corrected_data": extraction.user_corrected_data,
                "confirmed_at": extraction.confirmed_at,
            }
            if extraction
            else None
        ),
    }


@router.post("/{resume_id}/analyze")
async def analyze_resume(
    resume_id: str,
    _: None = Depends(enforce_ai_rate_limit),
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    gemini: GeminiClient = Depends(get_gemini_client),
    storage: StorageService = Depends(get_storage_service),
) -> dict[str, Any]:
    resume = (
        await db.execute(
            select(Resume).where(Resume.id == resume_id, Resume.student_id == profile.id)
        )
    ).scalar_one_or_none()
    if resume is None:
        raise AppError("resume_not_found", "Resume not found.", 404)

    raw_bytes = await storage.download_pdf(resume.storage_path)
    if raw_bytes is None:
        raise AppError("resume_file_missing", "Stored PDF bytes not found.", 404)

    parsed = PDFParserEngine.validate_and_extract(
        content=raw_bytes, content_type="application/pdf", filename=resume.file_name
    )
    if not parsed.text:
        raise AppError("empty_pdf_text", "No readable text found in PDF resume.", 422)

    skills = list((await db.execute(select(Skill))).scalars().all())
    taxonomy = [{"slug": s.slug, "name": s.name, "category": s.category} for s in skills]
    skills_by_slug = {s.slug: s for s in skills}

    resume.parse_status = "parsing"
    await db.flush()

    run, output = await ResumeAnalysisAgent.run(
        db,
        gemini,
        student_id=profile.id,
        resume_text=parsed.text,
        taxonomy_skills=taxonomy,
    )

    extraction = (
        await db.execute(select(ResumeExtraction).where(ResumeExtraction.resume_id == resume.id))
    ).scalar_one_or_none()
    if extraction is None:
        extraction = ResumeExtraction(resume_id=resume.id, student_id=profile.id)
        db.add(extraction)

    mapped_skills = []
    for item in output.extracted_skills:
        matched = skills_by_slug.get(item.skill_slug)
        mapped_skills.append(
            {
                **item.model_dump(),
                "skill_id": matched.id if matched else None,
                "verification_tier": "ai_inferred",
            }
        )
        # Store as ai_inferred ONLY — never mark resume claim as verified competence
        if matched is not None:
            ss = (
                await db.execute(
                    select(StudentSkill).where(
                        StudentSkill.student_id == profile.id,
                        StudentSkill.skill_id == matched.id,
                    )
                )
            ).scalar_one_or_none()
            if ss is None:
                db.add(
                    StudentSkill(
                        student_id=profile.id,
                        skill_id=matched.id,
                        self_reported_level=round(item.confidence * 0.7, 3),
                        verified_proficiency=0.0,
                        confidence_score=0.0,
                        verification_tier="ai_inferred",
                    )
                )

    extraction.extracted_skills = mapped_skills
    extraction.education = [e.model_dump() for e in output.education]
    extraction.projects = [p.model_dump() for p in output.projects]
    extraction.experience = [e.model_dump() for e in output.experience]
    extraction.certifications = output.certifications
    extraction.tools = output.tools
    extraction.practical_evidence = [{"summary": p} for p in output.practical_evidence]
    extraction.missing_info = output.missing_info
    resume.parse_status = "parsed"
    await db.flush()

    return {
        "agent_run_id": run.id,
        "resume_id": resume.id,
        "note": "Extracted skills are marked ai_inferred and require assessment to count toward verified readiness.",
        "extraction": {
            "id": extraction.id,
            "extracted_skills": extraction.extracted_skills,
            "education": extraction.education,
            "projects": extraction.projects,
            "experience": extraction.experience,
            "certifications": extraction.certifications,
            "tools": extraction.tools,
            "practical_evidence": extraction.practical_evidence,
            "missing_info": extraction.missing_info,
        },
    }


@router.patch("/{resume_id}/extraction")
async def update_resume_extraction(
    resume_id: str,
    payload: ResumeExtractionCorrectionIn,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    extraction = (
        await db.execute(
            select(ResumeExtraction).where(
                ResumeExtraction.resume_id == resume_id,
                ResumeExtraction.student_id == profile.id,
            )
        )
    ).scalar_one_or_none()
    if extraction is None:
        raise AppError("extraction_not_found", "Resume extraction not found.", 404)

    updates = payload.model_dump(exclude_unset=True, exclude={"confirm"})
    for k, v in updates.items():
        setattr(extraction, k, v)
    extraction.user_corrected_data = updates
    if payload.confirm:
        extraction.confirmed_at = datetime.now(UTC)
    await db.flush()
    return {"status": "updated", "confirmed_at": extraction.confirmed_at}


@router.delete("/{resume_id}")
async def delete_resume(
    resume_id: str,
    request: Request,
    profile: Profile = Depends(get_current_profile),
    db: AsyncSession = Depends(get_db),
    storage: StorageService = Depends(get_storage_service),
) -> dict[str, str]:
    resume = (
        await db.execute(
            select(Resume).where(Resume.id == resume_id, Resume.student_id == profile.id)
        )
    ).scalar_one_or_none()
    if resume is None:
        raise AppError("resume_not_found", "Resume not found.", 404)

    await storage.delete_pdf(resume.storage_path)
    await db.delete(resume)
    await record_audit_log(
        db,
        actor_id=profile.id,
        action="resume.deleted",
        resource_type="resume",
        resource_id=resume_id,
        ip_address=get_client_ip(request),
    )
    return {"status": "deleted"}
