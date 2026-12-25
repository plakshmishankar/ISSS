# Progress and evidence

Keep this file short: current status and recent meaningful results, not transcripts. Update [context](PROJECT_CONTEXT.md) for next work. Historical detail is available in Git; superseded steps are not active instructions.

## Delivery baseline

Phases 00-05 were delivered with local tests; Phase 02's revised hosted Auth acceptance completed during Phase 06. Hosted development acceptance was recorded for Phases 06-10 using synthetic fixtures/rollback and audit-preserving cleanup. Phase 10 is owner-accepted. Last recorded remote migration baseline: fourteen through `202612240009`; Phase 11's fifteenth migration remains local.

Phase 11 added security/production guards, migration/secret checks, CI/deploy tooling, encrypted backups and offline extraction, lazy feature loading and an actual isolated synthetic native cold restore/storage-byte recovery. Historical full native result: 21/21, plus offline-backup test 1/1; browser suite then 24/24. This is not a fresh regression or production/hosted recovery/UAT pass.

## 2026-12-24 - independent hall apps

Owner authorised copying selected Mandapam source into sibling Papanasam, retaining workflows with English/Tamil branding, independent launcher port/state and no copied credentials/data/Git history/linked metadata. Original Mandapam HEAD `29e66dd` was clean before/after. Existing embedded ISSS PAP data/routes retained; no SSO or automatic cross-database consolidation.

- ISSS lint/typecheck and test-mode build passed; initial JS 461.43 kB, gzip 134.08 kB. Link-config tests: 8/8. Browser regression: 24/24, 3.1 minutes, synthetic endpoints.
- Latest full native Vitest run reported a trust-test failure after 37.5 seconds, then stalled without a complete report and was interrupted. Cause unresolved; NOT a pass.
- Papanasam launcher syntax, canonical migration-file consistency and English/Tamil source checks passed. Install first stalled; offline retry failed Windows EBUSY at node_modules/@supabase/phoenix/priv. Stopped after two attempts. Its lint/typecheck/tests/build/server startup were not executed; no hosted provisioning/migration/acceptance.

## Latest Ambai navigation fix

Footer still pointed to ISSS /ambai; now it receives the validated independent URL. Ambai footer/card/admin link navigate directly in the same tab; no Mandapam source/service/backend changes. Lint/typecheck passed; three focused browser cases passed in 53.5 seconds, including actual clicked navigation to an intercepted independent-app response. An old ambiguous test selector was corrected before the successful rerun. Local HEAD to localhost:5173 was unreachable: existing Mandapam launcher must be running; synthetic tests do not certify its availability.

## 2026-12-25 - documentation consolidation

Consolidated 14 documents into six essentials (about 71% fewer bytes). Original requirements retained unchanged; current decisions, release gaps, historical evidence versus latest failures and migration/permission/recovery safeguards preserved. Removed repeated build/session/phase reports; updated README/agent reading rules. Validation passed: 54 local Markdown links/anchors across eight files, no obsolete document references, unchanged requirements content/no Git diff, and git diff whitespace checks. Comparison accounts for Git LF versus checkout CRLF; no requirements rewrite. Documentation only; app/runtime tests not rerun.

## Next

Resolve new Papanasam installation lock and run its checks; configure only a new owner-approved backend/admin. Diagnose the existing native trust-test failure. Close [release backlog](MASTER_PLAN.md#release-backlog) before claiming production readiness. No production deployment, real payments, legacy data migration or Git push was authorised/performed in these changes.
