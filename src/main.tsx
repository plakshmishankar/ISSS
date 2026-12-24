import { createRoot } from "react-dom/client";
import { useState, useEffect, lazy, Suspense } from "react";
import {
  Flower2,
  ArrowRight,
  ArrowUpRight,
  GraduationCap,
  HeartHandshake,
  CalendarDays,
  Landmark,
  Menu,
  LockKeyhole,
  Languages,
} from "lucide-react";
import { brand, sections, hallLink } from "./config";
import { pages, Blocks, SiteLinks, usePublishedPage } from "./Content";
import Landscape from "./Landscape";
const Admin = lazy(() => import("./Admin"));
const PublicEvents = lazy(() =>
  import("./Events").then((m) => ({ default: m.PublicEvents })),
);
const PublicCommittee = lazy(() =>
  import("./Trust").then((m) => ({ default: m.PublicCommittee })),
);
const PublicProgrammes = lazy(() =>
  import("./Welfare").then((m) => ({ default: m.PublicProgrammes })),
);
import "./style.css";
const icons = [GraduationCap, HeartHandshake, CalendarDays, Landmark];
const ambai = hallLink(
  import.meta.env.VITE_AMBAI_URL ||
    (import.meta.env.DEV ? "http://localhost:5173/" : undefined),
  import.meta.env.DEV,
);
const papanasam = hallLink(
  import.meta.env.VITE_PAPANASAM_URL ||
    (import.meta.env.DEV ? "http://localhost:5174/" : undefined),
  import.meta.env.DEV,
);
function App() {
  const [l, setL] = useState(() =>
    (new URLSearchParams(location.search).get("lang") ??
      localStorage.getItem("isss.lang")) === "ta"
      ? 1
      : 0,
  );
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.documentElement.lang = l ? "ta" : "en";
    localStorage.setItem("isss.lang", document.documentElement.lang);
  }, [l]);
  const language = (
    <button
      onClick={() => {
        setL(1 - l);
        const url = new URL(location.href);
        url.searchParams.set("lang", l ? "en" : "ta");
        window.history.replaceState(null, "", url);
      }}
      lang={l ? "en" : "ta"}
    >
      <Languages size={18} />
      {l ? "English" : "தமிழ்"}
    </button>
  );
  const path = location.pathname.replace(/\/$/, "");
  const published = usePublishedPage(path, l);
  const fallback = pages.find((row) => "/" + row[0] === path);
  if (path === "/admin" || path.startsWith("/admin/"))
    return (
      <Suspense
        fallback={
          <main className="wrap" role="status">
            {l ? "ஏற்றுகிறது…" : "Loading…"}
          </main>
        }
      >
        <Admin l={l} language={language} path={path} />
      </Suspense>
    );
  const section = sections.find((s) => "/" + s[0] === path);
  const about = path === "/about";
  const nav = [
    ["/", "Home", "முகப்பு"],
    ["/about", "About us", "எங்களைப் பற்றி"],
    ["/#work", "Our work", "செயல்பாடுகள்"],
    ["/mandapams", "Mandapams", "மண்டபங்கள்"],
  ];
  return (
    <>
      <a className="skip" href="#main">
        {l ? "உள்ளடக்கம்" : "Skip to content"}
      </a>
      <header>
        <div className="wrap bar">
          <a className="brand" href="/">
            <Flower2 size={38} />
            ISSS
          </a>
          <nav className={open ? "show" : ""}>
            {nav.map(([url, en, ta]) => (
              <a
                key={url}
                aria-current={url === (path || "/") ? "page" : undefined}
                href={url}
                onClick={() => setOpen(false)}
              >
                {l ? ta : en}
              </a>
            ))}
          </nav>
          {language}
          <a className="btn" href="/admin">
            <LockKeyhole size={16} />
            {l ? "நிர்வாகம்" : "Admin portal"}
          </a>
          <button
            className="mobile"
            aria-expanded={open}
            aria-label={l ? "பட்டி" : "Menu"}
            onClick={() => setOpen(!open)}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main id="main">
        <div className="hero">
          <Landscape />
          <div className="wrap">
            <div className="copy">
              <small>
                {path ? brand : l ? "சமூக அறக்கட்டளை" : "Community trust"}
              </small>
              <h1>
                {published?.title ??
                  (fallback && !section ? (
                    fallback[1 + l]
                  ) : section ? (
                    section[1 + l]
                  ) : about ? (
                    nav[1][1 + l]
                  ) : path ? (
                    l ? (
                      "பக்கம் இல்லை"
                    ) : (
                      "Page not found"
                    )
                  ) : l ? (
                    "இந்து செங்குந்தர் சமுதாய சங்கம்"
                  ) : (
                    <>
                      Indhu Sengunther
                      <br />
                      <em>Samudhaya Sangam</em>
                    </>
                  ))}
              </h1>
              <p>
                {published?.summary ??
                  (section
                    ? section[3 + l]
                    : path && !about
                      ? ""
                      : l
                        ? "கல்வி, சமூக நலன் மற்றும் பண்பாட்டு நிகழ்வுகள் மூலம் நம் சமூகத்தை இணைக்கிறோம்."
                        : "Bringing our community together through education, welfare and shared traditions.")}
              </p>

              {path === "/mandapams" && (
                <div className="venues">
                  <a href={ambai ?? '/ambai'} {...(ambai ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{pages[5][1 + l]} →</a>
                  <a href={papanasam ?? '/papanasam'} {...(papanasam ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{pages[6][1 + l]} →</a>
                </div>
              )}
              {path === "/ambai" && ambai && (
                <a
                  className="btn"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={ambai}
                >
                  {l ? "அம்பை நிர்வாகம்" : "Ambai administration"}
                  <ArrowUpRight />
                </a>
              )}
              {path === "/papanasam" && papanasam && (
                <a
                  className="btn"
                  href={papanasam}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {l ? "பாபநாசம் நிர்வாகம்" : "Papanasam administration"}
                  <ArrowUpRight />
                </a>
              )}
              {!published && fallback && !about && path !== "/mandapams" && (
                <p>{l ? "தற்போது தகவல்கள் இல்லை." : "No updates published yet."}</p>
              )}
              <a className="btn" href={path && !about ? "/" : "/#work"}>
                {path && !about
                  ? nav[0][1 + l]
                  : l
                    ? "செயல்பாடுகள்"
                    : "Explore our work"}
                <ArrowRight size={18} />
              </a>
            </div>
          </div>
        </div>
        {/^\/events(?:\/[a-z][a-z0-9-]{0,59})?$/.test(path) && (
          <div className="wrap">
            <PublicEvents l={l} slug={path.split("/")[2]} />
          </div>
        )}
        {about && <PublicCommittee l={l} />}
        {(path === "/education" || path === "/welfare") && (
          <section className="wrap">
            <a className="btn" href="/programmes">
              {l
                ? "நலன் மற்றும் கல்வித் திட்டங்கள்"
                : "View welfare and education programmes"}
            </a>
          </section>
        )}
        {/^\/programmes(?:\/[a-z][a-z0-9-]{0,59})?$/.test(path) && (
          <PublicProgrammes l={l} slug={path.split("/")[2]} />
        )}
        {published && (
          <section className="wrap">
            <Blocks blocks={published.blocks} />
          </section>
        )}
        <section className="wrap" id="work">
          <h2>{l ? "எங்கள் செயல்பாடுகள்" : "Our work"}</h2>
          <div className="cards">
            {sections.map(([slug, en, ta, desc, tamil], i) => {
              const Icon = icons[i];
              return (
                <a key={slug} href={"/" + slug}>
                  <ArrowUpRight className="arrow" size={20} />
                  <Icon size={32} />
                  <h3>{l ? ta : en}</h3>
                  <p>{l ? tamil : desc}</p>
                </a>
              );
            })}
          </div>
        </section>
      </main>
      <SiteLinks l={l} />
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <Suspense
    fallback={
      <main className="wrap" role="status">
        Loading / ஏற்றுகிறது…
      </main>
    }
  >
    <App />
  </Suspense>,
);
