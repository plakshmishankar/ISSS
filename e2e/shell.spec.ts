import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import jsQR from "jsqr";
test.beforeEach(async ({ page }) => {
  await page.route("**/rpc/isss_page", (route) =>
    route.fulfill({ contentType: "application/json", body: "null" }),
  );
});
test("keyboard and Tamil persistence", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Skip to content")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  await page.getByText("தமிழ்").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ta");
  await expect(page.locator("h1")).toContainText("சங்கம்");
});
test("mobile menu and halls", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator("header nav").getByText("Mandapams").click();
  await page.waitForURL("**/mandapams");
  await expect(page.locator("h1")).toHaveText("Mandapams");
  await expect(page.locator('.venues a[href="https://ambai.example.test/"]')).toBeVisible();
  await expect(page.locator('.venues a[href="https://papanasam.example.test/"]')).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test("Ambai footer link navigates directly to the independent Mandapam app", async ({ page }) => {
  await page.route('https://ambai.example.test/**', route => route.fulfill({ contentType: 'text/html', body: '<h1>Mandapam application</h1>' }));
  await page.goto('/');
  const link = page.locator('footer').getByRole('link', { name: 'Ambai Mandapam', exact: true });
  await expect(link).toHaveAttribute('href', 'https://ambai.example.test/');
  await expect(link).not.toHaveAttribute('target', '_blank');
  await link.click();
  await expect(page).toHaveURL('https://ambai.example.test/');
  await expect(page.getByRole('heading', { name: 'Mandapam application' })).toBeVisible();
});

test("no guest dashboards or Ambai", async ({ page }) => {
  await page.goto("/admin/pap/dashboard");
  await expect(page.getByText("Bookings")).toHaveCount(0);
  await expect(
    page.getByText(/Sign-in is not configured|Password/),
  ).toBeVisible();
  await page.goto("/admin/amb/dashboard");
  await expect(page.getByText("Page not found")).toBeVisible();
});
test("scoped matrix, template limits and current-grant refresh", async ({
  page,
}) => {
  await authenticate(page);
  let revoked = false;
  await page.route("http://127.0.0.1:54321/**", (route) => {
    const req = route.request();
    const user = { id: "manager", email: "manager@example.test", factors: [] };
    if (req.url().endsWith("isss_trust_list"))
      return route.fulfill({ json: { total: 0, rows: [] } });
    if (req.url().endsWith("isss_trust_dashboard"))
      return route.fulfill({ json: {} });
    const scope = {
      org: "iss",
      rights: ["users.manage", "members.view"],
      catalog: ["members.view", "events.view"],
      delegable: ["members.view"],
      people: [
        {
          org: "iss",
          person: "other",
          email: "other@example.test",
          enabled: true,
          status: "active",
          version: 1,
          rights: [],
          delegable: [],
        },
      ],
      history: null,
    };
    return route.fulfill({
      json: req.url().endsWith("isss_context")
        ? revoked
          ? []
          : [scope]
        : user,
    });
  });
  await page.goto("/admin/iss/dashboard");
  await expect(
    page.getByRole("heading", { name: "Membership", exact: true }),
  ).toBeVisible({
    timeout: 15000,
  });
  await page.getByLabel("Manage user").selectOption("other");
  await page.getByLabel("Copy iss").selectOption({ label: "Committee Member" });
  await expect(
    page.getByLabel("iss members.view", { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByLabel("iss events.view", { exact: true }),
  ).toBeDisabled();
  revoked = true;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("Access denied")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Membership", exact: true }),
  ).toHaveCount(0);
});
async function authenticate(page: Page) {
  await page.addInitScript(() => {
    const encode = (value: object) =>
      btoa(JSON.stringify(value)).replace(/=/g, "");
    const exp = Math.floor(Date.now() / 1000) + 3600;
    localStorage.setItem(
      "sb-127-auth-token",
      JSON.stringify({
        access_token:
          encode({ alg: "HS256" }) +
          "." +
          encode({ aal: "aal2", exp, sub: "manager" }) +
          ".YWJj",
        refresh_token: "synthetic",
        expires_at: exp,
        user: { id: "manager", email: "manager@example.test" },
      }),
    );
  });
}
test("hall calendar calculates a member quote and submits scoped dates", async ({
  page,
}) => {
  await authenticate(page);
  let saved = false;
  await page.route("http://127.0.0.1:54321/**", (route) => {
    const r = route.request();
    const rpc = r.url().split("/").pop();
    if (rpc === "isss_context")
      return route.fulfill({
        json: [
          {
            org: "pap",
            rights: [
              "bookings.view",
              "bookings.create",
              "customers.view",
              "calendar.view",
            ],
            people: null,
            history: null,
          },
        ],
      });
    if (rpc === "isss_hall_write") {
      expect(r.postDataJSON()).toEqual({
        scope: "pap",
        action: "book",
        payload: {
          customer: "c",
          tariff: "t",
          first_day: "2026-05-01",
          last_day: "2026-05-02",
        },
      });
      saved = true;
      return route.fulfill({ json: "b" });
    }
    if (rpc === "isss_hall")
      return route.fulfill({
        json: {
          rooms: [{ id: 1, label: "Main" }],
          customers: [
            { id: "c", name: "Fixture", phone: "1234567890", member: true },
          ],
          rates: [
            {
              id: "t",
              room: 1,
              label: "Day",
              active: true,
              opens: "00:00",
              closes: "24:00",
              standard: "120.00",
              member: "100.25",
            },
          ],
          entries: saved
            ? [
                {
                  room: 1,
                  id: "b",
                  customer: "c",
                  first_day: "2026-05-01",
                  last_day: "2026-05-02",
                  slot: "Day",
                  opens: "00:00",
                  closes: "24:00",
                  period: "FY",
                  number: 1,
                  total: "200.50",
                  status: "confirmed",
                },
              ]
            : [],
        },
      });
    return route.fulfill({
      json: { id: "manager", email: "manager@example.test", factors: [] },
    });
  });
  await page.goto("/admin/pap/dashboard");
  await page.getByLabel("Find customer").fill("Fix");
  await page.getByRole("combobox", { name: "Customer" }).selectOption("c");
  await page.getByRole("combobox", { name: "Rate and slot" }).selectOption("t");
  await page.getByLabel("First day").fill("2026-05-01");
  await page.getByLabel("Last day").fill("2026-05-02");
  await expect(page.locator("output")).toHaveText("Total 200.50");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.locator("article")).toContainText("PAP-FY-1");
});
test("hall finance submits a payment, posts after approval and prints only the receipt", async ({
  page,
}) => {
  await authenticate(page);
  let stage = 0;
  await page.route("http://127.0.0.1:54321/**", (route) => {
    const r = route.request();
    const rpc = r.url().split("/").pop();
    const json = (value: unknown) => route.fulfill({ json: value });
    const entry = {
      id: "entry",
      maker: "manager",
      date: "2026-04-02",
      amount: "45.25",
      channel: "cash",
      direction: 1,
      kind: "payment",
      reference: "ABC",
      memo: "Deposit",
      booking: "bk",
      approved: true,
      journal: stage === 2 ? 1 : null,
      receipt: stage === 2 ? 1 : null,
    };
    if (rpc === "isss_context")
      return json([
        {
          org: "pap",
          rights: [
            "finance.view",
            "finance.create",
            "finance.execute",
            "finance.print",
          ],
          people: null,
          history: null,
        },
      ]);
    if (rpc === "isss_cashbook")
      return json({
        periods: ["FY"],
        bookings: [
          {
            id: "bk",
            label: "FY-5",
            status: "confirmed",
            total: "100.00",
            paid: "0.00",
            due: "100.00",
          },
        ],
        items: stage ? [entry] : [],
      });
    if (rpc === "isss_cash") {
      expect(r.postDataJSON()).toMatchObject({
        scope: "pap",
        booking: "bk",
        kind: "payment",
        value: "45.25",
        reference: "ABC",
        fy: "FY",
      });
      stage = 1;
      return json("entry");
    }
    if (rpc === "isss_post") {
      stage = 2;
      return json({ journal_no: 1 });
    }
    if (rpc === "isss_receipt")
      return json({ ...entry, booking: "FY-5", period: "FY", number: 1 });
    return json({ id: "manager", email: "manager@example.test", factors: [] });
  });
  page.on("dialog", (d) => d.accept());
  await page.goto("/admin/pap/dashboard");
  await page
    .getByRole("combobox", { name: "Booking", exact: true })
    .selectOption("bk");
  await page.getByLabel("Entry date").fill("2026-04-02");
  await page.getByLabel("Amount").fill("45.25");
  await page.getByLabel("Unique reference").fill("ABC");
  await page.getByLabel("Description").fill("Deposit");
  await page.getByRole("button", { name: "Submit for approval" }).click();
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await page.getByRole("button", { name: "Receipt #1" }).click();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("dialog")).toContainText("PAP-FY-1");
  await expect(page.getByRole("dialog")).toContainText("45.25");
  await expect(page.getByText("manager@example.test")).toBeHidden();
  await expect(page.locator(".cash article")).toBeHidden();
});
test("published translations, safe blocks and independent hall destinations", async ({
  page,
}) => {
  await page.route("http://127.0.0.1:54321/rest/v1/rpc/isss_page", (route) => {
    const { page_slug: slug, lang: locale } = route.request().postDataJSON();
    return route.fulfill({
      json: {
        slug,
        locale,
        title: locale === "ta" ? "செய்திகள்" : "News",
        summary: "Public description",
        blocks: [
          {
            kind: "text",
            text: "**Community** <script>alert(1)</script>",
            url: "",
          },
          { kind: "video", text: "Bad", url: "https://example.test/unsafe" },
          { kind: "link", text: "Danger", url: "javascript:alert(1)" },
        ],
      },
    });
  });
  await page.goto("/announcements");
  await expect(page.locator("h1")).toHaveText("News");
  await expect(page.locator(".story strong")).toHaveText("Community");
  await expect(
    page.locator(".story script,.story iframe,.story a"),
  ).toHaveCount(0);
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    "content",
    "Public description",
  );
  await page.getByText("தமிழ்", { exact: true }).click();
  await expect(page.locator("h1")).toHaveText("செய்திகள்");
  await page.goto("/ambai");
  await expect(
    page.locator('a.btn[href="https://ambai.example.test/"]'),
  ).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator('a[href*="/admin/amb"]')).toHaveCount(0);
  await page.goto("/papanasam");
  await expect(page.locator('a[href="https://papanasam.example.test/"]')).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.locator('a[href="/admin/pap/dashboard"]')).toHaveCount(0);
});
test("editor reorders blocks and previews without publishing", async ({
  page,
}) => {
  await authenticate(page);
  let writes = 0;
  await page.route("http://127.0.0.1:54321/**", (route) => {
    const rpc = route.request().url().split("/").pop();
    if (rpc === "isss_content") {
      writes++;
      return route.fulfill({ json: "saved" });
    }
    if (rpc === "isss_revisions") return route.fulfill({ json: [] });
    if (rpc === "isss_context")
      return route.fulfill({
        json: [
          {
            org: "iss",
            rights: ["content.view", "content.create", "content.edit"],
            people: null,
            history: null,
          },
        ],
      });
    return route.fulfill({
      json: { id: "manager", email: "manager@example.test", factors: [] },
    });
  });
  await page.goto("/admin/iss/dashboard");
  await page.getByLabel("Title", { exact: true }).fill("Draft");
  await page.getByLabel("Summary", { exact: true }).fill("Not public");
  await page.getByLabel("Text (**bold**)").fill("First");
  await page.getByRole("button", { name: "Add block" }).click();
  await page.getByLabel("Text (**bold**)").last().fill("Second");
  await page.getByRole("button", { name: "Move up" }).last().press("Enter");
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.locator("dialog .story p").first()).toHaveText("Second");
  await page.keyboard.press("Escape");
  expect(writes).toBe(0);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.locator("#publisher [role=status]")).toHaveText("Saved");
  expect(writes).toBe(1);
});
test("editor rejects mislabeled files and previews a private upload through the media function", async ({
  page,
}) => {
  await authenticate(page);
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  let uploaded = "";
  await page.route("http://127.0.0.1:54321/**", (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith("/isss_context"))
      return route.fulfill({
        json: [
          {
            org: "iss",
            rights: ["content.view", "content.create"],
            people: null,
            history: null,
          },
        ],
      });
    if (path.endsWith("/isss_revisions")) return route.fulfill({ json: [] });
    if (path.startsWith("/storage/v1/object/isss-content/")) {
      expect(req.method()).toBe("POST");
      expect(req.headers()["x-upsert"]).toBe("false");
      expect(req.postDataBuffer()?.includes(png)).toBe(true);
      uploaded = path.split("/").pop()!;
      return route.fulfill({ json: { Key: "isss-content/" + uploaded } });
    }
    if (path.endsWith("/content-media")) {
      expect(req.postDataJSON()).toEqual({ asset: uploaded, preview: true });
      return route.fulfill({
        contentType: "application/octet-stream",
        body: png,
      });
    }
    return route.fulfill({
      json: { id: "manager", email: "manager@example.test", factors: [] },
    });
  });
  await page.goto("/admin/iss/dashboard");
  await page.getByLabel("Block type").selectOption("image");
  await page.getByLabel("Accessible label").fill("Fixture");
  const input = page.locator("#publisher input[type=file]");
  await input.setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.locator("#publisher [role=status]")).toContainText(
    "do not match",
  );
  expect(uploaded).toBe("");
  await input.setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.locator("#publisher [role=status]")).toHaveText("Uploaded");
  expect(uploaded).toMatch(/^[a-f0-9-]{36}[.]png$/);
  await page.getByRole("button", { name: "Preview" }).click();
  await expect(page.getByAltText("Fixture")).toHaveJSProperty(
    "naturalWidth",
    1,
  );
});

