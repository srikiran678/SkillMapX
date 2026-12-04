"""Unit tests for deterministic SkillGraphEngine, ReadinessEngine, and PDFParserEngine."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import pytest

from app.core.exceptions import AppError
from app.engines.pdf_parser import PDFParserEngine
from app.engines.readiness import ReadinessEngine
from app.engines.skill_graph import GraphEdge, SkillGraphEngine


@dataclass
class FakeSkill:
    id: str
    slug: str
    name: str
    category: str
    difficulty: str = "intermediate"


@dataclass
class FakeReq:
    skill_id: str
    requirement_type: str
    recommended_proficiency: float
    importance_weight: float


@dataclass
class FakeStudentSkill:
    skill_id: str
    verified_proficiency: float
    self_reported_level: float
    verification_tier: str
    last_assessed_at: datetime | None = None


@dataclass
class FakeDep:
    skill_id: str
    prerequisite_skill_id: str
    relationship_type: str = "prerequisite"


def test_skill_graph_cycle_detection_rejects_cycles():
    valid_edges = [
        GraphEdge(skill_id="fastapi", prerequisite_skill_id="python"),
        GraphEdge(skill_id="rag", prerequisite_skill_id="fastapi"),
    ]
    ok, cycle = SkillGraphEngine.validate_acyclic(valid_edges)
    assert ok is True
    assert cycle == []

    # Self loop
    creates, path = SkillGraphEngine.would_create_cycle(valid_edges, "python", "python")
    assert creates is True
    assert len(path) >= 2

    # 3-node cycle: python -> fastapi -> rag -> python
    creates_3, path_3 = SkillGraphEngine.would_create_cycle(valid_edges, "python", "rag")
    assert creates_3 is True
    assert "python" in path_3


def test_skill_graph_status_and_recommended_next():
    skills = [
        FakeSkill("s1", "python", "Python", "Programming"),
        FakeSkill("s2", "fastapi", "FastAPI", "Web Development"),
        FakeSkill("s3", "rag", "RAG", "Artificial Intelligence"),
    ]
    deps = [FakeDep("s2", "s1"), FakeDep("s3", "s2")]
    reqs = [
        FakeReq("s1", "required", 0.8, 1.0),
        FakeReq("s2", "required", 0.8, 1.0),
        FakeReq("s3", "required", 0.8, 1.0),
    ]
    student_skills = [
        FakeStudentSkill("s1", 0.85, 0.8, "assessment_demonstrated"),
        FakeStudentSkill("s2", 0.40, 0.5, "assessment_demonstrated"),
    ]

    graph = SkillGraphEngine.build_student_skill_map(
        skills=skills,
        dependencies=deps,
        student_skills=student_skills,
        career_requirements=reqs,
    )
    assert graph["is_valid_dag"] is True
    by_id = {n["id"]: n for n in graph["nodes"]}
    assert by_id["s1"]["status"] == "mastered"
    assert by_id["s2"]["status"] == "developing"
    assert by_id["s3"]["status"] == "missing"
    # s2 has prerequisite s1 >= 0.60, so s2 is recommended_next; s3 is blocked because s2 < 0.60
    assert by_id["s2"]["is_recommended_next"] is True
    assert by_id["s3"]["is_recommended_next"] is False


def test_readiness_engine_deterministic_and_excludes_self_reported():
    @dataclass
    class FakeCareer:
        id: str = "c1"
        title: str = "AI Engineer"

    skills = {
        "s1": FakeSkill("s1", "python", "Python", "Programming"),
        "s2": FakeSkill("s2", "llm", "LLM Engineering", "Artificial Intelligence"),
        "s3": FakeSkill("s3", "git", "Git", "Computer Science Fundamentals"),
    }
    reqs = [
        FakeReq("s1", "required", 0.8, 2.0),
        FakeReq("s2", "required", 0.8, 2.0),
        FakeReq("s3", "foundational", 0.7, 1.0),
    ]
    # s2 is ONLY ai_inferred -> must contribute 0.0 to verified readiness!
    student_skills = {
        "s1": FakeStudentSkill("s1", 0.8, 0.9, "assessment_demonstrated", datetime.now(UTC)),
        "s2": FakeStudentSkill("s2", 0.9, 0.9, "ai_inferred", datetime.now(UTC)),
        "s3": FakeStudentSkill("s3", 0.5, 0.5, "self_reported", datetime.now(UTC)),
    }
    result = ReadinessEngine.calculate(
        career=FakeCareer(),
        requirements=reqs,
        skills_by_id=skills,
        student_skills_by_id=student_skills,
        dependencies=[],
    )
    # Only s1 contributes: (2.0 * 0.8) / (2.0 + 2.0 + 1.0) * 100 = 32.0%
    assert result["overall_readiness"] == 32.0
    assert result["evidence_confidence"] > 0
    assert len(result["skill_gaps"]) >= 2


def test_readiness_recency_and_prerequisite_penalty():
    @dataclass
    class FakeCareer:
        id: str = "c1"
        title: str = "Backend"

    now = datetime.now(UTC)
    skills = {
        "s1": FakeSkill("s1", "sql", "SQL", "Databases"),
        "s2": FakeSkill("s2", "rls", "DB Security", "Databases"),
    }
    reqs = [FakeReq("s2", "required", 0.8, 1.0)]
    deps = [FakeDep("s2", "s1")]
    student_skills = {
        "s2": FakeStudentSkill("s2", 1.0, 1.0, "assessment_demonstrated", now - timedelta(days=200)),
    }
    res = ReadinessEngine.calculate(
        career=FakeCareer(),
        requirements=reqs,
        skills_by_id=skills,
        student_skills_by_id=student_skills,
        dependencies=deps,
        now=now,
    )
    # Missing prerequisite (0.85) AND >90d recency decay (<1.0) must strictly reduce below 85%
    assert res["overall_readiness"] < 85.0
    assert res["breakdown"][0]["missing_prerequisites"] == ["SQL"]


def test_pdf_parser_rejects_spoofed_and_invalid_files():
    with pytest.raises(AppError) as empty_err:
        PDFParserEngine.validate_and_extract(content=b"", content_type="application/pdf", filename="a.pdf")
    assert empty_err.value.code == "empty_file"

    with pytest.raises(AppError) as magic_err:
        PDFParserEngine.validate_and_extract(
            content=b"MZ_NOT_A_PDF_PAYLOAD",
            content_type="application/pdf",
            filename="evil.pdf",
        )
    assert magic_err.value.code == "invalid_pdf_signature"

    with pytest.raises(AppError) as mime_err:
        PDFParserEngine.validate_and_extract(
            content=b"%PDF-1.4\n...",
            content_type="text/html",
            filename="resume.pdf",
        )
    assert mime_err.value.code == "invalid_mime_type"
