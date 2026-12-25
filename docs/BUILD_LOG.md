# ISSS build log

## 2026-12-23 — Phase 06 development verification

Target: sangam-dev, linked project reference matched the ignored local URL. CLI identifies its primary branch as production. No remote changes made. No secrets logged.

| Check | Evidence | Result |
|---|---|---|
| Hosted migration | Revisions, content audit, live view and four CMS RPCs present. Two revision ownership foreign keys and immutable audit trigger found. | Verified objects, not migration history |
| RLS and grants | RLS enabled on revisions, content_log, assignments, accounts and storage.objects. No anonymous table SELECT or authenticated direct UPDATE on the four ISSS tables. Anonymous execution limited to public page/media checks among the four CMS RPCs. | Passed inspection |
| Bucket | isss-content private, 5,242,880 bytes, JPEG/PNG/PDF. Only Storage object policy: authenticated INSERT with path, bucket, trust content.view and create/edit checks. Public bucket request returned 400 NoSuchBucket. | Passed configuration |
| Edge | content-media ACTIVE v1, gateway JWT verification off for public requests. OPTIONS 200. GET, unknown asset, invalid path and invalid-token preview returned 404; private, no-store and nosniff observed. | Negative paths passed |
| Auth | Settings 200; email enabled; missing user token 401, invalid token 403. Public signup enabled contrary to invitation-only setup. No Auth users or assignments. Invite function not listed. | Configuration gap |
| Public reads | English and Tamil home lookups 200 with no published content. Unknown media permission false. Anonymous context, revision list and CMS action 401/42501. Direct revisions REST route 404/PGRST205. Cashbook 401/42501. | Denials passed |
| Live positive paths | Zero revisions, live pages, audit rows and bucket objects at inspection. No existing signed-in fixture. CLI read-only mode disallowed role switch; read-only role lacked isss_can execution. No access controls bypassed. | Pending |
| Local regression | npm run lint; npm run build including TypeScript; npm test -- --no-file-parallelism (13/13); npm run e2e (9/9 after adding upload test). | Passed |

Local PostgreSQL tests use simulated Auth/Storage tables. They cover trust vs hall, publication transitions, self-approval denial, expiry and withdrawal. Browser tests intercept APIs, including the PNG upload and authenticated preview. These results do not prove live upload, MFA, existing-object privacy or publication. No production deployment or legacy access.

## Phase 06 — authorized live acceptance attempt

The linked Supabase project reference matched the ignored ISSS URL. The Supabase Management API project lookup failed with a transport error both inside and outside the sandbox, so the hosted project identity could not be reconfirmed before writes. No function deployment, Auth changes, bootstrap, fixture creation, cleanup, or live acceptance tests were performed. Prior local results above are unchanged.

### Live acceptance retry

The CLI linked project name and reference matched the ignored ISSS URL (sangam-dev, seazofttgbqqbvtkcykr). The scoped invitation deployment exited with FunctionsApiTransportError while listing functions; no deployment was confirmed. The existing invite endpoint returned OPTIONS 200 and unauthenticated GET 403 with {"ok":false}; this proves reachability and GET denial, not source parity or successful authorized delivery. Hosted Auth still reported disable_signup=false. The project Dashboard redirected to sign-in. No Auth, SQL, or fixture mutations were performed.

### CLI authentication recheck

The owner explicitly confirmed sangam-dev (seazofttgbqqbvtkcykr) and provided the permanent administrator identity. The CLI project lookup still failed with a Management API transport error using the alternate HTTPS DNS resolver; authenticated CLI access was not verified. The deployed invite version remains unreconciled. No further remote mutations or live acceptance tests were performed.

### Manual deployment follow-up

Owner reported deploying invite. Against the verified development URL, OPTIONS returned 200 and a credential-free POST returned 403 with {"ok":false}. The endpoint is reachable and rejects that request; the deployed version and authorized invitation path were not verified. Hosted Auth still reported disable_signup=false. No remote changes were made during verification.

## 2026-12-24 - Admin authentication callbacks

