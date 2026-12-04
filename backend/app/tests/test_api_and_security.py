"""End-to-end API integration, authorization, RLS isolation, and RBAC tests."""

import io

import pytest
from pypdf import PdfWriter


def _make_sample_pdf_bytes() -> bytes:
    """Builds a valid in-memory PDF with minimal valid structure."""
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    buf = io.BytesIO()
    writer.write(buf)
    raw = buf.getvalue()
    # Embed readable text stream fallback or valid minimal PDF with text
    return (
        b"%PDF-1.4\n"
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n"
        b"4 0 obj << /Length 64 >> stream\nBT /F1 12 Tf 10 200 Td (Python FastAPI PostgreSQL Resume) Tj ET\nendstream endobj\n"
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n"
        b"xref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000356 00000 n \n"
        b"trailer << /Size 6 /Root 1 0 R >>\nstartxref\n424\n%%EOF\n"
    ) if len(raw) > 0 else raw


@pytest.mark.asyncio
async def test_health_and_auth_enforcement(test_app):
    client = test_app["client"]

    h1 = await client.get("/health")
    assert h1.status_code == 200
    h2 = await client.get("/api/v1/health")
    assert h2.status_code == 200
    assert h2.json()["database"] == "connected"

    # Unauthenticated access rejected
    unauth = await client.get("/api/v1/profiles/me")
    assert unauth.status_code == 401

    # Expired token rejected
    exp = await client.get(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {test_app['expired_token']}"},
    )
    assert exp.status_code == 401


@pytest.mark.asyncio
async def test_admin_rbac_and_dag_cycle_prevention(test_app):
    client = test_app["client"]
    student_headers = {"Authorization": f"Bearer {test_app['student_a_token']}"}
    admin_headers = {"Authorization": f"Bearer {test_app['admin_token']}"}

    # Ordinary student blocked from admin endpoints
    forbidden = await client.get("/api/v1/admin/overview", headers=student_headers)
    assert forbidden.status_code == 403

    # Admin permitted
    ok = await client.get("/api/v1/admin/overview", headers=admin_headers)
    assert ok.status_code == 200
    assert ok.json()["careers_count"] >= 12

    # Admin cannot introduce a cycle in skill_dependencies
    skills_resp = await client.get("/api/v1/skills?page_size=50", headers=admin_headers)
    by_slug = {s["slug"]: s["id"] for s in skills_resp.json()["items"]}
    # Seed already has fastapi-rest -> python; adding python depends on fastapi-rest creates a cycle
    cycle_resp = await client.post(
        "/api/v1/admin/skill-dependencies",
        headers=admin_headers,
        json={
            "skill_id": by_slug["python"],
            "prerequisite_skill_id": by_slug["fastapi-rest"],
            "relationship_type": "prerequisite",
        },
    )
    assert cycle_resp.status_code == 400
    assert cycle_resp.json()["error"]["code"] == "dag_cycle_detected"


