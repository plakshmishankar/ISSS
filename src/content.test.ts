import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { withDatabase } from "./testDatabase";
it(
  "limits public pages and media to currently approved trust revisions",
  () =>
    withDatabase(async ({ clients, b, p }) => {
      const [owner, editor, reviewer, visitor, hall] = clients;
      await owner.query(
        "update isss.assignments set rights='{content.view,content.approve,content.publish}' where org='iss' and person=$1",
        [b],
      );
      await visitor.query(
        "reset role; set role anon; set mock.uid='00000000-0000-0000-0000-000000000000'",
      );
      await hall.query(`set mock.uid='${p}'`);
      const asset = randomUUID() + ".png";
      const upload = "insert into storage.objects values ('isss-content',$1)";
      await expect(hall.query(upload, [asset])).rejects.toThrow(/row-level/);
      await editor.query(upload, [asset]);
      const draft = {
        slug: "about",
        locale: "en",
        title: "Title",
        summary: "Description",
        blocks: [{ kind: "image", url: asset, text: "Alt" }],
      };
      const run = async (action: string, payload: object, c = editor) =>
        (
          await c.query("select public.isss_content($1,$2) id", [
            action,
            payload,
          ])
        ).rows[0].id;
      const read = async () =>
        (
          await visitor.query(
            "select public.isss_page('about','en') page,public.isss_media_allowed($1) media",
            [asset],
          )
        ).rows[0];
      const hidden = { page: null, media: false };
      await expect(run("save", draft, hall)).rejects.toThrow(/Denied/);
      await expect(
        visitor.query("select public.isss_revisions()"),
      ).rejects.toThrow(/permission denied/);
      for (const [kind, url] of [
        ["video", "https://evil.example/embed/abcdefghijk"],
        ["link", "javascript:alert(1)"],
        ["image", randomUUID() + ".png"],
      ]) {
        await expect(
          run("save", { ...draft, blocks: [{ kind, url, text: "test" }] }),
        ).rejects.toThrow(/Invalid block/);
      }
      const id = await run("save", draft);
      expect(await read()).toEqual(hidden);
      await run("review", { id });
      await expect(run("approve", { id })).rejects.toThrow(/Denied/);
      await expect(run("publish", { id })).rejects.toThrow(/Denied/);
      await run("approve", { id }, reviewer);
      expect(await read()).toEqual(hidden);
      await run("publish", { id }, reviewer);
      expect(await read()).toMatchObject({ page: draft, media: true });
      const scheduled = await run("save", { ...draft, title: "Next" });
      await run("review", { id: scheduled });
      await run("approve", { id: scheduled }, reviewer);
      await run("publish", { id: scheduled, starts: "2099-01-01" }, reviewer);
      expect((await read()).page.title).toBe("Title");
      await run("withdraw", { id: scheduled }, reviewer);
      await run("withdraw", { id }, reviewer);
      await run("archive", { id }, reviewer);
      expect(await read()).toEqual(hidden);
      const later = await run("save", draft);
      await run("review", { id: later });
      await run("approve", { id: later }, reviewer);
      await run("publish", { id: later }, reviewer);
      await owner.query(
        "update isss.revisions set starts=now()-interval '2 days',expires=now()-interval '1 day' where id=$1",
        [later],
      );
      expect(await read()).toEqual(hidden);
      await expect(
        editor.query("update isss.revisions set state='published'"),
      ).rejects.toThrow(/permission denied/);
    }),
  90000,
);
