# SkillMap X — API Contracts, Database Design, Testing & User Guide

## API Contracts (`/api/v1`)
59 OpenAPI routes across: `/health`, `/api/v1/health`, `/api/v1/auth/*`, `/api/v1/profiles/*`, `/api/v1/careers/*`, `/api/v1/resumes/*`, `/api/v1/skills/*`, `/api/v1/skill-map`, `/api/v1/assessments/*`, `/api/v1/evidence/*`, `/api/v1/readiness/*`, `/api/v1/learning/*`, `/api/v1/projects/*`, `/api/v1/agents/*`, `/api/v1/analytics/*`, `/api/v1/admin/*`. Live OpenAPI schema is served at `/api/v1/docs` and `/api/v1/openapi.json`.

## Database Design
25 normalized PostgreSQL tables (`database/migrations/versions/1c7b58daf7b9_initial_schema.py` and `database/schema.sql`) with UUID primary keys, foreign key cascades, check constraints, and `is_seeded` provenance flags.

## Testing Strategy
- **Backend (`backend/app/tests/`):** `pytest -v` covering deterministic engines, AI schema/timeout/retry/injection safety, RBAC, and cross-user isolation.
- **Frontend (`frontend/src/test/`):** `npm test` (Vitest + React Testing Library) covering routing, form validation, auth guards, and dashboard rendering.
- **E2E (`frontend/e2e/`):** `npx playwright test` driving the full student journey across desktop (`1280x800`) and mobile (`390x844`).

## Student Quick User Guide
1. Register or sign in (`/register`, `/login`) and complete guided onboarding (`/onboarding`).
2. Select or compare target careers (`/careers`, `/careers/compare`).
3. Upload a PDF resume in `/profile` and review AI-inferred skills.
4. Explore your prerequisite graph in `/skill-map` and verify gaps in `/assessments`.
5. Execute daily/weekly/monthly missions in `/learning` and build portfolio projects in `/projects`.
6. Track verified trends in `/analytics` and download your Career Report in `/report`.
