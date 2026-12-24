import { createClient } from "npm:@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  const reply = (status: number, code?: string) =>
    Response.json({ ok: status === 200, code }, { status, headers });
  const authorization = request.headers.get("Authorization");
  if (request.method !== "POST" || !authorization) return reply(403);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { action, name, email, password, grants, scope } =
      await request.json();
    if (
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    )
      return reply(400);

    const context = await caller.rpc("isss_context");
    if (context.error || !Array.isArray(context.data)) return reply(403);
    if (action === "recovery") {
      const org = context.data.find((entry) => entry.org === scope);
      if (
        !org?.people?.some(
          (person) => person.email?.toLowerCase() === email.toLowerCase(),
        )
      )
        return reply(403);
      const redirectTo = Deno.env.get("ISSS_ADMIN_URL");
      if (!redirectTo) return reply(503);
      const result = await caller.auth.resetPasswordForEmail(email, {
        redirectTo,
      });
      return reply(result.error ? 409 : 200);
    }

    if (
      action !== "create" ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 120 ||
      typeof password !== "string" ||
      password.length < 12 ||
      !grants ||
      typeof grants !== "object" ||
      Array.isArray(grants)
    )
      return reply(400);
    const assignments = Object.entries(grants);
    if (!assignments.length) return reply(400);
    for (const [org, rights] of assignments) {
      const entry = context.data.find((item) => item.org === org);
      if (
        !entry?.people ||
        !Array.isArray(rights) ||
        !rights.length ||
        !rights.every(
          (right) =>
            typeof right === "string" && entry.delegable.includes(right),
        )
      )
        return reply(403);
    }

    const admin = createClient(
      url,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      {
        auth: { persistSession: false },
      },
    );
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: name.trim() },
      app_metadata: { isss_temporary_password: true },
    });
    if (created.error || !created.data.user) {
      // Report only the Auth service's machine code, never request data or error text.
      const code = created.error?.code;
      return reply(
        409,
        code && /^[a-z_]{1,60}$/.test(code) ? code : "auth_create_failed",
      );
    }
    const assigned = await caller.rpc("isss_provision", {
      subject: created.data.user.id,
      address: email,
      grants,
    });
    // If grants cannot be confirmed, no partial assignments are committed.
    return assigned.error ? reply(409, "assignment_failed") : reply(200);
  } catch {
    return reply(400);
  }
});