The reported localhost:3000 fallback did not match the ISSS callback. The Windows scripts now serve 127.0.0.1:4173; /admin consumes Supabase email callbacks. The invite/recovery flows require a password update before proceeding to MFA, and expired links show fresh-link guidance. Browser acceptance covered invite and recovery password updates, TOTP enrolment start, and an expired-link recovery request with the exact callback, using synthetic Auth responses. Start/HTTP 200/stop, lint, build, 13 Vitest tests and 12 Chromium tests passed. Hosted Auth settings and new invitation acceptance were not changed or verified in this run.

### Hosted Auth integration - 2026-12-24

The authenticated sangam-dev Dashboard listed the manually deployed invite function. The permanent Auth user is confirmed with a sign-in timestamp; ISS and PAP each have one active assignment with the owner's full catalog and delegation rights. Read-only SQL verified a verified MFA factor and an unexpired AAL2 session. Existing assignments were preserved; no bootstrap rerun. Set Site URL and added the exact 127.0.0.1:4173/admin allowed callback, preserving the existing localhost redirect; set ISSS_ADMIN_URL to the exact callback. Disabled public signup. No temporary identities or content created in this attempt; authorized invitation delivery and authenticated CMS acceptance remain pending.

### Password-first Phase 06 revision

Dashboard SQL applied the password-auth migration and explicitly selected optional MFA on sangam-dev. Dashboard deployment succeeded for manage-users; OPTIONS returned 200 and a credential-free POST returned 403. Hosted Auth returned disable_signup=true. Lint and build passed; Vitest 14/14 passed, including fail-closed MFA, AAL1 scoping, atomic grants, password rotation and audit checks against local PostgreSQL. Hosted password login, account provisioning and signed-in CMS/media tests are still pending. SMTP delivery was not tested.
Playwright rerun with one worker: 13/13 passed, including mocked password-first AAL1 access. The earlier concurrent run had navigation timeouts and a missing mocked MFA policy response; the final serial run passed.

Hosted read-only confirmation: sangam-dev has optional MFA enabled, the confirmed permanent administrator has a password configured, and the administrator retains two full active organisation assignments (ISS/PAP). The local admin tab currently shows the signed-out password form; no actual password exchange, new fixtures or publication occurred in this check. No password data was returned.

### Hosted Phase 06 password-first acceptance

Verified the permanent administrator's password-authenticated AAL1 session with ISS and PAP scopes and switched organisations in the UI. The hosted manage-users function provisioned separate ISS editor, ISS reviewer and PAP-only temporary accounts without SMTP. The live acceptance sequence passed: temporary-password restrictions and rotation; each account's organisation scope; PAP upload/draft/preview denial; unsupported upload MIME and unsafe embed denial; PNG upload; draft/edit and private preview; self-approval denial; independent approval; anonymous page/media visibility after publishing; withdrawal and archive. Both fixture revisions reached archive. Retired and banned the three exact fixture accounts with access audit history preserved; deleted the single fixture PNG. Archived revisions and inactive identity references remain to preserve immutable audit history. Earlier provisioning attempts returned 409; a code deployment with safe error codes was followed by successful provisioning. SMTP delivery remains optional and unverified.
Hosted fixture reconciliation returned no failed-attempt orphan accounts, three retired identities, zero fixture media objects, and eight preserved content audit entries.

### Phase 07 local foundation validation

Lint and TypeScript/Vite build passed. Vitest passed 15/15, including scoped event mutations, private budgets, one published revision, closed registration, duplicate intake, and venue requests leaving bookings/journals unchanged. Playwright passed 13/13 on one worker. These checks are local; no Phase 07 migration or release was applied to sangam-dev.

### sangam-dev migration history reconciliation audit

Read-only hosted catalog comparison against a disposable replay, including required data and migration ledger: 003 hall, 004 cash, 005 content and 202612240001 password auth are fully present but unrecorded; 202612240002 events is absent. No partial migration found. See [migration audit and commands](MIGRATIONS.md). No repair or deployment executed.

