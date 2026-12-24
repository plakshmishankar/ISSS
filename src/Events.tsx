import { useEffect, useState } from "react";
import { client, type Scope } from "./identity";
import { Blocks } from "./Content";
import EventPromotion, { eventPath } from "./EventPromotion";

type EventRevision = {
  id: string;
  slug: string;
  title: string;
  description: string;
  venue: string;
  starts: string;
  ends: string;
  sponsors: string;
  registration_open: boolean;
  budget?: number;
  state?: string;
  header?: string;
  logo?: string | null;
  gallery?: string[];
};

function EventDetails({
  event,
  locale,
  preview = false,
}: {
  event: EventRevision;
  locale: string;
  preview?: boolean;
}) {
  return (
    <article>
      {event.logo && (
        <div className="event-logo">
          <Blocks
            blocks={[
              { kind: "image", url: event.logo, text: event.header ?? "" },
            ]}
            preview={preview}
          />
        </div>
      )}
      {event.header && <p>{event.header}</p>}
      <h3>{event.title}</h3>
      <p>{event.description}</p>
      <p>{event.venue}</p>
      <p>
        <time dateTime={event.starts}>
          {new Date(event.starts).toLocaleString(locale)}
        </time>
        {" – "}
        <time dateTime={event.ends}>
          {new Date(event.ends).toLocaleString(locale)}
        </time>
      </p>
      {event.sponsors && <p>{event.sponsors}</p>}
      {!!event.gallery?.length &&
        (preview || Date.parse(event.ends) <= Date.now()) && (
          <section>
            <h4>{locale === "ta" ? "புகைப்படத் தொகுப்பு" : "Event gallery"}</h4>
            <div className="event-gallery">
              {event.gallery.map((url, index) => (
                <Blocks
                  key={url}
                  blocks={[
                    {
                      kind: "image",
                      url,
                      text: event.title + " · " + (index + 1),
                    },
                  ]}
                  preview={preview}
                />
              ))}
            </div>
          </section>
        )}
    </article>
  );
}