@pytest.mark.asyncio
async def test_complete_student_journey_and_cross_user_isolation(test_app):
    client = test_app["client"]
    headers_a = {"Authorization": f"Bearer {test_app['student_a_token']}"}
    headers_b = {"Authorization": f"Bearer {test_app['student_b_token']}"}

    # 1. Select AI Engineer career
    careers = (await client.get("/api/v1/careers?page_size=20", headers=headers_a)).json()["items"]
    ai_career = next(c for c in careers if c["slug"] == "ai-engineer")
    skills = (await client.get("/api/v1/skills?page_size=50", headers=headers_a)).json()["items"]
    python_skill = next(s for s in skills if s["slug"] == "python")

    # 2. Onboarding
    onboard = await client.post(
        "/api/v1/profiles/onboarding",
        headers=headers_a,
        json={
            "full_name": "Student Alpha",
            "education_level": "Undergraduate",
            "degree": "B.Tech",
            "branch": "CSE",
            "weekly_study_hours": 14,
            "target_career_id": ai_career["id"],
            "skills": [{"skill_id": python_skill["id"], "self_reported_level": 0.8}],
        },
    )
    assert onboard.status_code == 200
    # Self-reported skills MUST NOT inflate verified readiness
    assert onboard.json()["readiness"]["overall_readiness"] == 0.0

    # 3. Upload PDF resume & analyze (must stay ai_inferred, readiness still 0)
    pdf_bytes = _make_sample_pdf_bytes()
    up_resp = await client.post(
        "/api/v1/resumes/upload",
        headers=headers_a,
        files={"file": ("alpha_resume.pdf", pdf_bytes, "application/pdf")},
    )
    assert up_resp.status_code == 201
    resume_id = up_resp.json()["id"]

    analyze_resp = await client.post(f"/api/v1/resumes/{resume_id}/analyze", headers=headers_a)
    assert analyze_resp.status_code == 200
    assert analyze_resp.json()["extraction"]["extracted_skills"][0]["verification_tier"] == "ai_inferred"

    # Cross-user isolation: Student B cannot access Student A's resume
    iso_resume = await client.get(f"/api/v1/resumes/{resume_id}", headers=headers_b)
    assert iso_resume.status_code == 404

    # 4. Skill dependency map loads cleanly
    smap = await client.get("/api/v1/skill-map", headers=headers_a)
    assert smap.status_code == 200
    assert smap.json()["is_valid_dag"] is True
    assert len(smap.json()["nodes"]) >= 30

    # 5. Generate & complete assessment
    gen = await client.post(
        "/api/v1/assessments/generate",
        headers=headers_a,
        json={"skill_id": python_skill["id"], "difficulty": "intermediate", "question_count": 3},
    )
    assert gen.status_code == 201
    assess = gen.json()
    att = await client.post(f"/api/v1/assessments/{assess['id']}/attempts", headers=headers_a)
    assert att.status_code == 201
    attempt_id = att.json()["attempt_id"]

    # Cross-user isolation on assessment
    assert (await client.get(f"/api/v1/assessments/{assess['id']}", headers=headers_b)).status_code == 404

    answers_payload = []
    for q in assess["questions"]:
        if q["question_type"] == "mcq":
            answers_payload.append({"question_id": q["id"], "response": "Pydantic models"})
        elif q["question_type"] == "multi_select":
            answers_payload.append(
                {"question_id": q["id"], "response": ["AsyncSession", "create_async_engine"]}
            )
        else:
            answers_payload.append(
                {
                    "question_id": q["id"],
                    "response": "Claims must be proven via assessments before updating readiness.",
                }
            )

    submit = await client.post(
        f"/api/v1/assessments/attempts/{attempt_id}/submit",
        headers=headers_a,
        json={"answers": answers_payload},
    )
    assert submit.status_code == 200
    sub_data = submit.json()
    assert sub_data["percentage"] > 80.0
    assert sub_data["readiness"]["overall_readiness"] > 0.0

    # 6. Learning plan & task submission
    plan_resp = await client.post(
        "/api/v1/learning/plans/generate",
        headers=headers_a,
        json={"cadence": "weekly"},
    )
    assert plan_resp.status_code == 201
    task_id = plan_resp.json()["tasks"][0]["id"]
    task_sub = await client.post(
        f"/api/v1/learning/tasks/{task_id}/submit",
        headers=headers_a,
        json={"notes": "Implemented typed async helpers and passed pytest."},
    )
    assert task_sub.status_code == 200
    assert task_sub.json()["status"] == "completed"

    # 7. Project adoption & submission
    tpls = (await client.get("/api/v1/projects/templates", headers=headers_a)).json()["items"]
    adopted = await client.post(
        "/api/v1/projects/adopt",
        headers=headers_a,
        json={"template_id": tpls[0]["id"]},
    )
    assert adopted.status_code == 201
    proj_id = adopted.json()["id"]
    proj_sub = await client.post(
        f"/api/v1/projects/{proj_id}/submit",
        headers=headers_a,
        json={"repo_url": "https://github.com/student/project", "notes": "Delivered full API."},
    )
    assert proj_sub.status_code == 201
    assert proj_sub.json()["status"] == "completed"

    # 8. Analytics & Career Report
    analytics = await client.get("/api/v1/analytics/overview", headers=headers_a)
    assert analytics.status_code == 200
    assert len(analytics.json()["snapshots"]) >= 3
    assert analytics.json()["activity_summary"]["assessments_completed"] == 1

    md_report = await client.get("/api/v1/analytics/report?format=markdown", headers=headers_a)
    assert md_report.status_code == 200
    assert "SkillMap X — Career Readiness Report" in md_report.text

    # 9. Agent runs trace persisted
    runs = await client.get("/api/v1/agents/runs", headers=headers_a)
    assert runs.status_code == 200
    assert len(runs.json()["items"]) >= 3
