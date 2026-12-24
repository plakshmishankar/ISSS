import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname, sep } from "node:path";
import { createHash } from "node:crypto";
import { Buffer } from "node:buffer";
import process from "node:process";
import { open } from "./backup-crypto.mjs";

// Offline only. Creates a NEW directory; never connects to or restores a database.
const [source, destination] = process.argv.slice(2);
if (!source || !destination)
  throw new Error(
    "Usage: node scripts/unpack-backup.mjs encrypted-set NEW-directory",
  );
const key = Buffer.from(process.env.ISSS_BACKUP_KEY ?? "", "base64");
const manifest = JSON.parse(
  open(await readFile(resolve(source, "manifest.enc")), key).toString(),
);
if (
  manifest.format !== 1 ||
  manifest.project !== "seazofttgbqqbvtkcykr" ||
  !Array.isArray(manifest.files)
)
  throw new Error("Unexpected backup manifest");
const root = resolve(destination);
// Existing targets, including protected environments, cannot be overwritten.
await mkdir(root, { mode: 0o700 });
for (const item of manifest.files) {
  if (
    !/^\d{6}\.enc$/.test(item.file) ||
    typeof item.name !== "string" ||
    item.name.includes("\\") ||
    item.name
      .split("/")
      .some(
        (part) => !part || part === ".." || part === "." || part.includes(":"),
      )
  )
    throw new Error("Invalid manifest path");
  const output = resolve(root, item.name);
  if (!output.startsWith(root + sep)) throw new Error("Unsafe output path");
  const bytes = open(await readFile(resolve(source, item.file)), key);
  if (
    bytes.length !== item.bytes ||
    createHash("sha256").update(bytes).digest("hex") !== item.sha256
  )
    throw new Error("Backup checksum mismatch");
  await mkdir(dirname(output), { recursive: true, mode: 0o700 });
  await writeFile(output, bytes, { flag: "wx", mode: 0o600 });
}
await writeFile(
  resolve(root, "verified-manifest.json"),
  JSON.stringify(manifest, null, 2),
  { flag: "wx", mode: 0o600 },
);
process.stdout.write(
  `Verified and unpacked ${manifest.files.length} files. No database or remote environment was modified.\n`,
);
