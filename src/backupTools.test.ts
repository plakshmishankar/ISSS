import { expect, test } from "vitest";
import { randomBytes, createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { seal } from "../scripts/backup-crypto.mjs";

test("offline backup recovery verifies real files and refuses existing destinations or tampering", async () => {
  const root = await mkdtemp(join(tmpdir(), "isss-tool-test-"));
  try {
    const source = join(root, "encrypted");
    await mkdir(source);
    const key = randomBytes(32);
    const bytes = Buffer.from("synthetic private storage bytes");
    const manifest = {
      format: 1,
      project: "seazofttgbqqbvtkcykr",
      files: [
        {
          name: "storage/private/file.txt",
          file: "000000.enc",
          bytes: bytes.length,
          sha256: createHash("sha256").update(bytes).digest("hex"),
        },
      ],
    };
    await writeFile(
      join(source, "manifest.enc"),
      seal(Buffer.from(JSON.stringify(manifest)), key),
    );
    await writeFile(join(source, "000000.enc"), seal(bytes, key));
    const run = (destination: string) =>
      spawnSync(
        process.execPath,
        ["scripts/unpack-backup.mjs", source, destination],
        {
          env: { ...process.env, ISSS_BACKUP_KEY: key.toString("base64") },
          timeout: 10000,
        },
      );
    const destination = join(root, "restored");
    expect(run(destination).status).toBe(0);
    expect(
      await readFile(join(destination, "storage/private/file.txt")),
    ).toEqual(bytes);
    expect(run(destination).status).not.toBe(0);
    await writeFile(join(source, "000000.enc"), randomBytes(50));
    const damaged = join(root, "damaged");
    expect(run(damaged).status).not.toBe(0);
    await expect(
      readFile(join(damaged, "verified-manifest.json")),
    ).rejects.toThrow();
  } finally {
    if (resolve(root).startsWith(resolve(tmpdir()) + sep + "isss-tool-test-"))
      await rm(root, { recursive: true, force: true });
  }
});
