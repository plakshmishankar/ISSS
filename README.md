# Indhu Sengunther Samudhaya Sangam (ISSS)

Phase 02: bilingual React/Vite portal. Admin routes require configured Supabase Auth, TOTP and explicit assignments. See [identity setup](docs/PERMISSIONS.md).

Use Node 26 and npm ci, then npm run dev. Open / or /admin. For validation run npm run lint, npm test, npm run build, npx playwright install chromium --only-shell and npm run e2e. Use npm run preview to serve the build locally.

No configuration needed by default. Use separate mode-specific .env examples and ignored local overrides. Leave VITE_AMBAI_URL blank until the external HTTPS destination is verified. Set the Supabase URL and publishable key only for a verified new ISSS project. Never put secrets in VITE variables.

Start with [context](docs/PROJECT_CONTEXT.md), [roadmap](docs/MASTER_PLAN.md) and [handoff](docs/SESSION_CONTEXT.md). See [requirements](docs/REQUIREMENTS.md) and [phase prompts](docs/PHASE_PROMPTS.md) for scope.

For the fixed Windows development URL, run `.\start.ps1` and `.\stop.ps1`. See [development Auth settings](docs/PERMISSIONS.md#fixed-local-development-auth-url).
