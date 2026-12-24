# Delivery backlog

Each phase requires explicit approval after its predecessor. Run the stated checks, record evidence and update progress and session context before stopping. Requirements §§1–11 apply throughout. No phase implies production approval.

## Phase 00 — Initiation

Depends on: none.

1. Verify new root and remotes; record snapshot availability
2. Map modules, routes, data ownership, security, delivery and open decisions

Deliverable: Design pack and backlog.

Acceptance: Independent root, no legacy connection, complete linked plan and handoff.

## Phase 01 — Foundation

Depends on: 00.

1. Scaffold React/Vite/TypeScript and shared tokens
2. Build responsive public/admin shells, locale switch, navigation, table and form primitives
3. Add environment examples and CI

Deliverable: Runnable shell and test harness.

Acceptance: Clean build, lint, typecheck, Vitest and Playwright pass; keyboard, mobile, Tamil and direct-route smoke checks pass.

## Phase 02 — Identity

Depends on: 01.

1. Create registry, Auth sessions and assignments
2. Implement invitations, lifecycle, MFA, template copies, grant comparison and audit
3. Bind selector and dashboards to current grants

Deliverable: User administration and policy migrations.

Acceptance: Run PERMISSIONS.md cases via API and browser; revoked grants fail without re-login and AMB remains unavailable.

## Phase 03 — Ownership and finance core

Depends on: 02.

1. Add composite keys, RLS, audit and immutable journals
2. Implement scoped counters, request deduplication and approval functions

Deliverable: Migrations and database regression suite.

Acceptance: Fresh replay succeeds; foreign tenant links, tampering and duplicate execution fail; parallel numbering stays unique within each series.

## Phase 04 — Papanasam bookings

Depends on: 03.

1. Configure resources, rates and slots
2. Build customer search, calendar and booking lifecycle
3. Apply terms to full-day, multi-day, extensions and cancellations

Deliverable: Reusable hall service and PAP screens.

Acceptance: Synthetic member and non-member totals match fixtures; concurrent conflict has one winner, adjacent slots and independent synthetic tenants succeed.

## Phase 05 — Hall finance

Depends on: 04.

1. Connect booking charges to cash/bank payments
2. Add expenses, reconciliation, approval queue, refunds, reversal links and printable receipts

Deliverable: PAP ledger and reports.

Acceptance: Booking-to-receipt E2E balances; retry creates no duplicate; self-approval and posted edits denied; reversal reconciles.

## Phase 06 — Public site and CMS

Depends on: 05.

1. Build bilingual routes and hall links
2. Add ordered blocks, media validation, revision preview, review, scheduling, withdrawal and archive

Deliverable: Accessible public portal and editor.

Acceptance: Anonymous API, metadata and media exclude drafts/expired items; unsafe embeds fail; verify both languages, keyboard and independent AMB link.


Revised Phase 06 Auth acceptance: password sign-in in development with optional MFA, hosted administrator provisioning without SMTP, mandatory replacement of temporary passwords before scoped access, independent editor/reviewer and PAP-only isolation, organisation switching, media validation/publishing and audit-preserving fixture cleanup. Public signup stays disabled. Optional invite/recovery email delivery is tracked separately and is not a Phase 06 gate.
## Phase 07 — Events

Depends on: 06.

1. Model schedules, sponsors, budgets and registration toggle
2. Render placements from one revision
3. Add themed templates, QR and PNG/PDF exports and completed galleries

Deliverable: Event publisher and promotional exports.

Acceptance: Preview matches published placements; QR resolves correctly; closed registration rejects submissions; venue request creates no booking or posting.

## Phase 08 — Trust operations

Depends on: 07.

1. Build membership, family access, fee references, committee terms, meetings, resolutions and private minutes
2. Tailor dashboards and exports

Deliverable: Governance workspace.

Acceptance: Test term changes and restricted downloads; no hall leakage or unauthorised exports.

## Phase 09 — Welfare and education

Depends on: 08.

1. Version safe form fields, eligibility and deadlines
2. Capture consent, private uploads, assigned reviews, approvals and outcome summaries

Deliverable: Programme and application workflow.

Acceptance: Reject late, abusive and invalid submissions; unrelated reviewers cannot read files; summaries omit identities.

## Phase 10 — Trust finance

Depends on: 09.

1. Post donations, fees, expenses and approved awards
2. Add linked transfers, reconciliation and permission-filtered consolidation

Deliverable: Trust ledger and consolidated statements.

Acceptance: Failed transfer rolls back both legs; balanced totals eliminate internal transfers once; no AMB data or unauthorised ledgers.

## Phase 11 — Release readiness

Depends on: 10.

1. Rehearse clean migration, backup restore and rollback in isolation
2. Review access, accessibility, limits, target IDs and UAT evidence

Deliverable: Release runbook and approval checklist.

Acceptance: Restore reconciles, regression passes and UAT sign-off recorded; no deployment or production migration.

## Phase 12 — Optional Ambai assessment

Depends on: 11 plus explicit separate authorisation.

1. Inventory approved read-only material
2. Map gaps, staged cutover, reconciliation and rollback criteria

Deliverable: Proposal only.

Acceptance: Review mapping and rollback evidence; original systems unchanged. Execution requires distinct approval.

## Current gate status after Phase 11 review

Phase 11 local assurance and isolated recovery rehearsal are delivered; production acceptance remains open per [readiness review](PHASE11_READINESS.md). Owner subsequently directed proposal-only Phase 12 planning: [assessment proposal](PHASE12_AMBAI_ASSESSMENT.md). No authorised sanitised snapshot exists; no original-system inspection or execution is authorised. Advancing planning does not certify unresolved release gates.
