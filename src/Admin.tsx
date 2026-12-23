import { useState, type ReactNode } from "react";
import { PanelLeft } from "lucide-react";
import { adminOrg, orgs, type Org } from "./config";
import { Directory } from "./Directory";
export default function Admin({
  path,
  l,
  language,
}: {
  path: string;
  l: number;
  language: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const org = adminOrg(path);
  const home = <a href="/">{l ? "← முகப்பு" : "← Public site"}</a>;
  if (!org)
    return (
      <main className="wrap chooser">
        {home}
        {language}
        <h1>
          {path != "/admin"
            ? l
              ? "பக்கம் இல்லை"
              : "Page not found"
            : l
              ? "நிர்வாக முன்னோட்டம்"
              : "Admin preview"}
        </h1>
        {Object.entries(orgs).map(([id, name]) => (
          <a className="btn" href={"/admin/" + id + "/dashboard"} key={id}>
            {name[l]}
          </a>
        ))}
      </main>
    );
  const title = l ? "கண்ணோட்டம்" : "Overview";
  return (
    <div className="admin">
      <aside>
        <button
          aria-label={l ? "வழிசெலுத்தல்" : "Navigation"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          <PanelLeft />
        </button>
        {!collapsed && (
          <nav>
            <strong>ISSS</strong>
            <a href="#overview">{title}</a>
            <a href="#modules">{l ? "பிரிவுகள்" : "Modules"}</a>
            {home}
          </nav>
        )}
      </aside>
      <main id="overview">
        <div className="bar">
          <select
            aria-label={l ? "நிறுவனம்" : "Organisation"}
            value={org}
            onChange={(e) =>
              location.assign("/admin/" + e.target.value + "/dashboard")
            }
          >
            {(Object.keys(orgs) as Org[]).map((id) => (
              <option key={id} value={id}>
                {orgs[id][l]}
              </option>
            ))}
          </select>
          {language}
          <span>{l ? "விருந்தினர் · முன்னோட்டம்" : "Guest · Preview"}</span>
        </div>
        <h1>{orgs[org][l]}</h1>
        <h2>{title}</h2>
        <p>
          {l
            ? "மாதிரித் தரவு மட்டும். நேரடிச் சேவைகள் இணைக்கப்படவில்லை."
            : "Sample data only. No live services are connected."}
        </p>
        <Directory org={org} l={l} />
      </main>
    </div>
  );
}
