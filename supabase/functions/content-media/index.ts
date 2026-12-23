import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const denied = () => new Response(null, { status: 404, headers });
  if (req.method !== "POST") return denied();
  try {
    const { asset, preview } = await req.json();
    if (
      typeof asset !== "string" ||
      !/^([a-f0-9-]{36})\.(jpg|png|pdf)$/.test(asset)
    )
      return denied();
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_ANON_KEY")!;
    const auth = preview ? req.headers.get("Authorization") : null;
    const caller = createClient(url, key, {
      global: { headers: auth ? { Authorization: auth } : {} },
    });
    const { data, error } = await caller.rpc("isss_media_allowed", { asset });
    if (error || data !== true) return denied();
    const storage = createClient(
      url,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const result = await storage.storage.from("isss-content").download(asset);
    if (!result.data || result.data.size > 5242880) return denied();
    const bytes = new Uint8Array(await result.data.arrayBuffer());
    const magic = asset.endsWith(".pdf")
      ? [37, 80, 68, 70, 45]
      : asset.endsWith(".jpg")
        ? [255, 216, 255]
        : [137, 80, 78, 71, 13, 10, 26, 10];
    if (!magic.every((n, i) => n === bytes[i])) return denied();
    return new Response(bytes, {
      headers: {
        ...headers,
        "Content-Type": "application/octet-stream",
        "Content-Disposition": "attachment",
      },
    });
  } catch {
    return denied();
  }
});
