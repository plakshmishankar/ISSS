import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Cache-Control": "no-store",
};
const cap = 7 * 1024 * 1024;
const fileCap = 5 * 1024 * 1024;
const signatures: Record<string, { extension: string; bytes: number[] }> = {
  "application/pdf": { extension: "pdf", bytes: [37, 80, 68, 70, 45] },
  "image/jpeg": { extension: "jpg", bytes: [255, 216, 255] },
  "image/png": { extension: "png", bytes: [137, 80, 78, 71, 13, 10, 26, 10] },
};
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

async function boundedForm(request: Request) {
  if (
    !request.headers.get("content-type")?.startsWith("multipart/form-data;") ||
    Number(request.headers.get("content-length")) > cap ||
    !request.body
  )
    return null;
  const reader = request.body.getReader();
  const chunks: BlobPart[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > cap) {
        await reader.cancel();
        return null;
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  return new Response(new Blob(chunks), {
    headers: { "content-type": request.headers.get("content-type")! },
  }).formData();
}

async function originKey(request: Request, secret: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    {
      name: "HMAC",
      hash: "SHA-256",
    },
    false,
    ["sign"],
  );
  const origin =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ??
    "unknown";
  const digest = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(origin.slice(0, 100))),
  );
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  const reply = (status: number, body: object = { ok: false }) =>
    Response.json(body, { status, headers });
  if (request.method !== "POST") return reply(405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const storage = admin.storage.from("isss-welfare-private");
  const authorization = request.headers.get("authorization") ?? "";
  const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const uploaded: string[] = [];
  let uncertain = false;
  try {
    const form = await boundedForm(request);
    if (!form) return reply(413);
    if (form.get("action") === "purge") {
      const id = String(form.get("application"));
      if (!uuid.test(id)) return reply(400);
      // The database enforces expiry, terminal stage and coordinator scope.
      await caller.rpc("isss_welfare_case", {
        application_id: id,
        action: "redact",
      });
      const links = await caller.rpc("isss_welfare_purge_assets", {
        application_id: id,
      });
      if (links.error) return reply(403);
      if (links.data.length && (await storage.remove(links.data)).error)
        return reply(503);
      return reply(200, { ok: true });
    }
    const programme = String(form.get("programme"));
    const version = Number(form.get("version"));
    const applicant = form.get("name");
    const email = form.get("email");
    if (
      !uuid.test(programme) ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      typeof applicant !== "string" ||
      applicant.length > 120 ||
      typeof email !== "string" ||
      email.length > 254 ||
      form.get("consent") !== "yes" ||
      typeof form.get("answers") !== "string"
    )
      return reply(400);
    const answers = JSON.parse(String(form.get("answers")));
    let staffId: string | null = null;
    if (form.get("manual") === "yes") {
      const allowed = await caller.rpc("isss_welfare_manual", {
        programme_id: programme,
      });
      if (allowed.error || allowed.data !== true) return reply(403);
      const identity = await caller.auth.getUser();
      if (identity.error || !identity.data.user) return reply(403);
      staffId = identity.data.user.id;
    }
    const allowed = await admin.rpc("isss_welfare_limit", {
      programme_id: programme,
      origin_key: await originKey(request, secret),
    });
    if (allowed.error) return reply(503);
    if (allowed.data !== true) return reply(429);
    const files = new Map<string, { file: File; key: string }>();
    for (const [field, file] of form.entries()) {
      if (!(file instanceof File)) continue;
      const signature = signatures[file.type];
      if (
        !signature ||
        !/^file:[a-z][a-z0-9_]{0,39}$/.test(field) ||
        files.has(field) ||
        files.size >= 3 ||
        file.size === 0 ||
        file.size > fileCap
      )
        return reply(400);
      const start = new Uint8Array(
        await file.slice(0, signature.bytes.length).arrayBuffer(),
      );
      if (!signature.bytes.every((byte, i) => start[i] === byte))
        return reply(400);
      files.set(field, {
        file,
        key: crypto.randomUUID() + "." + signature.extension,
      });
    }
    const assets: Record<string, string> = {};
    for (const [field, { file, key }] of files) {
      const put = await storage.upload(key, file, {
        upsert: false,
        contentType: file.type,
      });
      if (put.error) return reply(503);
      uploaded.push(key);
      assets[field.slice(5)] = key;
    }
    uncertain = true;
    const result = await admin.rpc("isss_welfare_submit", {
      programme_id: programme,
      form_version: version,
      applicant_name: applicant,
      applicant_email: email,
      answers,
      files: assets,
      consent: true,
      intake_id: crypto.randomUUID(),
      staff_id: staffId,
    });
    if (result.error) {
      // Preserve files only if an ambiguous transport failure could have followed commit.
      uncertain = !/^[0-9A-Z]{5}$/.test(result.error.code ?? "");
      return reply(uncertain ? 503 : 400);
    }
    return reply(201, { ok: true, reference: result.data });
  } catch {
    return reply(uncertain ? 503 : 400);
  } finally {
    if (!uncertain && uploaded.length)
      await storage.remove(uploaded).catch(() => undefined);
  }
});
