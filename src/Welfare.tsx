import { useEffect, useState, type FormEvent } from "react";
import { client, type Scope } from "./identity";
import { Search, Table } from "./Directory";
import { Blocks } from "./Content";
import EventPromotion from "./EventPromotion";

type FieldType =
  "text" | "number" | "date" | "select" | "multiple" | "file" | "consent";
type Field = {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  min?: number | string;
  max?: number | string;
};
type Programme = {
  id: string;
  slug: string;
  title: string;
  category: string;
  header: string;
  logo: string | null;
  description: string;
  eligibility: string;
  instructions: string;
  opens: string;
  deadline: string;
  budget: number;
  status: string;
  version: number;
  retention_days: number;
  consent: string | null;
  fields: Field[] | null;
  role?: "coordinator" | "reviewer" | "caseworker";
  coordinator?: string;
  accepting?: boolean;
  beneficiaries?: number | null;
  team?: { person: string; role: string }[];
};
type Case = {
  id: string;
  reference: number;
  applicant?: string;
  email?: string;
  status: string;
  duplicate: boolean;
  eligible: boolean | null;
  answers?: Record<string, unknown>;
  form: Field[];
  files: { field: string; asset: string; verified: boolean }[];
  assistance: number | null;
  decision_note?: string;
  decision_reason?: string;
  retain_until: string;
  purged_at: string | null;
  finance_request: string | null;
};
type Benefit = {
  reference: number;
  programme: string;
  status: string;
  amount: number;
  submitted: string;
  current: boolean;
};
type Translate = (en: string, ta: string) => string;
const types: Record<FieldType, [string, string]> = {
  text: ["Text", "உரை"],
  number: ["Number", "எண்"],
  date: ["Date", "தேதி"],
  select: ["Dropdown", "கீழிறங்கும் பட்டியல்"],
  multiple: ["Multiple choice", "பல தேர்வுகள்"],
  file: ["Document", "ஆவணம்"],
  consent: ["Acknowledgement", "ஒப்புதல்"],
};
const labels: Record<string, [string, string]> = {
  draft: ["Draft", "வரைவு"],
  published: ["Published", "வெளியிடப்பட்டது"],
  open: ["Applications open", "விண்ணப்பங்கள் திறந்துள்ளன"],
  closed: ["Applications closed", "விண்ணப்பங்கள் மூடப்பட்டன"],
  review: ["Review", "மதிப்பாய்வு"],
  approval: ["Approval", "ஒப்புதல்"],
  assistance: ["Assistance underway", "உதவி நடைபெறுகிறது"],
  completed: ["Completed", "நிறைவடைந்தது"],
  archived: ["Archived", "காப்பகத்தில்"],
  received: ["Received", "பெறப்பட்டது"],
  information: ["Information requested", "கூடுதல் தகவல் கோரப்பட்டது"],
  verified: ["Verified", "சரிபார்க்கப்பட்டது"],
  recommended: ["Assessed", "மதிப்பிடப்பட்டது"],
  approved: ["Approved", "ஒப்புதல் அளிக்கப்பட்டது"],
  rejected: ["Rejected", "நிராகரிக்கப்பட்டது"],
  provided: ["Assistance provided", "உதவி வழங்கப்பட்டது"],
};
const categories: [string, string][] = [
  ["Educational scholarships", "கல்வி உதவித்தொகை"],
  ["Student financial assistance", "மாணவர் நிதி உதவி"],
  ["Medical assistance", "மருத்துவ உதவி"],
  ["Community welfare", "சமூக நலன்"],
  ["Financial hardship", "நிதி நெருக்கடி"],
  ["Other initiatives", "பிற முயற்சிகள்"],
];
const programmePath = (slug: string) =>
  "/programmes/" + encodeURIComponent(slug);
const localDate = (v: string, l: number) =>
  new Date(v).toLocaleString(l ? "ta" : "en");
