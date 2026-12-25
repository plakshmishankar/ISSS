# Indhu Sengunther Samudhaya Sangam (ISSS)

Phase 11 local assurance is delivered; production release gates remain open. Standalone Ambai/Papanasam links are implemented; Papanasam setup is incomplete. Start with [context](docs/PROJECT_CONTEXT.md) and [progress](docs/PROGRESS.md).

Use Node 26 and npm ci, then npm run dev. Open / or /admin. For validation run npm run lint, npm run typecheck, npm test -- --no-file-parallelism, npm run build -- --mode test, npx playwright install chromium --only-shell and npm run e2e. Use npm run preview to serve the build locally. A production build requires an explicit distinct ISSS_PRODUCTION_PROJECT_REF and matching public configuration; it cannot inherit sangam-dev.

Without backend configuration the app shows setup-required/sign-in states. Use separate mode-specific environment examples and ignored local overrides; browser values must be public URL/publishable key only. Never put secrets in VITE variables. Development uses password login with optional MFA and explicit organisation grants.

The remaining essentials are [plan](docs/MASTER_PLAN.md), [architecture](docs/ARCHITECTURE.md), [operations](docs/OPERATIONS.md) and unchanged [original requirements](docs/REQUIREMENTS.md). Read only what the task needs; historical detail is in Git.

For the fixed Windows development URL, run `.\start.ps1` and `.\stop.ps1`. See [Auth, migration and recovery setup](docs/OPERATIONS.md).

## Independent hall apps

Public Ambai/Papanasam links open the original Mandapam app (local port 5173) and its independent Papanasam copy (5174). See [boundaries/current setup](docs/PROJECT_CONTEXT.md) and [Papanasam setup](../Papanasam/README.md). Configure production HTTPS destinations through `VITE_AMBAI_URL` and `VITE_PAPANASAM_URL`; loopback defaults are development-only. Existing ISSS PAP records were not moved or deleted.
