import { expect, it } from "vitest";
import { adminOrg, externalLink, hallLink } from "./config";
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
it("allows independent loopback apps only during development", () => {
  expect(hallLink("http://localhost:5173/", true)).toBe(
    "http://localhost:5173/",
  );
  expect(hallLink("http://localhost:5174/", true)).toBe(
    "http://localhost:5174/",
  );
  expect(hallLink("http://localhost:5174/", false)).toBeUndefined();
  expect(hallLink("http://untrusted.example/", true)).toBeUndefined();
  expect(hallLink("http://user@localhost:5174/", true)).toBeUndefined();
});
