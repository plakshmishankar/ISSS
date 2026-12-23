import { useState, type ReactNode } from "react";
import type { Org } from "./config";
const modules = {
  iss: [
    ["Members", "உறுப்பினர்கள்"],
    ["Programmes", "திட்டங்கள்"],
    ["Events", "நிகழ்வுகள்"],
  ],
  pap: [
    ["Calendar", "நாட்காட்டி"],
    ["Bookings", "முன்பதிவுகள்"],
    ["Customers", "வாடிக்கையாளர்கள்"],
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
    .filter((row) => rights.includes(row[0].toLowerCase() + ".view"))
    .map((row) => row[l])
    .filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.localeCompare(b, l ? "ta" : "en") * (asc ? 1 : -1));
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
        {rows.map((name) => (
          <tr key={name}>
            <td>{name}</td>
            <td>{l ? "திட்டமிடப்பட்டது" : "Planned"}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
