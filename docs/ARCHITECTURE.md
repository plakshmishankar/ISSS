# Architecture and access controls

## Code map

React/Vite/TypeScript modular monolith, no separate app server. [main.tsx](../src/main.tsx) renders public routes and lazy admin/features; [Admin.tsx](../src/Admin.tsx) handles Auth, grants and organisation selection. [identity.ts](../src/identity.ts) owns the Supabase client, callback handling and permission templates.

| Feature | Main implementation |
|---|---|
| Identity / checkbox grants | [Access.tsx](../src/Access.tsx), [Edge functions](../supabase/functions/) |
| Embedded PAP bookings/customers/calendar | [Hall.tsx](../src/Hall.tsx), [hallService.ts](../src/hallService.ts) |
| Embedded PAP cashbook/receipts | [Cashbook.tsx](../src/Cashbook.tsx) |
| ISS/PAP finance, budgets, transfers/reports | [FinanceWorkspace.tsx](../src/FinanceWorkspace.tsx) |
| CMS/public blocks and media | [Publisher.tsx](../src/Publisher.tsx), [Content.tsx](../src/Content.tsx) |
| Events and promotional exports | [Events.tsx](../src/Events.tsx), [EventPromotion.tsx](../src/EventPromotion.tsx) |
| Membership/governance/documents | [Trust.tsx](../src/Trust.tsx) |
| Welfare programmes/casework | [Welfare.tsx](../src/Welfare.tsx) |
| Sharing metadata/security headers | [Pages middleware](../functions/_middleware.ts), [static headers](../public/_headers) |

Standalone Mandapam/Papanasam are independent applications, not writable modules of this database; [context](PROJECT_CONTEXT.md) defines current links/boundaries. Existing embedded PAP routes remain for compatibility; no independent-app SSO or consolidated ledger import exists.

## Identity and permissions

- Deny by default. Per-organisation active assignments hold explicit capabilities and delegable subsets; role/peer templates only populate checkboxes. No rights arise from title, committee membership, programme role or ISS access alone.
- `isss_can` checks current global/assignment status, capability, environment assurance and temporary-password state on protected operations. Revocation is server-enforced, not dependent on navigation refresh. AMB has no local access.
- User managers may delegate only their own allowed subset. Compare/diff/audit changes, reject escalation and last-admin removal. Auth provisioning is server-side; failed assignment may leave an Auth user with no access, so inspect before retrying.
- Password-first development, temporary-password replacement before protected work, optional development MFA. Operator-only `isss.auth_policy.require_mfa` defaults true in new environments; sangam-dev was explicitly false. Keep signup disabled; production MFA/recovery requires owner decisions.
- Public signup, secret keys in browser code and arbitrary elevated SQL are forbidden. Never bootstrap over existing administrators. Security-definer functions require fixed search paths and narrow execute grants.

## Data and finance

Ordered [SQL migrations](../supabase/migrations/) are canonical. Private `isss` schema remains unexposed with default-deny RLS. Required tenant identifiers and composite foreign keys prevent cross-organisation links. RPCs recheck live grants; never trust frontend filters, role names or caller actor IDs.

PAP reservations use half-open timestamp ranges, configured rooms/timezones/rates, price snapshots and native exclusion constraints against overlapping active occupancy. Extensions/cancellations remain audited and separate from refunds. Event venue enquiries never create a booking or journal.

Finance uses fixed-scale exact values, immutable requests/journals, separate ISS/PAP periods/accounts/series, stable request UUIDs and atomic posting. Same payload retries return the original result; changed payload fails. Independent maker/checker, approval/execute/reverse/print/export capabilities, closed-period checks, uniqueness and linked compensating reversals protect integrity. Posting records payment evidence/reference; it does not contact a bank.

Transfers check both organisations, lock consistently and post both numbered legs or neither. Consolidation needs view plus consolidate in both organisations (and print/export where requested); eliminate matched internal pairs once and flag unmatched/filter-split legs. Opening balances use controlled requests/corrections. Membership fees reuse posted ISS receipts; welfare expenditure uses linked unreversed journals, not a second ledger.

## Content, documents and welfare

CMS uses immutable revisions, ordered typed/sanitised blocks, independent review and public projections filtered by approval, publication/expiry/withdrawal. No raw HTML; embeds/links are allowlisted. Media bucket is private; delivery function verifies publication or preview authority and signatures with no-store responses. Withdrawal cannot recall downloaded files.

Trust documents are private/versioned and row-authorised; meeting attachments also need meetings.view. Members/committees do not create Auth accounts/grants. Welfare uses versioned safe forms, consent, programme teams, record-level decisions and private evidence. Public intake bounds bodies, validates signatures and applies database quotas; manual intake separately authenticates staff. Retention expiry hides personal fields/blocks downloads; authorised coordinators purge. No automatic production purge scheduler. Public outcomes suppress small counts; exports omit identifying fields. Related beneficiary lookup is not automatic identity merging.

## Verification boundaries

[src tests](../src/) replay migrations with simulated Auth; native PostgreSQL tests use disposable loopback clusters. [Browser tests](../e2e/) use synthetic intercepted endpoints. CI checks lint/types/tests/build/browser flows; local passes are not hosted RLS/Auth/Storage/UAT proof. Baseline CSP/headers are not a full nonce policy. Read [progress](PROGRESS.md) for latest failures rather than assuming old acceptance still passes.