export function EventsAdmin({ scope, l }: { scope: Scope; l: number }) {
  const [rows, setRows] = useState<EventRevision[]>([]);
  const [preview, setPreview] = useState<EventRevision>();
  const [promotion, setPromotion] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<{
    logo: string | null;
    gallery: string[];
  }>({ logo: null, gallery: [] });
  const t = (en: string, ta: string) => (l ? ta : en);
  async function refresh() {
    const result = await client!.rpc("isss_event_admin");
    if (result.error) {
      setMessage(t("Events are unavailable.", "நிகழ்வுகள் கிடைக்கவில்லை."));
      return;
    }
    setRows(result.data);
  }
  useEffect(() => {
    void refresh();
  }, [l]); // Refresh the localized status when language changes.
  async function write(action: string, payload: object) {
    setBusy(true);
    try {
      const result = await client!.rpc("isss_event_write", { action, payload });
      if (result.error) throw result.error;
      await refresh();
      setMessage(t("Event updated.", "நிகழ்வு புதுப்பிக்கப்பட்டது."));
    } catch {
      setMessage(
        t(
          "Event change rejected. Check permissions and event details.",
          "நிகழ்வு மாற்றம் நிராகரிக்கப்பட்டது.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  const permissions = scope.rights;
  async function upload(files: File[], target: "logo" | "gallery") {
    if (!files.length) return;
    setBusy(true);
    try {
      if (target === "gallery" && images.gallery.length + files.length > 8)
        throw new Error();
      const verified = await Promise.all(
        files.map(async (file) => {
          const signature =
            file.type === "image/png"
              ? [137, 80, 78, 71, 13, 10, 26, 10]
              : file.type === "image/jpeg"
                ? [255, 216, 255]
                : [];
          if (!signature.length || file.size > 5242880) throw new Error();
          const bytes = new Uint8Array(
            await file.slice(0, signature.length).arrayBuffer(),
          );
          if (!signature.every((byte, index) => byte === bytes[index]))
            throw new Error();
          const bitmap = await createImageBitmap(file);
          bitmap.close();
          return {
            file,
            asset:
              crypto.randomUUID() +
              (file.type === "image/png" ? ".png" : ".jpg"),
          };
        }),
      );
      for (const { file, asset } of verified) {
        const result = await client!.storage
          .from("isss-content")
          .upload(asset, file, { upsert: false });
        if (result.error) throw result.error;
        setImages((current) =>
          target === "logo"
            ? { ...current, logo: asset }
            : { ...current, gallery: [...current.gallery, asset] },
        );
      }
      setMessage(
        t(
          "Images uploaded. Save a revision to attach them.",
          "படங்கள் பதிவேற்றப்பட்டன. திருத்தத்தைச் சேமிக்கவும்.",
        ),
      );
    } catch {
      setMessage(
        t(
          "Choose up to eight gallery images, PNG or JPEG up to 5 MB.",
          "5 MB வரை PNG அல்லது JPEG படங்களைத் தேர்ந்தெடுக்கவும்.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="events" className="publisher">
      <h2>{t("Events", "நிகழ்வுகள்")}</h2>
      <p role="status">{message}</p>
      {(permissions.includes("events.create") ||
        permissions.includes("events.edit")) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            const event = {
              id: "",
              slug: String(fields.get("slug")),
              title: String(fields.get("title")),
              description: String(fields.get("description")),
              venue: String(fields.get("venue")),
              starts: new Date(String(fields.get("starts"))).toISOString(),
              ends: new Date(String(fields.get("ends"))).toISOString(),
              sponsors: String(fields.get("sponsors")),
              header: String(fields.get("header")),
              ...images,
              budget: fields.get("budget")
                ? Number(fields.get("budget"))
                : undefined,
              registration_open: fields.has("registration"),
            };
            if (Date.parse(event.ends) <= Date.parse(event.starts)) {
              setMessage(
                t(
                  "End time must follow the start.",
                  "முடிவு நேரம் தொடக்கத்திற்குப் பிறகு இருக்க வேண்டும்.",
                ),
              );
              return;
            }
            if (
              (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                "value",
              ) === "preview"
            )
              setPreview(event);
            else void write("save", event);
          }}
        >
          <label>
            {t("Header", "தலைப்பு வரி")} <input name="header" maxLength={100} />
          </label>
          <label>
            {t("Logo", "சின்னம்")}{" "}
            <input
              type="file"
              accept="image/png,image/jpeg"
              disabled={busy}
              onChange={(e) => {
                void upload(Array.from(e.target.files ?? []), "logo");
                e.target.value = "";
              }}
            />
          </label>
          {images.logo && (
            <button
              type="button"
              onClick={() => setImages({ ...images, logo: null })}
            >
              {t("Remove logo", "சின்னத்தை நீக்கு")}
            </button>
          )}
          <label>
            {t("Completed-event photos", "நிறைவடைந்த நிகழ்வின் படங்கள்")}{" "}
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg"
              disabled={busy}
              onChange={(e) => {
                void upload(Array.from(e.target.files ?? []), "gallery");
                e.target.value = "";
              }}
            />
          </label>
          {!!images.gallery.length && (
            <button
              type="button"
              onClick={() => setImages({ ...images, gallery: [] })}
            >
              {t("Clear gallery", "படங்களை நீக்கு")} ({images.gallery.length})
            </button>
          )}
          <label>
            {t("Event URL slug", "நிகழ்வு இணைய முகவரி")}{" "}
            <input
              name="slug"
              required
              maxLength={60}
              pattern="[a-z][a-z0-9\-]{0,59}"
            />
          </label>
          <label>
            {t("Title", "தலைப்பு")}{" "}
            <input name="title" required maxLength={150} />
          </label>
          <label>
            {t("Description", "விவரம்")}{" "}
            <textarea name="description" required maxLength={4000} />
          </label>
          <label>
            {t("Venue", "இடம்")} <input name="venue" required maxLength={200} />
          </label>
          <label>
            {t("Starts (local time)", "தொடக்கம்")}{" "}
            <input name="starts" type="datetime-local" required />
          </label>
          <label>
            {t("Ends (local time)", "முடிவு")}{" "}
            <input name="ends" type="datetime-local" required />
          </label>
          <label>
            {t("Sponsors", "ஆதரவாளர்கள்")}{" "}
            <textarea name="sponsors" maxLength={1200} />
          </label>
          <label>
            {t("Private budget", "உள் வரவுசெலவு")}{" "}
            <input name="budget" type="number" min="0" step="0.01" />
          </label>
          <label>
            <input name="registration" type="checkbox" />{" "}
            {t("Open registration", "பதிவைத் திற")}
          </label>
          <button value="preview">{t("Preview", "முன்னோட்டம்")}</button>
          <button disabled={busy}>
            {t("Save revision", "திருத்தத்தைச் சேமி")}
          </button>
        </form>
      )}
      {preview && (
        <EventDetails event={preview} locale={l ? "ta" : "en"} preview />
      )}
      {rows.map((event) => (
        <div key={event.id}>
          <EventDetails event={event} locale={l ? "ta" : "en"} preview />
          <button
            type="button"
            aria-expanded={promotion === event.id}
            onClick={() => setPromotion(promotion === event.id ? "" : event.id)}
          >
            {t(
              "Design and export promotion",
              "விளம்பரத்தை வடிவமைத்து ஏற்றுமதி செய்",
            )}
          </button>
          {promotion === event.id && (
            <EventPromotion event={event} locale={l ? "ta" : "en"} />
          )}
          <p>
            {event.slug} · {event.state}
          </p>
          {permissions.includes("events.publish") &&
            (event.state === "draft" || event.state === "published") && (
              <button
                disabled={busy}
                onClick={() =>
                  void write(event.state === "draft" ? "publish" : "withdraw", {
                    id: event.id,
                  })
                }
              >
                {event.state === "draft"
                  ? t("Publish", "வெளியிடு")
                  : t("Withdraw", "திரும்பப் பெறு")}
              </button>
            )}
        </div>
      ))}
    </section>
  );
}

export function PublicEvents({ l, slug }: { l: number; slug?: string }) {
  const [rows, setRows] = useState<EventRevision[]>([]);
  const [message, setMessage] = useState("");
  const t = (en: string, ta: string) => (l ? ta : en);
  useEffect(() => {
    let obsolete = false;
    void client?.rpc("isss_events").then(({ data, error }) => {
      if (!obsolete && !error) setRows(data);
    });
    return () => {
      obsolete = true;
    };
  }, []);
  const visible = slug ? rows.filter((event) => event.slug === slug) : rows;
  return (
    <section>
      {(!slug ? [false, true] : [false]).map((completed) => (
        <section key={String(completed)}>
          {!slug && (
            <h2>
              {completed
                ? t("Completed events", "நிறைவடைந்த நிகழ்வுகள்")
                : t("Upcoming events", "வரவிருக்கும் நிகழ்வுகள்")}
            </h2>
          )}
          {visible
            .filter(
              (event) =>
                slug || Date.parse(event.ends) <= Date.now() === completed,
            )
            .map((event) => (
              <div key={event.id}>
                <EventDetails event={event} locale={l ? "ta" : "en"} />
                {!slug && (
                  <a href={eventPath(event.slug)}>
                    {t("Event details", "நிகழ்வு விவரம்")}
                  </a>
                )}
                {slug && new Date(event.starts) > new Date() && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const fields = new FormData(e.currentTarget);
                      const result = await client!.rpc("isss_event_request", {
                        event_id: event.id,
                        request_kind:
                          (
                            e.nativeEvent as SubmitEvent
                          ).submitter?.getAttribute("value") ??
                          (event.registration_open ? "registration" : "venue"),
                        applicant: fields.get("name"),
                        contact: fields.get("email"),
                      });
                      setMessage(
                        result.error
                          ? t("Request not accepted.", "கோரிக்கை ஏற்கப்படவில்லை.")
                          : t(
                              "Request received. This is not a booking confirmation.",
                              "கோரிக்கை பெறப்பட்டது. இது முன்பதிவு உறுதி அல்ல.",
                            ),
                      );
                    }}
                  >
                    <label>
                      {t("Name", "பெயர்")}{" "}
                      <input name="name" required maxLength={120} />
                    </label>
                    <label>
                      {t("Email", "மின்னஞ்சல்")}{" "}
                      <input
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                      />
                    </label>
                    {event.registration_open && (
                      <button value="registration">
                        {t("Register", "பதிவு செய்")}
                      </button>
                    )}
                    <button value="venue">
                      {t("Send venue enquiry", "இடம் பற்றி விசாரி")}
                    </button>
                  </form>
                )}
              </div>
            ))}
        </section>
      ))}
      <p role="status">{message}</p>
    </section>
  );
}
