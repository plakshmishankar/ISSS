import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const reply = (status: number) =>
    Response.json({ ok: status === 200 }, { headers, status });
  const Authorization = req.headers.get("Authorization");
  if (req.method !== "POST" || !Authorization) return reply(403);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization } },
    });
    const { scope, address } = await req.json();
    if (
      typeof address !== "string" ||
      address.length > 254 ||
      typeof scope !== "string"
    )
      return reply(400);
    const { data, error } = await caller.rpc("isss_can", {
      scope,
      capability: "users.manage",
    });
    if (error || data !== true) return reply(403);
    const admin = createClient(
      url,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const result = await admin.auth.admin.inviteUserByEmail(address, {
      redirectTo: Deno.env.get("ISSS_ADMIN_URL")!,
    });
    if (result.error) return reply(409);
    // Recheck the caller after delivery. Auth creation alone confers no rights.
    const linked = await caller.rpc("isss_attach", { scope, address });
    return reply(linked.error ? 409 : 200);
  } catch {
    return reply(400);
  }
});
