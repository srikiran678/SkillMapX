# SkillMap X — Testing & Verification Guide

## Running Automated Suites
1. **Backend Unit, AI Reliability, Auth, RBAC & Integration (`Pytest`):**
   ```bash
   cd backend
   .\.venv\Scripts\python.exe -m pytest -v
   ```
2. **Frontend Component, Validation & Auth Routing (`Vitest + RTL`):**
   ```bash
   cd frontend
   npm test
   ```
3. **End-to-End Browser Verification (`Playwright`):**
   ```bash
   cd frontend
   npx playwright test
   ```