## Phase 07 — migration and promotional acceptance

CLI and SQL confirmed the repaired seven-version baseline. Dry-run proposed only event promotions; CLI applied it to sangam-dev and listed all eight versions on both sides. No database reset or other project touched.

Live signed-in ISS acceptance: uploaded event images to private Storage, saved branded drafts, verified anonymous draft/media and admin denial, published the same public header/title/logo without budget, checked upcoming gallery privacy and completed gallery delivery, rejected closed registration, and accepted a synthetic venue enquiry. Hosted counts bookings/journals/requests moved from 0/0/0 to 0/0/1. Rendered a 1500x660 banner using the live revision and followed its event URL. A corrupt synthetic PNG passed signature-only serving but failed browser decoding; event upload now also checks decode before upload, and valid canvas-generated fixtures rendered correctly. The shared-browser download capture timed out; local Chromium verified both download signatures and decoded the QR to the exact public route. Both hosted publications were withdrawn, public fixture count is zero, and CLI deleted exactly six synthetic images. Retained revisions, enrolment-free test enquiry and immutable audit.

Lint and build passed; full Vitest 15/15 plus the extended event/gallery test, and Playwright 14/14. Build retains the existing large-chunk warning. npm audit at installation reported zero vulnerabilities.

## Phase 08 — trust operations acceptance

Development dry run proposed only the trust migration; push succeeded and all nine remote versions matched. No Edge Function deployment. The existing owner was granted explicit ISS governance capabilities with a before/after access audit entry.

Hosted tests exercised numbered membership creation, expiry and renewal, authorised export and denial to a read-only reviewer; committee submission, self-approval denial, independent approval/public projection/archive; meeting minutes, resolutions and completed follow-up; private document uploads, two versions, independent approval/archive, and anonymous/PAP download denial. The hosted-backed browser displayed the membership profile and print action and switched to Tamil at a 390px viewport. A hosted SQL transaction used existing ISS finance RPCs to submit, independently approve and post one receipt and link it to a test membership; rollback removed the test journal, period and fee link and preserved the PAP journal count.

The first browser run caught an old mock/label mismatch and an unvalidated list response; fixed both. Final lint, typecheck/Vite build, Vitest 16/16 and Playwright 15/15 passed. Four temporary Auth identities were suspended and banned; the synthetic member is inactive, committee and meeting records and the document are archived, two exact assets were removed, zero fixture fee links remain, and 21 audit events were preserved.

## Phase 09 — Welfare delivery and hosted acceptance

Initial database runs exposed a CASE parse error, ambiguous field alias and JSON operator precedence; corrected before deployment. Focused welfare security test passed; base regression passed 17/17 and 16/16 browser tests. Added a beneficiary-history follow-up and verified its focused tests; final full-suite rerun tracked separately below.

Both migrations and welfare-intake deployed to verified sangam-dev only. Live synthetic acceptance covered draft hiding, independent publication, public and staff multipart applications, consent rejection, private PNG evidence, duplicate flagging, unassigned ISS/PAP/anonymous access denial, denied unauthorised export, closed intake, information request and response recording, document verification, human eligibility assessment, independent approval and rejection, assistance provided, beneficiary history and suppression of the small public outcome. The mobile browser rendered the approved public programme, Tamil labels and the canonical programme promotion route without a public budget. Hosted transaction tests confirmed elapsed deadlines, a 25-unit ISS disbursement **request** with no journal or PAP change, and expiry gating/redaction; rollback verified no remaining finance test request or period. Archived the synthetic programme, suspended and banned two acceptance identities, and removed exactly the synthetic logo and evidence. No other environment was touched.

Final lint, TypeScript/Vite build and Playwright 16/16 passed, including anonymous multipart intake and a decoded programme QR URL. Vite retained its large-chunk warning. Post-cleanup hosted query returned one archived fixture programme, 22 audit events, zero retained test files and zero fixture finance links.
Final full database/unit regression on the complete migration chain: Vitest 17/17 passed (11 files), including deadline, beneficiary history, evidence access, consent and finance isolation. git diff --check passed.

