// The footer is locked. Hashes re-taken on 2026-11-21 after the owner added the email and two phone
// numbers under the buttons, and the markup's again on 2026-12-19: Get started now opens /book-a-call and
// the Studio column (Sign in, Create an account) is gone. All three went to /dashboard, a 404 here, and
// clients see the Studio only after a demo, so the site does not link to it at all.
// If either changes again, the footer was edited.
import { expect, test } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const sha = (p: string) => createHash("sha256").update(readFileSync(new URL(p, import.meta.url))).digest("hex");

test("footer markup is byte-for-byte the original", () => {
  expect(sha("./footer.html")).toBe("f12a45d1dba88c727c2cb358187a2fa2627562c52f108c6f5b059e74e5c3df34");
});
test("footer styles are byte-for-byte the original extract", () => {
  expect(sha("./footer.css")).toBe("107e91a0beeaab5e61c1a2e4025d17c672fd13b9e2afcabd726611fbe42a341c");
});
