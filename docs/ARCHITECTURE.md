# Proposed architecture

React + Vite + TypeScript modular monolith. Feature folders own pages, validation, typed service calls and tests. Shared UI, localisation, auth/session and Supabase client live outside features. Public content, identity, hall operations, finance, publishing, events, governance and welfare share contracts, not writable tables. Use one hall implementation driven by organisation settings. Supabase Auth issues sessions; PostgreSQL enforces access; Storage holds media. Use server functions for privileged invitations and private integrations, not routine CRUD.

## Routes and experience

- /: English/Tamil public navigation per requirements §9. Stable language/slug URLs, canonical metadata and sharing previews generated from published content only; refresh on publish/expiry. /mandapams/:slug shows facilities, photos and contacts. AMB opens the verified external site without session parameters.
- /admin: sign-in and authorised organisation chooser. /admin/:org/dashboard supports direct entry after access checks. Persist last valid selection per user; on switch cancel pending reads, clear scoped caches/forms and reload grants. Never silently redirect a write to another tenant.
- Collapsible sidebar: overview; hall calendar/bookings/customers or trust programmes/events/members; finance, reports, publishing, users, audit and settings as granted. Header shows organisation, profile, alerts, language and settings. Scope dashboard cards to effective grants.
- Configurable logo, colour tokens and typography with Tamil fallback. Shared keyboard-friendly dialogs, validation, loading/error/empty states, server-paged searchable sortable tables, print views and mobile layouts.

## PostgreSQL boundaries

- organisations(id UUID, code unique, kind, mode), organisation_settings, auth.users, profiles and assignments. All tenant rows require organisation_id referencing organisations; unique (organisation_id,id) on parents and matching composite foreign keys on children. Reject ownership changes. Disable local AMB operations in database checks as well as navigation.
- customers → bookings → occupancy, charges and status history. Version slot/rate/policy settings; snapshot applied terms. Convert local times to half-open timestamptz ranges. Exclude overlapping active ranges by organisation and resource using GiST with btree_gist. Write all segments atomically; extensions use the same constraint. Release occupancy only on approved cancellation. Venue requests remain separate.
- accounts, fiscal_periods, journals, journal_lines, receipts, approvals and counters. Use fixed-scale numeric amounts and balanced entries. In one protected transaction verify authority, approval and open period; bind unique organisation/operation/request key to payload; lock and increment scoped series; post and audit. Retry returns original result; changed payload fails. Unique scoped references; forbid posted edits/deletes, reverse by linked compensating journal.
- Transfer service checks both sides and approvals, locks in stable order and posts paired journals under one transfer ID or rolls back both. Consolidate only permitted ledgers; eliminate matched internal legs within selection and flag unmatched pairs. No AMB aggregation.
- pages → revisions → ordered typed blocks; events reference approved revisions and placements. Public projection filters approval, publication window and withdrawal on every read. Sanitise text and allowlist embeds; keep drafts private. Revalidate cached assets on withdrawal.
- members, committee_terms, meetings, minutes; programmes → form_versions → applications → reviews and awards. Registrations and documents scoped to parent. Private buckets with row-linked policies and short-lived authorised downloads. Limit file sizes/types, quarantine unverified uploads, record consent and apply approved retention. Keep sensitive content out of logs.

## Delivery

Separate local development, disposable CI test and production Supabase targets, credentials and Cloudflare configurations. Track ordered migrations; verify target against environment allowlist before applying, never link legacy. Browser gets only public URL and publishable key. GitHub Actions: clean install, lint, typecheck, Vitest, fresh local migration/RLS tests, build and Playwright. Isolate previews from production secrets. Cloudflare Pages serves Vite output with deep-link fallback; published metadata may use a Pages Function. Before release rehearse restore, review migrations and UAT, verify quotas and obtain approval. Roll back static deployment to prior compatible build; use tested forward fixes or approved restore for data.

## Phase 03 implementation

[Finance migration](../supabase/migrations/202612230002_finance.sql) follows identity. Private tables use default-deny RLS and composite tenant keys. Authenticated callers use only these RPCs:

- isss_submit: supply a stable UUID per organisation and immutable entry terms, including ISO date and an exact decimal string. Same maker and identical payload return the original key; reuse with different terms fails.
- isss_decide: a different user approves or rejects once, with a reason. A rejected request cannot post. Submit corrections under a new key.
- isss_post: lock the request, check live execution rights and approval, validate the period and accounts, allocate numbers and append the journal and audit in one transaction. Repeating a successful post returns the original record. Reversal requests require finance.reverse, swap both accounts and retain the original amount. Only one posted reversal per original.
- isss_ledger: finance.view only, up to 100 entries per organisation and fiscal period after a journal number. Amounts return as text. The private journal_lines view derives balanced positive debit and negative credit from one immutable request.

Numbers are scoped by organisation, fiscal period and series. Booking allocation remains internal for Phase 04. Receipt numbers are optional; receipt rendering comes later. No live periods, accounts, currencies or balances are seeded. Current design supports two-leg postings, two decimal places and mandatory independent approval; confirm fiscal and currency settings before operational use. Cross-organisation transfers are not enabled.

## Phase 04 — hall bookings

[Hall migration](../supabase/migrations/202612230003_hall.sql) follows identity and finance. No operational data is seeded. The browser uses isss_hall(scope, month_start) and isss_hall_write(scope, action, payload) under current grants and MFA. Calendar-only viewers see occupied times, not people or charges. The private hall log records actor, action and booking snapshots. AMB has no local access.

- A settings manager defines each physical room once with its IANA timezone. Create daily slots with separate standard/member amounts. Full day is 00:00–24:00. Retire a tariff and create another to change prices; existing bookings retain terms.
- An open fiscal period must cover the first day. Creation needs bookings.create and customers.view; the booking form also requires bookings.view. Assign calendar.view for the grid. Customers are scoped to one hall. Membership is operator-entered pending approved evidence rules.
- Each inclusive date receives the same half-open slot. Native GiST exclusion protects room/time occupancy even across different tariffs. The same transaction allocates the booking number and records the confirmed price. Extensions append days at the original rate. The implementation bounds a booking to 366 days including extensions.
- Cancellation requires a reason. Occupancy remains until a different authorised user approves. Rejection restores confirmed status. No refund, payment or journal is generated. Confirm operational limits and cancellation policies before live use.

## Phase 05 — hall cashbook

[Cashbook migration](../supabase/migrations/202612230004_cash.sql) follows the hall migration. The existing journal remains authoritative. Cash items add immutable direction, channel, unique normalised reference and optional booking. Reconciliation appends a statement/cash-count reference and actor to a posted item. Receipts read only posted, numbered entries; the original remains visible with reversal status.

- In an isolated environment, verify the approved fiscal periods and active ledger codes cash, bank, income and expense for the hall. No real accounts or opening balances are seeded. Confirm these mappings, refund rules, currency and receipt layout before operational use.
- Hall entries use isss_cash rather than arbitrary debit/credit input. Check for legacy unposted hall requests before applying: generic hall requests cannot post after this migration. Historical generic postings remain in isss_ledger, not in the new cashbook. Trust submission is unchanged.
- Grant finance.view for the cashbook and the action-specific create, approve, reject, execute, reverse or print rights. Refunds require create and reverse. A different user approves or rejects. Posting checks the booking under lock and rejects excess collection, over-refund and payments against unconfirmed bookings. No automatic money movement on cancellation.
- Select a fiscal period for cash movements. Net totals cover posted entries only, not opening balances. Booking balances include all periods. Refresh after booking changes. Reuse the same reference for retries; rejected references remain reserved. Reconcile only after comparing to external evidence. Reversals swap the original accounts and require fresh approval.

## Phase 06 — bilingual public content

