import { createClient } from "@supabase/supabase-js";
import type { Org } from "./config";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const authRedirect = () => location.origin + "/admin";
// Supabase consumes the callback fragment during client initialization.
const callback = new URLSearchParams(location.hash.slice(1));
const query = new URLSearchParams(location.search);
export const callbackError =
  callback.get("error_code") ?? query.get("error_code");
const callbackType = callback.get("type");
export const isPasswordCallback = (accessToken: string) =>
  !callbackError &&
  callback.get("access_token") === accessToken &&
  (callbackType === "invite" || callbackType === "recovery");
export const client =
  url &&
  key &&
  /^(https:\/\/[a-z0-9-]+\.supabase\.co|http:\/\/(localhost|127\.0\.0\.1):\d+)\/?$/.test(
    url,
  )
    ? createClient(url, key)
    : null;
export type Person = {
  org: Org;
  person: string;
  email: string;
  status: string;
  enabled: boolean;
  version: number;
  rights: string[];
  delegable: string[];
};
export type Scope = {
  org: Org;
  rights: string[];
  delegable: string[];
  catalog: string[];
  people: Person[] | null;
  history:
    | {
        id: number;
        at_time: string;
        actor: string;
        target: string;
        reason: string;
        prior: Person | null;
        updated: Person;
      }[]
    | null;
};
export const templates: Record<string, string[]> = {
  "Platform Administrator": ["users.manage", "audit.view", "settings.manage"],
  "Organisation Administrator": [
    "users.manage",
    "audit.view",
    "settings.manage",
  ],
  "Mandapam Manager": [
    "calendar.view",
    "bookings.view",
    "bookings.create",
    "customers.view",
  ],
  President: ["events.view", "finance.view", "finance.approve"],
  Secretary: ["members.view", "events.view", "events.edit"],
  Treasurer: ["finance.view", "finance.approve"],
  Accountant: ["finance.view", "finance.create"],
  Auditor: ["audit.view", "finance.view"],
  "Committee Member": ["members.view", "events.view"],
  "Welfare Coordinator": ["programmes.view", "programmes.edit"],
  "Content Editor": ["content.view", "content.create", "content.edit"],
  "Content Approver": [
    "content.view",
    "content.approve",
    "content.reject",
    "content.publish",
  ],
};
