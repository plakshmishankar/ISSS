# Phase 12 — optional Ambai assessment proposal

The owner requested progression after Phase 11 on 2026-12-24. This document begins **proposal-only planning**. Phase 11 production release gates remain open; the instruction to proceed is not evidence that missing tests, business decisions or UAT passed.

## Boundary

No original Ambai repository, service, credentials, data or deployment was accessed. No migration, competing booking calendar or AMB ledger is enabled. The existing external-link-only arrangement remains unchanged. No authorised sanitised snapshot has been supplied, so no legacy-specific compatibility findings can yet be claimed.

## Assessment inputs

An owner-approved, sanitised read-only snapshot should contain relevant source, schema definitions, dependency versions and synthetic examples of booking/receipt/reference formats. Remove credentials, environment files, private user/customer/beneficiary records, production exports and deploy links. Record snapshot date, provenance, permitted files and owner approval. Do not fetch or copy the original system as part of this proposal.

## Proposed mapping review

| Legacy area to inspect when approved | New-platform counterpart | Evidence required |
|---|---|---|
| Organisation and venue configuration | Organisation registry, room/tariff configuration | Independent AMB ownership and approved branding/timezone; no assumed PAP rates |
| Customers and membership eligibility | Scoped customers/member-rate snapshot | Consent/minimisation, duplicate resolution and evidence rules |
| Slots, full/multi-day bookings and extensions | Hall bookings/occupancy | Exact inclusive-day and half-open-time mapping; overlap simulation |
| Advances, receipts, refunds and reversals | Scoped cashbook and immutable journals | Opening balances, receipt numbering, pending liabilities and exact reconciliation |
| Users and administrator powers | Explicit per-organisation grants | Approved mapping, no implicit ISS/PAP access, independent checkers |
| Documents and public media | Private buckets and published projections | Ownership, retention, object manifest and anonymous-access checks |
| Historic audit and reports | Read-only legacy archive and reconciliation pack | Retained provenance and reproducible totals without rewriting posted history |

## Staged proposal, not an execution plan approval

1. Inventory only the approved snapshot and record unsupported/unknown rules.
2. Produce a field/rule/permission mapping and a signed gap disposition; do not make a migration tool until the mapping is approved.
3. If separately authorised, build a disposable synthetic migration rehearsal. Verify bookings, balances, receipts, audit, access and file hashes; keep AMB disabled in shared environments.
4. Propose a single-writer cutover window, reconciliation owner, backup/recovery checkpoints and explicit stop criteria. Never operate two live booking writers for the same venue.
5. Before any real cutover, require Phase 11 release-gate closure plus separate written approval for data access, migration, production deployment and cutover. Rollback must preserve bookings/payments accepted after the checkpoint; never simply overwrite live data with an older dump.

**Next dependency:** authorised sanitised snapshot and confirmed assessment scope. Until then this is a planning proposal only, not a completed Ambai assessment or permission to touch the original system.

## Subsequent owner-authorised source copy

The owner later explicitly authorised reading the local Mandapam source, duplicating it as an independent Papanasam application, and linking both apps from ISSS. That narrow source-copy authorisation supersedes the earlier snapshot-only restriction for this task; see [hall application boundaries](HALL_APPLICATIONS.md). Original files, credentials, data and services remain unchanged. This is not an Ambai database migration, production cutover or authorisation to activate a competing Ambai booking system.