const localInput = (v: string) =>
  v
    ? new Date(Date.parse(v) - new Date(v).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
const csv = (v: unknown) =>
  '"' +
  String(v ?? "")
    .replace(/^[\s]*[=+@-]|^[\t\r\n]/, "'$&")
    .replaceAll('"', '""') +
  '"';
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Notice({ status, t }: { status: string; t: Translate }) {
  return (
    <p role="status">
      {status === "ok"
        ? t("Saved.", "சேமிக்கப்பட்டது.")
        : status === "error"
          ? t(
              "The request was not accepted. Check access, dates and values.",
              "கோரிக்கை ஏற்கப்படவில்லை. அணுகல், தேதி மற்றும் மதிப்புகளைச் சரிபார்க்கவும்.",
            )
          : ""}
    </p>
  );
}
function ProgrammeCard({
  p,
  l,
  preview = false,
}: {
  p: Programme;
  l: number;
  preview?: boolean;
}) {
  const t: Translate = (en, ta) => (l ? ta : en);
  const stage =
    !preview && p.status === "open" && !p.accepting
      ? Date.parse(p.opens) > Date.now()
        ? t("Opening soon", "விரைவில் திறக்கப்படும்")
        : labels.closed[l]
      : labels[p.status]?.[l];
  return (
    <article className="welfare-card">
      {p.logo && (
        <div className="event-logo">
          <Blocks
            preview={preview}
            blocks={[{ kind: "image", url: p.logo, text: p.header || p.title }]}
          />
        </div>
      )}
      {p.header && <p>{p.header}</p>}
      <h3>{p.title}</h3>
      <p>
        {p.category} · {stage}
      </p>
      <p>{p.description}</p>
      <dl>
        <dt>{t("Eligibility", "தகுதி")}</dt>
        <dd>{p.eligibility}</dd>
        <dt>{t("Application window", "விண்ணப்ப காலம்")}</dt>
        <dd>
          <time dateTime={p.opens}>{localDate(p.opens, l)}</time> –{" "}
          <time dateTime={p.deadline}>{localDate(p.deadline, l)}</time>
        </dd>
        {p.instructions && (
          <>
            <dt>{t("How to apply", "விண்ணப்பிக்கும் முறை")}</dt>
            <dd>{p.instructions}</dd>
          </>
        )}
        {p.beneficiaries != null && (
          <>
            <dt>{t("People assisted", "உதவி பெற்றோர்")}</dt>
            <dd>{p.beneficiaries}</dd>
          </>
        )}
      </dl>
    </article>
  );
}
function Promotion({
  p,
  l,
  preview,
}: {
  p: Programme;
  l: number;
  preview: boolean;
}) {
  return (
    <EventPromotion
      event={{
        slug: p.slug,
        title: p.title,
        header: p.header,
        logo: p.logo,
        starts: p.opens,
        ends: p.deadline,
        venue: p.category,
        sponsors: "",
      }}
      locale={l ? "ta" : "en"}
      path={programmePath(p.slug)}
      preview={preview}
    />
  );
}

function ApplicationForm({
  p,
  l,
  manual,
  onComplete,
}: {
  p: Programme;
  l: number;
  manual?: boolean;
  onComplete?: () => void;
}) {
  const [result, setResult] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(false);
  const t: Translate = (en, ta) => (l ? ta : en);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const answers: Record<string, unknown> = {};
    const payload = new FormData();
    for (const f of p.fields ?? []) {
      const value = values.get(f.id);
      if (f.type === "file") {
        if (value instanceof File && value.size)
          payload.append("file:" + f.id, value);
      } else if (f.type === "multiple") {
        const choices = values.getAll(f.id);
        if (choices.length) answers[f.id] = choices;
        else if (f.required) {
          setFailure(true);
          return;
        }
      } else if (value !== null && value !== "") {
        answers[f.id] =
          f.type === "number"
            ? Number(value)
            : f.type === "consent"
              ? true
              : value;
      }
    }
    for (const [key, value] of Object.entries({
      programme: p.id,
      version: String(p.version),
      name: String(values.get("_name")),
      email: String(values.get("_email")),
      consent: values.has("_consent") ? "yes" : "no",
      manual: manual ? "yes" : "no",
      answers: JSON.stringify(answers),
    }))
      payload.set(key, value);
    setBusy(true);
    setFailure(false);
    try {
      const response = await client!.functions.invoke("welfare-intake", {
        body: payload,
      });
      if (response.error || !Number.isSafeInteger(response.data?.reference))
        throw new Error();
      setResult(response.data.reference);
      form.reset();
      onComplete?.();
    } catch {
      setFailure(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="trust-form" onSubmit={(e) => void submit(e)}>
      <h3>
        {manual
          ? t("Enter application for applicant", "விண்ணப்பத்தைப் பதிவு செய்")
          : t("Apply", "விண்ணப்பிக்கவும்")}
      </h3>
      <label>
        {t("Applicant name", "விண்ணப்பதாரரின் பெயர்")}{" "}
        <input name="_name" required maxLength={120} autoComplete="name" />
      </label>
      <label>
        {t("Email", "மின்னஞ்சல்")}{" "}
        <input
          name="_email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
        />
      </label>
      {(p.fields ?? []).map((field) => {
        if (field.type === "multiple")
          return (
            <fieldset key={field.id}>
              <legend>
                {field.label}
                {field.required ? " *" : ""}
              </legend>
              {field.options?.map((o) => (
                <label key={o}>
                  <input type="checkbox" name={field.id} value={o} /> {o}
                </label>
              ))}
            </fieldset>
          );
        if (field.type === "select")
          return (
            <label key={field.id}>
              {field.label}
              <select name={field.id} required={field.required}>
                <option value="">—</option>
                {field.options?.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          );
        return (
          <label key={field.id}>
            {field.label}
            <input
              name={field.id}
              type={field.type === "consent" ? "checkbox" : field.type}
              required={field.required}
              accept={
                field.type === "file"
                  ? "application/pdf,image/png,image/jpeg"
                  : undefined
              }
              maxLength={
                field.type === "text" ? Number(field.max ?? 2000) : undefined
              }
              minLength={
                field.type === "text" && field.min !== undefined
                  ? Number(field.min)
                  : undefined
              }
              min={
                ["date", "number"].includes(field.type) ? field.min : undefined
              }
              max={
                ["date", "number"].includes(field.type) ? field.max : undefined
              }
              step={field.type === "number" ? "any" : undefined}
            />
          </label>
        );
      })}
      <label className="welfare-consent">
        <input name="_consent" type="checkbox" required /> {p.consent}
      </label>
      <button disabled={busy}>
        {t("Submit application", "விண்ணப்பத்தைச் சமர்ப்பி")}
      </button>
      <p role="status">
        {result
          ? t("Application reference: ", "விண்ணப்ப குறிப்பு: ") + "W-" + result
          : failure
            ? t(
                "Application not accepted. Check the fields, file limits and deadline before retrying.",
                "விண்ணப்பம் ஏற்கப்படவில்லை. புலங்கள், கோப்புகள் மற்றும் காலக்கெடுவைச் சரிபார்க்கவும்.",
              )
            : ""}
      </p>
    </form>
  );
}

export function PublicProgrammes({ l, slug }: { l: number; slug?: string }) {
  const [rows, setRows] = useState<Programme[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [poster, setPoster] = useState(false);
  const t: Translate = (en, ta) => (l ? ta : en);
  useEffect(() => {
    let active = true;
    void client
      ?.rpc("isss_welfare_public", { page_slug: slug ?? null })
      .then(({ data, error }) => {
        if (!active) return;
        setRows(!error && Array.isArray(data) ? data : []);
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [slug]);
  if (!loaded && client)
    return (
      <p role="status">{t("Loading programmes…", "திட்டங்கள் ஏற்றப்படுகின்றன…")}</p>
    );
  return (
    <section className="wrap">
      <h2>
        {t("Welfare and education programmes", "நலன் மற்றும் கல்வித் திட்டங்கள்")}
      </h2>
      {!rows.length && (
        <p>{t("No published programme found.", "வெளியிடப்பட்ட திட்டம் இல்லை.")}</p>
      )}
      {rows.map((p) => (
        <div key={p.id}>
          <ProgrammeCard p={p} l={l} />
          {!slug ? (
            <a href={programmePath(p.slug)}>
              {t("Programme details", "திட்ட விவரங்கள்")}
            </a>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setPoster(!poster)}
                aria-expanded={poster}
              >
                {t("Download programme poster", "திட்டச் சுவரொட்டியைப் பதிவிறக்கு")}
              </button>
              {poster && <Promotion p={p} l={l} preview={false} />}
              {p.accepting ? (
                <ApplicationForm p={p} l={l} />
              ) : (
                <p>
                  {t("Applications are not open.", "விண்ணப்பங்கள் திறக்கப்படவில்லை.")}
                </p>
              )}
            </>
          )}
        </div>
      ))}
    </section>
  );
}

function ProgrammeEditor({
  item,
  l,
  save,
  busy,
}: {
  item?: Programme;
  l: number;
  busy: boolean;
  save: (data: object) => void;
}) {
  const t: Translate = (en, ta) => (l ? ta : en);
  const [fields, setFields] = useState<Field[]>(item?.fields ?? []);
  const [logo, setLogo] = useState(item?.logo ?? "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(false);
  const update = (i: number, data: Partial<Field>) =>
    setFields(fields.map((f, index) => (index === i ? { ...f, ...data } : f)));
  async function upload(file: File) {
    setUploading(true);
    setError(false);
    try {
      if (
        !["image/png", "image/jpeg"].includes(file.type) ||
        file.size > 5242880 ||
        !file.size
      )
        throw new Error();
      const image = await createImageBitmap(file);
      image.close();
      const key =
        crypto.randomUUID() + (file.type === "image/png" ? ".png" : ".jpg");
      if (
        (
          await client!.storage
            .from("isss-content")
            .upload(key, file, { upsert: false })
        ).error
      )
        throw new Error();
      setLogo(key);
    } catch {
      setError(true);
    } finally {
      setUploading(false);
    }
  }
  return (
    <form
      className="trust-form"
      onSubmit={(e) => {
        e.preventDefault();
        const v = new FormData(e.currentTarget);
        const opens = new Date(String(v.get("opens"))),
          deadline = new Date(String(v.get("deadline")));
        if (
          !Number.isFinite(+opens) ||
          !Number.isFinite(+deadline) ||
          deadline <= opens
        ) {
          setError(true);
          return;
        }
        save({
          ...Object.fromEntries(v),
          slug: item?.slug ?? v.get("slug"),
          opens: opens.toISOString(),
          deadline: deadline.toISOString(),
          budget: Number(v.get("budget")),
          retention_days: Number(v.get("retention_days")),
          fields,
          logo,
          version: item?.version,
        });
      }}
    >
      <h3>{t("Programme editor", "திட்டத் திருத்தி")}</h3>
      <label>
        {t("URL slug", "இணைய முகவரி")}{" "}
        <input
          name="slug"
          required
          readOnly={!!item}
          defaultValue={item?.slug}
          pattern="[a-z][a-z0-9\-]{0,59}"
        />
      </label>
      <label>
        {t("Name", "பெயர்")}{" "}
        <input
          name="title"
          required
          maxLength={150}
          defaultValue={item?.title}
        />
      </label>
      <label>
        {t("Category", "வகை")}{" "}
        <input
          name="category"
          list="welfare-categories"
          required
          maxLength={80}
          defaultValue={item?.category}
        />
        <datalist id="welfare-categories">
          {categories.map((c) => (
            <option key={c[0]} value={c[l]} />
          ))}
        </datalist>
      </label>
      <label>
        {t("Header", "தலைப்பு வரி")}{" "}
        <input name="header" maxLength={120} defaultValue={item?.header} />
      </label>
      <label>
        {t("Logo", "சின்னம்")}{" "}
        <input
          type="file"
          accept="image/png,image/jpeg"
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      {logo && (
        <button type="button" onClick={() => setLogo("")}>
          {t("Remove logo", "சின்னத்தை நீக்கு")}
        </button>
      )}
      {(["description", "eligibility", "instructions", "consent"] as const).map(
        (k, i) => (
          <label key={k}>
            {
              [
                t("Description", "விவரம்"),
                t("Eligibility", "தகுதி"),
                t("Instructions", "வழிமுறைகள்"),
                t("Consent and privacy notice", "ஒப்புதல் மற்றும் தனியுரிமை"),
              ][i]
            }
            <textarea
              name={k}
              required={k !== "instructions"}
              maxLength={k === "consent" ? 2000 : 6000}
              defaultValue={item?.[k] ?? ""}
            />
          </label>
        ),
      )}
      <label>
        {t("Opens (local time)", "திறப்பு (உள்ளூர் நேரம்)")}{" "}
        <input
          name="opens"
          type="datetime-local"
          required
          defaultValue={localInput(item?.opens ?? "")}
        />
      </label>
      <label>
        {t("Deadline (local time)", "காலக்கெடு (உள்ளூர் நேரம்)")}{" "}
        <input
          name="deadline"
          type="datetime-local"
          required
          defaultValue={localInput(item?.deadline ?? "")}
        />
      </label>
      <label>
        {t("Private budget", "தனிப்பட்ட வரவுசெலவு")}{" "}
        <input
          name="budget"
          type="number"
          step=".01"
          min="0"
          required
          defaultValue={item?.budget}
        />
      </label>
      <label>
        {t(
          "Retention days after deadline",
          "காலக்கெடுவுக்குப் பிறகு வைத்திருக்கும் நாட்கள்",
        )}{" "}
        <input
          name="retention_days"
          type="number"
          min="30"
          max="3650"
          required
          defaultValue={item?.retention_days ?? 90}
        />
      </label>
      <fieldset className="welfare-fields">
        <legend>{t("Application fields", "விண்ணப்பப் புலங்கள்")}</legend>
        {fields.map((f, i) => (
          <fieldset key={i}>
            <legend>
              {t("Field", "புலம்")} {i + 1}
            </legend>
            <label>
              {t("Field key", "புல அடையாளம்")}{" "}
              <input
                value={f.id}
                required
                pattern="[a-z][a-z0-9_]{0,39}"
                onChange={(e) => update(i, { id: e.target.value })}
              />
            </label>
            <label>
              {t("Question", "கேள்வி")}{" "}
              <input
                value={f.label}
                maxLength={120}
                required
                onChange={(e) => update(i, { label: e.target.value })}
              />
            </label>
            <label>
              {t("Type", "வகை")}{" "}
              <select
                value={f.type}
                onChange={(e) =>
                  update(i, {
                    type: e.target.value as FieldType,
                    options: undefined,
                    min: undefined,
                    max: undefined,
                  })
                }
              >
                {Object.entries(types).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v[l]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={f.required}
                onChange={(e) => update(i, { required: e.target.checked })}
              />{" "}
              {t("Required", "தேவையானது")}
            </label>
            {["select", "multiple"].includes(f.type) && (
              <label>
                {t("Options (one per line)", "விருப்பங்கள் (வரிக்கு ஒன்று)")}
                <textarea
                  value={f.options?.join("\n") ?? ""}
                  required
                  onChange={(e) =>
                    update(i, { options: e.target.value.split("\n") })
                  }
                />
              </label>
            )}
            {["date", "number", "text"].includes(f.type) &&
              (["min", "max"] as const).map((bound) => (
                <label key={bound}>
                  {bound === "min"
                    ? t("Minimum", "குறைந்தபட்சம்")
                    : t("Maximum", "அதிகபட்சம்")}
                  <input
                    type={f.type === "date" ? "date" : "number"}
                    step={f.type === "text" ? "1" : "any"}
                    value={f[bound] ?? ""}
                    onChange={(e) =>
                      update(i, {
                        [bound]:
                          e.target.value === ""
                            ? undefined
                            : f.type === "date"
                              ? e.target.value
                              : Number(e.target.value),
                      })
                    }
                  />
                </label>
              ))}
            <button
              type="button"
              onClick={() =>
                setFields(fields.filter((_, index) => index !== i))
              }
            >
              {t("Remove field", "புலத்தை நீக்கு")}
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          disabled={fields.length >= 24}
          onClick={() =>
            setFields([
              ...fields,
              { id: "", label: "", type: "text", required: false },
            ])
          }
        >
          {t("Add field", "புலத்தைச் சேர்")}
        </button>
      </fieldset>
      {error && (
        <p role="alert">
          {t(
            "Check the date range or choose a valid PNG/JPEG under 5 MB.",
            "தேதிகளைச் சரிபார்க்கவும் அல்லது 5 MB க்குள் PNG/JPEG கோப்பைத் தேர்ந்தெடுக்கவும்.",
          )}
        </p>
      )}
      <button disabled={busy || uploading}>
        {t("Save versioned draft", "வரைவைச் சேமி")}
      </button>
    </form>
  );
}

const nextStage: Record<string, string> = {
  draft: "published",
  published: "open",
  open: "closed",
  closed: "review",
  review: "approval",
  approval: "assistance",
  assistance: "completed",
  completed: "archived",
};
const metrics: Record<string, [string, string]> = {
  received: ["Applications received", "பெறப்பட்ட விண்ணப்பங்கள்"],
  pending: ["Pending review", "நிலுவை மதிப்பாய்வுகள்"],
  approved: ["Approved", "ஒப்புதல்"],
  rejected: ["Rejected", "நிராகரிக்கப்பட்டவை"],
  beneficiaries: ["Beneficiaries", "பயனாளிகள்"],
  allocated: ["Allocated budget", "ஒதுக்கப்பட்ட நிதி"],
  assistance: ["Approved assistance", "ஒப்புதல் பெற்ற உதவி"],
  expenditure: ["Posted expenditure", "பதிவான செலவு"],
};

export function WelfareAdmin({ scope, l }: { scope: Scope; l: number }) {
  const t: Translate = (en, ta) => (l ? ta : en);
  const can = (permission: string) => scope.rights.includes(permission);
  const [rows, setRows] = useState<Programme[]>([]);
  const [selected, select] = useState("");
  const [editor, setEditor] = useState(false);
  const [poster, setPoster] = useState(false);
  const [manual, setManual] = useState(false);
  const [cases, setCases] = useState<Case[]>([]);
  const [total, setTotal] = useState(0);
  const [dashboard, setDashboard] = useState<Record<string, number>>({});
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);
  const [caseId, selectCase] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, reload] = useState(0);
  const [programmeQuery, setProgrammeQuery] = useState("");
  const p = rows.find((row) => row.id === selected);
  const c = cases.find((row) => row.id === caseId);
  const [history, setHistory] = useState<Benefit[]>([]);
  const benefitId =
    c && !c.purged_at && ["approved", "provided"].includes(c.status)
      ? c.id
      : "";
  useEffect(() => {
    let active = true;
    setHistory([]);
    if (benefitId)
      void client
        ?.rpc("isss_welfare_beneficiary", { application_id: benefitId })
        .then(({ data, error }) => {
          if (active && !error && Array.isArray(data)) setHistory(data);
        });
    return () => {
      active = false;
    };
  }, [benefitId, refresh]);
  useEffect(() => {
    let active = true;
    void client?.rpc("isss_welfare_admin").then(({ data, error }) => {
      if (!active) return;
      if (error || !Array.isArray(data)) setNotice("error");
      else setRows(data);
    });
    return () => {
      active = false;
    };
  }, [refresh]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    const timer = setTimeout(
      () => {
        void client!
          .rpc("isss_welfare_cases", {
            programme_id: selected,
            term,
            state: status,
            skip: offset,
          })
          .then(({ data, error }) => {
            if (!active) return;
            if (error || !Array.isArray(data?.rows)) {
              setCases([]);
              setTotal(0);
              setNotice("error");
            } else {
              setCases(data.rows);
              setTotal(data.total);
            }
          });
      },
      term ? 200 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [selected, term, status, offset, refresh]);
  useEffect(() => {
    if (!selected) return;
    let active = true;
    void client!
      .rpc("isss_welfare_dashboard", { programme_id: selected })
      .then(({ data, error }) => {
        if (active) setDashboard(error || !data ? {} : data);
      });
    return () => {
      active = false;
    };
  }, [selected, refresh]);
  async function perform(task: () => Promise<void>, updated = true) {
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
  async function write(action: string, payload: object) {
    const result = await client!.rpc("isss_welfare_write", {
      programme_id: selected || null,
      action,
      payload,
    });
    if (result.error) throw result.error;
    if (action === "save") {
      select(result.data);
      setEditor(false);
    }
  }
  function changeProgramme(id: string) {
    select(id);
    setCases([]);
    setDashboard({});
    setTotal(0);
    setTerm("");
    setStatus("");
    setOffset(0);
    selectCase("");
    setPoster(false);
    setManual(false);
    setEditor(false);
    setNotice("");
  }
  const transitions =
    p &&
    nextStage[p.status] &&
    (p.status === "draft"
      ? p.role === "reviewer" && can("programmes.approve")
      : p.role === "coordinator" && can("programmes.edit"));
  const canProcess = !!p && p.role !== "reviewer" && can("programmes.edit"),
    review = !!p && p.role === "reviewer";
  const active = rows.filter(
    (row) => !["draft", "archived", "completed"].includes(row.status),
  ).length;
  function action(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!c) return;
    const values = new FormData(event.currentTarget);
    const kind = (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
      "value",
    );
    if (!kind) return;
    const data = {
      ...Object.fromEntries(values),
      eligible: values.get("eligible") === "yes",
      amount: values.get("amount") || null,
    };
    void perform(async () => {
      if (kind === "redact") {
        const payload = new FormData();
        payload.set("action", "purge");
        payload.set("application", c.id);
        const r = await client!.functions.invoke("welfare-intake", {
          body: payload,
        });
        if (r.error) throw r.error;
      } else {
        const r = await client!.rpc("isss_welfare_case", {
          application_id: c.id,
          action: kind,
          payload: data,
        });
        if (r.error) throw r.error;
      }
    });
  }
  return (
    <section id="welfare-operations" className="publisher">
      <h2>{t("Welfare programmes", "நலத் திட்டங்கள்")}</h2>
      <p>
        {t("Active assigned programmes", "செயலில் உள்ள ஒதுக்கப்பட்ட திட்டங்கள்")}:{" "}
        {active}
      </p>
      <Notice status={notice} t={t} />
      <div className="trust-tools">
        <Search
          label={t("Search programmes", "திட்டங்களைத் தேடு")}
          value={programmeQuery}
          onChange={setProgrammeQuery}
        />
        <label>
          {t("Programme", "திட்டம்")}{" "}
          <select
            value={selected}
            onChange={(e) => changeProgramme(e.target.value)}
          >
            <option value="">—</option>
            {rows
              .filter(
                (row) =>
                  row.id === selected ||
                  [row.title, row.category, row.status].some((v) =>
                    v
                      .toLowerCase()
                      .includes(programmeQuery.trim().toLowerCase()),
                  ),
              )
              .map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title} · {labels[row.status]?.[l]}
                </option>
              ))}
          </select>
        </label>
        {can("programmes.create") && (
          <button
            type="button"
            onClick={() => {
              changeProgramme("");
              setEditor(true);
            }}
          >
            {t("New programme", "புதிய திட்டம்")}
          </button>
        )}
        {p?.role === "coordinator" &&
          p.status === "draft" &&
          can("programmes.edit") && (
            <button onClick={() => setEditor(!editor)}>
              {t("Edit draft", "வரைவைத் திருத்து")}
            </button>
          )}
      </div>
      {editor && (
        <ProgrammeEditor
          key={selected || "new"}
          item={p}
          l={l}
          busy={busy}
          save={(data) => void perform(() => write("save", data))}
        />
      )}
      {p && (
        <>
          <ProgrammeCard p={p} l={l} preview />
          <dl className="trust-metrics">
            {Object.entries(dashboard).map(
              ([k, v]) =>
                metrics[k] && (
                  <div key={k}>
                    <dt>{metrics[k][l]}</dt>
                    <dd>{v}</dd>
                  </div>
                ),
            )}
          </dl>
          <button
            type="button"
            onClick={() => setPoster(!poster)}
            aria-expanded={poster}
          >
            {t("Design banner or poster", "பதாகை அல்லது சுவரொட்டியை வடிவமை")}
          </button>
          {poster && <Promotion p={p} l={l} preview />}
          {transitions && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const outcomes = new FormData(e.currentTarget).has("outcomes");
                void perform(() =>
                  write("advance", { status: nextStage[p.status], outcomes }),
                );
              }}
            >
              {p.status === "assistance" && (
                <label>
                  <input name="outcomes" type="checkbox" />{" "}
                  {t(
                    "Publish aggregate outcome (at least five beneficiaries)",
                    "திரட்டப்பட்ட முடிவை வெளியிடு (குறைந்தது ஐந்து பயனாளிகள்)",
                  )}
                </label>
              )}
              <button disabled={busy}>
                {t("Advance to", "அடுத்த நிலை")}:{" "}
                {labels[nextStage[p.status]][l]}
              </button>
            </form>
          )}
          {p.role === "coordinator" && can("programmes.edit") && (
            <details>
              <summary>{t("Programme team", "திட்டக் குழு")}</summary>
              {!!p.team?.length && (
                <ul>
                  {p.team.map((person) => (
                    <li key={person.person}>
                      {person.role} · {person.person}
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="trust-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const payload = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  void perform(() => write("team", payload));
                }}
              >
                <label>
                  {t("ISS staff email", "ISS பணியாளர் மின்னஞ்சல்")}{" "}
                  <input name="email" type="email" required />
                </label>
                <label>
                  {t("Programme role", "திட்டப் பொறுப்பு")}{" "}
                  <select name="role">
                    <option value="caseworker">
                      {t("Caseworker", "பதிவுப் பொறுப்பாளர்")}
                    </option>
                    <option value="reviewer">
                      {t("Independent reviewer", "தனித்த மதிப்பாய்வாளர்")}
                    </option>
                    <option value="coordinator">
                      {t("Transfer coordinator", "ஒருங்கிணைப்பாளரை மாற்று")}
                    </option>
                    <option value="remove">
                      {t("Remove from team", "குழுவிலிருந்து நீக்கு")}
                    </option>
                  </select>
                </label>
                <button disabled={busy}>
                  {t("Save team assignment", "குழுப் பொறுப்பைச் சேமி")}
                </button>
              </form>
            </details>
          )}
          {p.status === "open" &&
            p.role !== "reviewer" &&
            can("programmes.create") && (
              <>
                <button onClick={() => setManual(!manual)}>
                  {t("Manual intake", "கைமுறை விண்ணப்பப் பதிவு")}
                </button>
                {manual && (
                  <ApplicationForm
                    key={p.id}
                    p={p}
                    l={l}
                    manual
                    onComplete={() => reload((v) => v + 1)}
                  />
                )}
              </>
            )}
          <h3>{t("Application register", "விண்ணப்பப் பதிவேடு")}</h3>
          <div className="trust-tools">
            <Search
              label={t("Find application", "விண்ணப்பத்தைத் தேடு")}
              value={term}
              onChange={(v) => {
                setTerm(v.slice(0, 150));
                setOffset(0);
                selectCase("");
              }}
            />
            <label>
              {t("Application status", "விண்ணப்ப நிலை")}{" "}
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setOffset(0);
                  selectCase("");
                }}
              >
                <option value="">{t("All", "அனைத்தும்")}</option>
                {[
                  "received",
                  "information",
                  "verified",
                  "recommended",
                  "approved",
                  "rejected",
                  "provided",
                ].map((k) => (
                  <option key={k} value={k}>
                    {labels[k][l]}
                  </option>
                ))}
              </select>
            </label>
            {can("programmes.export") && (
              <button
                disabled={busy}
                onClick={() =>
                  void perform(async () => {
                    const { data, error } = await client!.rpc(
                      "isss_welfare_cases",
                      {
                        programme_id: p.id,
                        term,
                        state: status,
                        skip: 0,
                        report: true,
                      },
                    );
                    if (
                      error ||
                      !Array.isArray(data?.rows) ||
                      data.total > data.rows.length
                    )
                      throw new Error();
                    const lines = [
                      "Reference,Status,Assistance,Potential duplicate",
                      ...data.rows.map((row: Case) =>
                        [
                          "W-" + row.reference,
                          row.status,
                          row.assistance,
                          row.duplicate,
                        ]
                          .map(csv)
                          .join(","),
                      ),
                    ];
                    download(
                      new Blob([lines.join("\r\n")], {
                        type: "text/csv;charset=utf-8",
                      }),
                      p.slug + "-report.csv",
                    );
                  }, false)
                }
              >
                {t(
                  "Export privacy-safe report",
                  "தனியுரிமை பாதுகாக்கப்பட்ட அறிக்கை",
                )}
              </button>
            )}
          </div>
          <div className="matrix">
            <Table
              headers={[
                t("Reference", "குறிப்பு"),
                t("Applicant", "விண்ணப்பதாரர்"),
                t("Status", "நிலை"),
              ]}
              empty={t("No matching applications", "பொருந்தும் விண்ணப்பங்கள் இல்லை")}
            >
              {cases.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <button onClick={() => selectCase(row.id)}>
                      W-{row.reference}
                    </button>
                  </th>
                  <td>
                    {row.applicant ?? t("Withheld", "மறைக்கப்பட்டது")}{" "}
                    {row.duplicate && (
                      <span>
                        · {t("Possible duplicate", "ஒத்த விண்ணப்பம் இருக்கலாம்")}
                      </span>
                    )}
                  </td>
                  <td>{labels[row.status]?.[l]}</td>
                </tr>
              ))}
            </Table>
          </div>
          <div className="trust-tools">
            <button
              disabled={offset === 0}
              onClick={() => {
                setOffset(offset - 20);
                selectCase("");
              }}
            >
              {t("Previous", "முந்தையது")}
            </button>
            <span>
              {total ? offset + 1 : 0}–{Math.min(offset + 20, total)} / {total}
            </span>
            <button
              disabled={offset + 20 >= total}
              onClick={() => {
                setOffset(offset + 20);
                selectCase("");
              }}
            >
              {t("Next", "அடுத்தது")}
            </button>
          </div>
          {c && (
            <section className="welfare-card">
              <h4>
                W-{c.reference} · {c.applicant ?? t("Withheld", "மறைக்கப்பட்டது")}
              </h4>
              <p>
                {labels[c.status]?.[l]} · {c.email}
              </p>
              <p>
                {t("Retention until", "தகவல் வைத்திருக்கும் காலம்")}:{" "}
                {localDate(c.retain_until, l)}
              </p>
              {benefitId && (
                <section>
                  <h5>
                    {t("Beneficiary assistance history", "பயனாளி உதவி வரலாறு")}
                  </h5>
                  <p>
                    {t(
                      "Related records in assigned programmes match the submitted name and email. Verify identity before relying on a match.",
                      "ஒதுக்கப்பட்ட திட்டங்களில் பெயரும் மின்னஞ்சலும் பொருந்துகின்றன. அடையாளத்தைச் சரிபார்க்கவும்.",
                    )}
                  </p>
                  <ul>
                    {history.map((row) => (
                      <li key={row.reference}>
                        W-{row.reference} · {row.programme} ·{" "}
                        {labels[row.status]?.[l]} · {row.amount} ·{" "}
                        {localDate(row.submitted, l)}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {c.assistance !== null && (
                <p>
                  {t("Approved assistance", "ஒப்புதல் பெற்ற உதவி")}: {c.assistance}
                </p>
              )}
              {c.finance_request && (
                <p>
                  {t("Ledger request", "பேரேடு கோரிக்கை")}: {c.finance_request}
                </p>
              )}
              {c.eligible !== null && (
                <p>
                  {c.eligible
                    ? t("Eligibility recommended", "தகுதி பரிந்துரைக்கப்பட்டது")
                    : t(
                        "Eligibility not recommended",
                        "தகுதி பரிந்துரைக்கப்படவில்லை",
                      )}
                </p>
              )}
              {(c.decision_reason || c.decision_note) && (
                <p>{c.decision_reason ?? c.decision_note}</p>
              )}
              <dl>
                {c.form
                  .filter((f) => c.answers && f.id in c.answers)
                  .map((f) => (
                    <div key={f.id}>
                      <dt>{f.label}</dt>
                      <dd>
                        {Array.isArray(c.answers![f.id])
                          ? (c.answers![f.id] as unknown[]).join(", ")
                          : String(c.answers![f.id])}
                      </dd>
                    </div>
                  ))}
              </dl>
              <ul>
                {c.files.map((file) => (
                  <li key={file.asset}>
                    <button
                      disabled={busy}
                      onClick={() =>
                        void perform(async () => {
                          const r = await client!.storage
                            .from("isss-welfare-private")
                            .download(file.asset);
                          if (r.error || !r.data) throw r.error;
                          download(
                            r.data,
                            "W-" +
                              c.reference +
                              "-" +
                              file.field +
                              "." +
                              file.asset.split(".").pop(),
                          );
                        }, false)
                      }
                    >
                      {t("Download", "பதிவிறக்கு")} ·{" "}
                      {c.form.find((f) => f.id === file.field)?.label ??
                        file.field}
                    </button>
                    {file.verified
                      ? t("Verified", "சரிபார்க்கப்பட்டது")
                      : canProcess &&
                        ["received", "information"].includes(c.status) && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              void perform(async () => {
                                const r = await client!.rpc(
                                  "isss_welfare_case",
                                  {
                                    application_id: c.id,
                                    action: "file_verified",
                                    payload: { field: file.field },
                                  },
                                );
                                if (r.error) throw r.error;
                              })
                            }
                          >
                            {t("Mark document verified", "ஆவணம் சரிபார்க்கப்பட்டது")}
                          </button>
                        )}
                  </li>
                ))}
              </ul>
              <form className="trust-form" onSubmit={action}>
                {!c.purged_at && Date.parse(c.retain_until) > Date.now() && (
                  <>
                    <label>
                      {t("Review notes / reason", "மதிப்பாய்வு குறிப்பு / காரணம்")}{" "}
                      <textarea name="note" maxLength={1000} />
                    </label>
                    {canProcess &&
                      ["received", "verified"].includes(c.status) &&
                      ["open", "closed", "review"].includes(p.status) && (
                        <button value="information" disabled={busy}>
                          {t(
                            "Record request for more information",
                            "கூடுதல் தகவல் கோரிக்கையைப் பதிவு செய்",
                          )}
                        </button>
                      )}
                    {canProcess && c.status === "information" && (
                      <button value="information_received" disabled={busy}>
                        {t(
                          "Record information received",
                          "கூடுதல் தகவல் கிடைத்தது எனப் பதிவு செய்",
                        )}
                      </button>
                    )}
                    {canProcess &&
                      ["received", "information"].includes(c.status) &&
                      c.files.every((f) => f.verified) && (
                        <button value="verify" disabled={busy}>
                          {t("Verify application", "விண்ணப்பத்தைச் சரிபார்")}
                        </button>
                      )}
                    {canProcess &&
                      c.status === "verified" &&
                      p.status === "review" && (
                        <>
                          <label>
                            {t("Eligibility assessment", "தகுதி மதிப்பீடு")}
                            <select name="eligible">
                              <option value="yes">
                                {t("Eligible", "தகுதியானவர்")}
                              </option>
                              <option value="no">
                                {t("Not eligible", "தகுதியில்லை")}
                              </option>
                            </select>
                          </label>
                          <button value="assess" disabled={busy}>
                            {t("Record assessment", "மதிப்பீட்டைப் பதிவு செய்")}
                          </button>
                        </>
                      )}
                    {review &&
                      c.status === "recommended" &&
                      p.status === "approval" && (
                        <>
                          {can("programmes.approve") && (
                            <>
                              <label>
                                {t("Assistance amount", "உதவித் தொகை")}{" "}
                                <input
                                  name="amount"
                                  type="number"
                                  min=".01"
                                  step=".01"
                                />
                              </label>
                              <button value="approve" disabled={busy}>
                                {t("Approve", "ஒப்புதல் அளி")}
                              </button>
                            </>
                          )}
                          {can("programmes.reject") && (
                            <button value="reject" disabled={busy}>
                              {t("Reject", "நிராகரி")}
                            </button>
                          )}
                        </>
                      )}
                    {p.role === "coordinator" &&
                      can("programmes.execute") &&
                      p.status === "assistance" &&
                      c.status === "approved" && (
                        <>
                          {can("finance.create") &&
                            can("finance.view") &&
                            !c.finance_request && (
                              <>
                                <label>
                                  {t("ISS fiscal period", "ISS நிதிக் காலம்")}{" "}
                                  <input name="period" />
                                </label>
                                <label>
                                  {t("Entry date", "பதிவு தேதி")}{" "}
                                  <input name="date" type="date" />
                                </label>
                                <label>
                                  {t("Debit account", "பற்று கணக்கு")}{" "}
                                  <input name="debit" />
                                </label>
                                <label>
                                  {t("Credit account", "வரவு கணக்கு")}{" "}
                                  <input name="credit" />
                                </label>
                                <button
                                  value="request_disbursement"
                                  disabled={busy}
                                >
                                  {t(
                                    "Request disbursement (no payment)",
                                    "பணம் வழங்கக் கோரு (பணம் செலுத்தப்படாது)",
                                  )}
                                </button>
                              </>
                            )}
                          <button value="provided" disabled={busy}>
                            {t(
                              "Record assistance provided",
                              "உதவி வழங்கப்பட்டது எனப் பதிவு செய்",
                            )}
                          </button>
                        </>
                      )}
                  </>
                )}
                {p.role === "coordinator" &&
                  can("programmes.edit") &&
                  ["completed", "archived"].includes(p.status) &&
                  Date.parse(c.retain_until) <= Date.now() && (
                    <button
                      value="redact"
                      disabled={busy}
                      onClick={(e) => {
                        if (
                          !confirm(
                            t(
                              "Permanently remove personal details and documents for this expired case?",
                              "காலாவதியான பதிவின் தனிப்பட்ட தகவல்களை நிரந்தரமாக நீக்கவா?",
                            ),
                          )
                        )
                          e.preventDefault();
                      }}
                    >
                      {c.purged_at
                        ? t("Retry file cleanup", "கோப்பு நீக்கத்தை மீண்டும் முயல்")
                        : t(
                            "Remove expired personal data",
                            "காலாவதியான தனிப்பட்ட தகவலை நீக்கு",
                          )}
                    </button>
                  )}
              </form>
            </section>
          )}
        </>
      )}
    </section>
  );
}
