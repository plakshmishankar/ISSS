import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { Buffer } from "node:buffer";
import {
  readFile,
  writeFile,
  mkdir,
  mkdtemp,
  rm,
  readdir,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import process from "node:process";
import { seal } from "./backup-crypto.mjs";

// Read-only development backup. No restore path and no inherited linked target.
const ref = "seazofttgbqqbvtkcykr";
const env = process.env;
if (
  env.ISSS_BACKUP_PROJECT !== ref ||
  env.PGHOST !== `db.${ref}.supabase.co` ||
  env.PGDATABASE !== "postgres"
)
  throw new Error(
    "Backup target must be explicit sangam-dev direct database host",
  );
const key = Buffer.from(env.ISSS_BACKUP_KEY ?? "", "base64");
if (
  key.length !== 32 ||
  !env.PGPASSWORD ||
  !env.ISSS_BACKUP_SERVICE_KEY ||
  !env.ISSS_BACKUP_DIR
)
  throw new Error("Backup credentials, key and destination are required");
// Maintenance window is required because DB and Storage cannot share a snapshot.
if (env.ISSS_BACKUP_WRITES_PAUSED !== "yes")
  throw new Error(
    "Pause application writes and confirm ISSS_BACKUP_WRITES_PAUSED=yes",
  );
const root = resolve(import.meta.dirname, "..");
const output = join(
  resolve(env.ISSS_BACKUP_DIR),
  `sangam-dev-${new Date().toISOString().replaceAll(":", "-")}`,
);
await mkdir(output, { recursive: true, mode: 0o700 });
const staging = await mkdtemp(join(tmpdir(), "isss-backup-"));
const manifest = {
  format: 1,
  project: ref,
  created: new Date().toISOString(),
  files: [],
  buckets: [],
};
async function save(name, bytes) {
  const id = String(manifest.files.length).padStart(6, "0") + ".enc";
  await writeFile(join(output, id), seal(bytes, key), {
    flag: "wx",
    mode: 0o600,
  });
  manifest.files.push({
    name,
    file: id,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}
try {
  // Password stays in the child environment, not argv, logs, or the manifest.
  await promisify(execFile)(
    env.ISSS_PG_DUMP ?? "pg_dump",
    [
      "--format=custom",
      "--no-owner",
      "--no-acl",
      "--file",
      join(staging, "database.dump"),
    ],
    { env: { ...env, PGSSLMODE: "verify-full" }, timeout: 1800000 },
  );
  await save("database.dump", await readFile(join(staging, "database.dump")));
  const client = createClient(
    `https://${ref}.supabase.co`,
    env.ISSS_BACKUP_SERVICE_KEY,
    { auth: { persistSession: false } },
  );
  const { data: buckets, error } = await client.storage.listBuckets();
  if (error) throw new Error("Bucket inventory failed");
  manifest.buckets = buckets;
  async function walk(bucket, prefix = "") {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await client.storage
        .from(bucket)
        .list(prefix, {
          limit: 100,
          offset,
          sortBy: { column: "name", order: "asc" },
        });
      if (error || !data) throw new Error("Object inventory failed");
      for (const object of data) {
        const path = prefix ? `${prefix}/${object.name}` : object.name;
        if (!object.id) {
          await walk(bucket, path);
          continue;
        }
        const { data: blob, error } = await client.storage
          .from(bucket)
          .download(path);
        if (error || !blob) throw new Error("Object download failed");
        await save(
          `storage/${bucket}/${path}`,
          Buffer.from(await blob.arrayBuffer()),
        );
      }
      if (data.length < 100) break;
    }
  }
  for (const bucket of buckets) await walk(bucket.id);
  async function source(dir) {
    for (const entry of await readdir(join(root, dir), {
      withFileTypes: true,
    })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) await source(path);
      else if (entry.isFile())
        await save(`source/${path}`, await readFile(join(root, path)));
    }
  }
  for (const dir of [
    "supabase/migrations",
    "supabase/functions",
    "functions",
    "docs",
    "src",
    "public",
    "scripts",
    ".github",
  ])
    await source(dir);
  for (const file of [
    "supabase/config.toml",
    "package.json",
    "package-lock.json",
    ".env.development.example",
    ".env.production.example",
    "vite.config.ts",
    "tsconfig.json",
    "eslint.config.js",
    "index.html",
    "deploy-supabase-dev.ps1",
  ])
    await save(`source/${file}`, await readFile(join(root, file)));
  // A set without this authenticated manifest is incomplete and must not be used.
  await writeFile(
    join(output, "manifest.enc"),
    seal(Buffer.from(JSON.stringify(manifest)), key),
    { flag: "wx", mode: 0o600 },
  );
  process.stdout.write(
    `Completed encrypted development backup: ${manifest.files.length} files\n`,
  );
} catch {
  // Never emit provider errors, connection strings or request bodies.
  process.stderr.write(
    "Backup incomplete; do not use this set. Check access and tooling without logging secrets.\n",
  );
  process.exitCode = 1;
} finally {
  // Only the fresh task-owned staging directory; no caller-supplied deletion target.
  if (staging.startsWith(join(tmpdir(), "isss-backup-")))
    await rm(staging, { recursive: true, force: true });
}
