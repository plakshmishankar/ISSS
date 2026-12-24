import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { withDatabase } from "./testDatabase";

test("transfers post and reverse both legs atomically with independently scoped reports", async () => {
  await withDatabase(
    async ({ clients: [owner, operator, reviewer, hall], a, p }) => {
      await hall.query("select set_config('mock.uid',$1,false)", [p]);
      const one = async (c: typeof owner, sql: string, args: unknown[] = []) =>
        (await c.query(sql, args)).rows[0].result;
      const report = (scope: string, filters: object = {}, actor = operator) =>
        one(actor, "select public.isss_finance_report($1,$2) result", [
          scope,
          filters,
        ]);
      const transfer = (
        id: string,
        action: string,
        data: object,
        actor = operator,
      ) =>
        one(actor, "select public.isss_finance_transfer($1,$2,$3) result", [
          id,
          action,
          data,
        ]);
      const month = "2026-05-01";
      await expect(report("consolidated")).rejects.toThrow(/Denied/);
      await expect(report("iss", {}, hall)).rejects.toThrow(/Denied/);
      await owner.query(
        "insert into isss.assignments(org,person,status,rights,delegable) values('pap',$1,'active',isss.catalog('pap'),isss.catalog('pap'))",
        [a],
      );
      await owner.query(
        "update isss.assignments set rights=array_append(rights,'finance.view') where person=(select id from auth.users where email='b@example.test')",
      );
      for (const scope of ["iss", "pap"])
        await operator.query(
          "select public.isss_finance_setup($1,'account',$2)",
          [
            scope,
            { code: "clearing", label: "Transfer clearing", kind: "clearing" },
          ],
        );
      const cash = await one(
        operator,
        "select public.isss_finance_submit($1,$2) result",
        [
          randomUUID(),
          {
            period: "FY",
            date: month,
            debit: "cash",
            credit: "income",
            amount: "30.12",
            category: "Donations",
            reference: "donation-fixture",
            memo: "Trust donation",
          },
        ],
      );
      await reviewer.query(
        "select public.isss_decide('iss',$1,true,'Reviewed gift')",
        [cash],
      );
      const donated = await one(
        operator,
        "select public.isss_post('iss',$1) result",
        [cash],
      );
      expect(donated.receipt_no).toBe(1);
      expect(await report("iss", { section: "donations" })).toMatchObject({
        income: "30.12",
        total: 1,
      });
      const id = randomUUID(),
        draft = {
          source: "iss",
          destination: "pap",
          source_period: "FY",
          destination_period: "FY",
          date: month,
          amount: "10.01",
          source_cash: "cash",
          source_clearing: "clearing",
          destination_cash: "cash",
          destination_clearing: "clearing",
          note: "Fixture test only",
        };
      await expect(transfer(id, "request", draft, hall)).rejects.toThrow(
        /Both organisation/,
      );
      expect(await transfer(id, "request", draft)).toBe(id);
      expect(await transfer(id, "request", draft)).toBe(id);
      await expect(
        transfer(id, "request", { ...draft, amount: "11.01" }),
      ).rejects.toThrow(/reused/);
      await expect(
        transfer(id, "approve", { scope: "iss", note: "self" }),
      ).rejects.toThrow(/Independent/);
      await transfer(
        id,
        "approve",
        { scope: "iss", note: "Separate reviewer" },
        reviewer,
      );
      await expect(transfer(id, "post", { note: "tr-001" })).rejects.toThrow(
        /Both independent/,
      );
      await transfer(
        id,
        "approve",
        { scope: "pap", note: "Separate reviewer" },
        reviewer,
      );
      await owner.query(
        "update isss.fiscal_periods set closed=true where org='pap' and period='FY'",
      );
      await expect(transfer(id, "post", { note: "tr-001" })).rejects.toThrow(
        /closed period/,
      );
      expect(
        (await owner.query("select count(*) from isss.finance_transfer_legs"))
          .rows[0].count,
      ).toBe("0");
      expect(
        (await owner.query("select count(*) from isss.journals")).rows[0].count,
      ).toBe("1");
      await owner.query(
        "update isss.fiscal_periods set closed=false where org='pap' and period='FY'",
      );
      expect(await transfer(id, "post", { note: "tr-001" })).toBe(id);
      expect(await transfer(id, "post", { note: "tr-001" })).toBe(id);
      await expect(transfer(id, "post", { note: "different" })).rejects.toThrow(
        /changed/,
      );
      const pair = (
        await owner.query(
          "select * from isss.finance_transfer_postings where transfer=$1",
          [id],
        )
      ).rows[0];
      const consolidated = await report("consolidated", {
        period: "FY",
        pap_period: "FY",
      });
      expect(consolidated).toMatchObject({
        income: "30.12",
        expense: "0",
        total: 3,
        transfer_pairs_eliminated: 1,
        unmatched_transfer_legs: 0,
      });
      expect(
        consolidated.rows.filter(
          (r: { transfer_id: string }) => r.transfer_id === id,
        ),
      ).toHaveLength(2);
      expect(
        await report("consolidated", { period: "FY", pap_period: "other" }),
      ).toMatchObject({
        transfer_pairs_eliminated: 0,
        unmatched_transfer_legs: 1,
      });
      await expect(
        operator.query(
          "select public.isss_finance_reconcile('iss',$1,'cash',$2,'fixture',10.01)",
          [pair.source_leg, month],
        ),
      ).rejects.toThrow(/does not match/);
      await operator.query(
        "select public.isss_finance_reconcile('iss',$1,'cash',$2,'fixture',-10.01)",
        [pair.source_leg, month],
      );
      const lone = randomUUID();
      await operator.query(
        "select public.isss_submit('iss',$1,'FY',$2,'cash','clearing',10.01,'Invalid single reversal',false,$3)",
        [lone, month, pair.source_leg],
      );
      await reviewer.query(
        "select public.isss_decide('iss',$1,true,'Tried a single reversal')",
        [lone],
      );
      await expect(
        one(operator, "select public.isss_post('iss',$1) result", [lone]),
      ).rejects.toThrow(/both transfer legs/);
      const reversal = randomUUID();
      await transfer(reversal, "request", {
        ...draft,
        note: "Compensating pair",
        reverses: id,
      });
      for (const scope of ["pap", "iss"])
        await transfer(
          reversal,
          "approve",
          { scope, note: "Independent correction" },
          reviewer,
        );
      await transfer(reversal, "post", { note: "tr-002" });
      expect(await report("consolidated")).toMatchObject({
        income: "30.12",
        expense: "0",
        total: 5,
        transfer_pairs_eliminated: 2,
      });
      const balances = await report("consolidated", { account: "cash" });
      expect(balances.accounts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ org: "iss", closing: "30.12" }),
          expect.objectContaining({ org: "pap", closing: "0.00" }),
        ]),
      );
      await expect(
        hall.query("select public.isss_finance_setup('iss','account',$1)", [
          { code: "private", label: "Blocked", kind: "bank" },
        ]),
      ).rejects.toThrow(/Denied/);
      await expect(
        owner.query(
          "update isss.finance_transfer_postings set reference='tamper'",
        ),
      ).rejects.toThrow(/Append only/);
      await operator.query(
        "select public.isss_finance_setup('pap','account',$1)",
        [{ code: "capital", label: "PAP equity", kind: "equity" }],
      );
      const makeOpening = (token: string, terms: object) =>
        one(
          operator,
          "select public.isss_finance_opening('pap',$1,$2) result",
          [token, terms],
        );
      const openingDraft = {
        period: "FY",
        date: "2026-01-01",
        debit: "cash",
        credit: "capital",
        amount: "125.50",
        memo: "PAP fixture opening",
      };
      const rejected = await makeOpening(randomUUID(), openingDraft);
      await reviewer.query(
        "select public.isss_decide('pap',$1,false,'Reject fixture before correction')",
        [rejected],
      );
      const opening = await makeOpening(randomUUID(), openingDraft);
      await expect(makeOpening(randomUUID(), openingDraft)).rejects.toThrow(
        /Opening balance already requested/,
      );
      await reviewer.query(
        "select public.isss_decide('pap',$1,true,'Opening checked')",
        [opening],
      );
      await operator.query("select public.isss_post('pap',$1)", [opening]);
      expect((await report("pap", { account: "cash" })).accounts).toMatchObject(
        [{ closing: "125.50" }],
      );
      const correction = await makeOpening(randomUUID(), {
        ...openingDraft,
        date: month,
        debit: "capital",
        credit: "cash",
        original_id: opening,
      });
      await reviewer.query(
        "select public.isss_decide('pap',$1,true,'Opening reversal checked')",
        [correction],
      );
      await operator.query("select public.isss_post('pap',$1)", [correction]);
      expect((await report("pap", { account: "cash" })).accounts).toMatchObject(
        [{ closing: "0.00" }],
      );
    },
  );
}, 90000);

