# sangam-dev migration history

**Current status:** The four history entries below have been repaired, and Events and Event Promotions are deployed. Supabase CLI confirmed that all eight local versions match the remote ledger through [`202612240003_event_promotions.sql`](../supabase/migrations/202612240003_event_promotions.sql). No repair or deployment from the historical runbook is pending.

Read-only audit, 2026-12-24. Target: **sangam-dev** (`seazofttgbqqbvtkcykr`, PostgreSQL 17.12). The remote history contains only `202612230001` and `202612230002`. No history rows or database objects were changed by this audit.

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