## Phase 10 — Finance and reconciliation

Resumed from a partial build after the earlier automatic review quota interruption. Fresh lint and TypeScript/Vite build succeeded. Focused database tests exposed the existing PAP cash-entry trigger rejecting a paired leg, a reviewer fixture missing finance.view, and an ambiguous budget identifier. The guarded transfer marker now preserves the existing hall check for all normal entries; the fixture and identifier were fixed. A later PAP opening idempotency test exposed a variable/column ambiguity, corrected before migration deployment.

The verified development target already had the first finance migration. Applied the two reviewed follow-ups after separate successful dry runs. All fourteen local and remote versions align. Hosted acceptance exercised the real PostgreSQL functions inside a rollback transaction with synthetic claims and records: ISS donation and membership receipt/link, welfare payment evidence and voucher, PAP scoped denial, both transfer approvals, failed second-leg rollback, idempotent execution, signed statement matches, paired reversal, consolidated elimination and exact balances, budget variance, and PAP opening plus compensating reversal. Final read verified no fixture journals, transfers or Auth users remained. No actual payments, Ambai or production writes.

Local checks: lint and typecheck/build passed, with the existing Vite chunk-size warning. Focused finance database tests passed after corrections. The final regression results are recorded below.
Final regression on all fourteen migrations and the final UI: Vitest 19/19 in 12 files, Playwright 18/18. The browser suite exercised PAP booking/payment/receipt behavior, Tamil finance labels and authorisation-sensitive CSV, Excel SpreadsheetML and PDF downloads. git diff --check passed.

## Phase 11 - final local assurance evidence, 2026-12-24

- Verified repository root C:/z_SHANKAR/Projects/ISSS; preserved Phase 10 changes. Original Ambai and production were not accessed. No payments, remote writes, Git commit or push.
- Initial sandbox native/browser runs timed out and were stopped. Focused native trust test outside the process-restricted sandbox passed. Final full native run: `npx vitest run --no-file-parallelism`, 21/21 tests in 13 files, 234.56 seconds. This includes fresh replay of all fifteen migrations, finance/tenant regressions and actual encrypted cold-cluster restore plus synthetic storage-byte recovery.
- Subsequently added and executed `npx vitest run src/backupTools.test.ts`: 1/1 passed. Offline recovery creates verified files, refuses existing destinations and rejects corrupt ciphertext. Thus 22 unit/database/tool checks were executed successfully across these runs.
- Final `npm run e2e -- --workers=1 --max-failures=2`: 24/24 passed, 2.4 minutes. Includes all prior 18 workflows plus six phone/tablet/desktop English/Tamil public-route cases. An earlier single test combining all 30 navigations exceeded the per-test timeout; it was split into independent viewport/locale cases without relaxing assertions.
- Final lint and typecheck passed. `npm run build -- --mode test` passed; initial JS 461.10 kB, gzip 133.98 kB, no chunk-size warning. Intentional negative check `npm run build` rejected missing distinct production configuration, as designed.
- PowerShell deployment script syntax parsing passed; `node scripts/verify-migrations.mjs` validated fifteen unique transactional files and emitted hashes. Neither hosted migration reconciliation nor the actual deployment script was executed: Supabase CLI was not available on PATH. No migration/function deployment claimed.
- `node --use-system-ca scripts/check-live-dev.mjs`: signup disabled true; anonymous invite/manage-users 403; invalid content-media 404; invalid welfare-intake 413. Read-only/invalid-input calls, no fixtures or writes. The shared browser tab could not be read, so no fresh signed-in hosted UAT is claimed.
- `node scripts/check-secrets.mjs`: no private/service-key patterns in current tracked/nonignored files. This is not a historical key-revocation inventory. `npm audit --omit=dev --audit-level=high` with Node system CA trust returned zero vulnerabilities. The first audit failed certificate validation; TLS verification was not disabled.
- `git diff --check` and `git diff --cached --check` passed; only configured LF/CRLF notices. No editor diagnostic found for the checked Vite config; CLI typecheck/lint are the executed source checks.
- Backup code/runbooks are implemented; no hosted dump or actual scheduler enabled without destination/key/maintenance prerequisites. Actual test is isolated native cold recovery, not hosted Supabase Auth/Storage logical recovery. Release/UAT and functional gaps remain explicit in [readiness](PHASE11_READINESS.md).

