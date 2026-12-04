# ADR-001: Modular Monolith & Deterministic Scoring Boundary

**Status:** Accepted  
**Date:** 2026-12-04

## Context
SkillMap X combines relational career/skill graphs, strict tenant isolation, and Gemini generative reasoning.

## Decision
1. Build a **FastAPI modular monolith** with cleanly separated `api/`, `engines/`, `agents/`, `models/`, and `services/` packages rather than premature microservices.
2. Isolate all numerical readiness calculations, evidence weighting, objective grading, and DAG cycle detection inside deterministic Python engines (`app/engines/`), forbidding Gemini from modifying numerical readiness scores directly.
3. Isolate `skillmap-x/` inside `c:\project\skillmap-x\` with its own Git repository so existing `ResumeForge` workspace files remain untouched.
