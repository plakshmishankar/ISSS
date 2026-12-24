import { useEffect, useRef, useState, type FormEvent } from "react";
import { Table } from "./Directory";
import { client, type Scope } from "./identity";
import type { Org } from "./config";

type T = (en: string, ta: string) => string;
type Account = { code: string; label: string; kind: string; active: boolean };
type Period = { period: string; starts: string; ends: string; closed: boolean };
type Catalog = { accounts: Account[]; periods: Period[] };
type Entry = {
  org: Org;
  request_id: string;
  period: string;
  entry_date: string;
  exact_amount: string;
  journal_no: number;
  receipt_no: number | null;
  voucher_no: number | null;
  reference: string | null;
  debit: string;
  credit: string;
  dk: string;
  ck: string;
  memo: string;
  category: string;
  transfer_id: string | null;
  evidence: string | null;
  reconciled: boolean;
  reverses: string | null;
};
type AccountBalance = {
  org: Org;
  account: string;
  kind: string;
  opening: string;
  debit: string;
  credit: string;
  closing: string;
};
type Report = {
  total: number;
  rows: Entry[];
  accounts: AccountBalance[];
  monthly: { month: string; income: string; expense: string }[];
  income: string;
  expense: string;
  transfer_pairs_eliminated: number;
  unmatched_transfer_legs: number;
  programmes: {
    programme: string;
    allocated: string;
    actual: string;
    variance: string;
  }[];
};
type Queue = {
  request_id: string;
  maker: string;
  approved: boolean | null;
  payment: boolean;
  welfare: boolean;
  debit: string;
  credit: string;
  amount: string;
  memo: string;
  entry_date: string;
  reason: string | null;
  category?: string | null;
};
type Transfer = {
  id: string;
  source: Org;
  destination: Org;
  entry_date: string;
  amount: string;
  reason: string;
  maker: string;
  state: string;
  decided_here: boolean;
  reverses: string | null;
  reversed: boolean;
  journal_no: number | null;
  statement_reference: string | null;
};
type Budget = {
  id: string;
  period: string;
  title: string;
  kind: string;
  amount: string;
  actual: string;
  committed: string;
  available: string;
  variance: string;
  maker: string;
  approved: boolean | null;
  reason: string | null;
  programme: string | null;
  event: string | null;
};
type Voucher = {
  org: Org;
  period: string;
  receipt: number | null;
  voucher: number | null;
  amount: string;
  date: string;
  memo: string;
  reference: string | null;
  reversed: boolean;
};
const empty: Catalog = { accounts: [], periods: [] };
const fiscalYear = () => {
  const y = new Date(),
    start = y.getMonth() >= 3 ? y.getFullYear() : y.getFullYear() - 1;
  return {
    code: start + "-" + (start + 1),
    starts: start + "-04-01",
    ends: start + 1 + "-03-31",
  };
};
const localDay = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const accountKinds = [
  "cash",
  "bank",
  "asset",
  "liability",
  "equity",
  "income",
  "expense",
  "clearing",
];
const sectionLabels: Record<string, [string, string]> = {
  general: ["General ledger", "பொதுப் பேரேடு"],
  cash: ["Cash book", "ரொக்கப் புத்தகம்"],
  bank: ["Bank book", "வங்கிப் புத்தகம்"],
  receipts: ["Receipts", "ரசீதுகள்"],
  payments: ["Payments", "செலுத்தல்கள்"],
  donations: ["Donations", "நன்கொடைகள்"],
  membership: ["Membership income", "உறுப்பினர் வருமானம்"],
  welfare: ["Welfare expenditure", "நலத் திட்டச் செலவு"],
  transfers: ["Internal transfers", "உள் பணமாற்றங்கள்"],
};
const categories = [
  "Donations",
  "Contributions",
  "Membership fees",
  "Event collections",
  "Sponsorships",
  "Fundraising",
  "Welfare expenditure",
  "Scholarships",
  "Community assistance",
  "Administration",
  "Event expenses",
  "Maintenance",
];
const asData = (event: FormEvent<HTMLFormElement>) =>
  Object.fromEntries(new FormData(event.currentTarget));