The [CMS migration](../supabase/migrations/202612230005_content.sql) follows hall finance. Each save creates a new ISS revision. Give editors content.view/create/edit and independent reviewers content.view/approve/reject/publish. Templates only prefill grants; existing accounts do not change automatically. Open the trust dashboard → Website content. Use home for the landing page or a lowercase slug for /slug. Create English and Tamil versions separately; ?lang=ta selects Tamil. Text supports **bold** without raw HTML. Add consecutive captioned images for a gallery, PDF downloads, HTTPS links or approved YouTube privacy-enhanced embed URLs.

Editors submit for review. A different user approves before publication. Schedule fields use browser-local time converted to UTC. The latest started publication wins per slug and language. Expiry and withdrawal do not restore older revisions. Withdraw before archiving a published revision. The public projection exposes no author or workflow metadata. Open pages refresh on focus and every 30 seconds; expiry also clears the displayed revision. Already downloaded files cannot be recalled.

Use an isolated ISSS target. Apply the migration and deploy the [content-media function](../supabase/functions/content-media/index.ts) with its [function configuration](../supabase/config.toml). The bucket is private; browser insert only, 5 MiB maximum. No public Storage reads or signed links. The function checks publication or the caller's editor permission before downloading, verifies file signatures and serves non-cacheable bytes. Review file contents before approval; signature checks are not malware scanning. Verify that no unrelated broad Storage policies grant access. Test anonymous and editor downloads, withdrawal and expiry against the actual development service.

For server-rendered sharing tags, provide the public VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to Cloudflare Pages Functions as well as the build. [Middleware](../functions/_middleware.ts) requests only published metadata, escapes it and disables caching. No service credentials in Pages or the frontend. The public shell uses neutral fallbacks until approved text, contact details, hall facilities and photographs are supplied.

**Development deployment status:** Before deploying the invitation function or changing Auth settings, verify that the hosted project name and reference match the approved ISSS development configuration. The local reference matched, but the hosted lookup failed; this attempt made no remote changes. See [build log](BUILD_LOG.md).

Live retry: the verified development invite endpoint is reachable, but the CLI deployment did not complete successfully. Check the hosted function version before treating the checkout as deployed.

CLI authentication remains unverified after an alternate-resolver retry. Use authenticated access to the approved development project to reconcile the deployed invite version before proceeding with Auth changes.

The owner reported manual invite deployment. The verified development endpoint returns 200 for preflight and 403 for POST without caller credentials. Verify the deployed version in the Dashboard and complete authorized invitation testing before closing the gate.

### Password-first development auth

[Password auth migration](../supabase/migrations/202612240001_password_auth.sql) sets assurance policy centrally in isss_can. Protected RPCs, Storage INSERT, invitation permission checks and private media preview inherit that policy without changing organisation grants or audit rules. [manage-users](../supabase/functions/manage-users/index.ts) uses the caller's validated session for scope and delegation, and the server-side Auth Admin API to create confirmed users. A private Auth metadata flag blocks protected work until GoTrue changes the password; the trigger clears the flag without copying any password data into ISSS records. The migration and development policy selection were applied via Dashboard SQL Editor; this did not record CLI migration history. Reconcile history before any future CLI push; do not replay this migration against sangam-dev.

### Phase 07 events foundation

The [events migration](../supabase/migrations/202612240002_events.sql) stores trust-only event revisions, immutable publication audit and private requests in the RLS schema. The admin editor previews and saves one revision at a time; list and detail pages read the same public projection, which excludes budgets. Publishing replaces the previous revision; a withdrawn or superseded revision cannot receive requests. Public registration is closed unless explicitly enabled and the event is upcoming. Venue enquiries create an intake row only; they do not call booking or financial operations. The migration is local until Phase 07 development integration.

The [development migration audit](MIGRATIONS.md) records the verified manual applications, the pending events migration and the exact reconciliation commands.

## Phase 08 — trust operations implemented

The [trust migration](../supabase/migrations/202612240004_trust.sql) adds an ISS-only registry for membership, committee terms, meetings, actions and document metadata, with typed lifecycle checks, stable membership numbers and optimistic versions. Composite organisation keys protect record relations, and immutable audit events record the actor, action and version without copying member details. Members and committee terms are independent of Auth and role assignments. Committee publication has its own capability and exposes only the approved name, position and responsibilities during the term.

