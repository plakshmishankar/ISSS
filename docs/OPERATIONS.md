# Build, deployment and recovery

## Local development

Node 26; `npm ci`; `./start.ps1` serves ISSS at http://127.0.0.1:4173/. `./stop.ps1` stops its verified script-managed process. Public `/`; Auth `/admin`; scoped `/admin/:org/dashboard`. Use [environment examples](../.env.development.example) and ignored local overrides. Browser values must be public URL/publishable key only. Hall-link overrides are `VITE_AMBAI_URL` / `VITE_PAPANASAM_URL`; production requires HTTPS, development permits only loopback HTTP. Independent hall setup: [Papanasam README](../../Papanasam/README.md).

Checks (run only those relevant to a change):

```text
npm run lint
npm run typecheck
npm test -- --no-file-parallelism
npm run build -- --mode test
npm run e2e
node scripts/verify-migrations.mjs
node scripts/check-secrets.mjs
node --use-system-ca scripts/check-live-dev.mjs
```

Install Chromium with `npx playwright install chromium --only-shell` if needed. Native PostgreSQL/browser processes can be restricted by the sandbox; do not weaken security to make checks pass. Production builds require a distinct `ISSS_PRODUCTION_PROJECT_REF`, matching URL/public key and cannot fall back to sangam-dev. CI is configured, not proof it ran remotely.

## Authentication setup

Verified development target only: sangam-dev (`seazofttgbqqbvtkcykr`). Site URL, redirect allowlist and Edge secret `ISSS_ADMIN_URL` are exactly `http://127.0.0.1:4173/admin`. Preserve standard ConfirmationURL email templates. Expired/used invitations need a fresh link; confirmed users use password recovery. Optional email delivery is not the development acceptance gate.

Create staff through User access using name/email/temporary password (minimum 12 characters), explicit organisation checkboxes and delegable subsets. Deliver passwords privately; replacement is mandatory before scoped work. Managers may request recovery to the user's mailbox, not choose a replacement existing-user password. Do not bootstrap again: the permanent administrator and ISS/PAP assignments were already verified. Public signup was disabled at the last live check. Verify fresh service state before changes; never store secrets in docs.

## Migration and Edge deployment

Last recorded hosted ledger has fourteen versions through `202612240009`; historical manual entries were reconciled. Do not repeat repairs/replay applied migrations. Local `202612240010_event_intake_limit.sql` adds the serialised event-intake quota/index and is not deployed. Always verify identity/history/definitions against the approved target first; stop on unknown/remote-only migrations.

[deploy-supabase-dev.ps1](../deploy-supabase-dev.ps1) requires CLI v3 and explicit sangam-dev identity; default is history verification/dry-run. After separate deployment approval, review its output and use `-Apply -ExpectedPending 202612240010` only if that is still the exact reviewed pending set. It runs checks, migrations and four Edge deployments, not Git push or production CD. Compare deployed function versions/source and smoke-test both denied and authorised operations; command success alone is not acceptance.

[Function configuration](../supabase/config.toml): invite uses gateway JWT validation; manage-users validates callers through current-grant RPCs; content-media checks public/preview access; welfare-intake allows bounded public submission and separately authenticates staff. Server-only service credentials stay in Edge secrets. Never copy linked target metadata or environment files from another application.

## Encrypted development backup

[Backup script](../scripts/backup-supabase.mjs) pins sangam-dev/direct database host, dumps schema/data with PostgreSQL 17 pg_dump custom format and no ownership/ACLs, paginates all public/private Storage bytes, and saves source/migrations/functions/config examples. It excludes environment secrets. Auth/Storage metadata is sensitive. Use encrypted staging disk, adequate RAM/disk (dump/objects are buffered), trusted CA validation and approved write maintenance because database and Storage do not share a snapshot.

Vault-inject these process variables; never put credentials in command arguments/logs/docs:

