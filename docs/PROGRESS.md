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

## 2026-12-23 — Phase 04 local acceptance passed

Added bilingual PAP calendar, customer search/create/edit, room and rate settings, bookings, daily occupancy, extensions and independent cancellation review. Shared disposable PostgreSQL fixture replays all three migrations. npm run lint and npm run build (including typecheck) passed. npm test -- --no-file-parallelism passed 10/10; npm run e2e passed 5/5 after correcting the customer selector. Verified one race winner, adjacent slots, independent tenants, price snapshots, full-day conflicts, rollback and cancellation release. Browser booking test used simulated RPCs.

Ignored local configuration detected. Read-only Supabase checks: Auth settings 200, anonymous context and ledger denied (42501), hall RPC unavailable (PGRST202). Preview displayed email sign-in. No remote writes, live invitations or legacy connections.

## 2026-12-23 — Phase 05 local acceptance passed

Added bilingual hall cashbook, payments, income/expenses, approvals, posting, reconciliation, refunds, reversals, period reports and printable receipts. npm run lint and npm run build including typecheck passed. npm test -- --no-file-parallelism: 11/11 including fresh PostgreSQL replay, competing payments, duplicate references, independent approval, receipt permissions, reconciliation, tampering and reversal balances. npm run e2e: 6/6 Chromium with simulated API responses including isolated receipt print media.

Read-only remote check: hall RPC denied anonymous access (42501); new cashbook RPC unavailable (PGRST202). No remote migration, money movement, production deployment or Ambai access.

## 2026-12-23 — Phase 06 local acceptance passed

Added bilingual public routes, hall links, ordered content blocks, preview, review and publication lifecycle, private media delivery and sharing metadata. npm run lint and npm run build including TypeScript passed. npm test -- --no-file-parallelism: 13/13, including PostgreSQL with simulated Auth and Storage tables and escaped Pages metadata. npm run e2e: 8/8 Chromium with simulated API responses. Fixed transient Windows test cluster cleanup and isolated public fallback responses in browser tests.

Remote read-only checks: cashbook denied anonymous access (42501); public page RPC missing (PGRST202). No remote migrations, publication or deployment. Actual Storage, Edge delivery, authenticated publishing and hosted previews still require development integration checks.

## 2026-12-23 — Phase 06 hosted verification: incomplete

Verified deployed CMS objects, RLS/grants, private bucket and Edge denial behaviour on sangam-dev. No accounts, assignments, objects or published revisions available. Public signup is enabled; invite function not listed. Added pre-upload signature validation and browser coverage. Lint, build, 13/13 local tests and 9/9 browser tests passed. See [build log](BUILD_LOG.md) for precise evidence and limitations. No remote changes. Do not mark live acceptance passed.

## Phase 06 � live acceptance blocked

Owner approved development-only deployment and testing. Local reference match passed; the hosted project lookup failed twice. No remote writes or new acceptance results. Phase 06 remains open; Phase 07 has not started. See [build log](BUILD_LOG.md).

Live retry: verified the development target against local configuration. Invite responds but deployment was not confirmed; signup is still enabled. Privileged live acceptance remains blocked. See [build log](BUILD_LOG.md).

Owner confirmed the development reference and permanent administrator identity. CLI authentication remains unverified; bootstrap and authenticated acceptance are pending access to the project. See [build log](BUILD_LOG.md).

