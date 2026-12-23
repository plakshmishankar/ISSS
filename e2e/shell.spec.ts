import { test, expect, type Page } from "@playwright/test";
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
  await page.locator("nav").getByText("Mandapams").click();
  await expect(page.locator("h1")).toHaveText("Mandapams");
  await expect(page.locator('a[href^="https"]')).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test("no guest dashboards or Ambai", async ({ page }) => {
  await page.goto("/admin/pap/dashboard");
  await expect(page.getByText("Bookings")).toHaveCount(0);
  await expect(
    page.getByText(/Sign-in is not configured|Send sign-in link/),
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
  await expect(page.getByText("Members", { exact: true })).toBeVisible({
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
  await expect(page.getByText("Members", { exact: true })).toHaveCount(0);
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
