import { expect, test } from "vitest";
import { withDatabase } from "./testDatabase";

test("event revisions publish without exposing budgets or creating bookings", async () => {
  await withDatabase(
    async ({ clients: [owner, editor, , visitor, hall], a, p }) => {
      await visitor.query(
        "set role anon; set mock.uid='00000000-0000-0000-0000-000000000000'",
      );
      await hall.query("select set_config('mock.uid',$1,false)", [p]);
      const draft = {
        slug: "cultural-day",
        title: "Cultural Day",
        description: "Programme",
        venue: "Development fixture",
        starts: "2099-01-01T10:00:00Z",
        ends: "2099-01-01T12:00:00Z",
        budget: 120,
        sponsors: "Supporters",
        registration_open: false,
      };
      const write = async (action: string, value: object, actor = editor) =>
        (
          await actor.query("select public.isss_event_write($1,$2) id", [
            action,
            value,
          ])
        ).rows[0].id;
      const visible = async () =>
        (await visitor.query("select public.isss_events() events")).rows[0]
          .events;
      const submit = (id: string, kind: string) =>
        visitor.query(
          "select public.isss_event_request($1,$2,'Fixture','fixture@example.test')",
          [id, kind],
        );
      const count = async (table: string) =>
        (await owner.query("select count(*) from isss." + table)).rows[0].count;
      await expect(write("save", draft, hall)).rejects.toThrow(/Denied/);
      const id = await write("save", draft);
      expect(await visible()).toEqual([]);
      await write("publish", { id });
      expect(await visible()).toMatchObject([{ id, title: draft.title }]);
      expect((await visible())[0]).not.toHaveProperty("budget");
      await expect(submit(id, "registration")).rejects.toThrow(/not accepting/);
      const bookings = await count("bookings");
      const journals = await count("journals");
      await submit(id, "venue");
      expect(await count("bookings")).toBe(bookings);
      expect(await count("journals")).toBe(journals);
      const next = await write("save", {
        ...draft,
        title: "Updated",
        registration_open: true,
      });
      await write("publish", { id: next });
      expect(await visible()).toMatchObject([{ id: next, title: "Updated" }]);
      await submit(next, "registration");
      await submit(next, "registration");
      expect(await count("event_requests")).toBe("2");
      await owner.query(
        "insert into isss.event_requests(revision,kind,name,email) select $1,'registration','Synthetic load','load'||n||'@example.test' from generate_series(1,199) n",
        [next],
      );
      await expect(
        visitor.query(
          "select public.isss_event_request($1,'registration','Extra','extra@example.test')",
          [next],
        ),
      ).rejects.toThrow(/temporarily busy/);
      // An existing receipt of intake remains idempotent even at the quota.
      await submit(next, "registration");
      await write("withdraw", { id: next });
      expect(await visible()).toEqual([]);
      const asset = "11111111-2222-4333-8444-555555555555.png";
      await expect(write("save", { ...draft, logo: asset })).rejects.toThrow(
        /Unavailable event image/,
      );
      await owner.query(
        "insert into storage.objects values ('isss-content',$1,$2)",
        [asset, a],
      );
      const finished = await write("save", {
        ...draft,
        slug: "completed-cultural-day",
        header: "Event showcase",
        starts: "2000-01-01T10:00:00Z",
        ends: "2000-01-01T12:00:00Z",
        logo: asset,
        gallery: [asset],
      });
      const media = async () =>
        (
          await visitor.query("select public.isss_media_allowed($1) allowed", [
            asset,
          ])
        ).rows[0].allowed;
      expect(await media()).toBe(false);
      await write("publish", { id: finished });
      expect(await visible()).toMatchObject([
        {
          id: finished,
          header: "Event showcase",
          logo: asset,
          gallery: [asset],
        },
      ]);
      expect(await media()).toBe(true);
      await expect(submit(finished, "venue")).rejects.toThrow(/not accepting/);
      await write("withdraw", { id: finished });
      expect(await media()).toBe(false);
    },
  );
}, 60000);
