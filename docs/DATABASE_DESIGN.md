# SkillMap X — Database Design

25 normalized tables managed by SQLAlchemy 2.0 (`backend/app/models/`) and Alembic (`database/migrations/`), with Supabase RLS and private Storage policies in `database/schema.sql`:

- **Identity:** `profiles`, `user_preferences`
- **Catalog (`is_seeded`):** `career_roles`, `skills`, `career_requirements`, `skill_dependencies`, `learning_resources`, `project_templates`
- **Student State:** `student_skills`, `resumes`, `resume_extractions`
- **Assessment & Evidence:** `assessments`, `assessment_questions`, `assessment_attempts`, `assessment_answers`, `skill_evidence`
- **Learning & Projects:** `learning_plans`, `learning_tasks`, `student_projects`, `project_submissions`
- **Telemetry & Admin:** `progress_snapshots`, `agent_runs`, `agent_events`, `audit_logs`, `admin_settings`