test("budget approvals constrain spending and payment evidence produces a scoped voucher", async () => {
  await withDatabase(
    async ({ clients: [owner, operator, reviewer, hall], a, p }) => {
      await hall.query("select set_config('mock.uid',$1,false)", [p]);
      await owner.query(
        "update isss.assignments set rights=array_append(rights,'finance.view') where person=(select id from auth.users where email='b@example.test') and org='iss'",
      );
      const one = async (c: typeof owner, sql: string, args: unknown[] = []) =>
        (await c.query(sql, args)).rows[0].result;
      for (const [code, kind] of [
        ["expense", "expense"],
        ["capital", "equity"],
      ])
        await operator.query(
          "select public.isss_finance_setup('iss','account',$1)",
          [{ code, label: code, kind }],
        );
      const setup = (action: string, data: object) =>
        operator.query("select public.isss_finance_setup('iss',$1,$2)", [
          action,
          data,
        ]);
      await expect(
        setup("period", {
          period: "overlap",
          starts: "2026-02-01",
          ends: "2026-05-01",
        }),
      ).rejects.toThrow(/Overlapping/);
      const budget = (action: string, data: object, actor = operator) =>
        one(actor, "select public.isss_finance_budget($1,$2) result", [
          action,
          data,
        ]);
      const root = await budget("request", {
        title: "Annual fixture",
        period: "FY",
        kind: "annual",
        amount: 100,
        allow_exception: true,
      });
      await expect(
        budget("approve", { id: root, note: "Self" }),
      ).rejects.toThrow(/independent/);
      await budget(
        "approve",
        { id: root, note: "Approved annual ceiling" },
        reviewer,
      );
      const submit = (data: object, id = randomUUID()) =>
        one(operator, "select public.isss_finance_submit($1,$2) result", [
          id,
          {
            period: "FY",
            date: "2026-05-01",
            debit: "expense",
            credit: "cash",
            category: "Administration",
            memo: "Synthetic expense",
            ...data,
          },
        ]);
      await expect(submit({ amount: "5.111" })).rejects.toThrow(/precision/);
      const opening = await submit({
        amount: "100",
        debit: "cash",
        credit: "capital",
        date: "2026-01-01",
        opening: true,
      });
      await expect(
        submit({
          amount: "100",
          debit: "cash",
          credit: "capital",
          date: "2026-01-01",
          opening: true,
        }),
      ).rejects.toThrow(/Opening balance already requested/);
      await reviewer.query(
        "select public.isss_decide('iss',$1,true,'Opening balances')",
        [opening],
      );
      await operator.query("select public.isss_post('iss',$1)", [opening]);
      const purchase = await submit({
        amount: "95",
        budget: root,
        reference: "expense-fixture",
      });
      await expect(
        submit({ amount: "95", budget: root, reference: "expense-fixture" }),
      ).rejects.toThrow(/unique/);
      const decide = (id: string, note: string) =>
        reviewer.query("select public.isss_decide('iss',$1,true,$2)", [
          id,
          note,
        ]);
      await decide(purchase, "Reviewed");
      const excess = await submit({ amount: "15", budget: root });
      await expect(decide(excess, "Normal review")).rejects.toThrow(
        /Budget exceeded/,
      );
      await decide(
        excess,
        "Budget exception: synthetic exception for acceptance",
      );
      expect(
        await one(operator, "select public.isss_finance_budgets('iss') result"),
      ).toMatchObject([
        { committed: "110.00", actual: "0", available: "-10.00" },
      ]);
      await expect(
        operator.query("select public.isss_post('iss',$1)", [purchase]),
      ).rejects.toThrow(/Record payment execution/);
      const asset = randomUUID() + ".pdf";
      await owner.query(
        "insert into storage.objects values ('isss-finance-evidence',$1,$2)",
        [asset, a],
      );
      const posted = await one(
        operator,
        "select public.isss_finance_execute('iss',$1,'synthetic-01',$2) result",
        [purchase, asset],
      );
      expect(posted.receipt_no).toBeNull();
      expect(
        await one(
          operator,
          "select public.isss_finance_execute('iss',$1,'synthetic-01',$2) result",
          [purchase, asset],
        ),
      ).toEqual(posted);
      await expect(
        one(
          operator,
          "select public.isss_finance_execute('iss',$1,'synthetic-01',null) result",
          [excess],
        ),
      ).rejects.toThrow(/unique/);
      expect(
        await one(
          operator,
          "select public.isss_finance_document('iss',$1) result",
          [purchase],
        ),
      ).toMatchObject({
        voucher: 1,
        amount: "95.00",
        reference: "synthetic-01",
      });
      expect(
        (
          await operator.query(
            "select name from storage.objects where bucket_id='isss-finance-evidence'",
          )
        ).rowCount,
      ).toBe(1);
      expect(
        (
          await reviewer.query(
            "select name from storage.objects where bucket_id='isss-finance-evidence'",
          )
        ).rowCount,
      ).toBe(0);
      expect(
        (
          await hall.query(
            "select name from storage.objects where bucket_id='isss-finance-evidence'",
          )
        ).rowCount,
      ).toBe(0);
      const report = await one(
        operator,
        "select public.isss_finance_report('iss',$1) result",
        [{ from: "2026-05-01", to: "2026-05-01" }],
      );
      expect(report).toMatchObject({ income: "0", expense: "95.00", total: 1 });
      expect(report.accounts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            account: "cash",
            opening: "100.00",
            closing: "5.00",
          }),
        ]),
      );
      expect(
        await one(operator, "select public.isss_finance_budgets('iss') result"),
      ).toMatchObject([
        { committed: "15.00", actual: "95.00", available: "-10.00" },
      ]);
      await expect(
        setup("close", { period: "FY", reason: "Fixture" }),
      ).rejects.toThrow(/pending entries/);
      await operator.query(
        "select public.isss_finance_execute('iss',$1,'synthetic-02',null)",
        [excess],
      );
      await setup("close", {
        period: "FY",
        reason: "All fixture entries posted",
      });
      await expect(submit({ amount: "1" })).rejects.toThrow(/closed period/);
    },
  );
}, 90000);
