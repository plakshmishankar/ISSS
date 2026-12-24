# sangam-dev migration history

**Current status:** The four historical entries were repaired. All fourteen local versions match the remote ledger through [`202612240009_pap_opening_balances.sql`](../supabase/migrations/202612240009_pap_opening_balances.sql). No repair or deployment is pending.

Historical read-only audit, 2026-12-24. Target: **sangam-dev** (`seazofttgbqqbvtkcykr`, PostgreSQL 17.12). At the time of this audit, the remote history contained only `202612230001` and `202612230002`. The table below describes the pre-repair state.

| Version | Actual state | Evidence and action |
|---|---|---|
| [202612230003 — Hall](../supabase/migrations/202612230003_hall.sql) | Fully applied outside recorded history | 109 matching catalog entries: six tables, identity sequence, constraints (including room overlap exclusion), indexes, immutable hall audit trigger, RLS, and both hall RPC definitions and grants. No seed data expected. Repair as applied; do not replay. |
| [202612230004 — Cash](../supabase/migrations/202612230004_cash.sql) | Fully applied outside recorded history | 46 matches: cash items/matches, RLS and grants, immutable and journal validation triggers, private helpers, moved private submit implementation, public submit wrapper and cash RPC definitions/grants. No seed data expected. Repair as applied; do not replay. |
| [202612230005 — Content](../supabase/migrations/202612230005_content.sql) | Fully applied outside recorded history | 55 matches: revisions, audit, constraints and index, immutable trigger, live projection, CMS RPC definitions/grants, and authenticated Storage INSERT policy. Storage RLS is on; no additional Storage object policies were found. Bucket row matches: `isss-content`, private, 5,242,880 bytes, PNG/JPEG/PDF. Repair as applied; do not replay. |
| [202612240001 — Password auth](../supabase/migrations/202612240001_password_auth.sql) | Fully applied outside recorded history | 13 matches: policy table, RLS, default, login policy, updated capability function, provisioning RPC, Auth password-change trigger and helper, and client grants. Singleton row exists. Its value is intentionally `require_mfa=false` in development; schema default remains `true`. Repair as applied; do not replay or reset the setting. |
| [202612240002 — Events](../supabase/migrations/202612240002_events.sql) | Genuinely pending | All 57 comparable catalog entries absent, including three event tables, constraints/indexes, audit trigger, RLS and four event RPCs. No seed data expected. Apply normally so the CLI records it; do not repair as applied. |

No partially applied migration was found. To compare effects, the local migration chain was replayed in disposable PostgreSQL (PGlite), then its per-version catalog changes were compared with the hosted catalogs. Checks covered relation/view settings, sequences, column types/defaults/generated expressions/nullability, constraints, indexes, triggers, policies, complete function definitions and effective client grants. PostgreSQL 18 catalog entries for named NOT NULL constraints were excluded from the count because PostgreSQL 17 represents them via the column nullability flag, which matched. The hosted ISSS functions were owned by `postgres`. Required bucket and auth-policy rows and recorded migration versions were checked separately.

## Historical repair and deployment, development only

Run in PowerShell with authenticated Supabase CLI **3.8.0**. Verify the initial list still matches the audited history. Stop on any nonzero exit or if the dry run lists anything other than `202612240002_events.sql`.

```powershell
Set-Location 'C:\z_SHANKAR\Projects\ISSS'
$ref = 'seazofttgbqqbvtkcykr'
$linked = Get-Content .\supabase\.temp\linked-project.json -Raw | ConvertFrom-Json
if ($linked.ref -ne $ref -or $linked.name -ne 'sangam-dev') { throw 'Wrong Supabase target' }

supabase migration list --remote=$ref
# Continue only if remote contains exactly 202612230001 and 202612230002.
supabase migration repair 202612230003 202612230004 202612230005 202612240001 --status applied --remote=$ref
supabase db push --remote=$ref --skip-vault --dry-run
# Continue only if 202612240002_events.sql is the sole pending migration.
supabase db push --remote=$ref --skip-vault
supabase migration list --remote=$ref
```

