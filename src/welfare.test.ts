import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { withDatabase } from "./testDatabase";

test("welfare intake, independent decisions, and private finance and evidence are scoped", async () => {
  await withDatabase(
    async ({
      clients: [owner, coordinator, reviewer, service, hall, visitor],
      a,
      b,
      p,
    }) => {
      await service.query("set role service_role");
      await visitor.query(
        "set role anon; set mock.uid='00000000-0000-0000-0000-000000000000'",
      );
      await hall.query("select set_config('mock.uid',$1,false)", [p]);
      await owner.query(
        "update isss.assignments set rights=rights||'{programmes.view,programmes.approve,programmes.reject}'::text[] where org='iss' and person=$1",
        [b],
      );
      const one = async (c: typeof owner, sql: string, args: unknown[] = []) =>
        (await c.query(sql, args)).rows[0].result;
      const write = (
        action: string,
        payload: object,
        programme: string | null = null,
        actor = coordinator,
      ) =>
        one(actor, "select public.isss_welfare_write($1,$2,$3) result", [
          programme,
          action,
          payload,
        ]);
      const publicRows = () =>
        one(visitor, "select public.isss_welfare_public() result");
      const logo = randomUUID() + ".png";
      const file = randomUUID() + ".pdf";
      await owner.query(
        "insert into storage.objects values ('isss-content',$1,$3),('isss-welfare-private',$2,null)",
        [logo, file, a],
      );
      const draft = {
        slug: "synthetic-welfare",
        title: "Synthetic welfare",
        category: "Education",
        header: "Trust education",
        logo,
        description: "Synthetic development programme",
        eligibility: "Human review",
        instructions: "Submit evidence",
        opens: "2000-01-01",
        deadline: "2099-01-01",
        budget: 100,
        retention_days: 90,
        consent: "Use information for this programme",
        fields: [
          {
            id: "essay",
            label: "Statement",
            type: "text",
            required: true,
            max: 30,
          },
          {
            id: "grade",
            label: "Grade",
            type: "number",
            required: true,
            min: 1,
            max: 10,
          },
          {
            id: "birthday",
            label: "Date",
            type: "date",
            required: false,
            min: "2000-01-01",
          },
          {
            id: "options",
            label: "Options",
            type: "multiple",
            required: true,
            options: ["First", "Second"],
          },
          { id: "agree", label: "Agree", type: "consent", required: true },
          { id: "proof", label: "Evidence", type: "file", required: false },
        ],
      };
      await expect(write("save", draft, null, hall)).rejects.toThrow(/Denied/);
      const programme = await write("save", draft);
      await write(
        "save",
        { ...draft, version: 1, header: "Revised header" },
        programme,
      );
      expect(await publicRows()).toEqual([]);
      await expect(
        write("advance", { status: "published" }, programme),
      ).rejects.toThrow(/Denied/);
      await expect(
        write("advance", { status: "published" }, programme, reviewer),
      ).rejects.toThrow(/Denied/);
      await write(
        "team",
        { email: "b@example.test", role: "reviewer" },
        programme,
      );
      const advance = (status: string, actor = coordinator) =>
        write("advance", { status, outcomes: true }, programme, actor);
      await advance("published", reviewer);
      await advance("open");
      expect(await publicRows()).toMatchObject([
        {
          title: draft.title,
          header: "Revised header",
          version: 2,
          accepting: true,
        },
      ]);
      expect((await publicRows())[0]).not.toHaveProperty("budget");
      const submit = (
        id: string,
        version: number,
        answers: object,
        staff: string | null = null,
        files = {} as object,
        consent = true,
        c = service,
      ) =>
        one(
          c,
          "select public.isss_welfare_submit($1,$2,'Synthetic student','fixture@example.test',$3,$4,$5,$6,$7) result",
          [programme, version, answers, files, consent, id, staff],
        );
      const answers = {
        essay: "Fixture statement",
        grade: 8,
        birthday: "2001-01-01",
        options: ["First"],
        agree: true,
      };
      await owner.query(
        "update isss.welfare_programmes set deadline=now()-interval '1 minute' where id=$1",
        [programme],
      );
      await expect(submit(randomUUID(), 2, answers)).rejects.toThrow(
        /window closed/,
      );
      expect((await publicRows())[0].accepting).toBe(false);
      await owner.query(
        "update isss.welfare_programmes set deadline='2099-01-01' where id=$1",
        [programme],
      );
      await expect(
        submit(randomUUID(), 2, answers, null, {}, true, visitor),
      ).rejects.toThrow(/permission denied/);
      await expect(submit(randomUUID(), 1, answers)).rejects.toThrow(
        /window closed/,
      );
      await expect(
        submit(randomUUID(), 2, { ...answers, grade: 12 }),
      ).rejects.toThrow(/Invalid application field/);
      await expect(
        submit(randomUUID(), 2, answers, null, {}, false),
      ).rejects.toThrow(/consent/);
      const oneId = randomUUID(),
        twoId = randomUUID();
      expect(await submit(oneId, 2, answers, null, { proof: file })).toBe("1");
      expect(await submit(twoId, 2, answers, a)).toBe("2");
      const list = (actor = coordinator, report = false) =>
        one(actor, "select public.isss_welfare_cases($1,'','',0,$2) result", [
          programme,
          report,
        ]);
      expect(
        (await list()).rows.filter((x: { duplicate: boolean }) => x.duplicate),
      ).toHaveLength(1);
      await expect(list(reviewer, true)).rejects.toThrow(/Denied/);
      await expect(list(hall)).rejects.toThrow(/Denied/);
      const readable = (actor: typeof owner) =>
        one(actor, "select public.isss_welfare_document_readable($1) result", [
          file,
        ]);
      expect(await readable(coordinator)).toBe(true);
      expect(await readable(reviewer)).toBe(true);
      expect(await readable(hall)).toBe(false);
      for (let i = 0; i < 11; i++)
        expect(
          await one(service, "select public.isss_welfare_limit($1,$2) result", [
            programme,
            "a".repeat(64),
          ]),
        ).toBe(i < 10);
      await advance("closed");
      await expect(submit(randomUUID(), 2, answers)).rejects.toThrow(
        /window closed/,
      );
      await advance("review");
      const action = (
        id: string,
        name: string,
        payload: object,
        actor = coordinator,
      ) =>
        one(actor, "select public.isss_welfare_case($1,$2,$3) result", [
          id,
          name,
          payload,
        ]);
      await expect(
        action(oneId, "verify", { note: "Checked" }),
      ).rejects.toThrow(/Denied/);
      await action(oneId, "file_verified", { field: "proof" });
      await action(oneId, "information", {
        note: "Request additional information",
      });
      await action(oneId, "information_received", {
        note: "Information received",
      });
      for (const id of [oneId, twoId]) {
        await action(id, "verify", { note: "Verified by caseworker" });
        await action(id, "assess", {
          note: "Human assessment",
          eligible: true,
        });
      }
      await advance("approval");
      await expect(
        action(oneId, "approve", { note: "Self", amount: 25 }),
      ).rejects.toThrow(/Denied/);
      await expect(
        action(
          oneId,
          "approve",
          { note: "Over budget", amount: 101 },
          reviewer,
        ),
      ).rejects.toThrow(/budget/);
      await action(
        oneId,
        "approve",
        { note: "Independent rationale", amount: 25 },
        reviewer,
      );
      await action(
        twoId,
        "reject",
        { note: "Human duplicate review", amount: null },
        reviewer,
      );
      await advance("assistance");
      await expect(
        action(oneId, "request_disbursement", {
          period: "FY",
          date: "2026-05-01",
          debit: "income",
          credit: "cash",
        }),
      ).resolves.toBe("");
      expect(
        (await owner.query("select count(*) from isss.journals")).rows[0].count,
      ).toBe("0");
      await expect(
        action(oneId, "provided", { note: "Not yet paid" }),
      ).rejects.toThrow(/has not posted/);
      await reviewer.query(
        "select public.isss_decide('iss',$1,true,'Independent test')",
        [oneId],
      );
      await expect(
        coordinator.query("select public.isss_post('iss',$1)", [oneId]),
      ).rejects.toThrow(/evidence required/);
      const evidence = randomUUID() + ".pdf";
      await owner.query(
        "insert into storage.objects values ('isss-finance-evidence',$1,$2)",
        [evidence, a],
      );
      await coordinator.query(
        "select public.isss_finance_execute('iss',$1,'Fixture payment reference',$2)",
        [oneId, evidence],
      );
      await action(oneId, "provided", { note: "Delivered" });
      await advance("completed");
      expect((await publicRows())[0].beneficiaries).toBeNull();
      expect(
        await one(
          coordinator,
          "select public.isss_welfare_beneficiary($1) result",
          [oneId],
        ),
      ).toMatchObject([
        {
          programme: draft.title,
          amount: 25,
          status: "provided",
          current: true,
        },
      ]);
      await expect(
        one(hall, "select public.isss_welfare_beneficiary($1) result", [oneId]),
      ).rejects.toThrow(/Denied/);
      expect(
        await one(
          coordinator,
          "select public.isss_welfare_dashboard($1) result",
          [programme],
        ),
      ).toMatchObject({ beneficiaries: 1, expenditure: 25 });
      expect(
        (await list()).rows.find((x: { id: string }) => x.id === oneId)
          .decision_reason,
      ).toBe("Independent rationale");
      await owner.query(
        "update isss.welfare_applications set retain_until=now()-interval '1 day' where id=$1",
        [oneId],
      );
      expect(await readable(reviewer)).toBe(false);
      expect(
        (await list()).rows.find((x: { id: string }) => x.id === oneId),
      ).not.toHaveProperty("applicant");
      await action(oneId, "redact", {});
      expect(
        await one(
          coordinator,
          "select public.isss_welfare_purge_assets($1) result",
          [oneId],
        ),
      ).toEqual([file]);
      await advance("archived");
      expect(await publicRows()).toEqual([]);
    },
  );
}, 90000);
