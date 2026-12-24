import { useState, type ReactNode } from "react";
import type { Org } from "./config";
const modules = {
  iss: [
    ["events", "Events", "நிகழ்வுகள்", "events"],
    ["members", "Membership", "உறுப்பினர்கள்", "trust-operations"],
    ["committee", "Committees", "குழுக்கள்", "trust-operations"],
    ["meetings", "Meetings", "கூட்டங்கள்", "trust-operations"],
    ["documents", "Documents", "ஆவணங்கள்", "trust-operations"],
    ["programmes", "Welfare programmes", "நலத் திட்டங்கள்", "welfare-operations"],
    ["content", "Website content", "உள்ளடக்கம்", "publisher"],
    ["finance", "Finance reports", "நிதி அறிக்கைகள்", "trust-finance"],
  ],
  pap: [
    ["calendar", "Calendar", "நாட்காட்டி", "hall"],
    ["bookings", "Bookings", "முன்பதிவுகள்", "hall"],
    ["customers", "Customers", "வாடிக்கையாளர்கள்", "hall"],
  ],
};
export function Search({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
}) {
  return (
    <label>
      {label}{" "}
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Table({
  headers,
  children,
  empty,
}: {
  headers: ReactNode[];
  children: ReactNode[];
  empty: string;
}) {
  return (
    <table>
      <thead>
        <tr>
          {headers.map((title, i) => (
            <th key={i} scope="col">
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {children.length ? (
          children
        ) : (
          <tr>
            <td colSpan={headers.length}>{empty}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
export function Directory({
  org,
  l,
  rights,
}: {
  org: Org;
  l: number;
  rights: string[];
}) {
  const [query, setQuery] = useState("");
  const [asc, setAsc] = useState(true);
  const rows = modules[org]
    .filter((row) => rights.includes(row[0] + ".view"))
    .filter((row) =>
      row[l + 1].toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        a[l + 1].localeCompare(b[l + 1], l ? "ta" : "en") * (asc ? 1 : -1),
    );
  return (
    <section id="modules">
      <Search
        label={l ? "தேடல்" : "Search modules"}
        value={query}
        onChange={setQuery}
      />
      <Table
        headers={[
          <button onClick={() => setAsc(!asc)}>
            {l ? "பிரிவு" : "Module"} {asc ? "↑" : "↓"}
          </button>,
          l ? "நிலை" : "Status",
        ]}
        empty={l ? "முடிவுகள் இல்லை" : "No matching modules"}
      >
        {rows.map((row) => (
          <tr key={row[0]}>
            <td>
              <a href={"#" + row[3]}>{row[l + 1]}</a>
            </td>
            <td>{l ? "கிடைக்கிறது" : "Available"}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