test("event promotion exports PNG/PDF and the QR resolves to the published revision", async ({
  page,
  baseURL,
}) => {
  await authenticate(page);
  const event = {
    id: "fixture",
    slug: "cultural-day",
    title: "Cultural Day",
    header: "Sangam programme",
    description: "Programme details",
    venue: "Development hall",
    starts: "2099-01-01T10:00:00Z",
    ends: "2099-01-01T12:00:00Z",
    sponsors: "Supporters",
    registration_open: false,
    state: "published",
  };
  await page.route("**/rpc/isss_context", (route) =>
    route.fulfill({
      json: [
        {
          org: "iss",
          rights: ["events.view"],
          catalog: ["events.view"],
          people: null,
          history: null,
        },
      ],
    }),
  );
  await page.route("**/rpc/isss_event_admin", (route) =>
    route.fulfill({ json: [event] }),
  );
  await page.route("**/rpc/isss_events", (route) =>
    route.fulfill({ json: [event] }),
  );
  await page.goto("/admin/iss/dashboard");
  await page
    .getByRole("button", { name: "Design and export promotion" })
    .click();
  await page.getByLabel("Layout").selectOption("banner");
  await page.getByLabel("Theme").selectOption("evening");
  const png = page.getByRole("button", { name: "PNG", exact: true });
  await expect(png).toBeEnabled();
  const pixels = await page
    .locator("canvas")
    .evaluate((element: HTMLCanvasElement) => {
      const { data } = element
        .getContext("2d")!
        .getImageData(element.width - 300, element.height - 300, 220, 220);
      return Array.from(data);
    });
  const decoded = jsQR(Uint8ClampedArray.from(pixels), 220, 220);
  expect(decoded?.data).toBe(`${baseURL}/events/cultural-day`);
  for (const [label, signature] of [
    ["PNG", "89504e470d0a1a0a"],
    ["PDF", "255044462d"],
  ]) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: label, exact: true }).click();
    const file = await readFile((await (await download).path())!);
    expect(file.toString("hex").startsWith(signature)).toBe(true);
  }
  await page.goto("/events");
  await page.getByRole("link", { name: "Event details" }).click();
  await expect(page).toHaveURL(decoded!.data);
  await expect(page.getByText("Cultural Day", { exact: true })).toBeVisible();
  await expect(page.getByText("Sangam programme")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Register", exact: true }),
  ).toHaveCount(0);
});

