import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
it("enforces live assignment, delegation, MFA and audit boundaries in PostgreSQL", async () => {
  const db = new PGlite();
  try {
    const sql = async (q: string) => (await db.query(q)).rows;
    const deny = async (q: string) => expect(sql(q)).rejects.toThrow();
    const a = "00000000-0000-4000-8000-000000000001",
      b = "00000000-0000-4000-8000-000000000002",
      c = "00000000-0000-4000-8000-000000000003";
    await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now(),banned_until timestamptz,deleted_at timestamptz);
insert into auth.users(id,email) values ('${a}','a@example.test'),('${b}','b@example.test'),('${c}','c@example.test');
create function auth.uid() returns uuid language sql as $$ select current_setting('mock.uid')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('aal',current_setting('mock.aal')) $$;`);
    await db.exec(
      readFileSync(
        "supabase/migrations/202612230001_identity.sql",
        "utf8",
      ).replace(/^\uFEFF/, ""),
    );
    await db.exec(`select isss.bootstrap('iss','${a}'); set role anon;`);
    await deny("select public.isss_context()");
    await db.exec(
      `set role authenticated; set mock.uid='${a}';set mock.aal='aal1'`,
    );
    const attach = (org: string, user: string) =>
      "select public.isss_attach('" + org + "','" + user + "@example.test')";
    await deny(attach("iss", "b"));
    await sql("set mock.aal='aal2'");
    await deny(attach("pap", "b"));
    await deny(attach("amb", "b"));
    await sql(attach("iss", "b"));
    await sql(attach("iss", "c"));
    const change = (
      id: string,
      v: number,
      r: string,
      d = "",
      state = "active",
    ) =>
      `select public.isss_change('iss','${id}',${v},'${state}','{${r}}','{${d}}','test')`;
    await deny(change(a, 1, ""));
    await deny(change(b, 1, "bookings.view"));
    await sql(change(b, 1, "members.view,users.manage", "members.view"));
    await deny(change(b, 1, ""));
    await sql(`set mock.uid='${b}'`);
    await deny(change(c, 1, "users.manage"));
    await deny(change(a, 1, ""));
    await sql(change(c, 1, "members.view"));
    await deny("delete from isss.history");
    await deny("update isss.assignments set status='active'");
    await sql(`set mock.uid='${c}'`);
    const can = () => sql("select public.isss_can('iss','members.view') as ok");
    expect(await can()).toEqual([{ ok: true }]);
    expect(await sql("select public.isss_context() as result")).toMatchObject([
      { result: [{ org: "iss", people: null, history: null }] },
    ]);
    const operator = async (q: string) =>
      db.exec("reset role;" + q + ";set role authenticated");
    await operator(
      "update isss.accounts set active=false where id='" + c + "'",
    );
    expect(await can()).toEqual([{ ok: false }]);
    await operator("update isss.accounts set active=true where id='" + c + "'");
    await db.exec(
      `set mock.uid='${a}';${change(c, 2, "members.view", "", "suspended")};set mock.uid='${c}'`,
    );
    expect(await can()).toEqual([{ ok: false }]);
    await db.exec(
      `set mock.uid='${a}';${change(c, 3, "")};set mock.uid='${c}'`,
    );
    expect(await can()).toEqual([{ ok: false }]);
    await sql("reset role");
    expect(await sql("select count(*)::int as n from isss.history")).toEqual([
      { n: 7 },
    ]);
  } finally {
    await db.close();
  }
}, 60000);
