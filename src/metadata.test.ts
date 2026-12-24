import { it, expect, vi } from "vitest";
import { onRequest } from "../functions/_middleware";
it("builds escaped Tamil sharing metadata from the anonymous projection only", async () => {
  const request = new Request(
    "https://example.test/about?lang=ta&other=ignored",
  );
  const next = async () =>
    new Response('<html lang="en"><title>Default</title></html>', {
      headers: { "content-type": "text/html" },
    });
  const env = {
    VITE_SUPABASE_URL: "https://example.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "fixture",
  };
  const fetchPage = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        title: "</title><script>bad</script>",
        summary: '" onload="bad',
      }),
    )
    .mockResolvedValueOnce(Response.json(null));
  vi.stubGlobal("fetch", fetchPage);
  try {
    const result = await onRequest({ request, env, next });
    const html = await result.text();
    expect(html).not.toContain("<script>");
    expect(html).toContain("&quot; onload=&quot;bad");
    expect(html).toContain('lang="ta"');
    expect(html).not.toContain("ignored");
    expect(result.headers.get("cache-control")).toBe("no-store");
    expect(result.headers.get("x-content-type-options")).toBe("nosniff");
    expect(result.headers.get("x-frame-options")).toBe("DENY");
    expect(String(fetchPage.mock.calls[0][0])).toContain(
      "isss_page?page_slug=about&lang=ta",
    );
    expect(await (await onRequest({ request, env, next })).text()).toContain(
      "<title>Default</title>",
    );
  } finally {
    vi.unstubAllGlobals();
  }
});
