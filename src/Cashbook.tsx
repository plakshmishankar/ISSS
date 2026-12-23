import { useEffect, useState, useRef } from "react";
import { client, type Scope } from "./identity";
import { orgs } from "./config";
import "./cash.css";

type Item = {
  id: string;
  date: string;
  amount: string;
  memo: string;
  maker: string;
  kind: string;
  channel: string;
  reference: string;
  booking: string | null;
  direction: number;
  approved: boolean | null;
  reason: string | null;
  journal: number | null;
  receipt: number | null;
  original: string | null;
  reversed: boolean;
  match: string | null;
};
type Book = {
  periods: string[];
  bookings: {
    id: string;
    label: string;
    status: string;
    total: string;
    paid: string;
    due: string;
  }[];
  items: Item[];
};
type Receipt = Pick<
  Item,
  "date" | "amount" | "reference" | "memo" | "channel" | "booking" | "reversed"
> & { period: string; number: number };
function net(rows: Item[]) {
  const cents = rows.reduce(
    (n, r) => n + BigInt(r.amount.replace(".", "")) * BigInt(r.direction),
    0n,
  );
  const abs = cents < 0n ? -cents : cents;
  return (
    (cents < 0n ? "-" : "") +
    String(abs / 100n) +
    "." +
    String(abs % 100n).padStart(2, "0")
  );
}
export default function Cashbook({
  scope,
  self,
  l,
}: {
  scope: Scope;
  self: string;
  l: number;
}) {
  const t = (en: string, ta: string) => (l ? ta : en);
  const can = (key: string) => scope.rights.includes("finance." + key);
  const org = scope.org;
  const [fy, period] = useState("");
  const [book, setBook] = useState<Book>();
  const [revision, load] = useState(0);
  const [busy, wait] = useState(false);
  const [message, report] = useState("");
  const [kind, select] = useState(can("create") ? "payment" : "refund");
  const [booking, choose] = useState("");
  const [filter, search] = useState("");
  const [receipt, show] = useState<Receipt>();
  const token = useRef(crypto.randomUUID());
  const failure = t(
    "Unable to complete. Check permissions, account setup, balance and reference.",
    "அனுமதி, கணக்குகள், இருப்பு மற்றும் குறிப்பைச் சரிபார்க்கவும்.",
  );
  useEffect(() => {
    let live = true;
    setBook(undefined);
    client!
      .rpc("isss_cashbook", { scope: org, fy })
      .single<Book>()
      .then(({ data, error }) => {
        if (!live) return;
        if (!data || error) {
          report(
            error?.code === "PGRST202"
              ? t(
                  "Hall finance migration required.",
                  "நிதித் தரவுத்தளப் புதுப்பிப்பு தேவை.",
                )
              : failure,
          );
          return;
        }
        if (!fy && data.periods.length) period(data.periods[0]);
        else setBook(data);
      });
    return () => {
      live = false;
    };
  }, [fy, revision, org, failure]);
  async function send(name: string, args: object) {
    if (busy) return;
    wait(true);
    const { error, data } = await client!.rpc(name, { scope: org, ...args });
    wait(false);
    if (error) {
      report(
        error.code === "23505"
          ? t(
              "Duplicate reference or completed action.",
              "குறிப்பு ஏற்கனவே உள்ளது.",
            )
          : failure,
      );
      return;
    }
    if (name === "isss_receipt") {
      if (data) show(data);
      else report(failure);
      return;
    }
    token.current = crypto.randomUUID();
    report(t("Saved", "சேமிக்கப்பட்டது"));
    load((n) => n + 1);
  }
  const selected = book?.bookings.find((b) => b.id === booking);
  const linked = kind === "payment" || kind === "refund";
  const kinds: Record<string, string> = {
    payment: t("Booking payment", "முன்பதிவுக் கட்டணம்"),
    income: t("Other income", "இதர வரவு"),
    expense: t("Expense", "செலவு"),
    refund: t("Refund", "பணம் திரும்ப வழங்குதல்"),
    reversal: t("Reversal", "எதிர்ப்பதிவு"),
  };
  const posted = book?.items.filter((r) => r.journal) ?? [];
  const labels = { cash: t("Cash", "ரொக்கம்"), bank: t("Bank", "வங்கி") };
  function reason(name: string, r: Item, accept?: boolean) {
    const note = prompt(
      name === "isss_match"
        ? t("Statement or cash-count reference", "சரிபார்ப்புக் குறிப்பு")
        : t("Decision reason", "முடிவுக்கான காரணம்"),
    )?.trim();
    if (note)
      void send(name, {
        token: r.id,
        ...(name === "isss_match" ? { evidence: note } : { accept, note }),
      });
  }
  return (
    <section className="cash" id="finance">
      <div className="cashbar">
        <h2>{t("Hall finance", "மண்டப நிதி")}</h2>
        <button
          disabled={busy}
          onClick={() => {
            report("");
            load((n) => n + 1);
          }}
        >
          {t("Refresh", "புதுப்பி")}
        </button>
      </div>
      <p role="status">
        {message || (!book ? t("Loading…", "ஏற்றுகிறது…") : "")}
      </p>
      {book &&
        (!fy ? (
          <p>
            {t("No fiscal periods configured.", "நிதியாண்டு அமைக்கப்படவில்லை.")}
          </p>
        ) : (
          <>
            <label>
              {t("Fiscal period", "நிதியாண்டு")}{" "}
              <select
                value={fy}
                disabled={busy}
                onChange={(e) => {
                  period(e.target.value);
                  report("");
                }}
              >
                {book.periods.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <div className="totals">
              <div>
                {t("Money in", "வரவு")}
                <strong>{net(posted.filter((r) => r.direction === 1))}</strong>
              </div>
              <div>
                {t("Money out", "செலவு")}
                <strong>{net(posted.filter((r) => r.direction === -1))}</strong>
              </div>
              {(["cash", "bank"] as const).map((ch) => (
                <div key={ch}>
                  {labels[ch]} · {t("Net", "நிகரம்")}
                  <strong>{net(posted.filter((r) => r.channel === ch))}</strong>
                </div>
              ))}
              <div>
                {t("Unmatched", "சரிபார்க்காதவை")}
                <strong>{posted.filter((r) => !r.match).length}</strong>
              </div>
            </div>
            {can("create") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fields = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  if (confirm(kinds[kind] + " · " + fields.value + "?"))
                    void send("isss_cash", {
                      ...fields,
                      fy,
                      token: token.current,
                      kind,
                      booking: linked ? booking : null,
                    });
                }}
              >
                <label>
                  {t("Transaction", "பரிவர்த்தனை")}
                  <select value={kind} onChange={(e) => select(e.target.value)}>
                    {Object.entries(kinds)
                      .filter(
                        ([k]) =>
                          k !== "reversal" &&
                          (k === "refund"
                            ? can("reverse") && can("create")
                            : can("create")),
                      )
                      .map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                  </select>
                </label>
                {linked && (
                  <label>
                    {t("Booking", "முன்பதிவு")}
                    <select
                      value={booking}
                      required
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">—</option>
                      {book.bookings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label} · {b.status}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {linked && selected && (
                  <p>
                    {t(
                      "Charge / Paid / Difference",
                      "கட்டணம் / செலுத்தியது / வேறுபாடு",
                    )}
                    : {selected.total} / {selected.paid} / {selected.due}
                  </p>
                )}
                <label>
                  {t("Method", "முறை")}
                  <select name="channel">
                    <option value="cash">{labels.cash}</option>
                    <option value="bank">{labels.bank}</option>
                  </select>
                </label>
                <label>
                  {t("Entry date", "தேதி")}
                  <input type="date" name="booked" required />
                </label>
                <label>
                  {t("Amount", "தொகை")}
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    name="value"
                    required
                  />
                </label>
                <label>
                  {t("Unique reference", "தனிக் குறிப்பு")}
                  <input name="reference" required maxLength={120} />
                </label>
                <label>
                  {t("Description", "விளக்கம்")}
                  <input name="description" required maxLength={500} />
                </label>
                <button className="btn" disabled={busy}>
                  {t("Submit for approval", "ஒப்புதலுக்கு அனுப்பு")}
                </button>
              </form>
            )}
            <h3>{t("Requests and ledger", "கோரிக்கைகளும் பேரேடும்")}</h3>
            <select
              aria-label={t("Filter", "வடிகட்டி")}
              value={filter}
              onChange={(e) => search(e.target.value)}
            >
              <option value="">{t("All entries", "அனைத்தும்")}</option>
              <option value="pending">
                {t("Awaiting approval", "ஒப்புதல் தேவை")}
              </option>
              <option value="ready">
                {t("Ready to post", "பதிவுக்குத் தயார்")}
              </option>
              <option value="open">{t("Unmatched", "சரிபார்க்காதவை")}</option>
              <option value="posted">{t("Posted", "பதிவானவை")}</option>
            </select>

            {!book.items.length && (
              <p>{t("No entries yet.", "பதிவுகள் இல்லை.")}</p>
            )}
            {book.items
              .filter(
                (r) =>
                  !filter ||
                  (filter === "open"
                    ? r.journal && !r.match
                    : filter === "posted"
                      ? r.journal
                      : filter === "pending"
                        ? r.approved === null
                        : r.approved && !r.journal),
              )
              .map((r) => (
                <article key={r.id}>
                  <strong>
                    {r.date} · {kinds[r.kind]} ·{" "}
                    {r.channel === "bank" ? labels.bank : labels.cash} ·{" "}
                    {r.amount}
                  </strong>
                  <p>
                    {r.reference} · {r.memo}{" "}
                    {r.booking &&
                      " · " +
                        book.bookings.find((b) => b.id === r.booking)?.label}
                  </p>
                  {r.original && (
                    <p>
                      {t("Reverses", "மூலப் பதிவு")}:{" "}
                      {book.items.find((i) => i.id === r.original)?.reference ??
                        r.original}
                    </p>
                  )}
                  <p>
                    {r.journal
                      ? "#" + r.journal
                      : r.approved === null
                        ? t("Pending", "நிலுவை")
                        : r.approved
                          ? t("Approved", "ஒப்புதல்")
                          : t("Rejected", "மறுப்பு")}{" "}
                    {r.reason} {r.match && "✓ " + r.match}{" "}
                    {r.reversed && t("Reversed", "திரும்பப் பதிவானது")}
                  </p>
                  {r.approved === null && self !== r.maker && (
                    <>
                      {can("approve") && (
                        <button
                          disabled={busy}
                          onClick={() => reason("isss_decide", r, true)}
                        >
                          {t("Approve", "ஒப்புதல்")}
                        </button>
                      )}
                      {can("reject") && (
                        <button
                          disabled={busy}
                          onClick={() => reason("isss_decide", r, false)}
                        >
                          {t("Reject", "நிராகரி")}
                        </button>
                      )}
                    </>
                  )}
                  {r.approved && !r.journal && can("execute") && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (confirm(t("Post to ledger?", "பேரேட்டில் பதிவிடவா?")))
                          void send("isss_post", { token: r.id });
                      }}
                    >
                      {t("Post", "பதிவிடு")}
                    </button>
                  )}
                  {r.journal && (
                    <>
                      {!r.match && can("execute") && (
                        <button
                          disabled={busy}
                          onClick={() => reason("isss_match", r)}
                        >
                          {t("Reconcile", "சரிபார்")}
                        </button>
                      )}
                      {r.receipt && can("print") && (
                        <button
                          disabled={busy}
                          onClick={() => send("isss_receipt", { token: r.id })}
                        >
                          {t("Receipt", "ரசீது")} #{r.receipt}
                        </button>
                      )}
                      {!r.original && !r.reversed && can("reverse") && (
                        <details>
                          <summary>
                            {t("Request reversal", "எதிர்ப்பதிவு கோரிக்கை")}
                          </summary>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const fields = Object.fromEntries(
                                new FormData(e.currentTarget),
                              );
                              if (
                                confirm(
                                  t("Submit reversal?", "எதிர்ப்பதிவு அனுப்பவா?"),
                                )
                              )
                                void send("isss_cash", {
                                  ...fields,
                                  token: token.current,
                                  kind: "reversal",
                                  original_id: r.id,
                                  booking: r.booking,
                                  channel: r.channel,
                                  value: r.amount,
                                });
                            }}
                          >
                            <select
                              aria-label="Reversal period"
                              name="fy"
                              defaultValue={fy}
                            >
                              {book.periods.map((p) => (
                                <option key={p}>{p}</option>
                              ))}
                            </select>
                            <input
                              name="booked"
                              aria-label="Reversal date"
                              type="date"
                              min={r.date}
                              required
                            />
                            <input
                              name="description"
                              placeholder={t("Reason", "காரணம்")}
                              required
                              maxLength={500}
                            />
                            <input
                              name="reference"
                              placeholder={t(
                                "Unique reference",
                                "தனிக் குறிப்பு",
                              )}
                              required
                              maxLength={120}
                            />
                            <button disabled={busy}>
                              {t("Submit reversal", "அனுப்பு")}
                            </button>
                          </form>
                        </details>
                      )}
                    </>
                  )}
                </article>
              ))}
          </>
        ))}
      {receipt && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onClose={() => show(undefined)}
        >
          <h2>{orgs[org][l]}</h2>
          <h3>
            {t("Receipt", "ரசீது")} · {org.toUpperCase()}-{receipt.period}-
            {receipt.number}
          </h3>
          {receipt.reversed && (
            <strong>{t("REVERSED", "ரத்து செய்யப்பட்டது")}</strong>
          )}
          <p>
            {receipt.date} · {receipt.reference}
          </p>
          {receipt.booking && (
            <p>
              {t("Booking", "முன்பதிவு")} · {receipt.booking}
            </p>
          )}
          <p>{receipt.memo}</p>
          <h3>
            {receipt.channel === "bank" ? labels.bank : labels.cash} ·{" "}
            {receipt.amount}
          </h3>
          <button className="btn" onClick={() => window.print()}>
            {t("Print", "அச்சிடு")}
          </button>
          <button onClick={() => show(undefined)}>{t("Close", "மூடு")}</button>
        </dialog>
      )}
    </section>
  );
}
