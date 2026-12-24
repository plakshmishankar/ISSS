import EmbeddedPostgres from "embedded-postgres";
import { rm } from "node:fs/promises";

import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Client } from "pg";
export async function withDatabase(
  run: (ctx: {
    clients: Client[];
    a: string;
    b: string;
    p: string;
  }) => Promise<void>,
) {
  const databaseDir = mkdtempSync(join(tmpdir(), "isss-test-"));
  const db = new EmbeddedPostgres({
    databaseDir,
    password: randomUUID(),
    authMethod: "scram-sha-256",
    port: 50000 + Math.floor(Math.random() * 10000),
    postgresFlags: ["-h", "127.0.0.1"],
    persistent: true,
    onLog: () => {},
  });
  await db.initialise();
  await db.start();
  const clients = Array.from({ length: 6 }, () => db.getPgClient());
  try {
    await Promise.all(clients.map((c) => c.connect()));
    const [owner, , checker] = clients;
    const a = randomUUID(),
      b = randomUUID(),
      p = randomUUID();
    await owner.query(`create role anon; create role authenticated; create role service_role; create schema auth; create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,owner_id text);
alter table storage.objects enable row level security;
grant usage on schema storage to authenticated; grant insert on storage.objects to authenticated;
grant select on storage.objects to authenticated;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now(),banned_until timestamptz,deleted_at timestamptz,raw_app_meta_data jsonb,encrypted_password text);
insert into auth.users(id,email) values ('${a}','a@example.test'),('${b}','b@example.test'),('${p}','p@example.test');
create function auth.uid() returns uuid language sql as $$ select current_setting('mock.uid')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('aal',current_setting('mock.aal')) $$;`);
    for (const file of [
      "202612230001_identity",
      "202612230002_finance",
      "202612230003_hall",
      "202612230004_cash",
      "202612230005_content",
      "202612240001_password_auth",
      "202612240002_events",
      "202612240003_event_promotions",
      "202612240004_trust",
      "202612240005_welfare",
      "202612240006_welfare_beneficiary",
      "202612240007_trust_finance",
      "202612240008_hall_transfer_guard",
      "202612240009_pap_opening_balances",
    ]) {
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
    await run({ clients, a, b, p });
  } finally {
    await Promise.allSettled(clients.map((c) => c.end()));

    await db.stop();
    // Only the fresh mkdtemp cluster for this test. Retry transient Windows file locks.
    await rm(databaseDir, { recursive: true, maxRetries: 10, retryDelay: 200 });
  }
}
