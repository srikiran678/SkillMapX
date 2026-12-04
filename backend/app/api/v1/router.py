"""Central v1 API router aggregating all 14 versioned route groups."""

from fastapi import APIRouter

from app.api.v1.admin import router as admin_router
from app.api.v1.agents_analytics import agents_router, analytics_router
from app.api.v1.assessments import router as assessments_router
from app.api.v1.auth import auth_router, health_router
from app.api.v1.careers import router as careers_router
from app.api.v1.evidence_readiness import evidence_router, readiness_router
from app.api.v1.learning_projects import learning_router, projects_router
from app.api.v1.profiles import router as profiles_router
from app.api.v1.resumes import router as resumes_router
from app.api.v1.skills import skill_map_router, skills_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(profiles_router)
api_router.include_router(careers_router)
api_router.include_router(resumes_router)
api_router.include_router(skills_router)
api_router.include_router(skill_map_router)
api_router.include_router(assessments_router)
api_router.include_router(evidence_router)
api_router.include_router(readiness_router)
api_router.include_router(learning_router)
api_router.include_router(projects_router)
api_router.include_router(agents_router)
api_router.include_router(analytics_router)
api_router.include_router(admin_router)
