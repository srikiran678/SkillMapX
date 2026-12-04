# SkillMap X — System & Agent Architecture

## Architectural Style
Modular monolith (`FastAPI` + `SQLAlchemy 2.0` + `React 19`) cleanly separated into:
1. **Presentation Layer (`frontend/`)**: React + TypeScript + Vite + Tailwind CSS + TanStack Query + React Hook Form + Zod + `@xyflow/react` + Recharts.
2. **API & Security Boundary (`backend/app/api/v1/`)**: 14 versioned REST route groups with Pydantic v2 validation, sliding-window rate limiting, structured JSON logging, and Supabase JWT verification.
3. **Deterministic Domain Engines (`backend/app/engines/`)**:
   - `SkillGraphEngine`: 3-color DFS cycle detection + Kahn topological depths + React Flow map synthesis.
   - `ReadinessEngine`: Weighted proficiency readiness, recency decay, prerequisite penalty, and independent evidence confidence.
   - `EvidenceEngine`: Provenance tiering and recency-weighted evidence aggregation.
   - `PDFParserEngine`: Magic-byte (`%PDF-`), MIME, SHA-256, and sanitized text extraction.
4. **AI Agent Orchestrator (`backend/app/agents/`)**: Central `AgentOrchestrator` coordinating 6 typed `google-genai` agents (`gemini-2.5-flash` with `response_schema`), retry/timeout controls, prompt-injection delimiters, and `agent_runs`/`agent_events` telemetry.
5. **Persistence (`database/`)**: 25 PostgreSQL tables managed via Alembic migrations, Supabase RLS policies, and private `resumes` Storage bucket.
