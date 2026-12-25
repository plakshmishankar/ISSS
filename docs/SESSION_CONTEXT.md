# Handoff — Phase 06

The owner approved live acceptance and scoped fixture cleanup in sangam-dev only. The linked reference matched the ignored ISSS URL, but the Management API project lookup failed twice (including outside the sandbox). No remote writes or new live tests were performed. See [build log](BUILD_LOG.md).

Resume by confirming hosted project identity and obtaining the confirmed permanent administrator identity, an approved callback and controlled test inboxes if not already configured. Verify permanent administrator access and invitation delivery before running the live permission, media and content lifecycle matrix. Clean up only test fixtures and retain required audit records. Do not start Phase 07 without approval.

Retry: the verified target is sangam-dev (seazofttgbqqbvtkcykr). The scoped invite deploy failed at the function-list step; reconcile the deployed version before retrying. The Dashboard requires sign-in. Public signup remains enabled.

The owner supplied the permanent administrator identity in chat; do not substitute a fixture. Resume using an authenticated session for the approved project. Verify the confirmed Auth user and inspect existing ISS and PAP assignments before bootstrap; retain both administrator access and the operator audit entries. AMB is external only.

Owner reports invite deployed manually; the hosted endpoint passed preflight and unauthenticated POST denial. Signup is still enabled. Use the [manual bootstrap runbook](PERMISSIONS.md#phase-06-manual-bootstrap-sangam-dev-only) in the approved dashboard or share the authenticated dashboard to resume. No fixtures yet.

Local auth flow and fixed-port scripts are ready. Configure the [exact sangam-dev Auth URLs](PERMISSIONS.md#fixed-local-development-auth-url) and send a fresh invitation; the old otp_expired link cannot be reused. Hosted acceptance remains open.

Hosted update: permanent administrator already held full ISS/PAP rights and had verified MFA plus an AAL2 session; do not bootstrap again. Development callback and public-signup lockdown have been configured. Resume with controlled ISS editor, ISS reviewer and PAP-only test inboxes and the owner's signed-in app tab. Keep the existing administrator and audit history.

Password-first update: migration and manage-users deployed in sangam-dev. Use the existing permanent administrator password at the local admin route, then provision ISS editor, separate ISS reviewer, and PAP-only fixtures through User access. Temporary passwords must change before scoped access. Live authenticated acceptance and fixture cleanup remain pending; SMTP is optional. Do not start Phase 07 until the revised gate passes.

Owner reports setting the password; a hosted read-only check confirmed its presence, optional MFA and both administrator scopes. The local app tab is still signed out; share it after password sign-in to continue live acceptance. No email delivery gate and no Phase 07 before Phase 06 passes.

Phase 06 revised gate passed in sangam-dev; see the build log. Temporary identities were suspended and banned, the test PNG removed, and test revisions archived for immutable audit retention. Next: Phase 07 in MASTER_PLAN.md. SMTP verification is not a gate.

Phase 07 started locally: event revisions, preview/publish/withdraw, public list/detail, scoped budgets, registration toggle and separate venue enquiry intake. Still needed before Phase 07 acceptance: themed promotional templates, QR and PNG/PDF exports, completed galleries, and hosted development verification. No Phase 07 migration deployed.

Remote history reconciliation is pending execution. See [migration audit and commands](MIGRATIONS.md): repair only the four verified manual applications, then dry-run and deploy the events migration normally.

Phase 07 complete in sangam-dev with repository frontend tested locally against hosted data. All eight migrations recorded; no history repair pending. Browser automation verified QR destination and PNG/PDF binaries locally; the hosted-backed app rendered its banner, canonical link and completed gallery. Fixture publications withdrawn and six images removed. One synthetic enquiry plus revision/audit records remain private. Printed QR codes use the served app origin; use a reachable deployment origin for distribution. No Phase 08 work.

Phase 08 complete in sangam-dev. Nine migration versions are aligned. Live membership/committee/meetings/document/isolation checks passed; finance linked one independently approved ISS receipt inside a verified rollback, with PAP unchanged. Four temporary logins suspended/banned, one member inactive, terms/meetings/documents archived, two files removed and 21 audit events retained. Reuse the private document library and scoped capability model; do not start Phase 09 without approval.

Phase 09 hosted acceptance complete on sangam-dev; migration ledger aligned through 202612240006 and welfare-intake deployed. Synthetic programme archived, both temporary accounts suspended/banned, logo/evidence removed and private synthetic cases/audit retained. Staff record additional-information outreach; coordinator runs authorised expired-data purge. Phase 10 disbursement execution and consolidation not started; await approval.

Phase 10 hosted database acceptance passed on sangam-dev. Fourteen migration versions align through 202612240009; no pending Edge deployment. Signed-off acceptance used a database rollback transaction, not real payments or durable synthetic journals. Local browser regression covers retained PAP booking/cash workflows and the new bilingual report/export UI. Consolidation is opt-in in both organisations. Await Phase 11 approval.

Phase 11 local assurance is delivered. Read [readiness](PHASE11_READINESS.md), [recovery](RECOVERY.md) and latest [build evidence](BUILD_LOG.md). Migration 202612240010 is local and undeployed; all fifteen migrations were replayed in disposable native PostgreSQL. Actual encrypted cold restore passed. Fresh read-only checks confirmed signup disabled and anonymous user-management denial. Old-key revocation, complete original requirements, operational backups, hosted logical recovery and human UAT remain open. No production approval is implied.

Owner requested progression: [Phase 12](PHASE12_AMBAI_ASSESSMENT.md) is proposal-only; no authorised sanitised Ambai snapshot exists. Do not inspect the original system, activate AMB, restore over sangam-dev, push Git or deploy production. The user staged Phase 11 during this session; later validation/handoff edits may need restaging. No agent commit or push was performed.

Latest owner change: duplicate Mandapam as standalone Papanasam and link ISSS Ambai/PAP entries to the two apps. Source read/copy explicitly authorised; original checkout/environment/data unchanged. New sibling Papanasam project created without credentials or Git history; local port 5174, original Mandapam 5173. See [hall apps](HALL_APPLICATIONS.md). Independent Papanasam backend/administrator still required; no hosted provisioning, migration or production deploy. Existing ISSS PAP workflows/records retained, no automatic consolidation.

Final regression limitation: the full npx vitest run --no-file-parallelism reported a failure in src/trust.test.ts after 37.5 seconds, then stopped making progress without a complete error report. The stalled run was interrupted; it is NOT recorded as passed. Cause remains unresolved. The focused config tests (8/8), full 24-test browser suite, lint/typecheck and test-mode build passed independently. Do not equate the source-copy/linking delivery with complete native regression or a working hosted Papanasam backend.

## Ambai direct navigation fix

Root cause: footer Ambai Mandapam link still targeted the ISSS /ambai information page. Updated SiteLinks to receive the validated independent-app URL and use it directly for Ambai; hall card and administration button now navigate in the same tab. No Mandapam source, service or backend change. Updated the browser regression to click the footer link and verify navigation to an intercepted independent-app response; scoped the existing button assertion because there are now two correct Ambai links.

Validation: npm run lint and npm run typecheck passed. Three focused Playwright cases passed (mobile hall links, direct Ambai footer navigation, translated/sanitised content and independent destinations). First run exposed only an old ambiguous selector, corrected before rerun. Local HTTP HEAD at localhost:5173 was unreachable: existing Mandapam launcher must be running; real-app availability is not certified by the synthetic navigation test.
