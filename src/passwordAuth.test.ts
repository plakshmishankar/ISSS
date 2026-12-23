import { expect, test } from "vitest";
import { withDatabase } from "./testDatabase";

test("optional MFA keeps temporary passwords and organisation grants scoped", async () => {
  await withDatabase(async ({ clients: [owner, caller, reviewer], b }) => {
    const can = async (org: string, right: string) =>
      (
        await caller.query("select public.isss_can($1,$2) as allowed", [
          org,
          right,
        ])
      ).rows[0].allowed;
    await caller.query("set mock.aal='aal1'");
    expect(await can("iss", "users.manage")).toBe(false);
    await owner.query("update isss.auth_policy set require_mfa=false");
    expect(await can("iss", "users.manage")).toBe(true);
    expect(await can("pap", "users.manage")).toBe(false);
    const fixture = "4ea1b9a2-8980-4bdb-97f0-de7a90e628b1";
    await owner.query(
      "insert into auth.users(id,email,raw_app_meta_data) values($1,'temporary@example.test',$2)",
      [fixture, { isss_temporary_password: true }],
    );
    const provision = (grants: object) =>
      caller.query(
        "select public.isss_provision($1,'temporary@example.test',$2)",
        [fixture, grants],
      );
    await expect(
      provision({ iss: ["content.edit"], pap: ["users.manage"] }),
    ).rejects.toThrow();
    expect(
      (
        await owner.query("select 1 from isss.assignments where person=$1", [
          fixture,
        ])
      ).rowCount,
    ).toBe(0);
    await provision({ iss: ["content.edit"] });
    await caller.query("select set_config('mock.uid',$1,false)", [fixture]);
    expect(await can("iss", "content.edit")).toBe(false);
    await owner.query(
      "update auth.users set encrypted_password='synthetic replacement' where id=$1",
      [fixture],
    );
    expect(await can("iss", "content.edit")).toBe(true);
    expect(await can("iss", "content.approve")).toBe(false);
    expect(await can("pap", "content.edit")).toBe(false);
    expect(
      (
        await owner.query("select 1 from isss.history where target=$1", [
          fixture,
        ])
      ).rowCount,
    ).toBe(2);
    expect(
      (
        await reviewer.query(
          "select public.isss_can('iss','finance.approve') as allowed",
        )
      ).rows[0].allowed,
    ).toBe(true);
    expect(b).not.toBe(fixture);
  });
}, 60000);
