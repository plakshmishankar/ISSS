import { readFileSync } from "node:fs";
import process from "node:process";
const env = {};
for (const file of [".env.local", ".env.development.local"]) {
  try {
    for (const match of readFileSync(file, "utf8").matchAll(
      /^([A-Z_]+)\s*=\s*["']?([^\r\n"']+)/gm,
    ))
      env[match[1]] = match[2].trim();
  } catch {
    /* optional local file */
  }
}
const url = env.VITE_SUPABASE_URL;
if (url !== "https://seazofttgbqqbvtkcykr.supabase.co")
  throw new Error("Unverified development endpoint");
const headers = {
  apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY,
  "Content-Type": "application/json",
};
try {
  const settings = await globalThis.fetch(url + "/auth/v1/settings", {
    headers,
    signal: globalThis.AbortSignal.timeout(10000),
  });
  if (!settings.ok) throw new Error("Auth settings unavailable");
  const data = await settings.json();
  process.stdout.write(
    `Public Auth registration disabled: ${data.disable_signup === true}\n`,
  );
  if (data.disable_signup !== true) process.exitCode = 1;
  for (const name of ["invite", "manage-users"]) {
    const response = await globalThis.fetch(url + "/functions/v1/" + name, {
      method: "POST",
      headers,
      body: "{}",
      signal: globalThis.AbortSignal.timeout(10000),
    });
    process.stdout.write(
      `Anonymous ${name} denied: ${[401, 403].includes(response.status)} (${response.status})\n`,
    );
    if (![401, 403].includes(response.status)) process.exitCode = 1;
  }
  for (const [name, expected] of [
    ["content-media", 404],
    ["welfare-intake", 413],
  ]) {
    const response = await globalThis.fetch(url + "/functions/v1/" + name, {
      method: "POST",
      headers,
      body: "{}",
      signal: globalThis.AbortSignal.timeout(10000),
    });
    process.stdout.write(
      `Invalid ${name} input rejected: ${response.status === expected} (${response.status})\n`,
    );
    if (response.status !== expected) process.exitCode = 1;
  }
} catch {
  process.stderr.write(
    "Read-only development checks could not complete; no private credentials or responses logged.\n",
  );
  process.exitCode = 1;
}
