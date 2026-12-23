# Indhu Sengunther Samudhaya Sangam (ISSS)

Phase 01: bilingual React/Vite shell. Admin routes are public previews with synthetic data only. No authentication or database connection.

Use Node 26 and npm ci, then npm run dev. Open / or /admin. For validation run npm run lint, npm test, npm run build, npx playwright install chromium --only-shell and npm run e2e. Use npm run preview to serve the build locally.

No configuration needed by default. Use separate mode-specific .env examples and ignored local overrides. Leave VITE_AMBAI_URL blank until the external HTTPS destination is verified. Supabase fields are reserved and unused. Never put secrets in VITE variables.

Start with [context](docs/PROJECT_CONTEXT.md), [roadmap](docs/MASTER_PLAN.md) and [handoff](docs/SESSION_CONTEXT.md). See [requirements](docs/REQUIREMENTS.md) and [phase prompts](docs/PHASE_PROMPTS.md) for scope.
