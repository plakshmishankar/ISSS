# Phase 11 — release readiness review

Status: **local assurance implemented; release gate OPEN**. Phase 10 was accepted. This phase does not authorise production deployment, a remote push, or Phase 12. Existing uncommitted Phase 10 work was preserved.

## Requirements traceability

Reviewed against [the original requirements](REQUIREMENTS.md), [plan](MASTER_PLAN.md), [architecture](ARCHITECTURE.md), [permissions](PERMISSIONS.md), and migration/session history. Previous hosted acceptance is historical evidence, not a fresh Phase 11 pass.

| Area | Evidence / implemented controls | Remaining requirement or release action |
|---|---|---|
| Authentication, users, checkboxes | Password-first login, temporary-password replacement, configurable MFA, live grant/delegation checks; identity/password tests and browser matrix | Production MFA/recovery owner decision; real Auth recovery delivery remains optional in development |
| Organisation switching/isolation | Per-request scope checks, composite keys, denial tests, full page switch clears state; independent ISS/PAP | Last-used organisation is not persisted; branding still uses central hardcoded labels rather than an organisation-settings editor |
| PAP bookings/customers/calendar | Concurrent overlap exclusion, member pricing, dates, extensions, independent cancellation, scoped customer edits | Additional-charge workflow, configurable cancellation/refund policy and branded booking confirmation are not complete to the original brief; verify business rules with owner |
| PAP transactions/receipts | Independent approvals, precise amounts, idempotency, refund/reversal and receipt tests | Customer/cash lists are not uniformly server-paginated/sortable; configurable receipt branding remains open |
| Trust membership/committees/meetings/documents | Paged records, family details, independent approval, term/publication limits, private document policies and linked membership receipts | Human UAT with actual operating roles and approved retention policy |
| CMS/events/advertisements/posters | Sanitised typed blocks, independent CMS review, publication/expiry, private media, PNG/PDF and decoded QR tests | Event publication does not have the full separate review/scheduling workflow of CMS; event participant intake is stored but lacks a complete operational participant management UI. Event content is single-language per revision, not paired translations |
| Welfare | Versioned forms, consent, programme-team case access, decisions, retention and ledger-linked disbursement | Approved consent/retention text, malware handling and trustworthy gateway/client-IP policy; staff outreach is recorded, not automatically delivered |
| Finance and consolidation | Separate ISS/PAP journals; balance, precision, competing retries, reference uniqueness, closed periods, reversals, welfare evidence, transfer rollback and elimination tests | Treasurer must approve fiscal policy, account labels, openings, budgets and exceptions. No real payment integration is asserted |
| Enterprise shell | Bilingual labels, keyboard navigation, responsive layouts, print/export, permission-filtered navigation; stale “Planned” directory fixed | Full notifications/profile/settings experience and configurable organisation branding are incomplete; final Tamil copy and all-screen assistive-technology UAT required |
| Performance | Lazy administration and public feature chunks; initial JS 461.10 kB / 133.98 kB gzip; no >500 kB chunk warning | Public lists/event revision lists and hall customer lists remain unbounded; finance queues/transfers cap at 200 without complete paging. Large-volume EXPLAIN/load/Storage quota evidence is absent |
| Hosting/configuration | Cloudflare metadata middleware and response headers; production build rejects missing/distinct-target configuration | Real Cloudflare deployment and production domains/headers not validated; no hosted deployment performed |
| Recovery/operations | Encrypted backup/export helpers; actual isolated native PostgreSQL cold restore and storage-byte recovery; CI regression | Hosted logical dump + Auth/Storage service restoration still needs a disposable Supabase rehearsal and operator sign-off; no operational scheduler enabled |

These are real gaps, not completed features. Broad new workflows have not been fabricated or silently treated as accepted. Critical scoped corrections were made without redesigning the platform.

## Changes and security findings

- [Event intake migration](../supabase/migrations/202612240010_event_intake_limit.sql): serialised per-revision 200/hour quota plus timestamp index; duplicate submissions stay idempotent. Local only. This bounds writes, not distributed denial-of-service. Gateway rate limits/abuse monitoring still require deployment verification.
- All private `isss` tables were checked for RLS; direct anonymous reads/client mutations and unfixed elevated-function search paths are rejected by the catalog test. Existing behavioural suites test current grants, tenant access, self-approval, private documents and immutable audit/journals.
- Fresh read-only sangam-dev Auth settings: public signup disabled. Anonymous `invite` and `manage-users` POST requests returned 403. No signup request, user creation or financial payment was performed.
- Current source scan found no private-key/service-key patterns. Production build rejects privileged frontend JWTs/secret keys. **This does not prove old keys were revoked**: the owner must reconcile previously exposed key identifiers against Supabase key inventory, CI/hosting variables and function secrets, rotate/revoke obsolete entries, invalidate affected sessions where relevant, and record identifiers/dates only. Never copy key values into evidence.
- Development retains password login and optional MFA. Production target configuration must be explicit, distinct from sangam-dev, and use public-only browser values. Enable the database MFA policy for privileged access; approve recovery custodians, session lifetime and password/rate-limit settings before launch.
- Private buckets, content projections, consent/retention and signature validation are present. File signatures are not malware scanning. CORS is not an access-control boundary. Public welfare intake has database quotas; forwarding-header trust has not been validated at the real gateway.
- Response headers add nosniff, anti-framing, restrictive object/base policy, referrer policy and disabled unused device APIs. This is a baseline CSP, not a fully nonce-based script policy. Validate hosted behaviour before production.

## Evidence and gate

See [build log](BUILD_LOG.md) for executed commands/results and [recovery runbook](RECOVERY.md) for the actual restore boundary. Tests use synthetic data and mocked Auth claims/API responses where indicated; no claim of fresh comprehensive hosted UAT.

Release requires all of:

1. Owner disposition of the functional gaps above and approved business/branding/Tamil content.
2. Reviewed development migration deployment and verification; the last recorded hosted ledger has fourteen versions. The remote ledger was not freshly inspected in Phase 11 and the new fifteenth migration was not deployed.
3. Verified secret rotation inventory, production MFA/recovery policy, service configuration and environment separation.
4. Disposable Supabase logical/Auth/Storage restore, approved RPO/RTO, protected backup destination, key recovery and actual scheduler/alerting evidence.
5. Real-user UAT sign-off by trust administrator, PAP manager, treasurer, welfare coordinator and independent reviewer, including representative phone/tablet/desktop use.
6. Explicit separate production deployment approval. GitHub CI has been configured but not pushed or executed remotely in this phase.
