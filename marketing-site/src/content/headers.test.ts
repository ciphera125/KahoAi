import { expect, test } from "vitest";
import { readFileSync } from "node:fs";

test("every page tells the browser to use https only", () => {
  const all = readFileSync(new URL("../../public/_headers", import.meta.url), "utf8").split(/\n\s*\n/)[0];
  expect(all).toMatch(/^\/\*\n/);
  expect(all).toMatch(/\n\s+Strict-Transport-Security: max-age=31536000; includeSubDomains/);
});
