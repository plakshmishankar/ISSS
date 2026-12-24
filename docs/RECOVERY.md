# Backup, recovery and release operations

## Scope and safeguards

Never restore over **sangam-dev**, Ambai or production. Restore only to a newly created disposable local cluster/project with a separately verified identity. Backup reads do not authorise restores. No scheduler, paid service, production connection or remote write was enabled in Phase 11.

The actual rehearsal in [readiness tests](../src/readiness.test.ts) creates a native PostgreSQL 17 cluster in a fresh temporary directory, replays every migration, posts one synthetic independently approved ISS receipt, closes all clients and stops the server. It archives the cold cluster (including WAL), encrypts/decrypts it using Node's standard AES-256-GCM, restores into another new directory, starts recovery and compares ledger/audit/catalog evidence. Wrong-key and damaged-archive reads fail. It also recovers synthetic private/public file bytes and retests tenant denial, journal immutability and idempotent posting. Temporary clusters and fixtures are removed. No hosted database is restored.

This verifies **cold physical local recovery**, not a hosted Supabase logical import, GoTrue session recovery, Storage API ownership or an Edge runtime. Those remain explicit preproduction acceptance gates.

## Read-only development backup

[backup-supabase.mjs](../scripts/backup-supabase.mjs) pins the direct database host and project ID to sangam-dev. It uses `pg_dump` custom format with schema/data, inventories every public/private bucket with paginated recursive listing, saves object bytes, and includes migrations, Edge/Pages functions, application source, configuration examples and documentation. No raw environment files or key values are archived. The full database includes sensitive Auth/Storage metadata; treat it as highly confidential.

Prerequisites: PostgreSQL 17 `pg_dump`, Node dependencies, verified database credentials, Storage service credentials, trusted CA chain, sufficient local disk/RAM, an approved maintenance window, and a private encrypted disk for temporary plaintext dump staging. Tooling buffers each dump/object in memory; prove the largest expected backup fits available memory before operational adoption. This is not a streaming large-database solution.

Supply secrets through a vault-injected process environment, not command arguments or committed files:

| Variable | Value/source |
|---|---|
| `ISSS_BACKUP_PROJECT` | `seazofttgbqqbvtkcykr` |
| `PGHOST` | `db.seazofttgbqqbvtkcykr.supabase.co` (pooler/inherited links rejected) |
| `PGDATABASE`, `PGUSER`, `PGPASSWORD` | verified database and read-backup operator credentials; database is `postgres` |
| `ISSS_PG_DUMP` | optional fully qualified trusted PostgreSQL 17 binary |
| `ISSS_BACKUP_SERVICE_KEY` | server-only Storage inventory/download credential |
| `ISSS_BACKUP_KEY` | independent random 32-byte key, base64 encoded, held in a separate password manager/vault |
| `ISSS_BACKUP_DIR` | private local encrypted backup destination, outside the repository |
| `ISSS_BACKUP_WRITES_PAUSED` | `yes`, only after application write maintenance is active |

Run `node scripts/backup-supabase.mjs`. It requires certificate validation (`verify-full`), never prints provider errors/credentials, and writes individually authenticated encrypted files. Only a set with `manifest.enc` is complete. The manifest contains original paths, sizes, hashes, bucket settings and time. Database and Storage do not share a transaction: keep application writes paused throughout and verify counts before releasing maintenance. On failure retain evidence of failure, mark the set unusable, and inspect privileged diagnostics privately. Staging cleanup only touches the fresh script-owned temp directory. A process crash can leave staging; inspect and remove that exact task-owned directory under the operator procedure.

No live backup was attempted: this session has no configured backup destination/key, approved maintenance window or `pg_dump` installation. The local restore rehearsal is the executed evidence.

## Retention and scheduling specification

Proposed for owner approval: RPO 24 hours, RTO 4 hours; daily 02:00 Asia/Kolkata, 14 daily copies, 8 weekly copies, 12 monthly copies. These are targets, not measured promises or an enabled schedule. An operator must register the command using Windows Task Scheduler/cron on an always-on trusted host, run under a dedicated account, inject vault secrets, prevent overlapping runs, capture exit status and alert on failure/missing manifest. Back up again before an approved migration.

