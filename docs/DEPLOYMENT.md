# SkillMap X — Deployment & Operations Guide

## 1. Prerequisites & Required Credentials
- **Supabase Project:** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `DATABASE_URL` (`postgresql+asyncpg://...`).
- **Google Gemini:** `GEMINI_API_KEY` from Google AI Studio.
- **Hosting:** Vercel (frontend) + Render (FastAPI backend).

## 2. Database Setup (Supabase PostgreSQL)
1. Set `DATABASE_URL` in `backend/.env`.
2. Run Alembic migrations:
   ```bash
   cd database && alembic upgrade head
   ```
3. Apply Row Level Security and Storage bucket policies from `database/schema.sql` in the Supabase SQL Editor.
4. Seed initial careers, skills, DAG edges, resources, and project templates:
   ```bash
   python database/seed/catalog_seed.py
   ```

## 3. Backend Deployment (Render)
- Configured via `render.yaml` (or `backend/Dockerfile`).
- Health check endpoint: `/health` and `/api/v1/health`.
- Set `APP_ENV=production` and exact `CORS_ORIGINS` matching your Vercel domain.

## 4. Frontend Deployment (Vercel)
- Root directory: `frontend/` (`vercel.json` included with SPA fallback & security headers).
- Set `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`.

## 5. Rollback & Recovery
- Backend & Frontend: Instant deployment rollback via Render/Vercel release history.
- Database: Versioned Alembic downgrades (`alembic downgrade -1`) + Supabase automated daily backups.
