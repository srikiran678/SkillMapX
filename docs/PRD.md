# SkillMap X — Product Requirements Document (PRD)

**Tagline:** Know Your Skills. Prove Your Abilities. Build Your Future.

## Vision & Target Users
SkillMap X is an AI Skill Intelligence and Career Execution Platform for engineering/CS students, university learners, fresh graduates, job seekers, career switchers, and self-taught developers. It replaces unverified self-reporting and passive course lists with measurable skill graphs, practical assessments, verifiable competency evidence, and deterministic career readiness scoring.

## Implemented Modules (A–M)
- **A. Authentication & Student Identity:** Supabase Auth + server-side JWT verification (`JWKS` + `HS256`), protected routes, profile & preferences editing.
- **B. Intelligent Onboarding:** Multi-step wizard initializing baseline education, study hours, target career, and self-reported skills (never inflated to verified).
- **C. Career Intelligence:** 12 seeded roles with weighted required/foundational/optional skills, side-by-side comparison, and admin-editable benchmarks.
- **D. Resume Intelligence:** Secure PDF upload (`%PDF-` + MIME + 10MB limit), `pypdf` extraction, Gemini skill mapping stored as `ai_inferred`, user correction UI.
- **E. Skill Intelligence Engine:** 31 seeded skills across all 14 categories, DFS-validated prerequisite DAG, interactive `@xyflow/react` skill map.
- **F. Practical Skill Assessment:** Multi-type assessment generation, deterministic MCQ/multi-select grading, rubric-grounded subjective AI evaluation.
- **G. Evidence Verification:** 4-tier provenance (`self_reported`, `ai_inferred`, `assessment_demonstrated`, `externally_verified`) + immutable audit logs.
- **H. Career Readiness Engine:** Transparent deterministic formula `SUM(weight * effective_proficiency) / SUM(weight) * 100`, separate evidence confidence, recency decay, and prerequisite penalties.
- **I. Autonomous Learning Agent:** Prerequisite-first daily/weekly/monthly mission plans adapting to assessment outcomes.
- **J. AI Project Generator:** Beginner/intermediate/advanced portfolio project specs with milestone tracking and prerequisite warnings.
- **K. Career Intelligence Agent:** Evidence-grounded guidance distinguishing verified metrics from advisory recommendations.
- **L. Student Analytics:** Real `progress_snapshots` trend charts, category breakdowns, and downloadable JSON/Markdown Career Reports.
- **M. Administration Dashboard:** RBAC-protected console (`role = 'admin'`) for catalog CRUD, DAG cycle enforcement, agent telemetry, and audit logs.
