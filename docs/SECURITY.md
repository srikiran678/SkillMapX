# SkillMap X — Security Architecture & Controls

1. **Authentication:** Supabase Auth JWTs verified server-side via PyJWT (`ES256`/`RS256` JWKS or `HS256` `SUPABASE_JWT_SECRET`). Unsigned (`alg=none`) and expired tokens are rejected with `401`.
2. **Authorization & Tenant Isolation:**
   - Every student-owned query filters by `profile.id` extracted from verified JWT `sub`.
   - PostgreSQL Row Level Security (`database/schema.sql`) enforces `auth.uid() = student_id` across all student tables and `public.is_admin()` for admin-only writes.
   - Admin endpoints enforce `require_admin` (`profiles.role == 'admin'`) server-side (`403` for students).
3. **File Upload Hardening:** PDFs are restricted to `.pdf`, `application/pdf`, max 10 MB, and `%PDF-` magic-byte header validation, stored under `{student_id}/{resume_id}.pdf` in a private bucket.
4. **AI & Prompt Injection Defense:** User-supplied text is wrapped in `<student_input>` / `<resume_text>` tags, injection patterns are flagged into `agent_events`, and outputs are strictly validated against Pydantic v2 schemas. No arbitrary user code is ever executed on the server.
5. **Secrets Hygiene:** `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_JWT_SECRET` live strictly in backend environment variables and are never exposed to frontend bundles or committed to Git.
