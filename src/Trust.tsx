import { useEffect, useState, type FormEvent } from "react";
import { Search, Table } from "./Directory";
import { client, type Scope } from "./identity";

type Entity = "members" | "committee" | "meetings" | "actions" | "documents";
type TrustRow = {
  id: string;
  kind: Entity;
  title: string;
  starts: string;
  ends: string | null;
  member_number: number | null;
  status: string;
  category: string;
  parent: string | null;
  version: number;
  published: boolean;
  details: Record<string, string>;
};
type Version = { revision: number; asset: string; added: string };
type Fee = {
  id: string;
  date: string;
  amount: number;
  receipt: number;
  period: string;
  reversed: boolean;
};
type Dashboard = {
  members?: { total: number; active: number; new: number };
  committee?: number;
  meetings?: number;
  actions?: number;
  approvals?: number;
  activity?: { kind: Entity; action: string; at_time: string }[];
};
type Label = readonly [string, string];
const labels: Record<Entity, Label> = {
  members: ["Membership", "உறுப்பினர் பதிவு"],
  committee: ["Committee", "குழு"],
  meetings: ["Meetings", "கூட்டங்கள்"],
  actions: ["Follow-up actions", "தொடர் நடவடிக்கைகள்"],
  documents: ["Documents", "ஆவணங்கள்"],
};
const fields: Record<
  Entity,
  readonly (readonly [string, string, string, string?])[]
> = {
  members: [
    ["email", "Email", "மின்னஞ்சல்", "email"],
    ["phone", "Phone", "தொலைபேசி", "tel"],
    ["address", "Address", "முகவரி"],
    ["family", "Family details", "குடும்ப விவரங்கள்"],
    ["renewed", "Last renewal date", "கடைசி புதுப்பிப்பு தேதி", "date"],
  ],
  committee: [
    ["position", "Position", "பதவி"],
    ["responsibility", "Responsibilities", "பொறுப்புகள்"],
    ["member", "Membership number (optional)", "உறுப்பினர் எண் (விருப்பம்)"],
  ],
  meetings: [
    ["time", "Local time", "உள்ளூர் நேரம்", "time"],
    ["venue", "Venue", "இடம்"],
    ["agenda", "Agenda", "நிகழ்ச்சி நிரல்"],
    ["attendance", "Attendance", "வருகைப் பதிவு"],
    ["minutes", "Minutes", "கூட்டக் குறிப்புகள்"],
    ["resolutions", "Resolutions", "தீர்மானங்கள்"],
  ],
  actions: [
    ["member", "Responsible membership number", "பொறுப்பாளரின் உறுப்பினர் எண்"],
    ["notes", "Action notes", "நடவடிக்கை குறிப்புகள்"],
  ],
  documents: [["notes", "Description", "விளக்கம்"]],
};
const states: Record<string, Label> = {
  active: ["Active", "செயலில்"],
  inactive: ["Inactive", "செயலற்றது"],
  expired: ["Expired", "காலாவதியானது"],
  draft: ["Draft", "வரைவு"],
  review: ["In review", "மதிப்பாய்வில்"],
  approved: ["Approved", "ஒப்புதல்"],
  archived: ["Archived", "காப்பகத்தில்"],
  open: ["Open", "திறந்தது"],
  done: ["Completed", "முடிந்தது"],
};
const categories: Record<string, Label> = {
  registration: ["Trust registration", "அறக்கட்டளைப் பதிவு"],
  committee: ["Committee", "குழு"],
  minutes: ["Minutes and resolutions", "குறிப்புகள் மற்றும் தீர்மானங்கள்"],
  policy: ["Policy", "கொள்கை"],
  annual: ["Annual report", "ஆண்டு அறிக்கை"],
  membership: ["Membership", "உறுப்பினர் ஆவணம்"],
};
const empty: TrustRow = {
  id: "",
  kind: "members",
  title: "",
  starts: "",
  ends: null,
  member_number: null,
  status: "active",
  category: "",
  parent: null,
  version: 0,
  published: false,
  details: {},
};
const dateFormat = (value: string, l: number) =>
  new Date(value).toLocaleString(l ? "ta" : "en");