| Variable | Required setting |
|---|---|
| ISSS_BACKUP_PROJECT | seazofttgbqqbvtkcykr |
| PGHOST | db.seazofttgbqqbvtkcykr.supabase.co |
| PGDATABASE / PGUSER / PGPASSWORD | postgres / verified backup operator / private credential |
| ISSS_PG_DUMP | Optional trusted PostgreSQL 17 executable path |
| ISSS_BACKUP_SERVICE_KEY | Server-only Storage inventory/download credential |
| ISSS_BACKUP_KEY | Independent random 32-byte key, base64; separate vault/custodians |
| ISSS_BACKUP_DIR | Private encrypted destination outside repository |
| ISSS_BACKUP_WRITES_PAUSED | yes, only while writes are actually paused |

Run `node scripts/backup-supabase.mjs`. Only a set with authenticated `manifest.enc` is complete; verify counts before releasing maintenance. Failure/crash sets are unusable; inspect exact task-owned staging paths before cleanup, never broad-delete temp directories. No live backup or scheduler has been enabled by this work.

Proposed, not approved/measured: daily 02:00 Asia/Kolkata, RPO 24h/RTO 4h; 14 daily/8 weekly/12 monthly copies. Owner must approve a trusted Task Scheduler/cron host, vault injection, overlap protection, failure/missing-backup alerts, legal holds and retention deletion. Keep encrypted local plus off-device copies, separate key recovery custodians and quarterly/major-change restore rehearsals. No paid storage assumed.

## Isolated recovery and rollback

**Never restore over sangam-dev, Ambai or production.** Only a new independently verified disposable target is allowed; backup access is not restore/cutover permission.

1. On a private encrypted workstation set the key from the vault. Run `node scripts/unpack-backup.mjs <encrypted-set> <NEW-path>`; it refuses existing destinations, authenticates/decrypts and verifies sizes/hashes. Only complete extraction has `verified-manifest.json`; it never contacts a database. Protect/remove plaintext under the approved retention policy.
2. Provision compatible roles/extensions in a new disposable PostgreSQL 17/Supabase target. For plain loopback PostgreSQL, review `pg_restore --exit-on-error --single-transaction --no-owner --no-acl`; no `--clean` against an existing application. For Supabase, review provider-owned Auth/Storage compatibility and dependency order rather than blindly replacing infrastructure schemas. Reapply migration-controlled grants/RLS and reconcile actual definitions/history.
3. Recreate original bucket privacy/MIME/size controls; restore exact object names/bytes/types/owners through Storage API and compare hashes/counts. SQL storage.objects rows alone do not back up bytes. Restore Auth users only through reviewed provider-compatible procedures preserving UUIDs; reset sessions/rotate keys as incident policy requires. Preserve administrators, signup lockdown, callbacks and MFA policy.
4. Recover Edge source/config and hosting variables/domains/middleware from the reviewed checkout/backup, inject secrets from vault, deploy only to verified disposable target. Retest anonymous denial, current grants, private media and valid scoped operations.
5. Reconcile ISS/PAP exact balances, journal/receipt series, audit, booking occupancy, welfare links, transfer pairs/consolidation and object manifests; test duplicate retry/closed-period/tenant denial. Record elapsed time, operator/witness sign-off and approved disposal of only those fixtures.

Historical rehearsal actually restored an encrypted synthetic native cold cluster including WAL into a new directory and recovered synthetic public/private file bytes; ledger/audit/catalog, idempotency and denials were checked. It did NOT certify hosted Supabase logical/Auth/Storage recovery. Latest full native regression is unresolved; see [progress](PROGRESS.md).

Application rollback uses the prior compatible immutable static build/config after approval; prefer reviewed forward schema fixes. Never delete immutable finance/audit history or rewind live data automatically. Real restoration/cutover needs incident approval and reconciliation that preserves post-checkpoint business operations. Release blockers are in the [plan](MASTER_PLAN.md#release-backlog).
