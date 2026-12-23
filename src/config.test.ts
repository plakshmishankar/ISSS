import { expect, it } from "vitest";
import { adminOrg, externalLink } from "./config";
it("limits preview routes", () => {
  expect(adminOrg("/admin/pap/dashboard")).toBe("pap");
  expect(adminOrg("/admin/amb/dashboard")).toBeUndefined();
});
it.each([
  undefined,
  "invalid",
  "http://example.org",
  "javascript:alert(1)",
  "https://user@example.org",
])("hides unsafe or missing URL %s", (value) =>
  expect(externalLink(value)).toBeUndefined(),
);
it("allows configured HTTPS", () =>
  expect(externalLink("https://example.org/")).toBe("https://example.org/"));
