import { expect, test } from "@playwright/test";

const auth = "http://127.0.0.1:54321/auth/v1";
const user = { id: "fixture", email: "fixture@example.test", factors: [] };

for (const type of ["invite", "recovery"]) {
  test(`${type} callback sets a password before TOTP enrolment`, async ({
    page,
  }) => {
    await page.route("**/rpc/isss_login_policy", (route) =>
      route.fulfill({ json: true }),
    );
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token =
      [{ alg: "HS256" }, { sub: user.id, aal: "aal1", exp, iat: exp - 3600 }]
        .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
        .join(".") + ".YWJj";
    await page.route(`${auth}/user`, async (route) => {
      if (route.request().method() === "PUT") {
        expect(route.request().postDataJSON().password).toBe(
          "Fixture-password-123!",
        );
      }
      await route.fulfill({ json: user });
    });
    await page.route(`${auth}/factors`, (route) =>
      route.fulfill({
        json: {
          id: "fixture-factor",
          type: "totp",
          totp: { qr_code: "data:image/svg+xml,<svg/>" },
        },
      }),
    );
    await page.goto(
      `/admin#access_token=${token}&refresh_token=fixture&token_type=bearer&expires_in=3600&type=${type}`,
    );
    await expect(
      page.getByRole("button", { name: "Set up authenticator" }),
    ).toHaveCount(0);
    await page.getByLabel("New password").fill("Fixture-password-123!");
    await page.getByLabel("Confirm password").fill("Fixture-password-123!");
    await page.getByRole("button", { name: "Save password" }).click();
    await page.getByRole("button", { name: "Set up authenticator" }).click();
    await expect(page.getByLabel("Authenticator code")).toBeVisible();
  });
}

test("password login loads scoped access when MFA is optional", async ({
  page,
}) => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token =
    [{ alg: "HS256" }, { sub: user.id, aal: "aal1", exp }]
      .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
      .join(".") + ".YWJj";
  await page.route(`${auth}/token?grant_type=password`, (route) =>
    route.fulfill({
      json: {
        access_token: token,
        refresh_token: "fixture",
        expires_in: 3600,
        user,
      },
    }),
  );
  await page.route("**/rpc/isss_login_policy", (route) =>
    route.fulfill({ json: false }),
  );
  await page.route("**/rpc/isss_context", (route) =>
    route.fulfill({
      json: [
        {
          org: "iss",
          rights: ["content.view"],
          catalog: ["content.view"],
          delegable: [],
          people: null,
          history: null,
        },
      ],
    }),
  );
  await page.goto("/admin");
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Fixture-password-123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator('a[href="/admin/iss/dashboard"]')).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Set up or verify MFA" }),
  ).toBeVisible();
});

test("expired invitation offers recovery without creating an account", async ({
  page,
  baseURL,
}) => {
  await page.route(`${auth}/recover?**`, async (route) => {
    expect(new URL(route.request().url()).searchParams.get("redirect_to")).toBe(
      `${baseURL}/admin`,
    );
    expect(route.request().postDataJSON().email).toBe(user.email);
    await route.fulfill({ json: {} });
  });
  await page.goto("/admin#error_code=otp_expired&error=access_denied");
  await expect(page.getByRole("status")).toContainText(
    "expired or was already used",
  );
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Send recovery link" }).click();
  await expect(page.getByRole("status")).toContainText("a link will arrive");
});
