# Indhu Sengunther Samudhaya Sangam (ISSS)

Phase 11 local assurance is delivered; production release gates remain open. Phase 12 is proposal-only planning. Admin routes require configured Supabase Auth and explicit assignments; development uses passwords with optional MFA. See [readiness](docs/PHASE11_READINESS.md), [recovery](docs/RECOVERY.md) and [identity setup](docs/PERMISSIONS.md).

Use Node 26 and npm ci, then npm run dev. Open / or /admin. For validation run npm run lint, npm run typecheck, npm test -- --no-file-parallelism, npm run build -- --mode test, npx playwright install chromium --only-shell and npm run e2e. Use npm run preview to serve the build locally. A production build requires an explicit distinct ISSS_PRODUCTION_PROJECT_REF and matching public configuration; it cannot inherit sangam-dev.

No configuration needed by default. Use separate mode-specific .env examples and ignored local overrides. Leave VITE_AMBAI_URL blank until the external HTTPS destination is verified. Set the Supabase URL and publishable key only for a verified new ISSS project. Never put secrets in VITE variables.

Start with [context](docs/PROJECT_CONTEXT.md), [roadmap](docs/MASTER_PLAN.md) and [handoff](docs/SESSION_CONTEXT.md). See [requirements](docs/REQUIREMENTS.md) and [phase prompts](docs/PHASE_PROMPTS.md) for scope.

For the fixed Windows development URL, run `.\start.ps1` and `.\stop.ps1`. See [development Auth settings](docs/PERMISSIONS.md#fixed-local-development-auth-url).

## Independent hall apps

Public Ambai/Papanasam links now open the original Mandapam app (local port 5173) and its independent Papanasam copy (5174). See [hall applications](docs/HALL_APPLICATIONS.md) and [Papanasam setup](../Papanasam/README.md). Set production HTTPS destinations with `VITE_AMBAI_URL` and `VITE_PAPANASAM_URL`; loopback defaults are development-only. Papanasam still requires its own Supabase backend; existing ISSS PAP records were not moved or deleted.
