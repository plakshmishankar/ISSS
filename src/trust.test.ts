import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { withDatabase } from "./testDatabase";

test("trust workflows isolate member, committee, approval, document and ledger access", async () => {
  await withDatabase(
    async ({
      clients: [owner, operator, reviewer, outsider, hall],
      a,
      b,
      p,
    }) => {
      await outsider.query(
        "set role anon; set mock.uid='00000000-0000-0000-0000-000000000000'",
      );
      await hall.query("select set_config('mock.uid',$1,false)", [p]);
      await owner.query(
        "update isss.assignments set rights=rights||'{committee.view,committee.approve,committee.publish,meetings.view,meetings.approve,documents.view,documents.approve}'::text[] where org='iss' and person=$1",
        [b],
      );
      const write = async (
        entity: string,
        action: string,
        payload: object,
        actor = operator,
      ) =>
        (
          await actor.query("select public.isss_trust_write($1,$2,$3) id", [
            entity,
            action,
            payload,
          ])
        ).rows[0].id;
      const list = async (entity: string, actor = operator, report = false) =>
        (
          await actor.query(
            "select public.isss_trust_list($1,'','','name',0,$2) result",
            [entity, report],
          )
        ).rows[0].result;
      const publicCommittee = async () =>
        (
          await outsider.query(
            "select public.isss_committee_public() as result",
          )
        ).rows[0].result;
      const draft = {
        title: "Synthetic member",
        starts: "2000-01-01",
        details: { family: "Private family" },
      };
      await expect(write("members", "save", draft, hall)).rejects.toThrow(
        /Denied/,
      );
      await expect(list("members", outsider)).rejects.toThrow(
        /permission denied/,
      );
      await expect(list("meetings", reviewer, true)).rejects.toThrow(/Denied/);
      const member = await write("members", "save", draft);
      const second = await write("members", "save", {
        ...draft,
        title: "Second synthetic member",
      });
      expect(second).not.toBe(member);
      const registered = (await list("members")).rows.find(
        (r: { id: string }) => r.id === member,
      );
      expect(registered.member_number).toBe(1);
      expect(
        (await owner.query("select count(*) from auth.users")).rows[0].count,
      ).toBe("3");
      await write("members", "save", {
        ...draft,
        id: member,
        version: 1,
        ends: "2020-01-01",
        details: { renewed: "2019-01-01" },
      });
      await expect(
        write("members", "save", { ...draft, id: member, version: 1 }),
      ).rejects.toThrow(/Stale/);
      expect(
        (
          await operator.query(
            "select public.isss_trust_list('members','','expired') result",
          )
        ).rows[0].result.total,
      ).toBe(1);
      await write("members", "save", {
        ...draft,
        id: member,
        version: 2,
        ends: "2099-01-01",
        details: { renewed: "2026-01-01" },
      });
      expect((await list("members", operator, true)).total).toBe(2);

      const term = await write("committee", "save", {
        ...draft,
        details: {
          position: "President",
          responsibility: "Preside",
          member: "1",
          private: "Hidden",
        },
      });
      await write("committee", "submit", { id: term, version: 1 });
      await expect(
        write("committee", "approve", { id: term, version: 2 }),
      ).rejects.toThrow(/Denied/);
      await write("committee", "approve", { id: term, version: 2 }, reviewer);
      await expect(
        write("committee", "publish", { id: term, version: 3 }),
      ).rejects.toThrow(/Denied/);
      await write("committee", "publish", { id: term, version: 3 }, reviewer);
      expect(await publicCommittee()).toEqual([
        { name: draft.title, position: "President", responsibility: "Preside" },
      ]);
      await write("committee", "archive", { id: term, version: 4 });
      expect(await publicCommittee()).toEqual([]);
      expect((await list("committee")).rows[0].status).toBe("archived");

      const meeting = await write("meetings", "save", {
        ...draft,
        title: "Trust meeting",
        details: {
          agenda: "Review",
          attendance: "Synthetic member",
          minutes: "Internal",
          resolutions: "Approve action",
        },
      });
      await write("meetings", "submit", { id: meeting, version: 1 });
      await write("meetings", "approve", { id: meeting, version: 2 }, reviewer);
      const followup = await write("actions", "save", {
        ...draft,
        title: "Follow up",
        parent: meeting,
        details: { member: "1" },
      });
      await write("actions", "save", {
        ...draft,
        title: "Follow up",
        id: followup,
        parent: meeting,
        version: 1,
        status: "done",
        details: { member: "1" },
      });
      expect((await list("actions")).rows[0].status).toBe("done");

      const document = await write("documents", "save", {
        ...draft,
        title: "Private minutes",
        category: "minutes",
        details: { meeting },
      });
      const file = randomUUID() + ".pdf",
        file2 = randomUUID() + ".pdf";
      await owner.query(
        "insert into storage.objects values ('isss-trust-documents',$1,$3),('isss-trust-documents',$2,$3)",
        [file, file2, a],
      );
      const add = (name: string) =>
        operator.query("select public.isss_document_version($1,$2)", [
          document,
          name,
        ]);
      await add(file);
      await add(file2);
      const visible = (actor: typeof operator) =>
        actor.query(
          "select name from storage.objects where bucket_id='isss-trust-documents'",
        );
      expect((await visible(operator)).rowCount).toBe(2);
      expect((await visible(hall)).rowCount).toBe(0);
      const versions = await reviewer.query(
        "select public.isss_document_versions($1) versions",
        [document],
      );
      expect(
        versions.rows[0].versions.map((v: { revision: number }) => v.revision),
      ).toEqual([2, 1]);
      await owner.query(
        "update isss.assignments set rights=array_remove(rights,'meetings.view') where person=$1 and org='iss'",
        [b],
      );
      expect((await visible(reviewer)).rowCount).toBe(0);
      expect((await list("documents", reviewer)).total).toBe(0);
      await expect(
        write("documents", "submit", { id: document, version: 3 }, reviewer),
      ).rejects.toThrow(/Denied/);

      const token = randomUUID();
      await operator.query(
        "select public.isss_submit('iss',$1,'FY','2026-06-01','cash','income',12,'Membership fee',true)",
        [token],
      );
      const link = () =>
        operator.query("select public.isss_member_fee($1,'FY',1)", [member]);
      await expect(link()).rejects.toThrow(/receipt required/);
      await reviewer.query(
        "select public.isss_decide('iss',$1,true,'Independent approval')",
        [token],
      );
      await operator.query("select public.isss_post('iss',$1)", [token]);
      await link();
      await expect(link()).rejects.toThrow(/duplicate key/);
      expect(
        (
          await operator.query("select public.isss_member_fees($1) result", [
            member,
          ])
        ).rows[0].result[0].amount,
      ).toBe(12);
      expect(
        (
          await owner.query(
            "select count(*) from isss.journals where org='pap'",
          )
        ).rows[0].count,
      ).toBe("0");
      await expect(
        owner.query("delete from isss.trust_audit"),
      ).rejects.toThrow();
      await expect(
        hall.query("select * from isss.trust_records"),
      ).rejects.toThrow(/permission denied/);
    },
  );
}, 60000);
