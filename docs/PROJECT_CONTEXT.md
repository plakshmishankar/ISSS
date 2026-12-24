# ISSS context

New trust portal, not an Ambai upgrade. ISS = trust; PAP = Papanasam, first operational hall; AMB = external link only, no live data. Codes are configurable labels, not security identifiers. No approved snapshot supplied; no legacy rules verified or copied.

[Architecture](ARCHITECTURE.md) · [Access](PERMISSIONS.md) · [Backlog](MASTER_PLAN.md) · [Progress](PROGRESS.md) · [Handoff](SESSION_CONTEXT.md)

The local name ISSS supersedes the initial directory request. The supplied brief ends at Phase 05's heading. Later tasks derive from the functional requirements and phase prompts; the design below is proposed, not confirmed business policy.

## Decisions needed before use

- Foundation/public: trustees to supply official Tamil name, reviewed translations, logo, colours, public contacts, photos and verified HTTPS Ambai destination. Hide unset links; no guessed URLs.
- Identity: confirm first administrator, delegated scopes, MFA recovery and approval authorities before provisioning.
- Hall: confirm timezone, bookable resources, slot boundaries, hold expiry, member evidence, charges and cancellation/refund schedule. Synthetic examples only until confirmed.
- Finance: treasurer to confirm currency, rounding, fiscal year, numbering/reset rules, opening balances, account mappings, approval thresholds and receipt requirements.
- Welfare: confirm consent, reviewer assignments, allowed documents, retention and deletion obligations before collection.
- Release: confirm GitHub owner, separate project IDs, domains, region, backup objectives, hosting limits and budget. No paid services assumed.

The Phase 06 integration target is sangam-dev (seazofttgbqqbvtkcykr). The permanent administrator identity has been confirmed by the owner; live bootstrap and login are still pending. See [handoff](SESSION_CONTEXT.md).

Local development uses http://127.0.0.1:4173 and the /admin Auth callback. The ISSS PowerShell start/stop scripts pin that origin. See [Auth configuration](PERMISSIONS.md#fixed-local-development-auth-url).

Development only: verified that the confirmed permanent administrator has full active ISS and PAP assignments and an AAL2 session. Public signup was disabled; fixture-based live acceptance remains open.

Development now uses password-first login with optional MFA. The permanent Auth account and grants were preserved. Administrator provisioning replaces SMTP as the required acceptance path; invitation and recovery email delivery are tracked separately.

The revised Phase 06 password-first acceptance passed in sangam-dev without SMTP. Optional email delivery remains deferred.

Phase 08 trust administration is deployed and verified on sangam-dev only. Membership and committee records never create login accounts or confer permissions. Member receipts reference the existing ISS ledger. No Phase 09 work before explicit approval.

Phase 09 is deployed and verified in sangam-dev using synthetic fixtures. Public intake does not create login accounts. Programme assignments apply on every case and document access. Before any production pilot, the trust must approve programme-specific consent wording, retention periods, and staff responsibility for information requests and expired records.

Phase 10 reuses the existing ISS/PAP accounting system. Confirm chart labels, year boundaries, opening balances, evidence retention and budget exceptions before operational use. The development proof used only rolled-back synthetic accounting; no bank/payment integration or automatic consolidation grants.

Owner-approved architecture change: Papanasam is now an independent copy of Mandapam, linked alongside the original Ambai app from ISSS. See [hall applications](HALL_APPLICATIONS.md). Original Mandapam remains unchanged; no credentials/data copied. New Papanasam Supabase backend is still required. Existing ISSS PAP records remain preserved; no automatic cross-app consolidation.
