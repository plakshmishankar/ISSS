import { client, type Scope } from "./identity";
export type Customer = {
  id: string;
  name: string;
  phone: string;
  member: boolean;
};
export type Entry = {
  id?: string;
  room: number;
  first_day: string;
  last_day: string;
  slot: string;
  opens: string;
  closes: string;
  status: string;
  customer?: string;
  period?: string;
  number?: number;
  total?: string;
  reason?: string;
  requester?: string;
};
export type HallData = {
  rooms: { id: number; label: string; zone: string }[];
  rates: {
    id: string;
    room: number;
    label: string;
    opens: string;
    closes: string;
    standard: string;
    member: string;
    active: boolean;
  }[];
  customers: Customer[];
  entries: Entry[];
};
export function hallService(scope: Scope["org"]) {
  return {
    load: (month: string) =>
      client!
        .rpc("isss_hall", { scope, month_start: month + "-01" })
        .single<HallData>(),
    write: (action: string, payload: Record<string, string>) =>
      client!.rpc("isss_hall_write", { scope, action, payload }),
  };
}
export function quote(rate: string, first: string, last: string) {
  const count = (Date.parse(last) - Date.parse(first)) / 86400000 + 1;
  if (!Number.isInteger(count) || count < 1 || count > 366) return "—";
  const [whole, fraction = ""] = rate.split(".");
  const cents =
    (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))) * BigInt(count);
  return String(cents / 100n) + "." + String(cents % 100n).padStart(2, "0");
}
