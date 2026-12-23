import { it, expect } from "vitest";
import EmbeddedPostgres from "embedded-postgres";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

it("isolates and serialises finance writes across independent PostgreSQL sessions", async () => {
  const db = new EmbeddedPostgres({
    databaseDir: mkdtempSync(join(tmpdir(), "isss-finance-")),
    password: randomUUID(),
    authMethod: "scram-sha-256",
    port: 50000 + Math.floor(Math.random() * 10000),
    postgresFlags: ["-h", "127.0.0.1"],
    persistent: false,
    onLog: () => {},
  });
  await db.initialise();
  await db.start();
  const clients = Array.from({ length: 6 }, () => db.getPgClient());
  try {
    await Promise.all(clients.map((c) => c.connect()));
    const [owner, maker, checker, ...workers] = clients;
    const a = randomUUID(),
      b = randomUUID(),
      p = randomUUID();
    await owner.query(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now(),banned_until timestamptz,deleted_at timestamptz);
insert into auth.users(id,email) values ('${a}','a@example.test'),('${b}','b@example.test'),('${p}','p@example.test');
create function auth.uid() returns uuid language sql as $$ select current_setting('mock.uid')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('aal',current_setting('mock.aal')) $$;`);
    for (const file of ["202612230001_identity", "202612230002_finance"]) {
      await owner.query(
        readFileSync("supabase/migrations/" + file + ".sql", "utf8").replace(
          /^\uFEFF/,
          "",
        ),
      );
    }
    await owner.query(`select isss.bootstrap('iss','${a}');select isss.bootstrap('pap','${p}');
insert into isss.accounts values('${b}',true);
insert into isss.assignments(org,person,status,rights) select code,'${b}','active','{finance.approve,finance.reject}' from isss.organisations;
insert into isss.ledger_accounts(org,code) select o.code,x from isss.organisations o,unnest('{cash,income}'::text[]) x;
insert into isss.ledger_accounts(org,code) values('pap','private');
insert into isss.fiscal_periods(org,period,starts,ends) select code,'FY','2026-01-01','2026-12-31' from isss.organisations;`);
    for (const c of clients.slice(1))
      await c.query(
        `set role authenticated;set mock.uid='${c === checker ? b : a}';set mock.aal='aal2'`,
      );
    const submit = (
      id: string,
      amount = "12.34",
      scope = "iss",
      credit = "income",
    ) =>
      maker.query(
        "select public.isss_submit($1,$2,'FY','2026-05-01','cash',$3,$4,'test',true)",
        [scope, id, credit, amount],
      );
    const decide = (id: string, scope = "iss", approve = true) =>
      checker.query("select public.isss_decide($1,$2,$3,'checked')", [
        scope,
        id,
        approve,
      ]);
    const post = async (id: string, c = maker, scope = "iss") =>
      (await c.query("select public.isss_post($1,$2) as j", [scope, id]))
        .rows[0].j;
    const id = randomUUID();
    await expect(submit(id, "1", "pap")).rejects.toThrow(/Denied/);
    await expect(submit(id, "1", "iss", "private")).rejects.toThrow(
      /foreign key/,
    );
    await expect(submit(id, "1.001")).rejects.toThrow(/precision/);
    await submit(id);
    await submit(id);
    await expect(submit(id, "12.35")).rejects.toThrow(/reused/);
    await expect(post(id)).rejects.toThrow(/Approval/);
    await expect(
      maker.query("select public.isss_decide('iss',$1,true,'self')", [id]),
    ).rejects.toThrow(/check constraint/);
    await decide(id);
    await expect(post(id, checker)).rejects.toThrow(/Denied/);
    const results = await Promise.all(workers.map((c) => post(id, c)));
    expect(results).toEqual(
      Array(3).fill({ ...results[0], journal_no: 1, receipt_no: 1 }),
    );
    const ids = Array.from({ length: 12 }, () => randomUUID());
    for (const key of ids) {
      await submit(key);
      await decide(key);
    }
    const posted = [];
    for (let i = 0; i < ids.length; i += workers.length) {
      posted.push(
        ...(await Promise.all(
          workers.map((worker, n) => post(ids[i + n], worker)),
        )),
      );
    }
    const ledger = "select * from public.isss_ledger('iss','FY')";
    expect((await maker.query(ledger)).rows).toHaveLength(13);
    await expect(checker.query(ledger)).rejects.toThrow(/Denied/);
    await owner.query(
      "update isss.assignments set status='suspended' where org='iss' and person=$1",
      [a],
    );
    await expect(post(id)).rejects.toThrow(/Denied/);
    await expect(maker.query(ledger)).rejects.toThrow(/Denied/);
    await owner.query(
      "update isss.assignments set status='active' where org='iss' and person=$1",
      [a],
    );
    for (const field of ["journal_no", "receipt_no"])
      expect(posted.map((j) => j[field]).sort((a, b) => a - b)).toEqual(
        ids.map((_, i) => i + 2),
      );
    const rejected = randomUUID();
    await submit(rejected);
    await decide(rejected, "iss", false);
    await expect(post(rejected)).rejects.toThrow(/Approval/);
    await expect(decide(rejected)).rejects.toThrow(/unique/);
    await expect(
      maker.query("select * from isss.journal_lines"),
    ).rejects.toThrow(/permission denied/);
    await expect(maker.query("delete from isss.journals")).rejects.toThrow(
      /permission denied/,
    );
    for (const table of ["requests", "journals", "decisions", "finance_audit"])
      await expect(owner.query("delete from isss." + table)).rejects.toThrow(
        /Append only/,
      );
    await owner.query(
      "update isss.fiscal_periods set closed=true where org='iss'",
    );
    await expect(submit(randomUUID())).rejects.toThrow(/closed/);
    await owner.query(
      "update isss.fiscal_periods set closed=false where org='iss'",
    );
    const reverse = (token: string, amount: string) =>
      maker.query(
        "select public.isss_submit('iss',$1,'FY','2026-06-01','income','cash',$2,'correct',false,$3)",
        [token, amount, id],
      );
    await expect(reverse(randomUUID(), "1")).rejects.toThrow(/reversal/);
    for (const n of [1, 2]) {
      const token = randomUUID();
      await reverse(token, "12.34");
      await decide(token);
      if (n === 1)
        expect(await post(token)).toMatchObject({
          journal_no: 14,
          receipt_no: null,
          reverses: id,
        });
      else await expect(post(token)).rejects.toThrow(/unique/);
    }
    expect(
      (
        await owner.query(
          "select last_number::int n from isss.counters where org='iss' and series='journal'",
        )
      ).rows,
    ).toEqual([{ n: 14 }]);
    await maker.query(`set mock.uid='${p}'`);
    await expect(maker.query(ledger)).rejects.toThrow(/Denied/);
    await submit(id, "3", "pap");
    await decide(id, "pap");
    await expect(post(id, workers[0], "pap")).rejects.toThrow(/Denied/);
    expect(await post(id, maker, "pap")).toMatchObject({
      journal_no: 1,
      receipt_no: 1,
    });
    expect(
      (
        await owner.query(
          "select org,request_id from isss.journal_lines group by org,request_id having sum(amount)<>0 or count(*)<>2",
        )
      ).rows,
    ).toEqual([]);
    expect(
      (
        await owner.query(
          "select count(*)::int n from isss.finance_audit where event='posted'",
        )
      ).rows,
    ).toEqual([{ n: 15 }]);
  } finally {
    await Promise.allSettled(clients.map((c) => c.end()));
    await db.stop();
  }
}, 90000);
