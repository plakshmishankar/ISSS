import { it, expect } from "vitest";
import { withDatabase } from "./testDatabase";
it(
  "protects daily occupancy, prices and cancellation decisions",
  () =>
    withDatabase(async ({ clients, p, b, a }) => {
      const [owner, trust, checker, one, two, other] = clients;
      await owner.query(`insert into isss.organisations values('other','{calendar,customers,bookings}');
select isss.bootstrap('other','${a}');
insert into isss.fiscal_periods values('other','FY','2026-01-01','2026-12-31',false);
update isss.assignments set rights='{bookings.approve,bookings.reject,calendar.view}' where org='pap' and person='${b}'`);
      for (const c of [one, two]) await c.query(`set mock.uid='${p}'`);
      const write = async (
        action: string,
        data: object,
        c = one,
        org = "pap",
      ) =>
        (
          await c.query("select public.isss_hall_write($1,$2,$3) id", [
            org,
            action,
            data,
          ])
        ).rows[0].id;
      const read = async (c = one) =>
        (await c.query("select public.isss_hall('pap','2026-05-01') as data"))
          .rows[0].data;
      const setup = async (c = one, org = "pap") => {
        const room = await write(
          "room",
          { label: "Main", zone: "Asia/Kolkata" },
          c,
          org,
        );
        const customer = await write(
          "customer",
          { name: "Fixture", phone: "1234567890", member: true },
          c,
          org,
        );
        const rate = (opens: string, closes: string) =>
          write(
            "rate",
            {
              room,
              label: opens,
              opens,
              closes,
              standard: "130.50",
              member: "100.25",
            },
            c,
            org,
          );
        return {
          customer,
          tariff: await rate("00:00", "12:00"),
          afternoon: await rate("12:00", "24:00"),
          full: await rate("00:00", "24:00"),
        };
      };
      const x = await setup(),
        y = await setup(other, "other");
      const terms = {
        customer: x.customer,
        tariff: x.tariff,
        first_day: "2026-05-01",
        last_day: "2026-05-02",
      };
      await expect(read(trust)).rejects.toThrow(/Denied/);
      await expect(write("book", terms, checker)).rejects.toThrow(/Denied/);
      await expect(
        write("book", { ...terms, customer: y.customer }),
      ).rejects.toThrow(/no rows/);
      await expect(
        write("book", { ...terms, tariff: y.tariff }),
      ).rejects.toThrow(/no rows/);
      const race = await Promise.allSettled([
        write("book", terms),
        write("book", terms, two),
      ]);
      expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(race.find((r) => r.status === "rejected")?.reason.code).toBe(
        "23P01",
      );
      const first = (await read()).entries[0];
      expect(first).toMatchObject({ total: "200.50", number: 1 });
      expect((await read(checker)).customers).toEqual([]);
      expect((await read(checker)).entries[0]).not.toHaveProperty("customer");
      await write("book", { ...terms, ...y }, other, "other");
      await write("book", { ...terms, tariff: x.afternoon });
      await write("update", {
        id: x.customer,
        name: "Fixture",
        phone: "1234567890",
        member: false,
      });
      await write("extend", { id: first.id, last_day: "2026-05-03" });
      expect((await read()).entries[0].total).toBe("300.75");
      const next = {
        ...terms,
        tariff: x.full,
        first_day: "2026-05-04",
        last_day: "2026-05-04",
      };
      await write("book", next);
      await expect(
        write("extend", { id: first.id, last_day: next.last_day }),
      ).rejects.toThrow(/exclusion/);
      expect((await read()).entries[0].last_day).toBe("2026-05-03");
      const cancel = { id: first.id, reason: "test" };
      await write("cancel", cancel);
      await expect(write("approve", cancel)).rejects.toThrow(/Independent/);
      await expect(write("book", terms)).rejects.toThrow(/exclusion/);
      await write("reject", cancel, checker);
      await write("cancel", cancel);
      await write("approve", cancel, checker);
      const newId = await write("book", terms);
      expect((await read()).entries).toContainEqual(
        expect.objectContaining({ id: newId, total: "261.00", number: 4 }),
      );
      await expect(one.query("delete from isss.occupancy")).rejects.toThrow(
        /permission denied/,
      );
    }),
  90000,
);
