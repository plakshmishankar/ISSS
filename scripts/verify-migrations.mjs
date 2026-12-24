import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import process from "node:process";
import { URL } from "node:url";
const dir = new URL("../supabase/migrations/", import.meta.url);
const files = readdirSync(dir)
  .filter((name) => name.endsWith(".sql"))
  .sort();
const versions = new Set();
for (const name of files) {
  if (!/^\d{12}_[a-z0-9_]+\.sql$/.test(name) || versions.has(name.slice(0, 12)))
    throw new Error("Invalid or duplicate migration: " + name);
  versions.add(name.slice(0, 12));
  const sql = readFileSync(new URL(name, dir), "utf8")
    .replace(/^\uFEFF/, "")
    .trim();
  if (!/^begin;/i.test(sql) || !/commit;$/i.test(sql))
    throw new Error("Migration must be transactional: " + name);
  process.stdout.write(
    `${name} ${createHash("sha256").update(sql).digest("hex")}\n`,
  );
}
if (!files.length) throw new Error("No migrations found");
