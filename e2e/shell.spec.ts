import { test, expect } from "@playwright/test";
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
test("direct dashboard and scoped modules", async ({ page }) => {
  await page.goto("/admin/pap/dashboard");
  await expect(page.getByText("Bookings")).toBeVisible();
  await page.getByRole("searchbox").fill("zz");
  await expect(page.getByText("No matching modules")).toBeVisible();
  await page.getByRole("combobox").selectOption("iss");
  await expect(page.getByText("Members")).toBeVisible();
  await expect(page.getByText("Bookings")).toHaveCount(0);
  await page.getByRole("button", { name: "Navigation" }).click();
  await expect(page.locator("nav")).toHaveCount(0);
  await page.goto("/admin/amb/dashboard");
  await expect(page.locator("h1")).toHaveText("Page not found");
});
