import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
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
import { brand, sections, externalLink } from "./config";
import Landscape from "./Landscape";
import Admin from "./Admin";
import "./style.css";
const icons = [GraduationCap, HeartHandshake, CalendarDays, Landmark];
const ambai = externalLink(import.meta.env.VITE_AMBAI_URL);
function App() {
  const [l, setL] = useState(() =>
    localStorage.getItem("isss.lang") === "ta" ? 1 : 0,
  );
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.documentElement.lang = l ? "ta" : "en";
    localStorage.setItem("isss.lang", document.documentElement.lang);
  }, [l]);
  const language = (
    <button onClick={() => setL(1 - l)} lang={l ? "en" : "ta"}>
      <Languages size={18} />
      {l ? "English" : "தமிழ்"}
    </button>
  );
  const path = location.pathname.replace(/\/$/, "");
  if (path === "/admin" || path.startsWith("/admin/"))
    return <Admin l={l} language={language} path={path} />;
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
                {section ? (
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
                )}
              </h1>
              <p>
                {section
                  ? section[3 + l]
                  : path && !about
                    ? ""
                    : l
                      ? "கல்வி, சமூக நலன் மற்றும் பண்பாட்டு நிகழ்வுகள் மூலம் நம் சமூகத்தை இணைக்கிறோம்."
                      : "Bringing our community together through education, welfare and shared traditions."}
              </p>
              {section?.[0] === "mandapams" ? (
                <p>
                  {l
                    ? "அம்பை மண்டபம் · பாபநாசம் மண்டபம்"
                    : "Ambai Mandapam · Papanasam Mandapam"}
                  {ambai && (
                    <a className="btn" href={ambai}>
                      {l ? "அம்பை மண்டபம்" : "Ambai Mandapam"}
                      <ArrowUpRight />
                    </a>
                  )}
                </p>
              ) : (
                section && (
                  <p>
                    {l ? "புதிய அறிவிப்புகள் இல்லை." : "No current announcements."}
                  </p>
                )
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
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