The document library uses a private ISS bucket, verified upload ownership, version links and current Storage RLS on authenticated downloads. Meeting attachments require both document and meeting view permissions. Historical versions retain their existing audit references. Membership fees reference already posted ISS journals and show the original period, receipt number, amount and reversal state; no accounting or receipt sequence is duplicated. Advanced trust finance posting UI remains Phase 10.

### Phase 09 — Welfare and education

The [welfare migration](../supabase/migrations/202612240005_welfare.sql) uses ISS composite keys for programmes, immutable form versions, programme teams, applications, attachments, immutable audit, and links to existing finance requests. The [welfare workspace](../src/Welfare.tsx) shares the CMS media delivery and poster/banner designer. Only approved public programme fields are exposed; published outcomes are opt-in and suppress counts below five. Related beneficiary history uses exact submitted name and email with current per-programme checks; it does not merge identities.

The [intake function](../supabase/functions/welfare-intake/index.ts) accepts public or explicitly authorised staff submissions. It bounds multipart bodies, validates image/PDF signatures, applies per-origin and global hourly quotas, and uses a private bucket with no public upload/download policy. Credentials stay server-side; uploaded originals are replaced by random keys. Database logic validates the exact form version, consent, rules and window again and flags potential duplicates without making an eligibility decision. Case notes and responses are private. At retention expiry the app hides personal fields and Storage denies evidence downloads. An authorised coordinator confirms redaction and file purge; there is no automatic production cleanup scheduler. Human decisions and audit remain; external information requests are recorded by staff, not emailed automatically.

A programme coordinator can queue a disbursement through the existing ISS finance request RPC. It does not record a journal, execute a payment or affect PAP; expenditure reflects linked posted, unreversed journals only. Advanced execution and consolidation remain Phase 10.

### Phase 10 implementation

[Finance workspace](../src/FinanceWorkspace.tsx) uses the existing ISS/PAP journals, immutable requests, decisions and scoped series. Additional relations hold chart classifications, financial controls, budget decisions, document links, statement matches, and transfer metadata. ISS and PAP can each request opening balances against equity for the first day of a selected year; April–March is the UI default, not a hard-coded overlap rule. New postings cannot enter closed periods. Old PAP booking and cash routes are unchanged: only private paired-transfer or validated PAP opening markers are accepted without a hall cash item.

Payment execution records a reference, requires private evidence for welfare awards, and atomically posts through the existing finance function. It does not pay or contact a bank. Voucher numbering is organisation/year scoped. Existing membership receipts are linked, not recreated. Budgets support one approved annual ceiling and programme/event allocations, approved-but-unposted commitments, actuals, available balance and actual variance. Exceptions require a permitted budget and an independent reviewer reason.

Each internal transfer has two scoped checker decisions and two separately numbered journals posted in one transaction. Reversals post a linked compensating pair. Consolidated reports require both organisations' explicit grants, exclude transfer legs from income/expenditure, and identify pairs or a filter that includes only one leg. Trial balance and scoped cash/bank views retain ledger legs. Reports support CSV, Excel SpreadsheetML, PDF and print. No AMB ledger or financial connection exists.

## Phase 11 - operational assurance

Added lazy feature loading, baseline hosted response headers, an explicit separate-production build guard, automatic migration discovery in native tests, encrypted backup/offline extraction and guarded development deployment. See [readiness](PHASE11_READINESS.md) for implemented-versus-proposed gaps and [recovery](RECOVERY.md) for the actual restore boundary. No remote database or production deployment in this phase.

## Independent hall applications - owner change request

See [hall application boundaries](HALL_APPLICATIONS.md). Public hall navigation now opens the original Mandapam app for Ambai and the independent Papanasam copy for PAP. Separate backend/accounts/ledgers; no SSO or cross-database consolidation implied. Existing ISSS PAP direct routes are retained, not migrated or deleted.
