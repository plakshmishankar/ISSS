import { expect, test } from "@playwright/test";

for (const width of [390, 768, 1440]) {
  for (const lang of ["en", "ta"]) {
    test(`public navigation at ${width}px in ${lang}`, async ({ page }) => {
      await page.route("**/rest/v1/rpc/**", (route) =>
        route.fulfill({
          json: route.request().url().includes("isss_page") ? null : [],
        }),
      );
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/", "/about", "/mandapams", "/events", "/welfare"]) {
        await page.goto(`${path}?lang=${lang}`);
        await expect(page.locator("html")).toHaveAttribute("lang", lang);
        await expect(page.getByRole("main")).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth + 1,
          ),
        ).toBe(true);
      }
    });
  }
}