const fileTypes: Record<string, { ext: string; bytes: number[] }> = {
  "application/pdf": { ext: "pdf", bytes: [37, 80, 68, 70, 45] },
  "image/png": { ext: "png", bytes: [137, 80, 78, 71, 13, 10, 26, 10] },
  "image/jpeg": { ext: "jpg", bytes: [255, 216, 255] },
};
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function xml(v: unknown) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function cell(v: unknown) {
  return (
    '"' +
    String(v ?? "")
      .replace(/^[\s]*[=+@-]|^[\t\r\n]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  );
}
async function evidence(file: FormDataEntryValue | undefined) {
  if (!(file instanceof File) || !file.size) return null;
  const signature = fileTypes[file.type];
  if (!signature || file.size > 5242880) throw new Error();
  const bytes = new Uint8Array(
    await file.slice(0, signature.bytes.length).arrayBuffer(),
  );
  if (!signature.bytes.every((byte, i) => bytes[i] === byte)) throw new Error();
  const asset = crypto.randomUUID() + "." + signature.ext;
  const r = await client!.storage
    .from("isss-finance-evidence")
    .upload(asset, file, { upsert: false });
  if (r.error) throw r.error;
  return asset;
}
function Text({
  label,
  name,
  type = "text",
  value,
  required = true,
}: {
  label: string;
  name: string;
  type?: string;
  value?: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}{" "}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={value}
        step={type === "number" ? "0.01" : undefined}
        maxLength={type === "text" ? 500 : undefined}
      />
    </label>
  );
}
function Select({
  label,
  name,
  options,
  required = true,
}: {
  label: string;
  name: string;
  options: [string, string][];
  required?: boolean;
}) {
  return (
    <label>
      {label}{" "}
      <select name={name} required={required}>
        <option value="">—</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
const accountOptions = (
  catalog: Catalog,
  kinds?: string[],
): [string, string][] =>
  catalog.accounts
    .filter((a) => a.active && (!kinds || kinds.includes(a.kind)))
    .map((a) => [a.code, a.label + " · " + a.code]);
const periodOptions = (catalog: Catalog): [string, string][] =>
  catalog.periods.filter((p) => !p.closed).map((p) => [p.period, p.period]);

export default function FinanceWorkspace({
  scope,
  scopes,
  self,
  l,
}: {
  scope: Scope;
  scopes: Scope[];
  self: string;
  l: number;
}) {
  const t: T = (en, ta) => (l ? ta : en);
  const can = (right: string) => scope.rights.includes(right);
  const other = scopes.find((s) => s.org !== scope.org);
  const both = (right: string) =>
    can(right) &&
    !!other?.rights.includes(right) &&
    !!other.rights.includes("finance.view");
  const token = useRef<string | undefined>(undefined);
  const uploaded = useRef<
    { request: string; file: string; asset: string | null } | undefined
  >(undefined);
  const [tab, setTab] = useState("report");
  const [catalog, setCatalog] = useState<Catalog>(empty);
  const [otherCatalog, setOtherCatalog] = useState<Catalog>(empty);
  const [queue, setQueue] = useState<Queue[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [transferReverse, setTransferReverse] = useState<Transfer>();
  const [entryReverse, setEntryReverse] = useState<Entry>();
  const [approve, setApprove] = useState<Queue>();
  const [pairAction, setPairAction] = useState<Transfer>();
  const [reconcile, setReconcile] = useState<Entry>();
  const [doc, setDoc] = useState<Voucher>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [refresh, reload] = useState(0);
  const [combined, setCombined] = useState(false);
  const [criteria, setCriteria] = useState({
    period: "",
    pap_period: "",
    from: "",
    to: "",
    account: "",
    category: "",
    section: "general",
    search: "",
  });
  const [offset, setOffset] = useState(0);
  const [report, setReport] = useState<Report>();
  const [print, setPrint] = useState<Report>();
  const [budgetKind, setBudgetKind] = useState("annual");
  const [projects, setProjects] = useState<{
    programmes: [string, string][];
    events: [string, string][];
  }>({ programmes: [], events: [] });
  const reportScope = combined ? "consolidated" : scope.org;
  useEffect(() => {
    let active = true;
    const receive = <Data,>(
      name: string,
      handler: (d: Data) => void,
      org = scope.org,
    ) =>
      void client?.rpc(name, { scope: org }).then(({ data, error }) => {
        if (active && !error && data) handler(data as Data);
      });
    receive<Catalog>("isss_finance_catalog", (d) => {
      if (Array.isArray(d.accounts) && Array.isArray(d.periods)) setCatalog(d);
    });
    if (other?.rights.includes("finance.view"))
      receive<Catalog>(
        "isss_finance_catalog",
        (d) => {
          if (Array.isArray(d.accounts) && Array.isArray(d.periods))
            setOtherCatalog(d);
        },
        other.org,
      );
    if (tab === "queue")
      receive("isss_finance_queue", (d) => setQueue(Array.isArray(d) ? d : []));
    if (tab === "transfers")
      receive("isss_finance_transfers", (d) =>
        setTransfers(Array.isArray(d) ? d : []),
      );
    if (scope.org === "iss" && (tab === "budget" || tab === "queue"))
      receive("isss_finance_budgets", (d) =>
        setBudgets(Array.isArray(d) ? d : []),
      );
    if (tab === "budget" && scope.org === "iss") {
      void client
        ?.rpc("isss_finance_budget_targets")
        .then(({ data, error }) => {
          if (active && !error && data) setProjects(data);
        });
    }
    return () => {
      active = false;
    };
  }, [scope.org, other, refresh, tab]);
  useEffect(() => {
    if (tab !== "report") return;
    let active = true;
    setReport(undefined);
    void client
      ?.rpc("isss_finance_report", {
        scope: reportScope,
        filters: { ...criteria, offset },
      })
      .then(({ data, error }) => {
        if (active && !error && Array.isArray(data?.rows)) setReport(data);
        if (active && error) setNotice("error");
      });
    return () => {
      active = false;
    };
  }, [reportScope, criteria, offset, refresh, tab]);
  async function rpc(name: string, args: object) {
    const { data, error } = await client!.rpc(name, args);
    if (error) throw error;
    return data;
  }
  async function run(task: () => Promise<void>, updated = true) {
    setBusy(true);
    setNotice("");
    try {
      await task();
      setNotice("ok");
      if (updated) reload((v) => v + 1);
    } catch {
      setNotice("error");
    } finally {
      setBusy(false);
    }
  }
  function submit(
    handler: (data: Record<string, FormDataEntryValue>) => Promise<void>,
  ) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const data = asData(e);
      void run(() => handler(data));
    };
  }
  function printScreen() {
    requestAnimationFrame(() => {
      document.body.classList.add("finance-printing");
      try {
        window.print();
      } finally {
        document.body.classList.remove("finance-printing");
      }
    });
  }
  async function output(format: "csv" | "excel" | "pdf" | "print") {
    const data: Report = await rpc("isss_finance_report", {
      scope: reportScope,
      filters: {
        ...criteria,
        mode: format === "print" ? "print" : "export",
        offset: 0,
      },
    });
    if (format === "print") {
      setDoc(undefined);
      setPrint(data);
      printScreen();
      return;
    }
    if (data.total > data.rows.length) throw new Error();
    const lines = [
      [
        "Scope",
        reportScope,
        "Currency",
        "INR",
        "From",
        criteria.from,
        "To",
        criteria.to,
      ],
      [
        "Income",
        data.income,
        "Expenditure",
        data.expense,
        "Eliminated transfers",
        data.transfer_pairs_eliminated,
      ],
      [
        "Organisation",
        "Date",
        "Journal",
        "Receipt",
        "Voucher",
        "Debit",
        "Credit",
        "INR",
        "Category",
        "Memo",
      ],
      ...data.rows.map((r) => [
        r.org,
        r.entry_date,
        r.journal_no,
        r.receipt_no,
        r.voucher_no,
        r.debit,
        r.credit,
        r.exact_amount,
        r.category,
        r.memo,
      ]),
      [
        "Organisation",
        "Account",
        "Type",
        "Opening",
        "Debits",
        "Credits",
        "Closing",
      ],
      ...data.accounts.map((r) => [
        r.org,
        r.account,
        r.kind,
        r.opening,
        r.debit,
        r.credit,
        r.closing,
      ]),
      ["Month", "Income", "Expenditure"],
      ...data.monthly.map((r) => [r.month, r.income, r.expense]),
      ["Programme", "Budget", "Actual", "Variance"],
      ...data.programmes.map((r) => [
        r.programme,
        r.allocated,
        r.actual,
        r.variance,
      ]),
    ];
    if (format === "csv") {
      download(
        new Blob(
          ["\uFEFF" + lines.map((row) => row.map(cell).join(",")).join("\r\n")],
          { type: "text/csv;charset=utf-8" },
        ),
        "isss-" + reportScope + ".csv",
      );
    } else if (format === "excel") {
      const rows = lines
        .map(
          (row) =>
            "<Row>" +
            row
              .map(
                (v) =>
                  '<Cell><Data ss:Type="String">' + xml(v) + "</Data></Cell>",
              )
              .join("") +
            "</Row>",
        )
        .join("");
      download(
        new Blob(
          [
            '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="ISSS report"><Table>' +
              rows +
              "</Table></Worksheet></Workbook>",
          ],
          { type: "application/vnd.ms-excel" },
        ),
        "isss-" + reportScope + ".xml",
      );
    } else {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "landscape" }),
        canvas = document.createElement("canvas");
      canvas.width = 1500;
      canvas.height = 955;
      const ctx = canvas.getContext("2d")!;
      for (let start = 0; start < lines.length; start += 40) {
        if (start) pdf.addPage();
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#162c26";
        ctx.font = "17px system-ui";
        ctx.fillText(
          "ISSS · " +
            reportScope.toUpperCase() +
            " · INR · " +
            (1 + Math.floor(start / 40)),
          18,
          27,
        );
        lines.slice(start, start + 40).forEach((row, index) => {
          const width = (canvas.width - 30) / Math.max(row.length, 4);
          row.forEach((v, col) =>
            ctx.fillText(
              String(v ?? ""),
              18 + width * col,
              52 + index * 22,
              width - 8,
            ),
          );
        });
        pdf.addImage(canvas, "PNG", 8, 8, 281, 182, undefined, "FAST");
      }
      pdf.save("isss-" + reportScope + ".pdf");
    }
  }
  const fy = fiscalYear();
  const renderRows = (items: Entry[], controls: boolean) => (
    <div className="matrix">
      <Table
        headers={[
          t("Date / journal", "தேதி / பேரேடு"),
          t("Accounts", "கணக்குகள்"),
          t("Amount · INR", "தொகை · INR"),
          t("Category / reference", "வகை / குறிப்பு"),
        ]}
        empty={t("No posted entries.", "பதிவான பரிவர்த்தனைகள் இல்லை.")}
      >
        {items.map((row) => (
          <tr key={row.org + row.request_id}>
            <th scope="row">
              {row.entry_date} · {row.org.toUpperCase()}-{row.period}-
              {row.journal_no}
            </th>
            <td>
              {row.debit} / {row.credit}
            </td>
            <td>{row.exact_amount}</td>
            <td>
              {row.category} · {row.memo}
              {row.reference && " · " + row.reference}
              {row.reconciled && " ✓"}
              {controls && (
                <>
                  {row.org === scope.org &&
                    can("finance.print") &&
                    (row.receipt_no || row.voucher_no) && (
                      <button
                        onClick={() =>
                          void run(async () => {
                            const r = await rpc("isss_finance_document", {
                              scope: row.org,
                              token: row.request_id,
                            });
                            if (!r) throw new Error();
                            setPrint(undefined);
                            setDoc(r);
                          }, false)
                        }
                      >
                        {t("Receipt / voucher", "ரசீது / செலுத்தல் சான்று")}
                      </button>
                    )}
                  {row.org === scope.org &&
                    row.evidence &&
                    can("finance.execute") && (
                      <button
                        onClick={() =>
                          void run(async () => {
                            const r = await client!.storage
                              .from("isss-finance-evidence")
                              .download(row.evidence!);
                            if (r.error || !r.data) throw new Error();
                            download(
                              r.data,
                              "evidence-" +
                                row.org +
                                "-" +
                                row.journal_no +
                                "." +
                                row.evidence!.split(".").pop(),
                            );
                          }, false)
                        }
                      >
                        {t("Payment evidence", "செலுத்தல் ஆதாரம்")}
                      </button>
                    )}
                  {row.org === scope.org &&
                    can("finance.edit") &&
                    ["cash", "bank"].some((kind) =>
                      [row.dk, row.ck].includes(kind),
                    ) && (
                      <button onClick={() => setReconcile(row)}>
                        {t("Reconcile", "இணக்கச் சரிபார்ப்பு")}
                      </button>
                    )}
                  {(scope.org === "iss" ||
                    (row.category === "Opening balance" &&
                      can("settings.manage"))) &&
                    row.org === scope.org &&
                    can("finance.reverse") &&
                    !row.transfer_id &&
                    !row.reverses && (
                      <button
                        onClick={() => {
                          setEntryReverse(row);
                          token.current = undefined;
                        }}
                      >
                        {t("Reverse entry", "பதிவைத் திருப்பு")}
                      </button>
                    )}
                </>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
  return (
    <section id="trust-finance" className="publisher">
      <h2>
        {scope.org.toUpperCase()} ·{" "}
        {t("Finance and reporting", "நிதி மற்றும் அறிக்கைகள்")}
      </h2>
      <p role="status">
        {notice === "ok"
          ? t("Saved.", "சேமிக்கப்பட்டது.")
          : notice === "error"
            ? t(
                "Operation rejected. Check permissions, dates, amounts and approval status.",
                "செயல் நிராகரிக்கப்பட்டது. அனுமதி, தேதி, தொகை மற்றும் ஒப்புதல் நிலையைச் சரிபார்க்கவும்.",
              )
            : ""}
      </p>
      <nav
        className="trust-tabs"
        aria-label={t("Finance modules", "நிதிப் பிரிவுகள்")}
      >
        {[
          ["report", t("Reports", "அறிக்கைகள்")],
          [
            "queue",
            scope.org === "iss"
              ? t("Trust approvals", "அறக்கட்டளை ஒப்புதல்கள்")
              : t("Opening balances", "தொடக்க இருப்புகள்"),
          ],
          ["transfers", t("Transfers", "பணமாற்றங்கள்")],
          ["budget", t("Budgets", "வரவு செலவுத் திட்டங்கள்")],
          ["setup", t("Accounts and years", "கணக்குகள் மற்றும் ஆண்டுகள்")],
        ]
          .filter(([key]) => scope.org === "iss" || key !== "budget")
          .map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => {
                setTab(key);
                setNotice("");
              }}
            >
              {label}
            </button>
          ))}
      </nav>
      {tab === "report" && (
        <>
          {both("finance.consolidate") && (
            <label>
              <input
                type="checkbox"
                checked={combined}
                onChange={(e) => {
                  setCombined(e.target.checked);
                  setOffset(0);
                  setCriteria({
                    ...criteria,
                    period: "",
                    pap_period: "",
                    account: "",
                  });
                }}
              />{" "}
              {t("Consolidate ISS and PAP", "ISS மற்றும் PAP ஒருங்கிணைப்பு")}
            </label>
          )}
          <form
            className="trust-form"
            onSubmit={(e) => {
              e.preventDefault();
              setCriteria(asData(e) as typeof criteria);
              setOffset(0);
            }}
          >
            <Select
              key={reportScope + "period"}
              label={
                combined
                  ? "ISS · " + t("Financial year", "நிதி ஆண்டு")
                  : t("Financial year", "நிதி ஆண்டு")
              }
              name="period"
              required={false}
              options={(combined && scope.org === "pap"
                ? otherCatalog
                : catalog
              ).periods.map((p) => [p.period, p.period])}
            />
            {combined && (
              <Select
                label="PAP · FY"
                name="pap_period"
                required={false}
                options={(scope.org === "pap"
                  ? catalog
                  : otherCatalog
                ).periods.map((p) => [p.period, p.period])}
              />
            )}
            <Text
              label={t("From", "முதல்")}
              type="date"
              name="from"
              required={false}
            />
            <Text
              label={t("Through", "வரை")}
              type="date"
              name="to"
              required={false}
            />
            <Text
              label={t("Account code", "கணக்கு குறியீடு")}
              name="account"
              required={false}
            />
            <Text
              label={t("Category", "வகை")}
              name="category"
              required={false}
            />
            <Text
              label={t("Search memo / reference", "குறிப்பு / எண்ணைத் தேடு")}
              name="search"
              required={false}
            />
            <label>
              {t("Report", "அறிக்கை")}{" "}
              <select name="section">
                {Object.entries(sectionLabels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v[l]}
                  </option>
                ))}
              </select>
            </label>
            <button>{t("Apply filters", "வடிப்பான்களைப் பயன்படுத்து")}</button>
          </form>
          {report && (
            <>
              <dl className="trust-metrics">
                <div>
                  <dt>{t("Income", "வருமானம்")}</dt>
                  <dd>₹{report.income}</dd>
                </div>
                <div>
                  <dt>{t("Expenditure", "செலவு")}</dt>
                  <dd>₹{report.expense}</dd>
                </div>
                {combined && (
                  <>
                    <div>
                      <dt>{t("Eliminated pairs", "நீக்கப்பட்ட இணைகள்")}</dt>
                      <dd>{report.transfer_pairs_eliminated}</dd>
                    </div>
                    <div>
                      <dt>
                        {t(
                          "Unmatched transfer legs in filter",
                          "வடிப்பில் இணைக்கப்படாத மாற்றங்கள்",
                        )}
                      </dt>
                      <dd>{report.unmatched_transfer_legs}</dd>
                    </div>
                  </>
                )}
              </dl>
              {renderRows(report.rows, true)}
              <div className="trust-tools">
                <button
                  disabled={offset === 0}
                  onClick={() => setOffset(offset - 200)}
                >
                  {t("Previous", "முந்தையது")}
                </button>
                <span>
                  {report.total ? offset + 1 : 0}–
                  {Math.min(offset + 200, report.total)} / {report.total}
                </span>
                <button
                  disabled={offset + 200 >= report.total}
                  onClick={() => setOffset(offset + 200)}
                >
                  {t("Next", "அடுத்தது")}
                </button>
                {(combined ? both("finance.print") : can("finance.print")) && (
                  <button
                    disabled={busy}
                    onClick={() => void run(() => output("print"), false)}
                  >
                    {t("Print report", "அறிக்கையை அச்சிடு")}
                  </button>
                )}
                {(combined ? both("finance.export") : can("finance.export")) &&
                  (["csv", "excel", "pdf"] as const).map((format) => (
                    <button
                      key={format}
                      disabled={busy}
                      onClick={() => void run(() => output(format), false)}
                    >
                      {format === "excel" ? "Excel" : format.toUpperCase()}
                    </button>
                  ))}
              </div>
              <details>
                <summary>{t("Trial balance", "சோதனை இருப்பு")}</summary>
                <div className="matrix">
                  <Table
                    headers={[
                      t("Account", "கணக்கு"),
                      t("Opening", "தொடக்க இருப்பு"),
                      t("Debit", "பற்று"),
                      t("Credit", "வரவு"),
                      t("Closing", "முடிவு இருப்பு"),
                    ]}
                    empty="—"
                  >
                    {report.accounts.map((r) => (
                      <tr key={r.org + r.account}>
                        <th scope="row">
                          {r.org.toUpperCase()} · {r.account}
                        </th>
                        <td>{r.opening}</td>
                        <td>{r.debit}</td>
                        <td>{r.credit}</td>
                        <td>{r.closing}</td>
                      </tr>
                    ))}
                  </Table>
                </div>
              </details>
              <details>
                <summary>{t("Monthly summary", "மாதச் சுருக்கம்")}</summary>
                <Table
                  headers={[
                    t("Month", "மாதம்"),
                    t("Income", "வருமானம்"),
                    t("Expense", "செலவு"),
                  ]}
                  empty="—"
                >
                  {report.monthly.map((s) => (
                    <tr key={s.month}>
                      <th scope="row">{s.month}</th>
                      <td>{s.income}</td>
                      <td>{s.expense}</td>
                    </tr>
                  ))}
                </Table>
              </details>
              <details>
                <summary>
                  {t(
                    "Programme budget vs expenditure",
                    "திட்ட நிதி மற்றும் செலவு",
                  )}
                </summary>
                <Table
                  headers={[
                    t("Programme", "திட்டம்"),
                    t("Allocated", "ஒதுக்கீடு"),
                    t("Actual", "உண்மைச் செலவு"),
                    t("Variance", "வேறுபாடு"),
                  ]}
                  empty="—"
                >
                  {report.programmes.map((p, i) => (
                    <tr key={i}>
                      <th scope="row">{p.programme}</th>
                      <td>{p.allocated}</td>
                      <td>{p.actual}</td>
                      <td>{p.variance}</td>
                    </tr>
                  ))}
                </Table>
              </details>
            </>
          )}
          {reconcile && (
            <form
              className="trust-form"
              onSubmit={submit(async (data) => {
                await rpc("isss_finance_reconcile", {
                  scope: scope.org,
                  token: reconcile.request_id,
                  account_code: data.account,
                  statement_day: data.date,
                  statement_ref: data.reference,
                  statement_amount: data.amount,
                });
                setReconcile(undefined);
              })}
            >
              <h3>
                {t("Reconcile journal", "பேரேடு இணக்கச் சரிபார்ப்பு")} ·{" "}
                {reconcile.journal_no}
              </h3>
              <Select
                label={t("Statement account", "அறிக்கை கணக்கு")}
                name="account"
                options={(
                  [
                    [reconcile.debit, reconcile.dk],
                    [reconcile.credit, reconcile.ck],
                  ] as [string, string][]
                )
                  .filter(([, kind]) => ["cash", "bank"].includes(kind))
                  .map(([code]) => [code, code])}
              />
              <Text
                label={t("Statement date", "அறிக்கை தேதி")}
                name="date"
                type="date"
                value={localDay()}
              />
              <Text
                label={t("Statement reference", "அறிக்கை குறிப்பு")}
                name="reference"
              />
              <Text
                label={t(
                  "Signed amount (credit outflow = negative)",
                  "குறியுடனான தொகை (வெளியேற்றம் எதிர்மறை)",
                )}
                name="amount"
                type="number"
              />
              <button disabled={busy}>
                {t("Confirm match", "இணைப்பை உறுதிப்படுத்து")}
              </button>
              <button type="button" onClick={() => setReconcile(undefined)}>
                {t("Cancel", "ரத்து செய்")}
              </button>
            </form>
          )}
          {entryReverse && (
            <form
              className="trust-form"
              onSubmit={submit(async (data) => {
                if (scope.org === "pap")
                  await rpc("isss_finance_opening", {
                    scope: "pap",
                    token: (token.current ??= crypto.randomUUID()),
                    terms: {
                      period: data.period,
                      date: data.date,
                      debit: entryReverse.credit,
                      credit: entryReverse.debit,
                      amount: entryReverse.exact_amount,
                      memo: data.reason,
                      original_id: entryReverse.request_id,
                    },
                  });
                else
                  await rpc("isss_submit", {
                    scope: "iss",
                    token: (token.current ??= crypto.randomUUID()),
                    fy: data.period,
                    booked: data.date,
                    debit_account: entryReverse.credit,
                    credit_account: entryReverse.debit,
                    value: entryReverse.exact_amount,
                    description: data.reason,
                    issue_receipt: false,
                    original_id: entryReverse.request_id,
                  });
                token.current = undefined;
                setEntryReverse(undefined);
                setTab("queue");
              })}
            >
              <h3>
                {t("Request compensating entry", "ஈடு செய்யும் பதிவைக் கோரு")}
              </h3>
              <Select
                label={t("Financial year", "நிதி ஆண்டு")}
                name="period"
                options={periodOptions(catalog)}
              />
              <Text
                label={t("Entry date", "பதிவு தேதி")}
                name="date"
                type="date"
                value={localDay()}
              />
              <Text label={t("Reason", "காரணம்")} name="reason" />
              <button disabled={busy}>
                {t("Submit reversal", "திருப்பத்தைச் சமர்ப்பி")}
              </button>
              <button type="button" onClick={() => setEntryReverse(undefined)}>
                {t("Cancel", "ரத்து செய்")}
              </button>
            </form>
          )}
        </>
      )}
      {tab === "queue" && (
        <>
          {scope.org === "iss" && can("finance.create") && (
            <details>
              <summary>
                {t("New trust journal", "புதிய அறக்கட்டளைப் பதிவு")}
              </summary>
              <form
                className="trust-form"
                onSubmit={submit(async (data) => {
                  await rpc("isss_finance_submit", {
                    token: (token.current ??= crypto.randomUUID()),
                    data: { ...data, opening: data.opening === "on" },
                  });
                  token.current = undefined;
                })}
              >
                <Select
                  label={t("Financial year", "நிதி ஆண்டு")}
                  name="period"
                  options={periodOptions(catalog)}
                />
                <Text
                  label={t("Entry date", "பதிவு தேதி")}
                  name="date"
                  type="date"
                  value={localDay()}
                />
                <Select
                  label={t("Debit account", "பற்று கணக்கு")}
                  name="debit"
                  options={accountOptions(catalog)}
                />
                <Select
                  label={t("Credit account", "வரவு கணக்கு")}
                  name="credit"
                  options={accountOptions(catalog)}
                />
                <Text
                  label={t("Amount · INR", "தொகை · INR")}
                  name="amount"
                  type="number"
                />
                <label>
                  {t("Income or expense category", "வருமானம் அல்லது செலவு வகை")}{" "}
                  <input
                    name="category"
                    list="trust-finance-categories"
                    required
                    maxLength={100}
                  />
                  <datalist id="trust-finance-categories">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
                <Text
                  label={t("Source reference", "மூல குறிப்பு")}
                  name="reference"
                  required={false}
                />
                <Text label={t("Memo", "குறிப்பு")} name="memo" />
                <Select
                  label={t(
                    "Approved budget (optional)",
                    "ஒப்புதல் பெற்ற நிதி (விருப்பம்)",
                  )}
                  name="budget"
                  required={false}
                  options={budgets
                    .filter((b) => b.approved)
                    .map((b) => [b.id, b.period + " · " + b.title])}
                />
                <label>
                  <input name="opening" type="checkbox" />{" "}
                  {t(
                    "Opening balance against equity",
                    "மூலதனத்திற்கு எதிரான தொடக்க இருப்பு",
                  )}
                </label>
                <button disabled={busy}>
                  {t(
                    "Submit for independent approval",
                    "சுயாதீன ஒப்புதலுக்குச் சமர்ப்பி",
                  )}
                </button>
              </form>
            </details>
          )}
          {scope.org === "pap" &&
            can("finance.create") &&
            can("settings.manage") && (
              <form
                className="trust-form"
                onSubmit={submit(async (terms) => {
                  await rpc("isss_finance_opening", {
                    scope: "pap",
                    token: (token.current ??= crypto.randomUUID()),
                    terms,
                  });
                  token.current = undefined;
                })}
              >
                <h3>
                  {t(
                    "Opening balance against equity",
                    "மூலதனத்திற்கு எதிரான தொடக்க இருப்பு",
                  )}
                </h3>
                <Select
                  label={t("Financial year", "நிதி ஆண்டு")}
                  name="period"
                  options={periodOptions(catalog)}
                />
                <Text
                  label={t(
                    "First day of financial year",
                    "நிதியாண்டின் முதல் நாள்",
                  )}
                  type="date"
                  name="date"
                />
                <Select
                  label={t("Debit account", "பற்று கணக்கு")}
                  name="debit"
                  options={accountOptions(catalog, [
                    "cash",
                    "bank",
                    "asset",
                    "liability",
                    "equity",
                  ])}
                />
                <Select
                  label={t("Credit account", "வரவு கணக்கு")}
                  name="credit"
                  options={accountOptions(catalog, [
                    "cash",
                    "bank",
                    "asset",
                    "liability",
                    "equity",
                  ])}
                />
                <Text
                  label={t("Amount · INR", "தொகை · INR")}
                  type="number"
                  name="amount"
                />
                <Text label={t("Memo", "குறிப்பு")} name="memo" />
                <button disabled={busy}>
                  {t(
                    "Submit for independent approval",
                    "சுயாதீன ஒப்புதலுக்குச் சமர்ப்பி",
                  )}
                </button>
              </form>
            )}
          <h3>
            {t("Approval and execution queue", "ஒப்புதல் மற்றும் செயலாக்க வரிசை")}
          </h3>
          <div className="matrix">
            <Table
              headers={[
                t("Entry", "பதிவு"),
                t("Amount · INR", "தொகை · INR"),
                t("Status", "நிலை"),
              ]}
              empty="—"
            >
              {queue
                .filter(
                  (row) =>
                    scope.org === "iss" ||
                    row.category === "Opening balance" ||
                    row.category === "Opening reversal",
                )
                .map((row) => (
                  <tr key={row.request_id}>
                    <th scope="row">
                      {row.entry_date} · {row.memo}
                    </th>
                    <td>{row.amount}</td>
                    <td>
                      {row.approved === null
                        ? t("Awaiting approval", "ஒப்புதல் நிலுவை")
                        : row.approved
                          ? t("Approved", "ஒப்புதல் பெற்றது")
                          : t("Rejected", "நிராகரிக்கப்பட்டது")}
                      {row.approved === null &&
                        row.maker !== self &&
                        (can("finance.approve") || can("finance.reject")) && (
                          <button onClick={() => setApprove(row)}>
                            {t("Review entry", "பதிவை மதிப்பாய்வு செய்")}
                          </button>
                        )}
                      {row.approved && can("finance.execute") && (
                        <button onClick={() => setApprove(row)}>
                          {row.payment
                            ? t(
                                "Record payment and post",
                                "செலுத்தலைப் பதிவு செய்",
                              )
                            : t("Post journal", "பேரேட்டில் பதிவு செய்")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </Table>
          </div>
          {approve && (
            <form
              className="trust-form"
              onSubmit={(e) => {
                e.preventDefault();
                const data = asData(e);
                const action = (
                  e.nativeEvent as SubmitEvent
                ).submitter?.getAttribute("value");
                void run(async () => {
                  if (action === "approve" || action === "reject") {
                    const note = data.exception
                      ? "Budget exception: " + data.note
                      : data.note;
                    await rpc("isss_decide", {
                      scope: scope.org,
                      token: approve.request_id,
                      accept: action === "approve",
                      note,
                    });
                  } else if (approve.payment) {
                    const file =
                      data.evidence instanceof File ? data.evidence : undefined;
                    const identity = file?.size
                      ? [file.name, file.size, file.lastModified].join(":")
                      : "";
                    if (
                      uploaded.current?.request !== approve.request_id ||
                      uploaded.current.file !== identity
                    ) {
                      uploaded.current = {
                        request: approve.request_id,
                        file: identity,
                        asset: await evidence(file),
                      };
                    }
                    await rpc("isss_finance_execute", {
                      scope: "iss",
                      token: approve.request_id,
                      payment_ref: data.reference,
                      evidence: uploaded.current.asset,
                    });
                    uploaded.current = undefined;
                  } else
                    await rpc("isss_post", {
                      scope: scope.org,
                      token: approve.request_id,
                    });
                  setApprove(undefined);
                });
              }}
            >
              <h3>
                {approve.memo} · ₹{approve.amount}
              </h3>
              <p>
                {approve.debit} / {approve.credit}
              </p>
              {approve.approved === null ? (
                <>
                  <Text
                    label={t("Decision reason", "முடிவு காரணம்")}
                    name="note"
                  />
                  {can("finance.approve") && (
                    <>
                      <label>
                        <input name="exception" type="checkbox" />{" "}
                        {t(
                          "Document a permitted budget exception",
                          "அனுமதிக்கப்பட்ட நிதி விதிவிலக்கு",
                        )}
                      </label>
                      <button value="approve" disabled={busy}>
                        {t("Approve", "ஒப்புதல் அளி")}
                      </button>
                    </>
                  )}
                  {can("finance.reject") && (
                    <button value="reject" disabled={busy}>
                      {t("Reject", "நிராகரி")}
                    </button>
                  )}
                </>
              ) : (
                <>
                  {approve.payment && (
                    <>
                      <Text
                        label={t("Actual payment reference", "செலுத்தல் குறிப்பு")}
                        name="reference"
                      />
                      <label>
                        {t("Supporting document", "ஆதார ஆவணம்")}{" "}
                        <input
                          type="file"
                          name="evidence"
                          accept="application/pdf,image/png,image/jpeg"
                          required={approve.welfare}
                        />
                      </label>
                      <p>
                        {t(
                          "Records a payment made outside ISSS. No funds are moved.",
                          "ISSS இற்கு வெளியே செய்யப்பட்ட செலுத்தலைப் பதிவு செய்கிறது. பணம் அனுப்பப்படாது.",
                        )}
                      </p>
                    </>
                  )}
                  <button value="post" disabled={busy}>
                    {t(
                      "Confirm journal posting",
                      "பேரேட்டுப் பதிவை உறுதிப்படுத்து",
                    )}
                  </button>
                </>
              )}
              <button type="button" onClick={() => setApprove(undefined)}>
                {t("Cancel", "ரத்து செய்")}
              </button>
            </form>
          )}
        </>
      )}
      {tab === "transfers" && (
        <>
          {(both("finance.create") || transferReverse) && (
            <details open={!!transferReverse}>
              <summary>
                {transferReverse
                  ? t("Reverse both legs", "இரண்டு பதிவுகளையும் திருப்பு")
                  : t("New ISS/PAP transfer", "புதிய ISS/PAP பணமாற்றம்")}
              </summary>
              <form
                className="trust-form"
                key={transferReverse?.id ?? "new"}
                onSubmit={submit(async (data) => {
                  const source = transferReverse?.source ?? scope.org,
                    destination = transferReverse?.destination ?? other?.org;
                  await rpc("isss_finance_transfer", {
                    token: (token.current ??= crypto.randomUUID()),
                    action: "request",
                    data: {
                      ...data,
                      source,
                      destination,
                      reverses: transferReverse?.id,
                    },
                  });
                  token.current = undefined;
                  setTransferReverse(undefined);
                })}
              >
                <p>
                  {(transferReverse?.source ?? scope.org).toUpperCase()} →{" "}
                  {(transferReverse?.destination ?? other?.org)?.toUpperCase()}
                </p>
                {(
                  [
                    ["source", transferReverse?.source ?? scope.org],
                    ["destination", transferReverse?.destination ?? other?.org],
                  ] as const
                ).map(([key, org]) => {
                  const ledger = org === scope.org ? catalog : otherCatalog;
                  return (
                    <fieldset key={key}>
                      <legend>{org?.toUpperCase()}</legend>
                      <Select
                        label={t("Financial year", "நிதி ஆண்டு")}
                        name={key + "_period"}
                        options={periodOptions(ledger)}
                      />
                      {!transferReverse && (
                        <>
                          <Select
                            label={t(
                              "Cash / bank account",
                              "ரொக்கம் / வங்கிக் கணக்கு",
                            )}
                            name={key + "_cash"}
                            options={accountOptions(ledger, ["cash", "bank"])}
                          />
                          <Select
                            label={t("Clearing account", "இடைநிலைக் கணக்கு")}
                            name={key + "_clearing"}
                            options={accountOptions(ledger, ["clearing"])}
                          />
                        </>
                      )}
                    </fieldset>
                  );
                })}
                <Text
                  label={t("Entry date", "பதிவு தேதி")}
                  type="date"
                  name="date"
                  value={localDay()}
                />
                {!transferReverse && (
                  <Text
                    label={t("Amount · INR", "தொகை · INR")}
                    type="number"
                    name="amount"
                  />
                )}
                <Text label={t("Reason", "காரணம்")} name="note" />
                <button disabled={busy}>
                  {t("Request paired transfer", "இணைந்த பணமாற்றத்தைக் கோரு")}
                </button>
                {transferReverse && (
                  <button
                    type="button"
                    onClick={() => setTransferReverse(undefined)}
                  >
                    {t("Cancel reversal", "திருப்பத்தை ரத்து செய்")}
                  </button>
                )}
              </form>
            </details>
          )}
          <div className="matrix">
            <Table
              headers={[
                t("Transfer", "பணமாற்றம்"),
                t("Amount · INR", "தொகை · INR"),
                t("Status", "நிலை"),
              ]}
              empty="—"
            >
              {transfers.map((pair) => (
                <tr key={pair.id}>
                  <th scope="row">
                    {pair.entry_date} · {pair.source.toUpperCase()} →{" "}
                    {pair.destination.toUpperCase()} · {pair.reason}
                  </th>
                  <td>{pair.amount}</td>
                  <td>
                    {
                      (
                        {
                          awaiting_approval: t(
                            "Waiting for both approvals",
                            "இரண்டு ஒப்புதல்களும் நிலுவை",
                          ),
                          approved: t("Approved", "ஒப்புதல் பெற்றது"),
                          rejected: t("Rejected", "நிராகரிக்கப்பட்டது"),
                          posted: t("Posted", "பதிவானது"),
                        } as Record<string, string>
                      )[pair.state]
                    }{" "}
                    {pair.journal_no && " · #" + pair.journal_no}{" "}
                    {pair.statement_reference &&
                      " · " + pair.statement_reference}
                    {pair.reversed && t(" · Reversed", " · திருப்பப்பட்டது")}
                    {pair.state === "awaiting_approval" &&
                      !pair.decided_here &&
                      pair.maker !== self &&
                      (can("finance.approve") || can("finance.reject")) && (
                        <button onClick={() => setPairAction(pair)}>
                          {t(
                            "Decide for this organisation",
                            "இந்த நிறுவனத்திற்கான முடிவு",
                          )}
                        </button>
                      )}
                    {pair.state === "approved" && both("finance.execute") && (
                      <button onClick={() => setPairAction(pair)}>
                        {t("Confirm transfer and post", "மாற்றத்தை உறுதிப்படுத்து")}
                      </button>
                    )}
                    {pair.state === "posted" &&
                      !pair.reversed &&
                      !pair.reverses &&
                      both("finance.reverse") && (
                        <button
                          onClick={() => {
                            token.current = undefined;
                            setTransferReverse(pair);
                          }}
                        >
                          {t(
                            "Request paired reversal",
                            "இணைந்த திருப்பத்தைக் கோரு",
                          )}
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </Table>
          </div>
          {pairAction && (
            <form
              className="trust-form"
              onSubmit={(e) => {
                e.preventDefault();
                const data = asData(e);
                const action = (
                  e.nativeEvent as SubmitEvent
                ).submitter?.getAttribute("value");
                void run(async () => {
                  await rpc("isss_finance_transfer", {
                    token: pairAction.id,
                    action,
                    data: { ...data, scope: scope.org },
                  });
                  setPairAction(undefined);
                });
              }}
            >
              <Text
                label={
                  pairAction.state === "approved"
                    ? t(
                        "Transfer confirmation reference",
                        "பணமாற்ற உறுதி குறிப்பு",
                      )
                    : t("Decision reason", "முடிவு காரணம்")
                }
                name="note"
              />
              {pairAction.state === "approved" ? (
                <button value="post" disabled={busy}>
                  {t("Post both legs", "இரண்டு பதிவுகளையும் செய்")}
                </button>
              ) : (
                <>
                  {can("finance.approve") && (
                    <button value="approve" disabled={busy}>
                      {t("Approve", "ஒப்புதல் அளி")}
                    </button>
                  )}
                  {can("finance.reject") && (
                    <button value="reject" disabled={busy}>
                      {t("Reject", "நிராகரி")}
                    </button>
                  )}
                </>
              )}
              <button type="button" onClick={() => setPairAction(undefined)}>
                {t("Cancel", "ரத்து செய்")}
              </button>
            </form>
          )}
        </>
      )}
      {tab === "budget" && scope.org === "iss" && (
        <>
          {can("finance.create") && (
            <form
              className="trust-form"
              onSubmit={submit((data) =>
                rpc("isss_finance_budget", { action: "request", data }),
              )}
            >
              <h3>{t("Propose budget", "வரவு செலவுத் திட்டத்தை முன்மொழி")}</h3>
              <Text label={t("Budget name", "நிதித் திட்டப் பெயர்")} name="title" />
              <Select
                label={t("Financial year", "நிதி ஆண்டு")}
                name="period"
                options={periodOptions(catalog)}
              />
              <label>
                {t("Budget type", "நிதித் திட்ட வகை")}{" "}
                <select
                  name="kind"
                  value={budgetKind}
                  onChange={(e) => setBudgetKind(e.target.value)}
                >
                  <option value="annual">{t("Annual", "ஆண்டு")}</option>
                  <option value="programme">{t("Programme", "திட்டம்")}</option>
                  <option value="event">{t("Event", "நிகழ்வு")}</option>
                </select>
              </label>
              {budgetKind !== "annual" && (
                <>
                  <Select
                    label={t(
                      "Approved annual budget",
                      "ஒப்புதல் பெற்ற ஆண்டு திட்டம்",
                    )}
                    name="parent"
                    options={budgets
                      .filter((b) => b.kind === "annual" && b.approved)
                      .map((b) => [b.id, b.title + " · " + b.period])}
                  />
                  <Select
                    label={
                      budgetKind === "programme"
                        ? t("Programme", "திட்டம்")
                        : t("Event", "நிகழ்வு")
                    }
                    name={budgetKind}
                    options={
                      budgetKind === "programme"
                        ? projects.programmes
                        : projects.events
                    }
                  />
                </>
              )}
              <Text
                label={t("Allocation · INR", "ஒதுக்கீடு · INR")}
                type="number"
                name="amount"
              />
              <label>
                <input type="checkbox" name="allow_exception" />{" "}
                {t(
                  "Allow documented exceptions",
                  "ஆவணப்படுத்தப்பட்ட விதிவிலக்குகளை அனுமதி",
                )}
              </label>
              <button disabled={busy}>
                {t("Submit budget", "நிதித் திட்டத்தைச் சமர்ப்பி")}
              </button>
            </form>
          )}
          <div className="matrix">
            <Table
              headers={[
                t("Budget", "நிதித் திட்டம்"),
                t("Allocated", "ஒதுக்கீடு"),
                t("Committed", "உறுதி"),
                t("Actual", "உண்மைச் செலவு"),
                t("Available", "மீதம்"),
                t("Budget variance", "நிதி வேறுபாடு"),
              ]}
              empty="—"
            >
              {budgets.map((b) => (
                <tr key={b.id}>
                  <th scope="row">
                    {b.period} · {b.title} ·{" "}
                    {b.approved === null
                      ? t("Pending", "நிலுவை")
                      : b.approved
                        ? t("Approved", "ஒப்புதல்")
                        : t("Rejected", "நிராகரிப்பு")}
                    {b.approved === null &&
                      b.maker !== self &&
                      (can("finance.approve") || can("finance.reject")) && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const data = asData(e),
                              action = (
                                e.nativeEvent as SubmitEvent
                              ).submitter?.getAttribute("value");
                            void run(() =>
                              rpc("isss_finance_budget", {
                                action,
                                data: { ...data, id: b.id },
                              }),
                            );
                          }}
                        >
                          <Text
                            label={t("Decision reason", "முடிவு காரணம்")}
                            name="note"
                          />
                          {can("finance.approve") && (
                            <button value="approve" disabled={busy}>
                              {t("Approve", "ஒப்புதல் அளி")}
                            </button>
                          )}
                          {can("finance.reject") && (
                            <button value="reject" disabled={busy}>
                              {t("Reject", "நிராகரி")}
                            </button>
                          )}
                        </form>
                      )}
                  </th>
                  <td>{b.amount}</td>
                  <td>{b.committed}</td>
                  <td>{b.actual}</td>
                  <td>{b.available}</td>
                  <td>{b.variance}</td>
                </tr>
              ))}
            </Table>
          </div>
        </>
      )}
      {tab === "setup" && (
        <>
          <h3>{t("Chart of accounts", "கணக்குப் பட்டியல்")}</h3>
          <Table
            headers={[
              t("Code", "குறியீடு"),
              t("Account", "கணக்கு"),
              t("Type", "வகை"),
              t("Status", "நிலை"),
            ]}
            empty="—"
          >
            {catalog.accounts.map((a) => (
              <tr key={a.code}>
                <th scope="row">{a.code}</th>
                <td>{a.label}</td>
                <td>{a.kind}</td>
                <td>
                  {a.active ? t("Active", "செயலில்") : t("Inactive", "செயலற்றது")}
                </td>
              </tr>
            ))}
          </Table>
          {can("settings.manage") && (
            <form
              className="trust-form"
              onSubmit={submit((data) =>
                rpc("isss_finance_setup", {
                  scope: scope.org,
                  action: "account",
                  data: { ...data, active: data.active === "yes" },
                }),
              )}
            >
              <Text
                label={t(
                  "Account code (existing or new)",
                  "கணக்கு குறியீடு (புதியது அல்லது உள்ளது)",
                )}
                name="code"
              />
              <Text label={t("Account label", "கணக்கு பெயர்")} name="label" />
              <Select
                label={t("Account type", "கணக்கு வகை")}
                name="kind"
                options={accountKinds.map((k) => [k, k])}
              />
              <label>
                {t("Status", "நிலை")}{" "}
                <select name="active">
                  <option value="yes">{t("Active", "செயலில்")}</option>
                  <option value="no">{t("Inactive", "செயலற்றது")}</option>
                </select>
              </label>
              <button disabled={busy}>
                {t("Save account", "கணக்கைச் சேமி")}
              </button>
            </form>
          )}
          <h3>{t("Financial years", "நிதி ஆண்டுகள்")}</h3>
          <Table
            headers={[
              t("Year", "ஆண்டு"),
              t("Starts", "தொடக்கம்"),
              t("Ends", "முடிவு"),
              t("Status", "நிலை"),
            ]}
            empty="—"
          >
            {catalog.periods.map((p) => (
              <tr key={p.period}>
                <th scope="row">{p.period}</th>
                <td>{p.starts}</td>
                <td>{p.ends}</td>
                <td>
                  {p.closed ? t("Closed", "மூடப்பட்டது") : t("Open", "திறந்தது")}
                </td>
              </tr>
            ))}
          </Table>
          {can("settings.manage") && (
            <>
              <form
                className="trust-form"
                onSubmit={submit((data) =>
                  rpc("isss_finance_setup", {
                    scope: scope.org,
                    action: "period",
                    data,
                  }),
                )}
              >
                <Text
                  label={t("Year code", "ஆண்டு குறியீடு")}
                  name="period"
                  value={fy.code}
                />
                <Text
                  label={t("Starts", "தொடக்கம்")}
                  type="date"
                  name="starts"
                  value={fy.starts}
                />
                <Text
                  label={t("Ends", "முடிவு")}
                  type="date"
                  name="ends"
                  value={fy.ends}
                />
                <button disabled={busy}>
                  {t("Open financial year", "நிதி ஆண்டைத் திற")}
                </button>
              </form>
              {can("finance.execute") && (
                <form
                  className="trust-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = asData(e);
                    if (
                      confirm(
                        t(
                          "Close this financial year? New journals will be refused.",
                          "இந்த நிதி ஆண்டை மூடவா? புதிய பதிவுகள் மறுக்கப்படும்.",
                        ),
                      )
                    )
                      void run(() =>
                        rpc("isss_finance_setup", {
                          scope: scope.org,
                          action: "close",
                          data,
                        }),
                      );
                  }}
                >
                  <Select
                    label={t("Year to close", "மூட வேண்டிய ஆண்டு")}
                    name="period"
                    options={periodOptions(catalog)}
                  />
                  <Text
                    label={t("Closing reason", "மூடுவதற்கான காரணம்")}
                    name="reason"
                  />
                  <button disabled={busy}>
                    {t("Close year", "ஆண்டை மூடு")}
                  </button>
                </form>
              )}
            </>
          )}
        </>
      )}
      {doc && (
        <section className="finance-print-sheet">
          <h3>
            {doc.org.toUpperCase()} ·{" "}
            {doc.receipt
              ? t("Receipt", "ரசீது")
              : t("Payment voucher", "செலுத்தல் சான்று")}{" "}
            · {doc.period}-{doc.receipt ?? doc.voucher}
          </h3>
          <p>
            {doc.date} · ₹{doc.amount} · {doc.memo}
          </p>
          <p>{doc.reference}</p>
          {doc.reversed && <p>{t("Reversed", "திருப்பப்பட்டது")}</p>}
          <button onClick={printScreen}>{t("Print", "அச்சிடு")}</button>
          <button onClick={() => setDoc(undefined)}>
            {t("Close", "மூடு")}
          </button>
        </section>
      )}
      {print && (
        <section className="finance-print-sheet">
          <h3>
            {reportScope.toUpperCase()} · {t("Financial report", "நிதி அறிக்கை")}{" "}
            · INR
          </h3>
          <p>
            {criteria.from || "—"} – {criteria.to || "—"} ·{" "}
            {t("Income", "வருமானம்")} ₹{print.income} ·{" "}
            {t("Expenditure", "செலவு")} ₹{print.expense}
          </p>
          {print.total > print.rows.length && (
            <p>
              {t(
                "Showing the first 200 entries. Use an authorised export or a narrower range for details.",
                "முதல் 200 பதிவுகள் காட்டப்படுகின்றன. விவரங்களுக்கு ஏற்றுமதி அல்லது குறுகிய காலத்தைப் பயன்படுத்து.",
              )}
            </p>
          )}
          {renderRows(print.rows, false)}
          <button onClick={() => setPrint(undefined)}>
            {t("Close", "மூடு")}
          </button>
        </section>
      )}
    </section>
  );
}
