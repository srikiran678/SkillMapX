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


@pytest.mark.asyncio
async def test_extended_onboarding_and_ai_recommendations_isolation(test_app: dict) -> None:
    client = test_app["client"]
    headers_a = {"Authorization": f"Bearer {test_app['student_a_token']}"}
    headers_b = {"Authorization": f"Bearer {test_app['student_b_token']}"}

    # Unauthenticated rejection
    assert (await client.get("/api/v1/profiles/me/recommendations")).status_code == 401
    assert (await client.post("/api/v1/profiles/onboarding", json={})).status_code == 401

    careers = (await client.get("/api/v1/careers?page_size=25")).json()["items"]
    assert any(c["slug"] == "ai-agent-developer" for c in careers)
    ai_career = next(c for c in careers if c["slug"] == "ai-engineer")

    onboard_resp = await client.post(
        "/api/v1/profiles/onboarding",
        headers=headers_a,
        json={
            "full_name": "Aarav Sharma",
            "college_name": "NIT Bengaluru",
            "location": "Bengaluru, India",
            "degree": "B.Tech",
            "branch": "Computer Science",
            "academic_year": "6th Semester",
            "graduation_year": 2027,
            "experience_level": "Intermediate",
            "development_experience": "3+ full-stack or deployed projects",
            "programming_languages": ["Python", "TypeScript"],
            "preferred_programming_language": "Python",
            "weekly_study_hours": 14,
            "interests": ["AI Engineering", "Backend Development"],
            "career_goals": "Build production agentic pipelines",
            "target_companies": ["AI Startups"],
            "target_salary": "Entry industry benchmark",
            "preferred_industries": ["AI & ML Platforms"],
            "post_grad_preference": "Employment",
            "target_career_id": ai_career["id"],
            "preferred_learning_methods": ["Hands-on Projects"],
            "generate_ai_recommendations": True,
        },
    )
    assert onboard_resp.status_code == 200
    body = onboard_resp.json()
    assert body["profile"]["college_name"] == "NIT Bengaluru"
    assert body["profile"]["graduation_year"] == 2027
    assert body["preferences"]["preferred_programming_language"] == "Python"
    assert body["ai_status"] == "generated"
    assert len(body["recommendations"]) >= 1

    # Verify cross-user isolation on AI recommendations
    recs_a = (await client.get("/api/v1/profiles/me/recommendations", headers=headers_a)).json()
    recs_b = (await client.get("/api/v1/profiles/me/recommendations", headers=headers_b)).json()
    assert len(recs_a) >= 1
    assert recs_b == []


