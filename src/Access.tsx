import { useState } from "react";
import { client, templates, type Person, type Scope } from "./identity";
import { orgs } from "./config";
function toggle(list: string[], key: string) {
  return list.includes(key) ? list.filter((x) => x !== key) : [...list, key];
}
function summary(p: Person) {
  return (
    p.status +
    " · " +
    (p.rights.join(", ") || "—") +
    " · ↗ " +
    (p.delegable.join(", ") || "—")
  );
}
export default function Access({
  current,
  scopes,
  self,
  l,
}: {
  current: Scope;
  scopes: Scope[];
  self: string;
  l: number;
}) {
  const [selected, select] = useState("");
  const [drafts, set] = useState<Record<string, Person>>({});
  const [message, report] = useState("");
  const [busy, wait] = useState(false);
  const [create, showCreate] = useState(false);
  const [grants, setGrants] = useState<Record<string, string[]>>({});
  const t = (en: string, ta: string) => (l ? ta : en);
  const people = [
    ...new Map(
      scopes
        .flatMap((s) => s.people ?? [])
        .filter((p) => p.person !== self)
        .map((p) => [p.person, p]),
    ).values(),
  ];
  const columns = scopes.flatMap((s) => {
    const original = s.people?.find((p) => p.person === selected);
    return original ? [{ s, original, p: drafts[s.org] ?? original }] : [];
  });
  const keys = [...new Set(columns.flatMap(({ s }) => s.catalog))].sort();
  const update = (p: Person) => set({ ...drafts, [p.org]: p });
  async function run(action: () => PromiseLike<{ error: unknown }>) {
    wait(true);
    try {
      const { error } = await action();
      if (error) throw error;
      location.reload();
    } catch {
      report(
        t(
          "Change not confirmed. Refresh and check the account and delegation before retrying.",
          "மாற்றம் உறுதியாகவில்லை. அணுகலைச் சரிபார்க்கவும்.",
        ),
      );
      wait(false);
    }
  }
  return (
    <>
      {current.people && (
        <section id="users">
          <h2>{t("User access", "பயனர் அணுகல்")}</h2>
          <button type="button" onClick={() => showCreate(!create)}>
            {t("Create user", "பயனரை உருவாக்கு")}
          </button>
          {create && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const values = new FormData(form);
                const assignments = Object.fromEntries(
                  Object.entries(grants).filter(([, rights]) => rights.length),
                );
                if (!Object.keys(assignments).length) {
                  report(
                    t(
                      "Choose at least one organisation permission.",
                      "குறைந்தது ஒரு அனுமதியைத் தேர்ந்தெடுக்கவும்.",
                    ),
                  );
                  return;
                }
                form.reset();
                void run(() =>
                  client!.functions.invoke("manage-users", {
                    body: {
                      action: "create",
                      name: values.get("name"),
                      email: values.get("email"),
                      password: values.get("password"),
                      grants: assignments,
                    },
                  }),
                );
              }}
            >
              <label>
                {t("Name", "பெயர்")}{" "}
                <input name="name" required maxLength={120} />
              </label>
              <label>
                {t("New user email", "புதிய பயனர் மின்னஞ்சல்")}{" "}
                <input name="email" type="email" required maxLength={254} />
              </label>
              <label>
                {t("Temporary password", "தற்காலிக கடவுச்சொல்")}{" "}
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                />
              </label>
              {scopes
                .filter((s) => s.people)
                .map((s) => (
                  <fieldset key={s.org}>
                    <legend>{orgs[s.org][l]}</legend>
                    {s.catalog
                      .filter((right) => s.delegable.includes(right))
                      .map((right) => (
                        <label key={right}>
                          <input
                            type="checkbox"
                            checked={grants[s.org]?.includes(right) ?? false}
                            onChange={() =>
                              setGrants((previous) => ({
                                ...previous,
                                [s.org]: toggle(previous[s.org] ?? [], right),
                              }))
                            }
                          />
                          {right}
                        </label>
                      ))}
                  </fieldset>
                ))}
              <button disabled={busy}>
                {t("Save new user", "புதிய பயனரைச் சேமி")}
              </button>
            </form>
          )}
          <p>
            {t(
              "New assignments start inactive with no permissions.",
              "புதிய கணக்குகளுக்கு முதலில் அனுமதி இல்லை.",
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const args = {
                scope: current.org,
                address: String(
                  new FormData(e.currentTarget).get("email"),
                ).trim(),
              };
              const invite =
                (e.nativeEvent as SubmitEvent).submitter?.id === "invite";
              if (
                confirm(
                  (invite ? "Invite / அழைப்பு: " : "Link / இணைப்பு: ") +
                    args.address +
                    " · " +
                    args.scope,
                )
              )
                void run(() =>
                  invite
                    ? client!.functions.invoke("invite", { body: args })
                    : client!.rpc("isss_attach", args),
                );
            }}
          >
            <input
              type="email"
              name="email"
              placeholder={t("Email", "மின்னஞ்சல்")}
              aria-label={t("Email", "மின்னஞ்சல்")}
              required
            />
            <button id="invite" disabled={busy}>
              {t("Invite new user", "அழைப்பு அனுப்பு")}
            </button>
            <button disabled={busy}>
              {t("Link existing user", "பயனரை இணை")}
            </button>
          </form>
          <p role="alert">{message}</p>
          <label>
            {t("Manage user", "பயனர்")}{" "}
            <select
              value={selected}
              onChange={(e) => {
                select(e.target.value);
                set({});
              }}
            >
              <option value="">—</option>
              {people.map((p) => (
                <option key={p.person} value={p.person}>
                  {p.email}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <>
              {current.people.find((person) => person.person === selected) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const person = current.people?.find(
                      (entry) => entry.person === selected,
                    );
                    if (
                      !person ||
                      !confirm(
                        t(
                          "Send a password reset link to this user?",
                          "கடவுச்சொல் மீட்பு இணைப்பை அனுப்பவா?",
                        ),
                      )
                    )
                      return;
                    wait(true);
                    try {
                      const { error } = await client!.functions.invoke(
                        "manage-users",
                        {
                          body: {
                            action: "recovery",
                            scope: current.org,
                            email: person.email,
                          },
                        },
                      );
                      report(
                        error
                          ? t(
                              "Password reset request failed.",
                              "கடவுச்சொல் மீட்பு கோரிக்கை தோல்வியடைந்தது.",
                            )
                          : t(
                              "Password reset requested.",
                              "கடவுச்சொல் மீட்பு கோரப்பட்டது.",
                            ),
                      );
                    } catch {
                      report(
                        t(
                          "Password reset request failed.",
                          "கடவுச்சொல் மீட்பு கோரிக்கை தோல்வியடைந்தது.",
                        ),
                      );
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  {t("Send password reset link", "கடவுச்சொல் மீட்பு இணைப்பை அனுப்பு")}
                </button>
              )}
              <p>
                {t(
                  "First checkbox: allow. Second: allow delegation. Save each organisation separately.",
                  "முதல் பெட்டி: அனுமதி. இரண்டாவது: பிறருக்கு வழங்கும் உரிமை. தனித்தனியாகச் சேமிக்கவும்.",
                )}
              </p>
              <div className="matrix">
                <table>
                  <thead>
                    <tr>
                      <th>{t("Capability", "அனுமதி")}</th>
                      {columns.map(({ s, p }) => (
                        <th key={s.org}>
                          {orgs[s.org][l]}
                          <select
                            aria-label={"Status " + s.org}
                            value={p.status}
                            onChange={(e) =>
                              update({ ...p, status: e.target.value })
                            }
                          >
                            {["inactive", "active", "suspended"].map(
                              (state, i) => (
                                <option key={state} value={state}>
                                  {l
                                    ? ["செயலற்றது", "செயலில்", "இடைநிறுத்தம்"][i]
                                    : state}
                                </option>
                              ),
                            )}
                          </select>
                          <select
                            aria-label={"Copy " + s.org}
                            value=""
                            onChange={(e) => {
                              const source = e.target.value;
                              const rights =
                                templates[source] ??
                                s.people?.find((x) => x.person === source)
                                  ?.rights ??
                                [];
                              update({
                                ...p,
                                rights: rights.filter((r) =>
                                  s.delegable.includes(r),
                                ),
                                delegable: [],
                              });
                            }}
                          >
                            <option value="">
                              {t("Copy from…", "நகலெடு…")}
                            </option>
                            {Object.keys(templates).map((name) => (
                              <option key={name}>{name}</option>
                            ))}
                            {s.people?.map((x) => (
                              <option key={x.person} value={x.person}>
                                {x.email}
                              </option>
                            ))}
                          </select>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map((k) => (
                      <tr key={k}>
                        <td>{k}</td>
                        {columns.map(({ s, p }) => (
                          <td key={s.org}>
                            {s.catalog.includes(k) ? (
                              <>
                                <input
                                  type="checkbox"
                                  aria-label={s.org + " " + k}
                                  checked={p.rights.includes(k)}
                                  disabled={!s.delegable.includes(k)}
                                  onChange={() =>
                                    update({
                                      ...p,
                                      rights: toggle(p.rights, k),
                                      delegable: p.delegable.filter(
                                        (x) => x !== k,
                                      ),
                                    })
                                  }
                                />
                                <input
                                  type="checkbox"
                                  aria-label={s.org + " delegate " + k}
                                  checked={p.delegable.includes(k)}
                                  disabled={
                                    !s.delegable.includes(k) ||
                                    !p.rights.includes(k)
                                  }
                                  onChange={() =>
                                    update({
                                      ...p,
                                      delegable: toggle(p.delegable, k),
                                    })
                                  }
                                />
                              </>
                            ) : (
                              "—"
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {columns.map(({ s, p, original }) => (
                <form
                  key={s.org}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const note = String(
                      new FormData(e.currentTarget).get("reason"),
                    );
                    if (
                      confirm(
                        p.email +
                          " · " +
                          s.org +
                          "\n" +
                          summary(original) +
                          " → " +
                          summary(p),
                      )
                    )
                      void run(() =>
                        client!.rpc("isss_change", {
                          scope: s.org,
                          subject: selected,
                          expected: original.version,
                          state: p.status,
                          permissions: p.rights,
                          delegation: p.delegable,
                          note,
                        }),
                      );
                  }}
                >
                  <strong>{orgs[s.org][l]}</strong>
                  <p>
                    {summary(original)} → {summary(p)}
                  </p>
                  <p>
                    {t("Effective after save", "செயல்படும் அனுமதிகள்")}:{" "}
                    {p.enabled && p.status === "active"
                      ? p.rights.join(", ") || "—"
                      : "—"}
                  </p>
                  <input
                    name="reason"
                    placeholder={t("Reason", "காரணம்")}
                    aria-label={"Reason " + s.org}
                    required
                    maxLength={500}
                  />
                  <button className="btn" disabled={busy || !drafts[s.org]}>
                    {t("Save", "சேமி")} · {s.org}
                  </button>
                </form>
              ))}
            </>
          )}
        </section>
      )}
      {current.history && (
        <section>
          <h2>{t("Access history", "அணுகல் வரலாறு")}</h2>
          {current.history.map((h) => (
            <details key={h.id}>
              <summary>
                {new Date(h.at_time).toLocaleString()} · {h.reason}
              </summary>
              {h.actor ?? "Operator"} → {h.target}
              <p>
                {h.prior && summary(h.prior)} → {summary(h.updated)}
              </p>
            </details>
          ))}
        </section>
      )}
    </>
  );
}
