# Build plan

[Requirements](REQUIREMENTS.md) define scope; explicit owner changes in [context](PROJECT_CONTEXT.md) supersede earlier assumptions. One scoped feature/fix at a time; each phase requires owner approval. No phase grants production deployment or Git push approval.

## Phase summary

| Phase | Deliverable / acceptance focus | Recorded status |
|---|---|---|
| 00 | Independent project, architecture, ownership and plan | Design delivered |
| 01 | Responsive bilingual shell, tooling, CI and smoke tests | Local acceptance passed |
| 02 | Auth, explicit organisation grants/delegation, user lifecycle and audit | Implemented; revised hosted acceptance completed with Phase 06 |
| 03 | RLS/composite ownership, balanced immutable finance, atomic idempotent numbering | Local concurrency/isolation acceptance passed |
| 04 | PAP calendar/customer/bookings, pricing snapshots, extensions/cancellations and conflict exclusion | Local acceptance passed |
| 05 | PAP payments/receipts, approvals, reconciliation, refunds/reversals | Local acceptance passed |
| 06 | Bilingual CMS, private media, independent review, timed publication/withdrawal | Hosted development acceptance passed; password-first/optional MFA, signup disabled; SMTP optional |
| 07 | Events/placements, registration, venue enquiries and QR PNG/PDF promotions/gallery | Hosted development acceptance passed; enquiries create no booking/journal |
| 08 | Members/family, committees, meetings/actions and private documents | Hosted development acceptance passed; membership fees reuse ISS receipts |
| 09 | Versioned welfare forms, consent/private uploads, assigned casework/decisions and outcomes | Hosted development acceptance passed; synthetic fixtures retired |
| 10 | ISS finance, budgets, welfare vouchers, linked transfers and authorised consolidation | Owner accepted; hosted synthetic financial proof rolled back |
| 11 | Security/UI/performance review, CI/deploy/backup tooling, isolated restore and UAT | Local assurance delivered; release gates open |
| 12 | Optional read-only Ambai mapping, staged cutover/reconciliation/rollback proposal | Proposal-only; no live migration/cutover approval |

## Current authorised work

Independent Papanasam copy of Mandapam and direct links from ISSS are implemented at source level. Preserve original Mandapam and embedded ISSS PAP data. Complete new-app dependency installation/checks and separate backend setup; no reuse of existing databases. Do not implement cross-database finance or SSO without a separately reviewed change.

For any approved Ambai transition: inventory only owner-authorised material, map fields/rules/permissions, rehearse in isolation with synthetic data, reconcile bookings/receipts/balances/files, propose one active booking writer and rollback that preserves post-checkpoint operations. Source-copy permission is not production data/cutover permission.

## Release backlog

These are unresolved requirements/acceptance gaps, not completed features:

- Fix/diagnose the latest native trust-test failure/stall; obtain a fresh full regression pass.
- Validate standalone Papanasam, new backend/admin, business settings and approved assets; preserve separate sessions/data.
- Organisation branding/settings, last-selected organisation, full profile/notification UX and complete search/sort/server pagination remain inconsistent. Public/event/hall lists are unbounded; finance queues/transfers cap at 200. Embedded PAP additional-charge/cancellation/refund-policy/confirmation features are incomplete relative to the brief; distinguish these from the copied standalone app.
- Events lack the CMS's complete independent review/scheduling workflow, complete participant-management UI and paired translated revisions.
- Treasurer must confirm finance policy and welfare payment evidence/retention; approve welfare consent, outreach responsibility, malware handling and trustworthy gateway abuse controls. File signatures are not malware scanning.
- Verify/deploy the pending development migration and function/source versions only after approved target review. Record old-key revocation/rotation inventory; current-source scans do not prove revocation.
- Approve distinct production configuration, MFA/recovery/session policies; verify hosted headers, performance/query plans/quotas and hosting setup.
- Rehearse disposable Supabase logical/Auth/Storage recovery; configure protected backup destinations, retention, actual schedules/alerts and recovery custodians.
- Obtain trust admin, PAP manager, treasurer, welfare coordinator and independent reviewer UAT, including Tamil, accessibility, mobile/tablet/desktop and printing; then obtain separate production approval.

## Completion discipline

Run affected checks; shared business changes need full regression. Record only executed commands/results and remaining blockers in [progress](PROGRESS.md), update the current handoff in [context](PROJECT_CONTEXT.md), and stop at the approved scope. Never mark an untested gate passed. No duplicate build logs, session files or per-phase reports.
