-- SkillMap X — Supabase PostgreSQL Reference Schema + RLS + Storage Policies
-- Apply via Alembic migrations or Supabase SQL Editor for RLS & Storage enforcement.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper: returns true when authenticated user has role = 'admin' in profiles
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Note: Core 25 table definitions are managed by Alembic (`database/migrations/`).
-- Below are the mandatory Row Level Security (RLS) policies for Supabase PostgreSQL.

-- 1. Profiles & Preferences
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin());

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "prefs_own_all" ON public.user_preferences
  FOR ALL USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

-- 2. Catalog Tables (Read for authenticated users, Write for admin only)
ALTER TABLE public.career_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "careers_read_all" ON public.career_roles FOR SELECT USING (auth.role() = 'authenticated' OR is_active = true);
CREATE POLICY "careers_admin_write" ON public.career_roles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "skills_read_all" ON public.skills FOR SELECT USING (true);
CREATE POLICY "skills_admin_write" ON public.skills FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

ALTER TABLE public.career_requirements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "career_reqs_read_all" ON public.career_requirements FOR SELECT USING (true);
CREATE POLICY "career_reqs_admin_write" ON public.career_requirements FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

ALTER TABLE public.skill_dependencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "skill_deps_read_all" ON public.skill_dependencies FOR SELECT USING (true);
CREATE POLICY "skill_deps_admin_write" ON public.skill_dependencies FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learning_res_read_all" ON public.learning_resources FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "learning_res_admin_write" ON public.learning_resources FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

ALTER TABLE public.project_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "proj_tpl_read_all" ON public.project_templates FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "proj_tpl_admin_write" ON public.project_templates FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3. Student-Owned Records (Strict Owner Isolation)
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "student_skills_owner" ON public.student_skills
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "resumes_owner" ON public.resumes
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.resume_extractions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "resume_extractions_owner" ON public.resume_extractions
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assessments_owner" ON public.assessments
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assessment_questions_owner" ON public.assessment_questions
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.assessments a WHERE a.id = assessment_id AND (a.student_id = auth.uid() OR public.is_admin()))
  );

ALTER TABLE public.assessment_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assessment_attempts_owner" ON public.assessment_attempts
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.assessment_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "assessment_answers_owner" ON public.assessment_answers
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.assessment_attempts att WHERE att.id = attempt_id AND (att.student_id = auth.uid() OR public.is_admin()))
  );

ALTER TABLE public.skill_evidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "skill_evidence_owner" ON public.skill_evidence
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.learning_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learning_plans_owner" ON public.learning_plans
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.learning_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "learning_tasks_owner" ON public.learning_tasks
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.student_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "student_projects_owner" ON public.student_projects
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.project_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "project_submissions_owner" ON public.project_submissions
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.progress_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "progress_snapshots_owner" ON public.progress_snapshots
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.career_recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "career_recs_owner" ON public.career_recommendations
  FOR ALL USING (auth.uid() = student_id OR public.is_admin())
  WITH CHECK (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_runs_owner" ON public.agent_runs
  FOR SELECT USING (auth.uid() = student_id OR public.is_admin());

ALTER TABLE public.agent_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_events_owner" ON public.agent_events
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.agent_runs r WHERE r.id = run_id AND (r.student_id = auth.uid() OR public.is_admin()))
  );

-- 4. Audit & Admin Settings
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs FOR SELECT USING (public.is_admin());

ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_settings_admin_all" ON public.admin_settings
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5. Supabase Storage Bucket & Policies (`resumes` private bucket)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('resumes', 'resumes', false, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "resume_storage_select_own" ON storage.objects
  FOR SELECT USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "resume_storage_insert_own" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "resume_storage_delete_own" ON storage.objects
  FOR DELETE USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
