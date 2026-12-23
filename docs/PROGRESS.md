# Progress

## 2026-12-23 — Phase 00

New ISSS directory confirmed absent before creation; parent outside Git. Initialised independent main branch; git rev-parse --show-toplevel returned C:/z_SHANKAR/Projects/ISSS and git remote -v returned no entries. No external service, migration, legacy access or source import. No approved snapshot supplied.

Prepared architecture, access model, requirements, gated backlog and handoff. Design review pending. No runnable application or application tests in this phase.
Validation: 13 phase headings, local Markdown links, production environment exclusion and git diff --cached --check passed.

## 2026-12-23 — Phase 01 ACCEPTANCE PASSED locally

Added responsive English/Tamil public and admin previews, shared controls, illustration, local environment examples, CI and tests. TypeScript 6.0 selected for typescript-eslint compatibility. No Ambai access or external data connection.

npm run lint passed; npm test passed 7/7; npm run build passed including tsc --noEmit; npm run e2e passed 3/3 Chromium (keyboard, Tamil persistence, mobile navigation, missing external link, direct routes, search, switching and blocked AMB dashboard). Local preview opened at / and /admin returned HTTP 200. Hosted CI not run.

## 2026-12-23 — Phase 02 implemented locally; acceptance pending

Replaced public guest dashboards with Supabase email login and TOTP, scoped navigation, inactive invitation/linking, editable grant and delegation matrix, role/peer copying, comparisons and audit history. Added RLS-isolated identity migration and server-side invitation function. No external accounts, migration or deployment.

npm run lint passed; npm test 8/8 including disposable PGlite PostgreSQL with simulated Auth claims; npm run build passed including tsc; npm run e2e 4/4 Chromium using synthetic intercepted API responses. No Docker, Supabase CLI, Deno or configured isolated target available. Live Auth, PostgREST and Edge Function checks remain outstanding. No Phase 03 work.

## 2026-12-23 — Phase 03 local acceptance passed

Implemented tenant-owned finance tables, immutable balanced postings, decisions, reversals, audit, scoped reads and transactional series. No remote migrations, legacy data or production connections.

npm run lint passed; npm test 9/9; npm run build including TypeScript passed; npm run e2e 4/4 Chromium. Fresh identity and finance replay on disposable PostgreSQL 17 with simulated Auth and six connections: three parallel retries produced one posting; twelve additional concurrent requests produced journal and receipt numbers 2–13. PAP independently started at 1. Cross-tenant links/reads, suspended access, self-approval, tampering, rejected execution, closed periods and duplicate reversals failed as expected. Phase 02 live integration still pending.
