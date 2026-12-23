import { useEffect, useState, type ReactNode } from "react";
import { hallService, quote, type Customer, type HallData } from "./hallService";
import type { Scope } from "./identity";
import { Search } from "./Directory";
import "./hall.css";

export default function Hall({
  scope,
  l,
  self,
}: {
  scope: Scope;
  l: number;
  self: string;
}) {
  const t = (en: string, ta: string) => (l ? ta : en);
  const can = (key: string) => scope.rights.includes(key);
  const calendar = can("calendar.view"),
    view = can("bookings.view"),
    customers = can("customers.view");
  const settings = can("settings.manage");
  const [month, changeMonth] = useState(() =>
    new Date().toISOString().slice(0, 7),
  );
  const [day, pick] = useState("");
  const [data, setData] = useState<HallData>();
  const [refresh, reload] = useState(0);
  const [message, report] = useState("");
  const [busy, wait] = useState(false);
  const [filter, search] = useState("");
  const [customer, choose] = useState("");
  const [tariff, select] = useState("");
  const [first, from] = useState("");
  const [last, to] = useState("");
  const [editing, edit] = useState<Customer>();
  const org = scope.org;
  useEffect(() => {
    let current = true;
    setData(undefined);
    hallService(org)
      .load(month)
      .then(({ data, error }) => {
        if (!current) return;
        if (error || !data)
          report(
            error?.code === "PGRST202"
              ? l
                ? "மண்டபத் தரவுத்தளப் புதுப்பிப்பு தேவை."
                : "Hall database migration required."
              : l
                ? "தரவைப் பெற முடியவில்லை."
                : "Unable to load hall data.",
          );
        else setData(data);
      });
    return () => {
      current = false;
    };
  }, [org, month, refresh, l]);
  const retry = () => {
    report("");
    reload((n) => n + 1);
  };
  if (!data)
    return (
      <section aria-live="polite">
        {message || t("Loading hall…", "ஏற்றுகிறது…")}{" "}
        {message && (
          <button onClick={retry}>{t("Retry", "மீண்டும் முயலவும்")}</button>
        )}
      </section>
    );
  const room = (id: number) => data.rooms.find((r) => r.id === id)?.label;
  const matches = data.customers.filter((c) =>
    (c.name + " " + c.phone)
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  const person = data.customers.find((c) => c.id === customer);
  const price = data.rates.find((r) => r.id === tariff && r.active);
  const entries = data.entries.filter(
    (e) => !day || (e.first_day <= day && e.last_day >= day),
  );
  const days = new Date(month + "-01T00:00:00Z");
  const daysInMonth = new Date(
    Date.UTC(days.getUTCFullYear(), days.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const form = (
    action: string,
    label: string,
    children?: ReactNode,
    id?: string,
    disabled = false,
  ) => (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const payload: Record<string, string> = {};
        new FormData(e.currentTarget).forEach(
          (v, k) => (payload[k] = String(v)),
        );
        if (id) payload.id = id;
        if (busy || !confirm(label + "?")) return;
        wait(true);
        const { error } = await hallService(org).write(action, payload);
        wait(false);
        if (error) {
          report(
            error.code === "23P01"
              ? t(
                  "Time conflict. Choose another slot.",
                  "இந்த நேரம் ஏற்கனவே பதிவு செய்யப்பட்டது.",
                )
              : t(
                  "Not saved. Check dates, permissions and the open fiscal period.",
                  "சேமிக்கவில்லை. தேதி, அனுமதி மற்றும் நிதியாண்டைச் சரிபார்க்கவும்.",
                ),
          );
          return;
        }
        if (action === "book") {
          changeMonth(first.slice(0, 7));
          pick(first);
          from("");
          to("");
          choose("");
          select("");
        }
        if (action === "customer" || action === "update") {
          edit(undefined);
          search("");
        }
        report(t("Saved", "சேமிக்கப்பட்டது"));
        reload((n) => n + 1);
      }}
    >
      {children}
      <button className="btn" disabled={busy || disabled}>
        {label}
      </button>
    </form>
  );
  return (
    <section className="hall" id="hall">
      <div className="hallbar">
        <h2>{t("Hall management", "மண்டப நிர்வாகம்")}</h2>
        <button disabled={busy} onClick={retry}>
          {t("Refresh", "புதுப்பி")}
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {(calendar || view) && (
        <>
          <div className="hallbar">
            <input
              aria-label={t("Month", "மாதம்")}
              type="month"
              value={month}
              disabled={busy}
              onChange={(e) => {
                if (e.target.value) {
                  changeMonth(e.target.value);
                  pick("");
                  report("");
                }
              }}
            />
            <button onClick={() => pick("")}>
              {t("All dates", "அனைத்து தேதிகள்")}
            </button>
          </div>
          {calendar && (
            <div className="month">
              {Array.from({ length: 7 }, (_, i) => (
                <strong key={i}>
                  {new Date(Date.UTC(2023, 0, i + 1)).toLocaleDateString(
                    l ? "ta-IN" : "en-IN",
                    { weekday: "short", timeZone: "UTC" },
                  )}
                </strong>
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const date = month + "-" + String(i + 1).padStart(2, "0");
                const count = data.entries.filter(
                  (e) =>
                    e.status !== "cancelled" &&
                    e.first_day <= date &&
                    e.last_day >= date,
                ).length;
                return (
                  <button
                    key={date}
                    style={
                      i === 0
                        ? { gridColumnStart: days.getUTCDay() + 1 }
                        : undefined
                    }
                    aria-pressed={day === date}
                    onClick={() => {
                      pick(date);
                      from(date);
                      to(date);
                    }}
                  >
                    {i + 1}
                    {count > 0 && <b>{count}</b>}
                  </button>
                );
              })}
            </div>
          )}
          <h3>
            {day || month} · {entries.length}
          </h3>
          {!entries.length && (
            <p>
              {t("No bookings in this period.", "இந்தக் காலத்தில் பதிவுகள் இல்லை.")}
            </p>
          )}
          {entries.map((e, i) => (
            <article key={e.id ?? i}>
              <strong>
                {room(e.room)} · {e.slot} · {e.opens.slice(0, 5)}–
                {e.closes.slice(0, 5)}
              </strong>
              <p>
                {e.first_day} — {e.last_day} ·{" "}
                {l
                  ? (
                      {
                        confirmed: "உறுதி",
                        pending: "ரத்து கோரிக்கை",
                        cancelled: "ரத்து",
                        busy: "பதிவு",
                      } as Record<string, string>
                    )[e.status]
                  : e.status}
              </p>
              {view && (
                <>
                  <p>
                    {org.toUpperCase()}-{e.period}-{e.number} ·{" "}
                    {data.customers.find((c) => c.id === e.customer)?.name} ·{" "}
                    {t("Total", "மொத்தம்")} {e.total}
                  </p>
                  {e.status === "confirmed" && (
                    <>
                      {can("bookings.edit") && (
                        <details>
                          <summary>{t("Extend", "நீட்டிப்பு")}</summary>
                          {form(
                            "extend",
                            t("Extend booking", "பதிவை நீட்டிக்க"),
                            <input
                              aria-label="New end date"
                              type="date"
                              name="last_day"
                              required
                              min={e.last_day}
                            />,
                            e.id,
                          )}
                        </details>
                      )}
                      {can("bookings.cancel") && (
                        <details>
                          <summary>{t("Cancellation", "ரத்து")}</summary>
                          {form(
                            "cancel",
                            t("Request cancellation", "ரத்து கோரிக்கை"),
                            <input
                              name="reason"
                              placeholder={t("Reason", "காரணம்")}
                              required
                              maxLength={500}
                            />,
                            e.id,
                          )}
                        </details>
                      )}
                    </>
                  )}
                  {e.status === "pending" && (
                    <>
                      <p>{e.reason}</p>
                      {self !== e.requester && (
                        <>
                          {can("bookings.approve") &&
                            form(
                              "approve",
                              t("Approve cancellation", "ரத்து ஒப்புதல்"),
                              null,
                              e.id,
                            )}
                          {can("bookings.reject") &&
                            form(
                              "reject",
                              t("Reject cancellation", "ரத்து மறுப்பு"),
                              null,
                              e.id,
                            )}
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </article>
          ))}
        </>
      )}
      {customers && (
        <Search
          label={t("Find customer", "வாடிக்கையாளரைத் தேடு")}
          value={filter}
          onChange={(v) => {
            search(v);
            choose("");
          }}
        />
      )}
      {view && customers && can("bookings.create") && (
        <>
          <h3>{t("New booking", "புதிய பதிவு")}</h3>
          {form(
            "book",
            t("Confirm booking", "பதிவை உறுதிப்படுத்து"),
            <>
              <label>
                {t("Customer", "வாடிக்கையாளர்")}
                <select
                  name="customer"
                  required
                  value={customer}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option value="">—</option>
                  {matches.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.phone}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Rate and slot", "கட்டணம் மற்றும் நேரம்")}
                <select
                  name="tariff"
                  required
                  value={tariff}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">—</option>
                  {data.rates
                    .filter((r) => r.active)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {room(r.room)} · {r.label} · {r.opens.slice(0, 5)}–
                        {r.closes.slice(0, 5)} ·{" "}
                        {person?.member ? r.member : r.standard}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {t("First day", "முதல் நாள்")}
                <input
                  type="date"
                  required
                  name="first_day"
                  value={first}
                  onChange={(e) => {
                    from(e.target.value);
                    if (last < e.target.value) to(e.target.value);
                  }}
                />
              </label>
              <label>
                {t("Last day", "கடைசி நாள்")}
                <input
                  type="date"
                  required
                  name="last_day"
                  min={first}
                  value={last}
                  onChange={(e) => to(e.target.value)}
                />
              </label>
              {price && person && (
                <output>
                  {t("Total", "மொத்தம்")}{" "}
                  {quote(
                    person.member ? price.member : price.standard,
                    first,
                    last,
                  )}
                </output>
              )}
            </>,
            undefined,
            !person || !price,
          )}
        </>
      )}

      {customers && (
        <details>
          <summary>
            {t("Customers", "வாடிக்கையாளர்கள்")} · {matches.length}
          </summary>
          {matches.map((c) => (
            <p key={c.id}>
              {c.name} · {c.phone}{" "}
              {can("customers.edit") && (
                <button onClick={() => edit(c)}>{t("Edit", "திருத்து")}</button>
              )}
            </p>
          ))}
        </details>
      )}
      {(editing || can("customers.create")) && (
        <div key={editing?.id ?? "new"}>
          {form(
            editing ? "update" : "customer",
            editing
              ? t("Save customer", "சேமி")
              : t("Add customer", "வாடிக்கையாளரைச் சேர்"),
            <>
              <label>
                {t("Name", "பெயர்")}
                <input
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={editing?.name}
                />
              </label>
              <label>
                {t("Phone", "தொலைபேசி")}
                <input
                  type="tel"
                  name="phone"
                  minLength={6}
                  maxLength={24}
                  required
                  defaultValue={editing?.phone}
                />
              </label>
              <label>
                {t("Membership", "உறுப்பினர்")}
                <select
                  name="member"
                  defaultValue={String(editing?.member ?? false)}
                >
                  <option value="false">
                    {t("Non-member", "உறுப்பினர் அல்ல")}
                  </option>
                  <option value="true">{t("Member", "உறுப்பினர்")}</option>
                </select>
              </label>
              {editing && (
                <button type="button" onClick={() => edit(undefined)}>
                  {t("Cancel", "விலகு")}
                </button>
              )}
            </>,
            editing?.id,
          )}
        </div>
      )}
      {settings && (
        <details>
          <summary>
            {t("Rooms, slots and rates", "அறைகள், நேரம் மற்றும் கட்டணங்கள்")}
          </summary>
          {form(
            "room",
            t("Add room", "அறையைச் சேர்"),
            <>
              <label>
                {t("Room name", "அறைப் பெயர்")}
                <input required name="label" />
              </label>
              <label>
                {t("Time zone", "நேர மண்டலம்")}
                <input required placeholder="Asia/Kolkata" name="zone" />
              </label>
            </>,
          )}
          {data.rooms.length > 0 &&
            form(
              "rate",
              t("Add rate", "கட்டணம் சேர்"),
              <>
                <label>
                  {t("Room", "அறை")}
                  <select name="room">
                    {data.rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label} · {r.zone}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Slot name", "நேரப் பெயர்")}
                  <input required name="label" />
                </label>
                <label>
                  {t("Start", "தொடக்கம்")}
                  <input name="opens" type="time" required />
                </label>
                <label>
                  {t("End (24:00 for midnight)", "முடிவு (நள்ளிரவு 24:00)")}
                  <input
                    name="closes"
                    placeholder="24:00"
                    required
                    pattern="([01][0-9]|2[0-3]):[0-5][0-9]|24:00"
                  />
                </label>
                <label>
                  {t("Standard rate", "பொதுக் கட்டணம்")}
                  <input
                    type="number"
                    step=".01"
                    min="0"
                    required
                    name="standard"
                  />
                </label>
                <label>
                  {t("Member rate", "உறுப்பினர் கட்டணம்")}
                  <input
                    type="number"
                    step=".01"
                    min="0"
                    required
                    name="member"
                  />
                </label>
              </>,
            )}
          {data.rates
            .filter((r) => r.active)
            .map((r) => (
              <div key={r.id}>
                {form(
                  "retire",
                  t("Retire rate", "கட்டணத்தை நிறுத்து"),
                  <span>
                    {room(r.room)} · {r.label} · {r.opens}–{r.closes} ·{" "}
                    {r.standard} / {r.member}
                  </span>,
                  r.id,
                )}
              </div>
            ))}
        </details>
      )}
    </section>
  );
}
