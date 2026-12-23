import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { withDatabase } from "./testDatabase";
it(
  "settles a hall booking once and reconciles refunds, reversals and receipt history",
  () =>
    withDatabase(async ({ clients, p }) => {
      const [owner, trust, checker, maker, second] = clients;
      for (const c of [maker, second]) await c.query(`set mock.uid='${p}'`);
      await owner.query(
        "insert into isss.ledger_accounts(org,code) values ('pap','bank'),('pap','expense')",
      );
      const hall = async (action: string, data: object) =>
        (
          await maker.query("select public.isss_hall_write('pap',$1,$2) id", [
            action,
            data,
          ])
        ).rows[0].id;
      const room = await hall("room", { label: "Main", zone: "Asia/Kolkata" });
      const tariff = await hall("rate", {
        room,
        label: "Day",
        opens: "00:00",
        closes: "24:00",
        member: "70",
        standard: "100",
      });
      const customer = await hall("customer", {
        name: "Fixture",
        phone: "1234567890",
        member: false,
      });
      const booking = await hall("book", {
        customer,
        tariff,
        first_day: "2026-04-02",
        last_day: "2026-04-02",
      });
      const pay = (
        id: string,
        amount: string,
        kind = "payment",
        original: string | null = null,
        ref = id,
      ) =>
        maker.query(
          "select public.isss_cash('pap',$1,'FY','2026-04-02',$2,'bank',$3,'test',$4,$5,$6)",
          [
            id,
            kind,
            amount,
            ref,
            kind === "expense" ? null : booking,
            original,
          ],
        );
      const approve = (id: string, c = checker) =>
        c.query("select public.isss_decide('pap',$1,true,'verified')", [id]);
      const post = (id: string, c = maker) =>
        c.query("select public.isss_post('pap',$1) j", [id]);
      const receipt = async (id: string, c = maker) =>
        (await c.query("select public.isss_receipt('pap',$1) r", [id])).rows[0]
          .r;
      const book = async (c = maker) =>
        (await c.query("select public.isss_cashbook('pap','FY') r")).rows[0].r;
      await expect(book(trust)).rejects.toThrow(/Denied/);
      const ids = [randomUUID(), randomUUID()];
      for (const id of ids) {
        await pay(id, "80");
        await pay(id, "80");
        await expect(approve(id, maker)).rejects.toThrow(/check constraint/);
        await approve(id);
      }
      await expect(
        pay(randomUUID(), "10", "payment", null, ids[0]),
      ).rejects.toThrow(/unique/);
      const race = await Promise.allSettled([
        post(ids[0]),
        post(ids[1], second),
      ]);
      expect(race.filter((x) => x.status === "fulfilled")).toHaveLength(1);
      const winner = ids[race.findIndex((x) => x.status === "fulfilled")];
      expect((await post(winner)).rows[0].j.receipt_no).toBe(1);
      expect(await receipt(winner)).toMatchObject({
        amount: "80.00",
        number: 1,
        booking: "FY-1",
      });
      await expect(receipt(winner, checker)).rejects.toThrow(/Denied/);
      await maker.query("select public.isss_match('pap',$1,'statement 1')", [
        winner,
      ]);
      expect((await book()).bookings[0].due).toBe("20.00");
      await expect(pay(randomUUID(), "81", "refund")).rejects.toThrow(
        /balance/,
      );
      const refund = randomUUID();
      await pay(refund, "20", "refund");
      await approve(refund);
      await post(refund);
      expect((await book()).bookings[0].paid).toBe("60.00");
      for (const [id, amount] of [
        [refund, "20"],
        [winner, "80"],
      ]) {
        const reverse = randomUUID();
        await pay(reverse, amount, "reversal", id);
        await approve(reverse);
        await post(reverse);
      }
      expect((await book()).bookings[0].paid).toBe("0.00");
      expect((await receipt(winner)).reversed).toBe(true);
      const expense = randomUUID();
      await pay(expense, "5", "expense");
      await approve(expense);
      await post(expense);
      expect(await receipt(expense)).toBeNull();
      await expect(
        owner.query("update isss.cash_items set channel='cash'"),
      ).rejects.toThrow(/Append only/);
      await expect(maker.query("delete from isss.matches")).rejects.toThrow(
        /permission denied/,
      );
    }),
  90000,
);