@pytest.mark.asyncio
async def test_direct_registration_skips_email_verification(test_app: dict, monkeypatch) -> None:
    import httpx

    from app.core.config import get_settings

    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "test-secret-key")
    get_settings.cache_clear()

    captured_payloads: list[dict] = []

    class DummyResp:
        def __init__(self, status_code: int, data: dict) -> None:
            self.status_code = status_code
            self._data = data
            self.text = str(data)

        def json(self) -> dict:
            return self._data

    orig_post = httpx.AsyncClient.post

    async def fake_post(self, url: str, *args, **kwargs):
        if "auth/v1/admin/users" not in str(url):
            return await orig_post(self, url, *args, **kwargs)
        payload = kwargs.get("json") or {}
        captured_payloads.append(payload)
        if payload["email"] == "duplicate@test.edu":
            return DummyResp(422, {"msg": "User already registered"})
        return DummyResp(200, {"id": "11111111-1111-1111-1111-111111111111", "email": payload["email"]})

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    client = test_app["client"]
    res = await client.post(
        "/api/v1/auth/register",
        json={"full_name": "Direct Student", "email": "direct@test.edu", "password": "Password123"},
    )
    assert res.status_code == 201
    assert res.json()["email_confirmed"] is True
    assert captured_payloads[0]["email_confirm"] is True

    dup = await client.post(
        "/api/v1/auth/register",
        json={"full_name": "Dup Student", "email": "duplicate@test.edu", "password": "Password123"},
    )
    assert dup.status_code == 409
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_market_skill_sync_imports_and_suggests_skills(test_app: dict) -> None:
    client = test_app["client"]
    headers_a = {"Authorization": f"Bearer {test_app['student_a_token']}"}

    skills = (await client.get("/api/v1/skills?page_size=100")).json()["items"]
    slugs = {s["slug"] for s in skills}
    assert {"kubernetes-orchestration", "mcp-tool-calling", "mlops-llmops", "nextjs-ssr"} <= slugs

    careers = (await client.get("/api/v1/careers?page_size=25")).json()["items"]
    ai_career = next(c for c in careers if c["slug"] == "ai-engineer")

    # Unauthenticated rejection
    assert (await client.get(f"/api/v1/careers/{ai_career['id']}/suggested-skills")).status_code == 401
    assert (await client.post(f"/api/v1/careers/{ai_career['id']}/sync-market-skills")).status_code == 401

    # Mock live fetcher inside ASGI test via app.dependency_overrides
    from app.api.v1 import careers as careers_api

    async def fake_market_fetcher(career_title: str):
        del career_title
        return (
            [{"source": "Remotive Live Jobs", "status": "ok", "postings_scanned": 2}],
            [
                {
                    "source": "Remotive Live Jobs",
                    "title": "Senior AI & Rust Systems Engineer",
                    "company": "Vertex Labs",
                    "url": "https://example.com/job/1",
                    "text": "Hiring AI Engineer with Python, Rust, Kubernetes, OpenTelemetry, and MCP tool calling.",
                },
                {
                    "source": "Remotive Live Jobs",
                    "title": "Applied LLM Platform Engineer",
                    "company": "Delta Cloud",
                    "url": "https://example.com/job/2",
                    "text": "Need strong Python, RAG, Rust, and LLMOps eval harnesses.",
                },
            ],
        )

    app_ref = client._transport.app  # type: ignore[attr-defined]
    app_ref.dependency_overrides[careers_api.get_market_fetcher] = lambda: fake_market_fetcher
    try:
        sync_resp = await client.post(
            f"/api/v1/careers/{ai_career['id']}/sync-market-skills",
            headers=headers_a,
        )
        assert sync_resp.status_code == 200
        body = sync_resp.json()
        assert body["postings_scanned"] == 2
        assert body["created_skills_count"] >= 1  # rust-systems dynamically imported
        suggestion_slugs = [s["slug"] for s in body["suggestions"]]
        assert "rust-systems" in suggestion_slugs
        assert "python" in suggestion_slugs

        # Idempotent re-sync should not duplicate newly imported skill
        resync = await client.post(
            f"/api/v1/careers/{ai_career['id']}/sync-market-skills",
            headers=headers_a,
        )
        assert resync.status_code == 200
        assert resync.json()["created_skills_count"] == 0
    finally:
        app_ref.dependency_overrides.pop(careers_api.get_market_fetcher, None)


@pytest.mark.asyncio
async def test_google_oauth_jwt_provisions_profile_with_user_metadata_name(test_app):
    import uuid
    from datetime import UTC, datetime, timedelta

    import jwt

    from app.core.config import get_settings

    client = test_app["client"]
    now = datetime.now(UTC)
    oauth_uid = str(uuid.uuid4())
    oauth_token = jwt.encode(
        {
            "sub": oauth_uid,
            "email": "priya.google@gmail.com",
            "role": "authenticated",
            "user_metadata": {"full_name": "Priya Nair", "avatar_url": "https://example.com/a.png"},
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(hours=1)).timestamp()),
        },
        get_settings().SUPABASE_JWT_SECRET,
        algorithm="HS256",
    )

    resp = await client.get(
        "/api/v1/auth/session",
        headers={"Authorization": f"Bearer {oauth_token}"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["id"] == oauth_uid
    assert body["email"] == "priya.google@gmail.com"
    assert body["full_name"] == "Priya Nair"
    assert body["role"] == "student"
    assert body["onboarding_completed"] is False
