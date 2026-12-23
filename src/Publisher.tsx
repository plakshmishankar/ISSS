import { useEffect, useState } from "react";
import { client, type Scope } from "./identity";
import { Blocks, pages, type PageData, type Block } from "./Content";
type Revision = PageData & {
  id: string;
  state: string;
  author: string;
  created: string;
  starts?: string;
};
const blank: Block = { kind: "text", text: "", url: "" };
const initial: PageData = {
  slug: "home",
  locale: "en",
  title: "",
  summary: "",
  blocks: [blank],
};
export default function Publisher({
  scope,
  l,
  self,
}: {
  scope: Scope;
  l: number;
  self: string;
}) {
  const t = (a: string, b: string) => (l ? b : a);
  const can = (key: string) => scope.rights.includes("content." + key);
  const [page, set] = useState(initial);
  const [rows, history] = useState<Revision[]>([]);
  const [version, reload] = useState(0);
  const [busy, wait] = useState(false);
  const [message, report] = useState("");
  const [preview, show] = useState<PageData>();
  const failure = t(
    "Unable to complete. Check permissions, publication dates and CMS setup.",
    "அனுமதி, வெளியீட்டுத் தேதி மற்றும் அமைப்பைச் சரிபார்க்கவும்.",
  );
  useEffect(() => {
    let active = true;
    client!.rpc("isss_revisions").then(({ data, error }) => {
      if (!active) return;
      if (error) report(failure);
      else history(data);
    });
    return () => {
      active = false;
    };
  }, [version, failure]);
  async function act(action: string, payload: object) {
    if (busy || !confirm(t("Confirm this change?", "மாற்றத்தை உறுதிப்படுத்தவா?")))
      return;
    wait(true);
    const { error } = await client!.rpc("isss_content", { action, payload });
    wait(false);
    if (error) {
      report(
        error.message === "Invalid block"
          ? t(
              "Check links, captions and uploads.",
              "இணைப்புகளையும் படங்களையும் சரிபார்க்கவும்.",
            )
          : failure,
      );
      return;
    }
    report(t("Saved", "சேமிக்கப்பட்டது"));
    reload((n) => n + 1);
    if (action === "save") set(initial);
  }
  function update(i: number, values: Partial<Block>) {
    set((p) => ({
      ...p,
      blocks: p.blocks.map((b, j) => (i === j ? { ...b, ...values } : b)),
    }));
  }
  function move(i: number, d: number) {
    const list = page.blocks.slice();
    const [item] = list.splice(i, 1);
    if (d) list.splice(i + d, 0, item);
    set({ ...page, blocks: list });
  }
  async function upload(file: File, i: number) {
    const extension = (
      {
        "image/png": "png",
        "image/jpeg": "jpg",
        "application/pdf": "pdf",
      } as Record<string, string>
    )[file.type];
    if (
      !extension ||
      file.size > 5242880 ||
      !file.size ||
      (extension === "pdf") !== (page.blocks[i].kind === "document")
    ) {
      report(
        t(
          "Choose a matching PNG, JPEG or PDF up to 5 MB.",
          "5 MB வரை PNG, JPEG அல்லது PDF தேர்ந்தெடுக்கவும்.",
        ),
      );
      return;
    }
    wait(true);
    // Reject a mismatched file before Storage accepts a browser-supplied MIME type.
    const signature =
      extension === "pdf"
        ? [37, 80, 68, 70, 45]
        : extension === "jpg"
          ? [255, 216, 255]
          : [137, 80, 78, 71, 13, 10, 26, 10];
    const bytes = await file
      .slice(0, signature.length)
      .arrayBuffer()
      .catch(() => null);
    if (
      !bytes ||
      !signature.every((byte, index) => new Uint8Array(bytes)[index] === byte)
    ) {
      wait(false);
      report(
        t(
          "File contents do not match the selected type.",
          "கோப்பின் உள்ளடக்கம் அதன் வகையுடன் பொருந்தவில்லை.",
        ),
      );
      return;
    }
    const path = crypto.randomUUID() + "." + extension;
    const { error } = await client!.storage
      .from("isss-content")
      .upload(path, file, { upsert: false });
    wait(false);
    if (error) report(failure);
    else {
      update(i, { url: path });
      report(t("Uploaded", "பதிவேற்றப்பட்டது"));
    }
  }
  const copy = (r: Revision) => {
    set({
      slug: r.slug,
      locale: r.locale,
      title: r.title,
      summary: r.summary,
      blocks: r.blocks,
    });
    document.getElementById("publisher")?.scrollIntoView();
  };
  const labels: Record<string, string> = {
    review: t("Submit for review", "மதிப்பாய்வுக்கு அனுப்பு"),
    approve: t("Approve", "ஒப்புதல்"),
    reject: t("Return to draft", "வரைவுக்குத் திருப்பு"),
    withdraw: t("Withdraw", "திரும்பப் பெறு"),
    archive: t("Archive", "காப்பகம்"),
  };
  const button = (r: Revision, key: string) => (
    <button disabled={busy} onClick={() => act(key, { id: r.id })}>
      {labels[key]}
    </button>
  );
  return (
    <section className="publisher" id="publisher">
      <h2>{t("Website content", "இணையதள உள்ளடக்கம்")}</h2>
      <p role="status">{message}</p>
      {(can("create") || can("edit")) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void act("save", page);
          }}
        >
          <fieldset disabled={busy}>
            <legend>{t("New revision", "புதிய பதிப்பு")}</legend>
            <label>
              {t("Page slug", "பக்க முகவரி")}
              <input
                list="slugs"
                required
                pattern="[a-z][a-z0-9\-]{0,59}"
                value={page.slug}
                onChange={(e) => set({ ...page, slug: e.target.value })}
              />
            </label>
            <datalist id="slugs">
              {pages.map(([s, en, ta]) => (
                <option key={s} value={s}>
                  {l ? ta : en}
                </option>
              ))}
            </datalist>
            <label>
              {t("Language", "மொழி")}
              <select
                value={page.locale}
                onChange={(e) => set({ ...page, locale: e.target.value })}
              >
                <option value="en">English</option>
                <option value="ta">தமிழ்</option>
              </select>
            </label>
            <label>
              {t("Title", "தலைப்பு")}
              <input
                required
                maxLength={150}
                value={page.title}
                onChange={(e) => set({ ...page, title: e.target.value })}
              />
            </label>
            <label>
              {t("Summary", "சுருக்கம்")}
              <textarea
                required
                maxLength={350}
                value={page.summary}
                onChange={(e) => set({ ...page, summary: e.target.value })}
              />
            </label>
            {page.blocks.map((b, i) => (
              <fieldset
                key={
                  i +
                  ":" +
                  b.kind +
                  ":" +
                  (b.kind === "image" || b.kind === "document" ? b.url : "")
                }
              >
                <legend>
                  {t("Block", "பகுதி")} {i + 1}
                </legend>
                <select
                  aria-label={t("Block type", "பகுதி வகை")}
                  value={b.kind}
                  onChange={(e) => update(i, { kind: e.target.value, url: "" })}
                >
                  {[
                    "text",
                    "heading",
                    "image",
                    "document",
                    "link",
                    "video",
                  ].map((k, j) => (
                    <option value={k} key={k}>
                      {l
                        ? ["உரை", "தலைப்பு", "படம்", "ஆவணம்", "இணைப்பு", "காணொளி"][
                            j
                          ]
                        : k}
                    </option>
                  ))}
                </select>
                <label>
                  {b.kind === "text"
                    ? t("Text (**bold**)", "உரை (**தடித்த**)")
                    : t("Accessible label", "விளக்கம்")}
                  <textarea
                    required
                    maxLength={8000}
                    value={b.text}
                    onChange={(e) => update(i, { text: e.target.value })}
                  />
                </label>
                {["video", "link"].includes(b.kind) && (
                  <label>
                    URL
                    <input
                      required
                      type="url"
                      placeholder={
                        b.kind === "video"
                          ? "https://www.youtube-nocookie.com/embed/…"
                          : "https://…"
                      }
                      value={b.url}
                      onChange={(e) => update(i, { url: e.target.value })}
                    />
                  </label>
                )}
                {["image", "document"].includes(b.kind) && (
                  <label>
                    {t("File", "கோப்பு")} {b.url ? "✓" : ""}
                    <input
                      type="file"
                      required={!b.url}
                      accept={
                        b.kind === "image"
                          ? "image/png,image/jpeg"
                          : "application/pdf"
                      }
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void upload(f, i);
                      }}
                    />
                  </label>
                )}
                <button type="button" disabled={!i} onClick={() => move(i, -1)}>
                  {t("Move up", "மேலே")}
                </button>
                <button
                  type="button"
                  disabled={i === page.blocks.length - 1}
                  onClick={() => move(i, 1)}
                >
                  {t("Move down", "கீழே")}
                </button>
                <button
                  type="button"
                  disabled={page.blocks.length === 1}
                  onClick={() => move(i, 0)}
                >
                  {t("Remove", "நீக்கு")}
                </button>
              </fieldset>
            ))}
            <button
              type="button"
              disabled={page.blocks.length >= 40}
              onClick={() => set({ ...page, blocks: [...page.blocks, blank] })}
            >
              {t("Add block", "பகுதி சேர்")}
            </button>
            <button type="button" onClick={() => show(page)}>
              {t("Preview", "முன்னோட்டம்")}
            </button>
            <button className="btn">{t("Save draft", "வரைவைச் சேமி")}</button>
          </fieldset>
        </form>
      )}
      <h3>{t("Revision history", "பதிப்பு வரலாறு")}</h3>
      {rows.map((r) => (
        <details key={r.id}>
          <summary>
            {r.title} · {r.locale} · {r.state} ·{" "}
            {new Date(r.created).toLocaleString()}
          </summary>
          <p>
            /{r.slug} · {r.starts && new Date(r.starts).toLocaleString()}{" "}
            {r.expires && " → " + new Date(r.expires).toLocaleString()}
          </p>
          <button onClick={() => show(r)}>{t("Preview", "முன்னோட்டம்")}</button>
          {can("edit") && (
            <button disabled={busy} onClick={() => copy(r)}>
              {t("Edit as new draft", "புதிய வரைவாகத் திருத்து")}
            </button>
          )}
          {r.state === "draft" &&
            (can("edit") || (can("create") && self === r.author)) &&
            button(r, "review")}
          {r.state === "review" && self !== r.author && (
            <>
              {can("approve") && button(r, "approve")}
              {can("reject") && button(r, "reject")}
            </>
          )}
          {can("publish") && (
            <>
              {r.state === "approved" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fields = new FormData(e.currentTarget);
                    const iso = (key: string) =>
                      fields.get(key)
                        ? new Date(String(fields.get(key))).toISOString()
                        : null;
                    void act("publish", {
                      id: r.id,
                      starts: iso("starts"),
                      expires: iso("expires"),
                    });
                  }}
                >
                  <label>
                    {t("Publish at (blank: now)", "வெளியீடு (காலி: இப்போது)")}
                    <input type="datetime-local" name="starts" />
                  </label>
                  <label>
                    {t("Expiry (optional)", "காலாவதி (விருப்பம்)")}
                    <input type="datetime-local" name="expires" />
                  </label>
                  <button disabled={busy} className="btn">
                    {t("Publish or schedule", "வெளியிடு")}
                  </button>
                </form>
              )}
              {r.state === "published"
                ? button(r, "withdraw")
                : r.state !== "archived" && button(r, "archive")}
            </>
          )}
        </details>
      ))}
      {preview && (
        <dialog
          ref={(d) => {
            if (d && !d.open) d.showModal();
          }}
          onClose={() => show(undefined)}
        >
          <button onClick={() => show(undefined)}>{t("Close", "மூடு")}</button>
          <article lang={preview.locale}>
            <h2>{preview.title}</h2>
            <p>{preview.summary}</p>
            <Blocks blocks={preview.blocks} preview />
          </article>
        </dialog>
      )}
    </section>
  );
}