const moduleFor = (entity: Entity) =>
  entity === "actions" ? "meetings" : entity;

function download(data: Blob, filename: string) {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function csvCell(value: unknown) {
  const text = String(value ?? "");
  return (
    '"' +
    (/^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? "'" : "") +
    text.replaceAll('"', '""') +
    '"'
  );
}

export default function Trust({ scope, l }: { scope: Scope; l: number }) {
  const tabs = (Object.keys(labels) as Entity[]).filter((k) =>
    scope.rights.includes(moduleFor(k) + ".view"),
  );
  const [entity, setEntity] = useState<Entity>(tabs[0] ?? "members");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState("recent");
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState<TrustRow[]>([]);
  const [total, setTotal] = useState(0);
  const [dashboard, setDashboard] = useState<Dashboard>({});
  const [profile, setProfile] = useState<TrustRow>();
  const [form, edit] = useState<TrustRow>();
  const [versions, setVersions] = useState<Version[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [receipt, setReceipt] = useState<Fee>();
  const [refresh, reload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const t = (en: string, ta: string) => (l ? ta : en);
  const local = (label: Label) => label[l];
  const can = (capability: string) => scope.rights.includes(capability);
  const module = moduleFor(entity);
  const allowed = tabs.includes(entity);
  const filters =
    entity === "members"
      ? ["active", "inactive", "expired"]
      : entity === "actions"
        ? ["open", "done"]
        : ["draft", "review", "approved", "archived"];
  useEffect(() => {
    if (!client || !allowed) return;
    let active = true;
    setLoading(true);
    setRows([]);
    const timeout = setTimeout(
      () => {
        void client!
          .rpc("isss_trust_list", {
            entity,
            term: query.trim(),
            state: filter,
            sort_by: sort,
            page_from: offset,
          })
          .then(({ data, error }) => {
            if (!active) return;
            const valid =
              !error &&
              Array.isArray(data?.rows) &&
              Number.isInteger(data.total);
            setRows(valid ? data.rows : []);
            setTotal(valid ? data.total : 0);
            setLoading(false);
            if (!valid) setNotice("load");
          });
      },
      query ? 180 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [entity, query, filter, sort, offset, refresh, allowed]);
  useEffect(() => {
    let active = true;
    void client?.rpc("isss_trust_dashboard").then(({ data, error }) => {
      if (active && !error && data) setDashboard(data);
    });
    return () => {
      active = false;
    };
  }, [refresh]);
  const profileId = profile?.id;
  const profileKind = profile?.kind;
  const viewFees = can("finance.view");
  useEffect(() => {
    let active = true;
    if (profileId && profileKind === "documents")
      void client
        ?.rpc("isss_document_versions", { document_id: profileId })
        .then(({ data, error }) => {
          if (active) setVersions(!error && Array.isArray(data) ? data : []);
        });
    if (profileId && profileKind === "members" && viewFees)
      void client
        ?.rpc("isss_member_fees", { member_id: profileId })
        .then(({ data, error }) => {
          if (active) setFees(!error && Array.isArray(data) ? data : []);
        });
    return () => {
      active = false;
    };
  }, [profileId, profileKind, refresh, viewFees]);
  function switchTo(next: Entity, term = "") {
    setEntity(next);
    setQuery(term);
    setFilter("");
    setOffset(0);
    setProfile(undefined);
    edit(undefined);
    setFees([]);
    setVersions([]);
    setReceipt(undefined);
    setNotice("");
  }
  async function perform(task: () => Promise<void>, changed = true) {
    setBusy(true);
    setNotice("");
    try {
      await task();
      if (changed) reload((value) => value + 1);
      setNotice("ok");
    } catch {
      setNotice("error");
    } finally {
      setBusy(false);
    }
  }
  async function write(kind: Entity, action: string, payload: object) {
    const { error } = await client!.rpc("isss_trust_write", {
      entity: kind,
      action,
      payload,
    });
    if (error) throw error;
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const values = new FormData(event.currentTarget);
    const details = { ...form.details };
    for (const [key] of fields[form.kind])
      details[key] = String(values.get(key) ?? "").trim();
    void perform(async () => {
      await write(form.kind, "save", {
        ...form,
        title: values.get("title"),
        category: values.get("category") ?? "",
        status: values.get("status"),
        starts: values.get("starts"),
        ends: values.get("ends"),
        details,
      });
      edit(undefined);
      setProfile(undefined);
    });
  }
  async function upload(file: File, documentId: string) {
    const types: Record<string, { extension: string; signature: number[] }> = {
      "application/pdf": { extension: "pdf", signature: [37, 80, 68, 70, 45] },
      "image/png": {
        extension: "png",
        signature: [137, 80, 78, 71, 13, 10, 26, 10],
      },
      "image/jpeg": { extension: "jpg", signature: [255, 216, 255] },
    };
    const type = types[file.type];
    if (!type || file.size > 5242880 || !file.size) throw new Error();
    const bytes = new Uint8Array(
      await file.slice(0, type.signature.length).arrayBuffer(),
    );
    if (!type.signature.every((byte, i) => bytes[i] === byte))
      throw new Error();
    const asset = crypto.randomUUID() + "." + type.extension;
    const result = await client!.storage
      .from("isss-trust-documents")
      .upload(asset, file, { upsert: false });
    if (result.error) throw result.error;
    const linked = await client!.rpc("isss_document_version", {
      document_id: documentId,
      asset_key: asset,
    });
    if (linked.error) throw linked.error;
    setProfile(undefined);
  }
  function printPanel() {
    document.body.classList.add("trust-printing");
    try {
      window.print();
    } finally {
      document.body.classList.remove("trust-printing");
    }
  }
  return (
    <section id="trust-operations" className="publisher">
      <h2>{t("Trust operations", "அறக்கட்டளை நிர்வாகம்")}</h2>
      <dl className="trust-metrics">
        {dashboard.members && (
          <>
            <div>
              <dt>{t("Members", "உறுப்பினர்கள்")}</dt>
              <dd>{dashboard.members.total}</dd>
            </div>
            <div>
              <dt>{t("Active members", "செயலில் உள்ளவர்கள்")}</dt>
              <dd>{dashboard.members.active}</dd>
            </div>
            <div>
              <dt>{t("New in last 30 days", "கடந்த 30 நாட்களில் சேர்ந்தவர்கள்")}</dt>
              <dd>{dashboard.members.new}</dd>
            </div>
          </>
        )}
        {dashboard.committee !== undefined && (
          <div>
            <dt>{t("Current committee", "தற்போதைய குழு")}</dt>
            <dd>{dashboard.committee}</dd>
          </div>
        )}
        {dashboard.meetings !== undefined && (
          <div>
            <dt>{t("Upcoming meetings", "வரவிருக்கும் கூட்டங்கள்")}</dt>
            <dd>{dashboard.meetings}</dd>
          </div>
        )}
        {dashboard.actions !== undefined && (
          <div>
            <dt>{t("Outstanding actions", "நிலுவை நடவடிக்கைகள்")}</dt>
            <dd>{dashboard.actions}</dd>
          </div>
        )}
        <div>
          <dt>{t("Pending approvals", "நிலுவை ஒப்புதல்கள்")}</dt>
          <dd>{dashboard.approvals ?? 0}</dd>
        </div>
      </dl>
      {dashboard.activity?.length ? (
        <details>
          <summary>{t("Recent activity", "சமீபத்திய செயல்பாடுகள்")}</summary>
          <ul>
            {dashboard.activity.map((a, i) => (
              <li key={i}>
                {local(labels[a.kind])} · {a.action} ·{" "}
                {dateFormat(a.at_time, l)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <nav
        className="trust-tabs"
        aria-label={t("Trust modules", "அறக்கட்டளை பிரிவுகள்")}
      >
        {tabs.map((key) => (
          <button
            type="button"
            aria-pressed={key === entity}
            key={key}
            onClick={() => switchTo(key)}
          >
            {local(labels[key])}
          </button>
        ))}
      </nav>
      {!allowed ? null : (
        <>
          <h3>{local(labels[entity])}</h3>
          <div className="trust-tools">
            <Search
              label={t("Search records", "பதிவுகளைத் தேடு")}
              value={query}
              onChange={(v) => {
                setQuery(v.slice(0, 150));
                setOffset(0);
              }}
            />
            <label>
              {t("Status", "நிலை")}{" "}
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setOffset(0);
                }}
              >
                <option value="">{t("All", "அனைத்தும்")}</option>
                {filters.map((s) => (
                  <option value={s} key={s}>
                    {local(states[s])}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Sort by", "வரிசைப்படுத்து")}{" "}
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setOffset(0);
                }}
              >
                <option value="recent">
                  {t("Recently updated", "சமீபத்தில் புதுப்பித்தது")}
                </option>
                <option value="name">{t("Name", "பெயர்")}</option>
                {entity === "members" && (
                  <option value="number">
                    {t("Membership number", "உறுப்பினர் எண்")}
                  </option>
                )}
              </select>
            </label>
            {can(module + ".create") && entity !== "actions" && (
              <button
                onClick={() =>
                  edit({
                    ...empty,
                    kind: entity,
                    status: entity === "members" ? "active" : "draft",
                  })
                }
              >
                {t("New record", "புதிய பதிவு")}
              </button>
            )}
            {can(module + ".export") && (
              <button
                disabled={busy}
                onClick={() =>
                  void perform(async () => {
                    const { data, error } = await client!.rpc(
                      "isss_trust_list",
                      {
                        entity,
                        term: query.trim(),
                        state: filter,
                        sort_by: sort,
                        page_from: 0,
                        report: true,
                      },
                    );
                    if (error || data.total > data.rows.length)
                      throw new Error();
                    const headings = [
                      "Number",
                      "Name",
                      "Category",
                      "Status",
                      "Start",
                      "End",
                    ];
                    const lines = [
                      headings.map(csvCell).join(","),
                      ...data.rows.map((r: TrustRow) =>
                        [
                          r.member_number,
                          r.title,
                          r.category,
                          r.status,
                          r.starts,
                          r.ends,
                        ]
                          .map(csvCell)
                          .join(","),
                      ),
                    ];
                    download(
                      new Blob(["\uFEFF" + lines.join("\r\n")], {
                        type: "text/csv;charset=utf-8",
                      }),
                      entity + ".csv",
                    );
                  }, false)
                }
              >
                {t("Export report", "அறிக்கையை ஏற்றுமதி செய்")}
              </button>
            )}
          </div>
          <p role="status">
            {notice === "ok"
              ? t("Done.", "முடிந்தது.")
              : notice === "error" || notice === "load"
                ? t(
                    "The request failed. Check permissions, dates or the selected record and retry.",
                    "கோரிக்கை தோல்வியடைந்தது. அனுமதி மற்றும் விவரங்களைச் சரிபார்க்கவும்.",
                  )
                : ""}
          </p>
          <div className="matrix">
            <Table
              headers={[
                t("Name / title", "பெயர் / தலைப்பு"),
                t("Category", "வகை"),
                t("Status", "நிலை"),
                t("Start", "தொடக்கம்"),
              ]}
              empty={
                loading
                  ? t("Loading…", "ஏற்றுகிறது…")
                  : t("No matching records", "பொருந்தும் பதிவுகள் இல்லை")
              }
            >
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <button
                      onClick={() => {
                        setFees([]);
                        setVersions([]);
                        setReceipt(undefined);
                        setProfile(row);
                      }}
                    >
                      {row.member_number
                        ? "ISS-" + row.member_number + " · "
                        : ""}
                      {row.title}
                    </button>
                  </th>
                  <td>
                    {row.kind === "documents" && categories[row.category]
                      ? local(categories[row.category])
                      : row.category}
                  </td>
                  <td>
                    {local(
                      states[
                        row.kind === "members" &&
                        row.status === "active" &&
                        row.ends &&
                        row.ends < new Date().toISOString().slice(0, 10)
                          ? "expired"
                          : row.status
                      ],
                    )}
                  </td>
                  <td>{row.starts}</td>
                </tr>
              ))}
            </Table>
          </div>
          <div className="trust-tools">
            <button
              disabled={offset === 0 || loading}
              onClick={() => setOffset(offset - 20)}
            >
              {t("Previous", "முந்தையது")}
            </button>
            <span>
              {total ? offset + 1 : 0}–{Math.min(offset + 20, total)} / {total}
            </span>
            <button
              disabled={offset + 20 >= total || loading}
              onClick={() => setOffset(offset + 20)}
            >
              {t("Next", "அடுத்தது")}
            </button>
          </div>
        </>
      )}
      {form && (
        <form
          className="trust-form"
          key={form.kind + form.id + form.parent}
          onSubmit={save}
        >
          <h3>
            {form.id
              ? t("Edit record", "பதிவைத் திருத்து")
              : t("New record", "புதிய பதிவு")}{" "}
            · {local(labels[form.kind])}
          </h3>
          <label>
            {t("Name / title", "பெயர் / தலைப்பு")}{" "}
            <input
              name="title"
              defaultValue={form.title}
              maxLength={200}
              required
            />
          </label>
          {form.kind === "documents" ? (
            <label>
              {t("Category", "வகை")}{" "}
              <select
                name="category"
                defaultValue={form.category || "registration"}
              >
                {Object.entries(categories).map(([k, v]) => (
                  <option value={k} key={k}>
                    {local(v)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              {t("Category", "வகை")}{" "}
              <input
                name="category"
                defaultValue={form.category}
                maxLength={80}
              />
            </label>
          )}
          <label>
            {form.kind === "actions"
              ? t("Deadline", "காலக்கெடு")
              : form.kind === "members"
                ? t("Joining date", "இணைந்த தேதி")
                : t("Start date", "தொடக்க தேதி")}{" "}
            <input
              name="starts"
              type="date"
              defaultValue={form.starts}
              required
            />
          </label>
          {form.kind !== "actions" && (
            <label>
              {form.kind === "members"
                ? t("Expiry date", "காலாவதி தேதி")
                : t("End date", "முடிவு தேதி")}{" "}
              <input name="ends" type="date" defaultValue={form.ends ?? ""} />
            </label>
          )}
          {(form.kind === "members" || form.kind === "actions") && (
            <label>
              {t("Status", "நிலை")}{" "}
              <select name="status" defaultValue={form.status}>
                {(form.kind === "members"
                  ? ["active", "inactive", "expired"]
                  : ["open", "done"]
                ).map((s) => (
                  <option key={s} value={s}>
                    {local(states[s])}
                  </option>
                ))}
              </select>
            </label>
          )}
          {fields[form.kind].map(([key, en, ta, type]) => (
            <label key={key}>
              {t(en, ta)}
              {type || ["position", "member"].includes(key) ? (
                <input
                  name={key}
                  type={type ?? "text"}
                  defaultValue={form.details[key]}
                  maxLength={200}
                  required={
                    key === "position" ||
                    (form.kind === "actions" && key === "member")
                  }
                />
              ) : (
                <textarea
                  name={key}
                  defaultValue={form.details[key]}
                  maxLength={key === "responsibility" ? 500 : 6000}
                />
              )}
            </label>
          ))}
          <button disabled={busy}>{t("Save record", "பதிவைச் சேமி")}</button>
          <button type="button" onClick={() => edit(undefined)}>
            {t("Cancel", "ரத்து செய்")}
          </button>
        </form>
      )}
      {profile && (
        <section className="trust-profile">
          <h3>
            {profile.member_number
              ? "ISS-" + profile.member_number + " · "
              : ""}
            {profile.title}
          </h3>
          <p>
            {local(states[profile.status])} · {profile.starts}
            {profile.ends ? " – " + profile.ends : ""}
            {profile.category
              ? " · " +
                (categories[profile.category]
                  ? local(categories[profile.category])
                  : profile.category)
              : ""}
          </p>
          <dl>
            {fields[profile.kind]
              .filter(([key]) => profile.details[key])
              .map(([key, en, ta]) => (
                <div key={key}>
                  <dt>{t(en, ta)}</dt>
                  <dd>{profile.details[key]}</dd>
                </div>
              ))}
          </dl>
          {profile.kind === "members" && viewFees && (
            <>
              <h4>
                {t("Posted membership payments", "பதிவான உறுப்பினர் கட்டணங்கள்")}
              </h4>
              <ul>
                {fees.map((fee) => (
                  <li key={fee.id}>
                    ISS-{fee.period}-{fee.receipt} · {fee.date} · {fee.amount}{" "}
                    {fee.reversed ? t("(reversed)", "(திருப்பப்பட்டது)") : ""}
                    {can("finance.print") && (
                      <button type="button" onClick={() => setReceipt(fee)}>
                        {t("View receipt", "ரசீதைப் பார்")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {receipt && (
                <section>
                  <h4>
                    {t("Membership receipt", "உறுப்பினர் ரசீது")} · ISS-
                    {receipt.period}-{receipt.receipt}
                  </h4>
                  <p>
                    {receipt.date} · {receipt.amount}{" "}
                    {receipt.reversed ? t("(reversed)", "(திருப்பப்பட்டது)") : ""}
                  </p>
                  <button type="button" onClick={printPanel}>
                    {t("Print", "அச்சிடு")}
                  </button>
                </section>
              )}
              {can("members.edit") && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    void perform(async () => {
                      const r = await client!.rpc("isss_member_fee", {
                        member_id: profile.id,
                        fiscal_period: data.get("period"),
                        receipt_number: Number(data.get("receipt")),
                      });
                      if (r.error) throw r.error;
                    });
                  }}
                >
                  <label>
                    {t("ISS fiscal period", "ISS நிதிக் காலம்")}{" "}
                    <input name="period" required />
                  </label>
                  <label>
                    {t("Receipt number", "ரசீது எண்")}{" "}
                    <input name="receipt" type="number" min="1" required />
                  </label>
                  <button disabled={busy}>
                    {t("Link posted receipt", "பதிவான ரசீதை இணை")}
                  </button>
                </form>
              )}
            </>
          )}
          {profile.kind === "documents" && (
            <>
              <h4>{t("Version history", "பதிப்பு வரலாறு")}</h4>
              <ul>
                {versions.map((v) => (
                  <li key={v.revision}>
                    {t("Version", "பதிப்பு")} {v.revision} ·{" "}
                    {dateFormat(v.added, l)}{" "}
                    <button
                      disabled={busy}
                      onClick={() =>
                        void perform(async () => {
                          const r = await client!.storage
                            .from("isss-trust-documents")
                            .download(v.asset);
                          if (r.error || !r.data) throw new Error();
                          download(
                            r.data,
                            "document-v" +
                              v.revision +
                              "." +
                              v.asset.split(".").pop(),
                          );
                        }, false)
                      }
                    >
                      {t("Download", "பதிவிறக்கு")}
                    </button>
                  </li>
                ))}
              </ul>
              {["draft", "approved"].includes(profile.status) &&
                (can("documents.edit") || can("documents.create")) && (
                  <label>
                    {t("Upload new version", "புதிய பதிப்பைப் பதிவேற்று")}{" "}
                    <input
                      type="file"
                      accept="application/pdf,image/png,image/jpeg"
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void perform(() => upload(file, profile.id));
                      }}
                    />
                  </label>
                )}
            </>
          )}
          {profile.kind === "meetings" && (
            <>
              <button onClick={() => switchTo("actions", profile.id)}>
                {t("View follow-up actions", "தொடர் நடவடிக்கைகளைப் பார்")}
              </button>
              {profile.status === "approved" && can("meetings.create") && (
                <button
                  onClick={() =>
                    edit({
                      ...empty,
                      kind: "actions",
                      status: "open",
                      parent: profile.id,
                    })
                  }
                >
                  {t("Add follow-up", "தொடர் நடவடிக்கையைச் சேர்")}
                </button>
              )}
              {can("documents.view") && (
                <button onClick={() => switchTo("documents", profile.id)}>
                  {t("View attachments", "இணைப்புகளைப் பார்")}
                </button>
              )}
              {can("documents.view") && can("documents.create") && (
                <button
                  onClick={() =>
                    edit({
                      ...empty,
                      kind: "documents",
                      status: "draft",
                      category: "minutes",
                      details: { meeting: profile.id },
                    })
                  }
                >
                  {t("Add attachment", "இணைப்பைச் சேர்")}
                </button>
              )}
            </>
          )}
          {can(moduleFor(profile.kind) + ".print") && (
            <button onClick={printPanel}>
              {t("Print details", "விவரங்களை அச்சிடு")}
            </button>
          )}
          {can(moduleFor(profile.kind) + ".edit") &&
            ["active", "inactive", "expired", "draft", "open", "done"].includes(
              profile.status,
            ) && (
              <button onClick={() => edit(profile)}>
                {t("Edit", "திருத்து")}
              </button>
            )}
          {(["committee", "meetings", "documents"] as Entity[]).includes(
            profile.kind,
          ) &&
            (profile.status === "draft"
              ? ["submit"]
              : profile.status === "review"
                ? ["approve", "reject"]
                : profile.status === "approved"
                  ? ["publish", "archive"]
                  : []
            )
              .filter((action) =>
                action === "submit"
                  ? can(moduleFor(profile.kind) + ".create") ||
                    can(moduleFor(profile.kind) + ".edit")
                  : action === "publish"
                    ? profile.kind === "committee" &&
                      !profile.published &&
                      can("committee.publish")
                    : can(
                        moduleFor(profile.kind) +
                          "." +
                          (action === "archive" ? "edit" : action),
                      ),
              )
              .map((action) => {
                const text: Record<string, Label> = {
                  submit: ["Submit for review", "மதிப்பாய்விற்கு அனுப்பு"],
                  approve: ["Approve", "ஒப்புதல் அளி"],
                  reject: ["Return to draft", "வரைவுக்குத் திருப்பு"],
                  publish: [
                    "Publish approved details",
                    "ஒப்புதல் பெற்ற விவரங்களை வெளியிடு",
                  ],
                  archive: ["Archive", "காப்பகப்படுத்து"],
                };
                return (
                  <button
                    key={action}
                    disabled={busy}
                    onClick={() =>
                      void perform(async () => {
                        await write(profile.kind, action, {
                          id: profile.id,
                          version: profile.version,
                        });
                        setProfile(undefined);
                      })
                    }
                  >
                    {local(text[action])}
                  </button>
                );
              })}
          <button
            onClick={() => {
              setProfile(undefined);
              setReceipt(undefined);
            }}
          >
            {t("Close profile", "விவரங்களை மூடு")}
          </button>
        </section>
      )}
    </section>
  );
}

export function PublicCommittee({ l }: { l: number }) {
  const [rows, setRows] = useState<
    { name: string; position: string; responsibility: string }[]
  >([]);
  useEffect(() => {
    let active = true;
    void client?.rpc("isss_committee_public").then(({ data, error }) => {
      if (active && !error && Array.isArray(data)) setRows(data);
    });
    return () => {
      active = false;
    };
  }, []);
  return (
    rows.length > 0 && (
      <section className="wrap">
        <h2>{l ? "அறக்கட்டளைக் குழு" : "Trust committee"}</h2>
        <ul>
          {rows.map((row, i) => (
            <li key={i}>
              <strong>{row.name}</strong> · {row.position}
              {row.responsibility ? " — " + row.responsibility : ""}
            </li>
          ))}
        </ul>
      </section>
    )
  );
}
