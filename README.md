# SkillMap X

**Know Your Skills. Prove Your Abilities. Build Your Future.**

SkillMap X is an AI Skill Intelligence and Career Execution Platform designed to evaluate practical student competencies, map career skill graphs, run rubric-backed assessments, collect verifiable evidence, calculate deterministic career readiness scores, and execute personalized learning & portfolio missions.

## Architecture Overview

- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite + Tailwind CSS + React Router + TanStack Query + React Hook Form + Zod + `@xyflow/react` + Recharts + Lucide React.
- **Backend (`backend/`)**: FastAPI modular monolith + Pydantic v2 + SQLAlchemy 2.0 + Alembic + `google-genai` SDK + `pypdf`.
- **Database & Auth (`database/`)**: Supabase PostgreSQL + Supabase Auth (JWT + JWKS/HS256 verification) + Supabase Private Storage + Row Level Security (RLS).
- **Testing**: Vitest + React Testing Library (`frontend/`), Pytest (`backend/`), Playwright (`frontend/e2e/`).

## Quick Start

See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) and environment templates (`backend/.env.example`, `frontend/.env.example`) for local setup and production deployment.