Owner requested next-phase progression. Prepared [Phase 12 proposal](PHASE12_AMBAI_ASSESSMENT.md) only. No authorised sanitised snapshot supplied; original-system assessment and any activation/cutover remain out of scope. Handoff/progress and release-gate status were updated without rewriting existing mixed-encoding history. User-staged changes were left staged; later edits/new files were not automatically staged.

## Independent hall app change - executed evidence

Owner authorised copying the original Mandapam source into independent Papanasam. Original git status was clean before/after, HEAD 29e66dd. Selected source/public/migrations and safe tooling copied (124 files); excluded environment/Git/linked metadata, data, dependencies and production jobs. Rebranded source/settings/migrations, page/manifest metadata, launchers (5174 and separate state). Papanasam source workflow files are unchanged except brand/default labels; no backend/data duplication.

ISSS checks: lint and typecheck passed; test-mode Vite build passed (initial JS 461.43 kB / gzip 134.08 kB). Focused config tests passed 8/8, including production rejection of HTTP loopback and separate safe development links. All 24 Playwright tests passed in 3.1 minutes, including independent hall card/info-page URLs, existing protected workflows and bilingual responsive navigation. Browser targets use synthetic endpoints and do not prove the independent app is operational.

Papanasam checks executed: PowerShell launcher/stopper syntax passed; node scripts/check-migrations.mjs passed; English/Tamil name source checks passed; no privileged-key/private-key patterns in the inspected source/migrations/scripts. Dependency attempt 1 (npm ci --no-audit --no-fund with system CA trust) stalled during cached extraction and was interrupted. Attempt 2 (npm ci --offline --no-audit --no-fund outside sandbox) failed EBUSY deleting the new node_modules/@supabase/phoenix/priv directory. No more install retries. New-app lint/typecheck/tests/build/startup remain unexecuted. No source dependency directory was changed, no app backend was contacted, no migration/provisioning/deploy/push was run.

Blank Papanasam .env.example requires a new owner-approved Supabase project; build guard rejects known Ambai and ISSS references. Portal local link values changed only in ignored ISSS .env.development.local; Supabase variables unchanged. Existing ISSS PAP records/routes retained with no automatic cross-database consolidation. See [hall app handoff](HALL_APPLICATIONS.md) and [new-app progress](../../Papanasam/docs/PROGRESS.md).

Final regression limitation: the full npx vitest run --no-file-parallelism reported a failure in src/trust.test.ts after 37.5 seconds, then stopped making progress without a complete error report. The stalled run was interrupted; it is NOT recorded as passed. Cause remains unresolved. The focused config tests (8/8), full 24-test browser suite, lint/typecheck and test-mode build passed independently. Do not equate the source-copy/linking delivery with complete native regression or a working hosted Papanasam backend.

## Ambai direct navigation fix

Root cause: footer Ambai Mandapam link still targeted the ISSS /ambai information page. Updated SiteLinks to receive the validated independent-app URL and use it directly for Ambai; hall card and administration button now navigate in the same tab. No Mandapam source, service or backend change. Updated the browser regression to click the footer link and verify navigation to an intercepted independent-app response; scoped the existing button assertion because there are now two correct Ambai links.

Validation: npm run lint and npm run typecheck passed. Three focused Playwright cases passed (mobile hall links, direct Ambai footer navigation, translated/sanitised content and independent destinations). First run exposed only an old ambiguous selector, corrected before rerun. Local HTTP HEAD at localhost:5173 was unreachable: existing Mandapam launcher must be running; real-app availability is not certified by the synthetic navigation test.
