import { expect, test } from "vitest";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { mkdtemp, writeFile, readFile, mkdir, rm } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import EmbeddedPostgres from "embedded-postgres";
import { withDatabase } from "./testDatabase";
import { seal, open } from "../scripts/backup-crypto.mjs";

test("all private tables enforce RLS and elevated functions fix their search paths", async () => {
  await withDatabase(async ({ clients: [owner] }) => {
    expect(
      (
        await owner.query(
          `select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='isss' and relkind='r' and not relrowsecurity`,
        )
      ).rows,
    ).toEqual([]);
    expect(
      (
        await owner.query(
          `select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='isss' or (n.nspname='public' and proname like 'isss_%')) and prosecdef and not exists(select from unnest(proconfig) x where x like 'search_path=%')`,
        )
      ).rows,
    ).toEqual([]);
    expect(
      (
        await owner.query(
          `select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='isss' and c.relkind='r' and (has_table_privilege('anon',c.oid,'SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE'))`,
        )
      ).rows,
    ).toEqual([]);
    expect(
      (await owner.query("select id from storage.buckets where public")).rows,
    ).toEqual([]);
  });
}, 60000);

test("encrypted cold backup restores full isolated database, storage bytes and financial controls", async () => {
  const root = await mkdtemp(join(tmpdir(), "isss-restore-"));
  const run = promisify(execFile);
  const key = randomBytes(32);
  try {
    await withDatabase(async ({ clients, db, databaseDir, connection, a }) => {
      const [owner, maker, checker] = clients;
      const id = randomUUID();
      await maker.query(
        "select public.isss_submit('iss',$1,'FY','2026-05-01','cash','income','12.34','restore fixture',true)",
        [id],
      );
      await checker.query(
        "select public.isss_decide('iss',$1,true,'restore fixture')",
        [id],
      );
      await maker.query("select public.isss_post('iss',$1)", [id]);
      const ledger = (
        await maker.query("select * from public.isss_ledger('iss','FY')")
      ).rows;
      const counts = async (c: typeof owner) =>
        (
          await c.query(
            `select (select count(*) from isss.journals) journals,(select count(*) from isss.history) audit,(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='isss') objects`,
          )
        ).rows;
      const before = await counts(owner);
      const storage = join(root, "storage");
      await mkdir(storage);
      const fixtures = {
        "private-document.txt": "Synthetic private evidence",
        "public-image.txt": "Synthetic published media",
      };
      for (const [name, value] of Object.entries(fixtures))
        await writeFile(join(storage, name), value);
      await owner.query("checkpoint");
      await Promise.all(clients.map((c) => c.end()));
      await db.stop();
      const archive = join(root, "database.tar");
      await run("tar", [
        "-cf",
        archive,
        "--exclude=postmaster.pid",
        "--exclude=postmaster.opts",
        "-C",
        databaseDir,
        ".",
      ]);
      const bytes = await readFile(archive);
      const encrypted = seal(bytes, key);
      await writeFile(join(root, "database.enc"), encrypted);
      await rm(archive);
      expect(() => open(encrypted, randomBytes(32))).toThrow();
      const damaged = Buffer.from(encrypted);
      damaged[20] ^= 1;
      expect(() => open(damaged, key)).toThrow();
      const restored = open(await readFile(join(root, "database.enc")), key);
      expect(createHash("sha256").update(restored).digest("hex")).toBe(
        createHash("sha256").update(bytes).digest("hex"),
      );
      await writeFile(archive, restored);
      const destination = join(root, "restored");
      await mkdir(destination);
      await run("tar", ["-xf", archive, "-C", destination]);
      for (const [name, value] of Object.entries(fixtures)) {
        const encryptedObject = seal(await readFile(join(storage, name)), key);
        await writeFile(join(root, name + ".enc"), encryptedObject);
        await rm(join(storage, name));
        await writeFile(
          join(storage, name),
          open(await readFile(join(root, name + ".enc")), key),
        );
        expect(await readFile(join(storage, name), "utf8")).toBe(value);
      }
      const recovered = new EmbeddedPostgres({
        ...connection,
        databaseDir: destination,
        authMethod: "scram-sha-256",
        persistent: true,
        postgresFlags: ["-h", "127.0.0.1"],
        onLog: () => {},
      });
      await recovered.start();
      const c = recovered.getPgClient();
      try {
        await c.connect();
        expect(await counts(c)).toEqual(before);
        await c.query(
          `set role authenticated;set mock.uid='${a}';set mock.aal='aal2'`,
        );
        expect(
          (await c.query("select * from public.isss_ledger('iss','FY')")).rows,
        ).toEqual(ledger);
        await c.query("select public.isss_post('iss',$1)", [id]);
        expect(
          (await c.query("select * from public.isss_ledger('iss','FY')")).rows,
        ).toEqual(ledger);
        await expect(
          c.query("select * from public.isss_ledger('pap','FY')"),
        ).rejects.toThrow(/Denied/);
        await expect(c.query("delete from isss.journals")).rejects.toThrow(
          /permission denied/,
        );
        await c.query("set role anon");
        await expect(c.query("select public.isss_context()")).rejects.toThrow(
          /permission denied/,
        );
      } finally {
        await c.end();
        await recovered.stop();
      }
    });
  } finally {
    if (resolve(root).startsWith(resolve(tmpdir()) + sep + "isss-restore-"))
      await rm(root, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 200,
      });
  }
}, 120000);
