"""Isolated E2E test backend runner for Playwright browser verification."""

import asyncio
import os
import sys
import uuid
from pathlib import Path

import uvicorn

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
sys.path.insert(0, str(ROOT_DIR))
sys.path.insert(0, str(BACKEND_DIR))

E2E_DB = ROOT_DIR / "scripts" / "e2e_skillmap.db"
if E2E_DB.exists():
    E2E_DB.unlink()

os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{E2E_DB.as_posix()}"
os.environ["SUPABASE_JWT_SECRET"] = "e2e-test-jwt-secret-key-32-chars-min"
os.environ["GEMINI_API_KEY"] = "e2e-fixture-key"

from app.api.v1 import agents_analytics, assessments, learning_projects, profiles, resumes  # noqa: E402
from app.db.session import get_session_factory, init_db_models  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models.identity import Profile, UserPreference  # noqa: E402
from app.tests.conftest import FixtureGeminiClient, mint_test_jwt  # noqa: E402
from database.seed.catalog_seed import seed_catalog  # noqa: E402


async def bootstrap() -> str:
    await init_db_models()
    factory = get_session_factory()
    student_id = str(uuid.uuid4())
    async with factory() as session:
        await seed_catalog(session)
        session.add(
            Profile(
                id=student_id,
                email="e2e@skillmapx.dev",
                full_name="E2E Student",
                role="student",
            )
        )
        session.add(UserPreference(user_id=student_id))
        await session.commit()
    token = mint_test_jwt(student_id, "e2e@skillmapx.dev")
    (ROOT_DIR / "scripts" / ".e2e_token.txt").write_text(token, encoding="utf-8")
    return token


def main() -> None:
    asyncio.run(bootstrap())
    app = create_app()
    fixture = FixtureGeminiClient()
    app.dependency_overrides[resumes.get_gemini_client] = lambda: fixture
    app.dependency_overrides[assessments.get_gemini_client] = lambda: fixture
    app.dependency_overrides[learning_projects.get_gemini_client] = lambda: fixture
    app.dependency_overrides[agents_analytics.get_gemini_client] = lambda: fixture
    app.dependency_overrides[profiles.get_gemini_client] = lambda: fixture
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")


if __name__ == "__main__":
    main()
