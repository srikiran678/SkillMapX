# SkillMap X — API Contracts (`/api/v1`)

All protected endpoints require `Authorization: Bearer <supabase_jwt>` and return structured JSON errors:
```json
{ "error": { "code": "string", "message": "string", "details": {} } }
```

| Prefix | Endpoints | Access |
| :--- | :--- | :--- |
| `/health`, `/api/v1/health` | Liveness + PostgreSQL/SQLite `SELECT 1` check | Public |
| `/api/v1/auth` | `GET /session`, `POST /verify-token`, `POST /logout` | Auth |
| `/api/v1/profiles` | `GET /me`, `PATCH /me`, `GET /me/preferences`, `PATCH /me/preferences`, `POST /onboarding` | Student |
| `/api/v1/careers` | `GET /`, `GET /{id}`, `POST /compare`, `POST /select-target` | Auth |
| `/api/v1/resumes` | `POST /upload`, `GET /`, `GET /{id}`, `POST /{id}/analyze`, `PATCH /{id}/extraction`, `DELETE /{id}` | Owner |
| `/api/v1/skills` | `GET /`, `GET /me`, `GET /{id}`, `PUT /me/{skill_id}` | Auth / Owner |
| `/api/v1/skill-map` | `GET /` (React Flow nodes, edges, DAG validity, recommended next) | Auth |
| `/api/v1/assessments` | `POST /generate`, `GET /`, `GET /{id}`, `POST /{id}/attempts`, `POST /attempts/{id}/submit`, `GET /attempts/{id}/results` | Owner |
| `/api/v1/evidence` | `GET /`, `POST /`, `GET /{id}` | Owner |
| `/api/v1/readiness` | `GET /`, `POST /recalculate` | Owner |
| `/api/v1/learning` | `POST /plans/generate`, `GET /plans/active`, `PATCH /plans/{id}`, `GET /tasks/{id}`, `PATCH /tasks/{id}`, `POST /tasks/{id}/submit` | Owner |
| `/api/v1/projects` | `GET /templates`, `POST /recommend`, `GET /`, `POST /adopt`, `GET /{id}`, `PATCH /{id}/milestones`, `POST /{id}/submit` | Owner |
| `/api/v1/agents` | `POST /career-guidance`, `POST /progress-analysis`, `GET /runs`, `GET /runs/{id}` | Owner |
| `/api/v1/analytics` | `GET /overview`, `GET /snapshots`, `GET /report?format=json|markdown` | Owner |
| `/api/v1/admin` | `GET /overview`, `GET /students`, `POST /careers`, `POST /skills`, `POST /skill-dependencies`, `GET /agent-runs`, `GET /audit-logs`, `GET /settings`, `PATCH /settings` | Admin RBAC |
