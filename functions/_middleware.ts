// Pages sharing previews use the same anonymous projection as the public UI.
interface Context {
  request: Request;
  env: { VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string };
  next: () => Promise<Response>;
}
function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
async function render({ request, env, next }: Context) {
  const url = new URL(request.url);
  const slug = url.pathname.replace(/^\/|\/$/g, "") || "home";
  const lang = url.searchParams.get("lang") === "ta" ? "ta" : "en";
  const response = await next();
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const host = env.VITE_SUPABASE_URL;
  if (
    request.method !== "GET" ||
    !response.headers.get("content-type")?.includes("text/html") ||
    !key ||
    !host ||
    slug === "admin" ||
    !/^[a-z][a-z0-9-]{0,59}$/.test(slug)
  )
    return response;
  try {
    const endpoint = new URL("/rest/v1/rpc/isss_page", host);
    endpoint.search = new URLSearchParams({ page_slug: slug, lang }).toString();
    const result = await fetch(endpoint, {
      headers: { apikey: key },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    });
    if (!result.ok) return response;
    const page = (await result.json()) as {
      title: string;
      summary: string;
    } | null;
    if (!page) return response;
    const title = escapeHtml(page.title),
      description = escapeHtml(page.summary);
    const canonical = escapeHtml(
      url.origin + url.pathname + (lang === "ta" ? "?lang=ta" : ""),
    );
    const html = (await response.clone().text())
      .replace('<html lang="en">', '<html lang="' + lang + '">')
      .replace(
        /<title>[^<]*<\/title>/,
        () =>
          `<title>${title}</title><meta name="description" content="${description}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:type" content="website"><meta property="og:url" content="${canonical}"><link rel="canonical" href="${canonical}">`,
      );
    const headers = new Headers(response.headers);
    for (const name of [
      "content-length",
      "content-encoding",
      "etag",
      "last-modified",
    ])
      headers.delete(name);
    headers.set("Cache-Control", "no-store");
    return new Response(html, { status: response.status, headers });
  } catch {
    return response;
  }
}

export async function onRequest(context: Context) {
  const response = await render(context);
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set(
    "Content-Security-Policy",
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  );
  if (headers.get("content-type")?.includes("text/html"))
    headers.set("Cache-Control", "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