The final list should show all seven versions in both columns. This pushes database migrations only, not Edge Functions or the web app. Never use reset, replay the manually applied files, or run these commands against Ambai or production.

The follow-up migration adds event revision branding and completed galleries, reuses the private media endpoint with event-specific visibility, and adds a scoped image upload policy. It was applied with the CLI (not history repair):

```powershell
supabase db push --remote=seazofttgbqqbvtkcykr --skip-vault --dry-run
supabase db push --remote=seazofttgbqqbvtkcykr --skip-vault
supabase migration list --remote=seazofttgbqqbvtkcykr
```

The dry run listed only the follow-up migration. The final ledger contained all eight versions; hosted acceptance confirmed the deployed events and media functionality.

## Phase 08 development migration

The CLI dry run listed only [202612240004_trust.sql](../supabase/migrations/202612240004_trust.sql), then applied it to sangam-dev and recorded all nine local and remote versions. No Edge Function deployment is required; the library uses authenticated Supabase Storage with RLS. Operator granted only the existing development owner the approved Phase 08 capability set in a separately audited ISS update.

For the approved development target only, from this checkout:

```powershell
$ref = 'seazofttgbqqbvtkcykr'
supabase migration list --remote=$ref
supabase db push --remote=$ref --skip-vault --dry-run
# Stop unless 202612240004_trust.sql is the only migration listed (or already applied).
supabase db push --remote=$ref --skip-vault
supabase migration list --remote=$ref
```

This migration has already been applied to sangam-dev. Do not repair or replay it.

## Phase 09 — Welfare and education (deployed)

The [welfare migration](../supabase/migrations/202612240005_welfare.sql), [beneficiary history migration](../supabase/migrations/202612240006_welfare_beneficiary.sql), and [welfare-intake Edge Function](../supabase/functions/welfare-intake/index.ts) are deployed solely to sangam-dev. CLI dry runs showed the expected single migration each time; the final list aligns all eleven versions. No migration repair and no additional secrets were needed. Public requests bypass the gateway JWT setting by design; the endpoint rate limits, validates uploads, calls a service-only RPC, and separately authenticates manual staff requests.

Exact PowerShell commands for the approved development target (already executed; verify the target and expected pending files first):

```powershell
$ref = 'seazofttgbqqbvtkcykr'
supabase migration list --remote=$ref
supabase db push --remote=$ref --skip-vault --dry-run
supabase db push --remote=$ref --skip-vault
supabase functions deploy welfare-intake --remote=$ref --use-api --no-verify-jwt
supabase migration list --remote=$ref
```

## Phase 10 — Trust finance (deployed)

[202612240007_trust_finance.sql](../supabase/migrations/202612240007_trust_finance.sql) was already recorded on resumption. [202612240008_hall_transfer_guard.sql](../supabase/migrations/202612240008_hall_transfer_guard.sql) integrates the paired transfer marker with the hall guard and fixes budget approval identifier resolution. [202612240009_pap_opening_balances.sql](../supabase/migrations/202612240009_pap_opening_balances.sql) adds controlled PAP opening entries, compensating corrections and budget variance. Both follow-ups were applied only to sangam-dev. No repair, Edge Function deployment or new secret is required.

For approved development migration operations, from the ISSS checkout:

```powershell
$ref = 'seazofttgbqqbvtkcykr'
supabase migration list --remote=$ref
supabase db push --remote=$ref --skip-vault --dry-run
# Stop unless the dry run lists only the reviewed Phase 10 migration(s).
supabase db push --remote=$ref --skip-vault
supabase migration list --remote=$ref
```

All Phase 10 migrations are already recorded; do not replay them. No production deployment was performed.

## Phase 11 - local follow-up, not deployed

[202612240010_event_intake_limit.sql](../supabase/migrations/202612240010_event_intake_limit.sql) adds a serialised anonymous event-intake quota/index. Fresh native replay and behavioural quota tests passed. The earlier fourteen-version status is the last recorded hosted verification, not a Phase 11 remote-ledger check. The new fifteenth migration has not been deployed. Use the reviewed [development script](../deploy-supabase-dev.ps1) after deployment approval; default mode only verifies/dry-runs. Never repair an unapplied migration as applied.