Keep one encrypted local copy and one separately controlled off-device copy; store the encryption key separately with two authorised recovery custodians. Verify encrypted hashes after copying; test recovery quarterly and after schema/major-version changes. Retention deletion requires an operator-reviewed inventory, must preserve at least one verified complete set and must respect legal holds. No automatic broad delete is implemented. Storage quotas, transfer cost and off-device availability must be approved; no paid infrastructure is assumed.

## Offline verification and disposable logical restoration

1. Verify the backup set and key custodians; copy it to a private encrypted recovery workstation. Supply `ISSS_BACKUP_KEY` only via the process environment.
2. Run `node scripts/unpack-backup.mjs <encrypted-set> <NEW-empty-path>`. It refuses an existing destination, verifies authentication/size/hash for every file and writes `verified-manifest.json` only after complete success. This command never contacts a database. Failed extraction is incomplete and must not be used. Protect and later remove plaintext files using the workstation retention procedure.
3. Create a **new disposable** PostgreSQL/Supabase environment. Record identity, version and loopback/project reference independently. Stop on any protected or unknown target. Do not copy a linked-project file. For a plain disposable PostgreSQL cluster, provision required roles/extensions and run PostgreSQL 17 `pg_restore --exit-on-error --single-transaction --no-owner --no-acl` using an explicit loopback-only connection. Never use `--clean` against an existing application database.
4. For Supabase, replay provider-managed infrastructure separately. Have the operator review Auth/Storage compatibility and restore application schemas and required data in dependency order; do not blindly replace provider-owned schemas. Reapply migration-controlled grants/RLS because the dump deliberately omits ownership/ACLs. Reconcile migration history against actual definitions, not only version strings. Re-run fresh replay and access tests.
5. Recreate each bucket with its original privacy, size and MIME settings. Restore public **and private** objects through the Storage API, preserving exact bucket/name/content type and reconciling owner metadata against the dump. A SQL dump of `storage.objects` alone does not back up file bytes. Compare manifest hashes and object counts; verify private anonymous/PAP denial and publication withdrawal.
6. Restore Auth users only via an operator-reviewed provider-compatible process. Reset sessions/rotate credentials as incident policy requires. Preserve user UUID relationships; do not bootstrap over existing administrators. Reconfirm signup disabled, approved redirects/password settings and MFA policy before any login UAT.
7. Restore Edge source/config from the set or reviewed release checkout; set server secrets from the vault. Deploy only to the independently verified disposable target. Check function versions, JWT/manual auth behaviour, anonymous denial and valid scoped operations. Recreate hosting variables, domains and Pages middleware from configuration inventory; never place service credentials in `VITE_*` variables.
8. Reconcile ISS/PAP counts, exact balances, journal/receipt series, audit history, booking occupancy, welfare links, transfer pairs and consolidated eliminations. Verify idempotent retries and closed-period/tenant denials. Record elapsed recovery time, bytes restored and operator/witness sign-off. Destroy only the explicitly identified disposable fixtures after sign-off.

## Deployment and rollback

[deploy-supabase-dev.ps1](../deploy-supabase-dev.ps1) is dry-run by default, pins sangam-dev, verifies hosted identity and migration history, requires an explicit expected pending list for apply, then runs checks before migration/function deployment. Supabase CLI v3 is required. Review CLI output/schema changes before upgrades; unknown output fails closed. Phase 11 did not execute deployment.

After separately approving development deployment, review `./deploy-supabase-dev.ps1`, then use `-Apply -ExpectedPending 202612240010` only if that is still the exact pending set. The script does not reset a database, repair history, push Git or deploy production. Commands completing do not certify function source equality; compare deployed versions/source and run hosted smoke tests. CI runs lint, typecheck, migration/secret checks, all synthetic database/restore tests, build and Playwright without production credentials. No automatic production CD is enabled.

For application rollback, retain the previous immutable compatible static build/config and redeploy it after approval. Keep the new database migration in place when backward compatible; use a reviewed forward fix for schema issues. Never automatically delete financial/audit records or rewind a live database. Data restore is incident work requiring a new verified target, reconciliation and separate cutover approval. The additive intake-limit migration is compatible with the previous frontend.

Before production, approve a distinct production project/domain, MFA and recovery, bootstrap/delegation owners, secret inventory, backup schedule/storage, legal retention, business policies and UAT. Production builds now fail if they would inherit sangam-dev through local environment files. Use `npm run build -- --mode test` for synthetic local build validation.