test("trust membership profile is scoped, printable and usable in Tamil on mobile", async ({
  page,
}) => {
  await authenticate(page);
  const scope = {
    org: "iss",
    rights: ["members.view", "members.print"],
    catalog: ["members.view", "members.print"],
    people: null,
    history: null,
  };
  await page.route("**/rpc/isss_context", (route) =>
    route.fulfill({ json: [scope] }),
  );
  await page.route("**/rpc/isss_trust_dashboard", (route) =>
    route.fulfill({
      json: { members: { total: 1, active: 1, new: 1 }, approvals: 0 },
    }),
  );
  await page.route("**/rpc/isss_trust_list", (route) => {
    expect(route.request().postDataJSON().entity).toBe("members");
    return route.fulfill({
      json: {
        total: 1,
        rows: [
          {
            id: "fixture",
            kind: "members",
            title: "Synthetic member",
            member_number: 7,
            category: "Ordinary",
            status: "active",
            starts: "2025-01-01",
            ends: null,
            details: { family: "Synthetic family" },
          },
        ],
      },
    });
  });
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/admin/iss/dashboard");
  const workspace = page.locator("#trust-operations");
  await expect(
    workspace.getByRole("button", { name: "Export report" }),
  ).toHaveCount(0);
  await expect(
    workspace.getByRole("button", { name: "New record" }),
  ).toHaveCount(0);
  await workspace
    .getByRole("button", { name: "ISS-7 · Synthetic member" })
    .click();
  await expect(workspace.getByText("Synthetic family")).toBeVisible();
  await expect(
    workspace.getByRole("button", { name: "Print details" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "தமிழ்" }).click();
  await expect(
    workspace.getByRole("heading", { name: "அறக்கட்டளை நிர்வாகம்" }),
  ).toBeVisible();
  expect(
    await workspace.evaluate(
      (element) => element.scrollWidth <= element.clientWidth + 1,
    ),
  ).toBe(true);
});

test("public programme intake submits consent and responses without an admin account", async ({
  page,
  baseURL,
}) => {
  let open = true;
  const programme = {
    id: "e068de36-d9a4-4d3a-8b2a-aa1266aaa128",
    slug: "education-fixture",
    title: "Education fixture",
    category: "Scholarship",
    header: "Trust education",
    description: "Development fixture",
    eligibility: "Human review",
    instructions: "Submit evidence",
    opens: "2020-01-01T10:00:00Z",
    deadline: "2099-01-01T12:00:00Z",
    status: "open",
    version: 2,
    consent: "I consent to programme processing",
    fields: [
      { id: "statement", label: "Statement", type: "text", required: true },
      {
        id: "certificate",
        label: "Certificate",
        type: "file",
        required: false,
      },
    ],
  };
  await page.route("**/rpc/isss_welfare_public", (route) =>
    route.fulfill({
      json: [
        { ...programme, accepting: open, status: open ? "open" : "closed" },
      ],
    }),
  );
  await page.route("**/functions/v1/welfare-intake", (route) => {
    expect(route.request().headers()["content-type"]).toContain(
      "multipart/form-data",
    );
    const payload = route.request().postData()!;
    expect(payload).toContain('name="consent"');
    expect(payload).toContain('name="file:certificate"');
    expect(payload).toContain("Fixture answer");
    return route.fulfill({ status: 201, json: { ok: true, reference: 17 } });
  });
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/programmes/education-fixture");
  await page.getByLabel("Applicant name").fill("Synthetic student");
  await page.getByLabel("Email", { exact: true }).fill("student@example.test");
  await page.getByLabel("Statement").fill("Fixture answer");
  await page.getByLabel("Certificate").setInputFiles({
    name: "fixture.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7 fixture"),
  });
  await page.getByLabel("I consent to programme processing").check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Application reference:" }),
  ).toContainText("W-17");
  await page.getByRole("button", { name: "Download programme poster" }).click();
  await expect(
    page.getByRole("button", { name: "PNG", exact: true }),
  ).toBeEnabled();
  const pixels = await page
    .locator("canvas")
    .evaluate((element: HTMLCanvasElement) =>
      Array.from(
        element
          .getContext("2d")!
          .getImageData(element.width - 300, element.height - 300, 220, 220)
          .data,
      ),
    );
  expect(jsQR(Uint8ClampedArray.from(pixels), 220, 220)?.data).toBe(
    baseURL + "/programmes/education-fixture",
  );
  await page.getByRole("button", { name: "Download programme poster" }).click();
  expect(
    await page
      .locator("main")
      .evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
  ).toBe(true);
  await page.getByRole("button", { name: "தமிழ்" }).click();
  await expect(
    page.getByRole("button", { name: "விண்ணப்பத்தைச் சமர்ப்பி" }),
  ).toBeVisible();
  open = false;
  await page.reload();
  await expect(
    page.getByRole("button", { name: "விண்ணப்பத்தைச் சமர்ப்பி" }),
  ).toHaveCount(0);
});

