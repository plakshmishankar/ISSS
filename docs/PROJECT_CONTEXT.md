# Project context

Read this and [progress](PROGRESS.md) when resuming. Read only the relevant [plan](MASTER_PLAN.md) section next; consult [architecture](ARCHITECTURE.md), [operations](OPERATIONS.md) or [original requirements](REQUIREMENTS.md) only as needed. Do not load all documentation for a routine fix.

## Product and boundaries

- ISSS is the bilingual trust portal: CMS/events/promotions, membership/governance, welfare, explicit user permissions and finance. React/Vite/TypeScript, Supabase PostgreSQL/Auth/Storage, Vitest/Playwright; no paid infrastructure assumed.
- ISS and the retained embedded PAP workspace have independent grants, records, ledgers and sequences. AMB is external-link-only inside ISSS; no local Ambai booking writer or ledger.
- Owner explicitly authorised copying Mandapam source into sibling Papanasam, rebranded but functionally equivalent. Original Mandapam remains read-only. No original credentials, environment files, linked metadata or business data may be copied.
- Separate Papanasam needs its own Supabase project/accounts; never connect it to Ambai or sangam-dev. Existing embedded ISSS PAP data/routes were preserved. There is no SSO or automatic independent-app consolidation.

## Verified targets and local URLs

| App | Location | Local URL / backend |
|---|---|---|
| ISSS | This checkout | http://127.0.0.1:4173/; development sangam-dev, ref `seazofttgbqqbvtkcykr` |
| Ambai | [Mandapam](../../Mandapam/) | http://localhost:5173/; original configuration untouched |
| Papanasam | [Papanasam](../../Papanasam/) | http://localhost:5174/; separate backend not yet configured |

ISSS Ambai cards/footer/admin button navigate directly to Mandapam in the same tab. Papanasam links open its independent app. `VITE_AMBAI_URL` and `VITE_PAPANASAM_URL` override development loopback defaults; production requires explicit HTTPS destinations. No tokens are appended. Last Ambai endpoint check was unreachable; start its existing launcher before use.

## Current handoff

- Phase 10 accepted; Phase 11 local assurance delivered but production release gate remains open. Phase 12 is proposal-only, not migration/cutover approval. Latest authorised change is independent hall apps/direct Ambai navigation.
- Papanasam source is copied; install stalled, then offline retry failed Windows `EBUSY` on `node_modules/@supabase/phoenix/priv`. Further retries stopped. New-app lint/typecheck/tests/build/startup remain unverified. Next: resolve its dependency lock, validate locally, then configure a new owner-approved backend/admin; see [Papanasam setup](../../Papanasam/README.md).
- Latest ISSS full native regression reported a trust-test failure and stalled; cause unresolved. Earlier successful restore/regression evidence is historical, not a current full pass. Latest affected-link checks passed; see [progress](PROGRESS.md).
- Last recorded hosted ledger: fourteen migrations through `202612240009`. Local `202612240010_event_intake_limit.sql` is not deployed. Verify actual remote state before any operation; do not replay/repair migrations blindly.
- No production deployment, real payment or legacy migration was performed in this work.

## Decisions still required

Approve official branding/Tamil copy/photos/contacts, hall rates/time/refund rules, finance year/currency/openings/account mappings/approval policies, welfare consent/retention/responsibilities, production domains/project/MFA/recovery, key-revocation evidence, backup destination/schedule/RPO/RTO and owner UAT. Copied Mandapam defaults are not confirmed Papanasam policy. Follow the [release backlog](MASTER_PLAN.md#release-backlog); do not infer acceptance from implementation.