Manual invite deployment reported by owner. Hosted endpoint smoke checks passed (OPTIONS 200; unauthenticated POST 403). Admin bootstrap, login, signup lockdown and authenticated acceptance are pending. See [manual bootstrap](PERMISSIONS.md#phase-06-manual-bootstrap-sangam-dev-only).

## 2026-12-24 - Development Auth callback and launch scripts

Pinned the Windows start/stop scripts to http://127.0.0.1:4173 and documented /admin as the Supabase fallback and explicit redirect. Implemented invite/recovery password setup, expired-link guidance, password and email-link sign-in, and interrupted TOTP enrolment handling while preserving the AAL2 gate and no-auto-signup behavior. Smoke-tested launch, HTTP 200 on /admin, and stop. Lint, TypeScript/Vite build, Vitest 13/13 and Playwright 12/12 passed. Playwright used mocked Auth responses; live email delivery, MFA verification, signup lockdown, and Phase 06 completion remain pending. No remote changes.

## 2026-12-24 - Hosted administrator and Auth settings

Verified the confirmed permanent administrator, full active ISS/PAP assignments, verified MFA and an AAL2 session on sangam-dev. Configured the exact local admin callback and saved public-signup lockdown. Authorized invite delivery and live CMS acceptance are pending controlled test identities. Phase 07 has not started.

## Password-first Phase 06 revision

Implemented and deployed database-controlled MFA policy (optional only in sangam-dev), administrator provisioning/reset-link requests, password-first login and self-service changes. Public signup remains disabled. Hosted authenticated provisioning, review and publishing still require the owner's signed-in app tab. Phase 07 not started.

Hosted follow-up: confirmed the permanent administrator password is configured, optional MFA is active, and both full organisation assignments remain. Actual password login and fixture-based acceptance are still pending a signed-in ISSS app session.

## Phase 06 revised hosted gate passed

Password-first AAL1 administrator sign-in, organisation switching, non-SMTP provisioning, temporary password rotation, organisation isolation, authenticated uploads and independent review/publishing/withdrawal/archive verified on sangam-dev. Fixtures retired with audit history preserved. Optional SMTP delivery remains deferred. Proceeding with Phase 07.

## Phase 07 started - local events foundation

Implemented event schedule, venue, sponsors, private budget, registration toggle, preview and revision publication. Started public list/detail placements and registration/venue intake; venue enquiries cannot book or post. Themed promotional templates, QR and PNG/PDF exports, completed galleries and development integration remain open.

Migration history audited against hosted schema and required data. Four complete manual applications are ready for history-only repair; the events migration remains genuinely pending. See [migration audit](MIGRATIONS.md).

## Phase 07 � promotions and hosted acceptance complete

Verified the repaired development ledger and deployed only the event promotions follow-up. Completed configurable headers/logos, completed-event galleries, poster/banner themes and QR-backed PNG/PDF export. Hosted preview and public routes showed the same event revision; closed registration was rejected and one synthetic venue enquiry produced neither booking nor journal. Verified QR decoding and both download signatures in Chromium. Withdrew hosted fixtures and deleted the six exact test images; retained synthetic revision, request and audit records. No Phase 08 work.

## Phase 08 — Trust Operational Administration complete in development

Implemented the ISS membership lifecycle, profiles, printable details and paged search/export; independent committee term approval, history and optional public listing; meetings, minutes, resolutions, follow-up actions and private versioned attachments; and a permission-filtered dashboard. Fee history links posted ISS receipts without adding a ledger. Hosted acceptance exercised independent reviewer and PAP-only accounts, verified restricted downloads, and ran an ISS ledger/receipt lifecycle in a rolled-back transaction. Fixtures were retired; audit history retained. Await Phase 09 approval.

## Phase 09 — Welfare and Educational Initiatives

Implemented configurable programmes and versioned forms, branded public pages and QR promotion exports, public/staff intake, scoped casework, team-based independent decisions, private evidence, beneficiary profiles, privacy-preserving reports and ledger-linked disbursement requests. Hosted acceptance passed in sangam-dev. Verified retention and finance in a rollback transaction without posting or affecting PAP; archived synthetic programme, retired its two test accounts and removed its test uploads while retaining audit. Do not start Phase 10 without approval.

## Git remote setup

Configured the local Git origin for the ISSS GitHub repository. Verified the fetch and push URLs and confirmed that the local environment file is ignored and only example environment files are tracked. No commit, fetch, or push was performed.

## Phase 10 — Trust Finance and Consolidated Reporting

Implemented the shared bilingual finance workspace, configurable chart/periods, opening balances, independent approval/payment evidence, scoped receipts/vouchers and reconciliation, paired transfers/reversals, budgets and consolidated exports. Hosted synthetic acceptance proved rollback of both transfer legs on destination failure, elimination of internal pairs, accurate budget variance, reuse of membership receipts, welfare voucher and reconciliation, and PAP opening/reversal. All synthetic finance records rolled back. Phase 11 awaits approval.

## Phase 11 - local assurance delivered; production gate open

Completed requirements traceability in [release readiness](PHASE11_READINESS.md), event-intake quota/index (local only), navigation correction, bundle splitting, security headers, production build guard, migration/secret checks, guarded deployment and CI. Added encrypted backup/offline extraction and [recovery procedures](RECOVERY.md). Actually restored a synthetic native PostgreSQL cluster in a separate temporary directory, recovered file bytes and retested financial/access controls. Full database/unit regression passed 21/21; final browser/tooling evidence is in [build log](BUILD_LOG.md). Read-only live checks confirmed signup disabled and anonymous user-management denial; runtime audit reported zero vulnerabilities.

Production acceptance remains open for documented functional gaps, obsolete-key revocation evidence, the undeployed fifteenth migration, disposable Supabase logical/Auth/Storage recovery, operational backup scheduling and owner UAT. No production deployment, real payment, Git push, original Ambai access or restore over protected environments.

## Phase 12 - proposal-only planning started at owner request

Owner requested finishing Phase 11 and moving forward. Prepared the [Ambai assessment proposal](PHASE12_AMBAI_ASSESSMENT.md), preserving release blockers. No authorised sanitised snapshot supplied; legacy-specific assessment cannot proceed. No original-system access is authorised by this planning step.

## Owner change request - independent Papanasam Mandapam

Explicitly authorised by the owner: read Mandapam source, duplicate the application as standalone Papanasam, and connect ISSS hall links to the original Ambai app and the new copy. Created the sibling Papanasam project from 124 selected application/source/configuration files; no source environment, Git history, linked projects, operational data or scheduled production jobs copied. Original Mandapam commit 29e66dd remained clean before/after.

Changed ISSS public hall cards and information-page administration links to independent destinations. Added VITE_PAPANASAM_URL; development defaults are localhost:5173 and localhost:5174, with explicit HTTPS-only production destinations. Independent loopback handling does not relax CMS URL validation. Existing ISSS PAP records/direct workspaces retained, not migrated. See [hall applications](HALL_APPLICATIONS.md).

ISSS lint/typecheck and test-mode build passed; focused link unit test file 8/8; full browser regression 24/24 (3.1 minutes). Full final database/unit results are recorded in the build log. Papanasam static migration consistency, bilingual identity and launcher syntax passed. Its dependency installation stalled, then the offline retry failed EBUSY on the new node_modules/@supabase/phoenix/priv directory. Stopped after two attempts. Papanasam lint/typecheck/unit/build/server startup were not executed; no hosted verification. Next: resolve this new checkout's install lock, run its tests, then configure a new independent Papanasam backend/administrator. No original/production writes, payments, Git commit or push.

Final regression limitation: the full npx vitest run --no-file-parallelism reported a failure in src/trust.test.ts after 37.5 seconds, then stopped making progress without a complete error report. The stalled run was interrupted; it is NOT recorded as passed. Cause remains unresolved. The focused config tests (8/8), full 24-test browser suite, lint/typecheck and test-mode build passed independently. Do not equate the source-copy/linking delivery with complete native regression or a working hosted Papanasam backend.

## Ambai direct navigation fix

Root cause: footer Ambai Mandapam link still targeted the ISSS /ambai information page. Updated SiteLinks to receive the validated independent-app URL and use it directly for Ambai; hall card and administration button now navigate in the same tab. No Mandapam source, service or backend change. Updated the browser regression to click the footer link and verify navigation to an intercepted independent-app response; scoped the existing button assertion because there are now two correct Ambai links.

Validation: npm run lint and npm run typecheck passed. Three focused Playwright cases passed (mobile hall links, direct Ambai footer navigation, translated/sanitised content and independent destinations). First run exposed only an old ambiguous selector, corrected before rerun. Local HTTP HEAD at localhost:5173 was unreachable: existing Mandapam launcher must be running; real-app availability is not certified by the synthetic navigation test.
