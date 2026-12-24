# Short prompts for VS Code Codex

Paste one prompt at a time into Codex in the NEW repository. These intentionally refer to the committed plan rather than repeating requirements. AGENTS.md contains the standing instructions. Stop after each phase; review outputs and approve next phase.

## Phase 00 — first prompt / bootstrap
> Read AGENTS.md and docs/PROJECT_CONTEXT.md, PROGRESS.md, SESSION_CONTEXT.md and Phase 00 of MASTER_PLAN.md. Verify this is a new Sangam repository, never the existing Ambai repository. Implement only Phase 00. If an approved sanitised Ambai snapshot is available, inventory and copy it only into this repo; otherwise record the gap. Do not connect to any production or legacy service. Update project docs and build/task handoff per AGENTS.md. Stop for my approval.

## Phase 01 — foundation
> Read the compact context and Phase 01 of MASTER_PLAN.md. Implement the new modular application foundation, bilingual shell, new environment templates and CI/test setup. Reuse permitted copied code only. Run acceptance checks, update progress/handoff and stop.

## Phase 02 — user and permission administration
> Implement Phase 02 using PERMISSIONS.md. Build secure user invitation/creation, per-organisation access and individual capability checkbox matrix, template copy, grant diff/audit and current-grant backend checks. Test positive/negative permissions, delegation and revocation. Keep AMB legacy-only. Update docs and stop.

## Phase 03 — organisation and finance isolation
> Implement Phase 03 of MASTER_PLAN.md. Enforce scoped ownership/foreign keys, RLS, ledger separation, atomic numbering and immutable financial records. Add concurrency, tampering and cross-organisation negative tests. Update migrations, evidence and handoff; stop.

## Phase 04 — Papanasam bookings
> Implement Phase 04 of MASTER_PLAN.md using reusable Hall modules. Include booking/calendar/customer workflows and configurable rates/slots, extension and cancellation rules. Use synthetic data; do not assume production rates. Test availability races and tenant isolation. Update docs and stop.

## Phase 05 — Papanasam finance
> Implement Phase 05 of MASTER_PLAN.md: payments, income/expense transactions, immutable receipts, refunds/reversals, approvals and scoped reports. Verify duplicate prevention, maker-checker and end-to-end booking-to-receipt. Update evidence and handoff; no production deploy.

## Phase 06 — trust public portal and CMS
> Implement Phase 06 of MASTER_PLAN.md: bilingual public site, direct hall links, configurable block pages, secure media and draft/review/publish/schedule/archive. Public reads only approved revisions. Test permissions, sanitisation and accessibility. Update docs and stop.

## Phase 07 — events and promotions
> Implement Phase 07 of MASTER_PLAN.md: event page, configurable headers/logos/details, publication placements and template-based banner/poster export with QR URL, online registration toggle and completed-event showcase. Venue requests must not auto-confirm bookings. Test previews, exports and publishing; update docs and stop.

## Phase 08 — trust operations
> Implement Phase 08 of MASTER_PLAN.md: membership, committee, meetings/minutes, documents and role dashboards with explicit trust permissions. Validate no hall data leakage and no unauthorised export. Update progress/next context and stop.

## Phase 09 — welfare and educational programmes
> Implement Phase 09 of MASTER_PLAN.md: programme records, safe configurable registration/application forms, private submissions/uploads, scoped reviews/approvals and aggregate outcomes. Test privacy/access/abuse controls and update docs. Stop.

## Phase 10 — trust finance and reports
> Implement Phase 10 of MASTER_PLAN.md: trust donations/expenses/disbursements, segregated ledgers, explicitly approved atomic transfers and authorised consolidation without double counting. Legacy Ambai remains excluded unless separately approved for aggregate import. Test reconciliation and permissions; update docs and stop.

## Phase 11 — release readiness
> Complete Phase 11 acceptance checks and release runbook. Verify backups/restore, RLS/security regression, production target separation, UAT, current hosting limits and config. Do not deploy or migrate production. Record evidence, blockers and approval checklist.

## Phase 12 — optional Ambai transition
> STOP unless I explicitly authorise a separate Ambai transition. If authorised, produce a read-only migration assessment and staged/rollback plan with reconciliation. Do not change any original repository, database, domain or live deployment without a distinct approved action. Record proposal only.

## Resume in a fresh Codex conversation
> Read AGENTS.md, docs/PROJECT_CONTEXT.md, docs/PROGRESS.md and docs/SESSION_CONTEXT.md. Resume only the latest approved incomplete phase. Inspect relevant plan sections and targeted code/tests. Do not redo completed steps. Run relevant checks and update progress/handoff. Stop if blocked or phase gate is reached.

## Fix a failing build
> Read the compact project context and latest progress entry. Investigate only the reported failure, reproduce it, implement the smallest correct fix and rerun affected checks. Update PROGRESS and SESSION_CONTEXT with exact results. No changes to unrelated modules or existing Ambai.

## Change request
> Read the compact context and relevant phase/permission sections. Assess impact, record the proposed decision and acceptance criteria, then implement only my approved change. Update plan, progress and handoff; test isolation and regressions.

## Close a phase
> Verify all acceptance gates for the active phase against actual code/tests. List unmet criteria and exact results; mark ACCEPTANCE PASSED only if all required gates pass. Update PROGRESS and SESSION_CONTEXT; await my approval before next phase or deployment.

## Owner change request - independent Papanasam copy

Owner authorised copying Mandapam source into independent Papanasam with its own name and linking both standalone apps from ISSS. Preserve the original checkout/service and never copy environment files, linked targets or data. See [hall app setup and boundaries](HALL_APPLICATIONS.md). This is a source-copy/linking task, not Ambai database transition/cutover approval.