test("finance shows scoped reports and requires both consolidation grants", async ({
  page,
}) => {
  await authenticate(page);
  const scope = {
    org: "iss",
    rights: ["finance.view", "finance.consolidate"],
    catalog: [],
    delegable: [],
    people: null,
    history: null,
  };
  await page.route("**/rpc/isss_context", (route) =>
    route.fulfill({
      json: [scope, { ...scope, org: "pap", rights: ["finance.view"] }],
    }),
  );
  await page.route("**/rpc/isss_finance_catalog", (route) =>
    route.fulfill({ json: { accounts: [], periods: [], currency: "INR" } }),
  );
  await page.route("**/rpc/isss_finance_report", (route) => {
    expect(route.request().postDataJSON().scope).toBe("iss");
    return route.fulfill({
      json: {
        income: "30.12",
        expense: "0",
        total: 1,
        rows: [
          {
            org: "iss",
            request_id: "fixture",
            period: "FY",
            entry_date: "2026-05-01",
            exact_amount: "30.12",
            journal_no: 1,
            debit: "cash",
            credit: "income",
            memo: "Synthetic gift",
            category: "Donations",
          },
        ],
        accounts: [],
        monthly: [],
        programmes: [],
      },
    });
  });
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/admin/iss/dashboard");
  const finance = page.locator("#trust-finance");
  await expect(finance.getByText("₹30.12")).toBeVisible();
  await expect(finance.getByText(/Synthetic gift/)).toBeVisible();
  await expect(finance.getByLabel("Consolidate ISS and PAP")).toHaveCount(0);
  await expect(
    finance.getByRole("button", { name: "CSV", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "தமிழ்" }).click();
  await expect(
    finance.getByRole("heading", { name: /நிதி மற்றும் அறிக்கைகள்/ }),
  ).toBeVisible();
});

test("authorised consolidated finance exports preserve scoped totals and formats", async ({
  page,
}) => {
  await authenticate(page);
  const permissions = ["finance.view", "finance.consolidate", "finance.export"];
  const scope = {
    org: "iss",
    rights: permissions,
    catalog: permissions,
    delegable: [],
    people: null,
    history: null,
  };
  await page.route("**/rpc/isss_context", (route) =>
    route.fulfill({ json: [scope, { ...scope, org: "pap" }] }),
  );
  await page.route("**/rpc/isss_finance_catalog", (route) =>
    route.fulfill({ json: { accounts: [], periods: [], currency: "INR" } }),
  );
  const exports: string[] = [];
  await page.route("**/rpc/isss_finance_report", (route) => {
    const params = route.request().postDataJSON();
    if (params.filters.mode === "export") exports.push(params.scope);
    return route.fulfill({
      json: {
        income: "30.12",
        expense: "0",
        total: 1,
        rows: [
          {
            org: "iss",
            request_id: "fixture",
            period: "FY",
            entry_date: "2026-05-01",
            exact_amount: "30.12",
            journal_no: 1,
            debit: "cash",
            credit: "income",
            memo: "Synthetic gift",
            category: "Donations",
          },
        ],
        accounts: [],
        monthly: [],
        programmes: [],
        transfer_pairs_eliminated: params.scope === "consolidated" ? 1 : 0,
        unmatched_transfer_legs: 0,
      },
    });
  });
  await page.goto("/admin/iss/dashboard");
  const finance = page.locator("#trust-finance");
  await finance.getByLabel("Consolidate ISS and PAP").check();
  await expect(
    finance.locator("dl").getByText("Eliminated pairs"),
  ).toBeVisible();
  for (const [button, marker] of [
    ["CSV", "30.12"],
    ["Excel", "Excel.Sheet"],
    ["PDF", "%PDF-"],
  ]) {
    const pending = page.waitForEvent("download");
    await finance.getByRole("button", { name: button, exact: true }).click();
    expect(
      (await readFile((await (await pending).path())!))
        .toString()
        .includes(marker),
    ).toBe(true);
  }
  expect(exports).toEqual(["consolidated", "consolidated", "consolidated"]);
});
