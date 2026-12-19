// The footer is locked. Hashes re-taken on 2026-11-21 after the owner added the email and two phone
// numbers under the buttons, and the markup's again on 2026-12-19: Get started now opens /book-a-call and
// the Studio column (Sign in, Create an account) is gone. All three went to /dashboard, a 404 here, and
// clients see the Studio only after a demo, so the site does not link to it at all. Re-taken again the same
// day: the email and both numbers moved from under the buttons into a "Contact us" column; links go to
// /#section or a real page so they work from every page; "Trust and safety" (no such section) is gone.
// If either changes again, the footer was edited.
import { expect, test } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const sha = (p: string) => createHash("sha256").update(readFileSync(new URL(p, import.meta.url))).digest("hex");

test("footer markup is byte-for-byte the original", () => {
  expect(sha("./footer.html")).toBe("91720854a028ebe13dba9d015e55147f2ab8ef95905b902ffc4bd9e286510f4f");
});
test("footer styles are byte-for-byte the original extract", () => {
  expect(sha("./footer.css")).toBe("107e91a0beeaab5e61c1a2e4025d17c672fd13b9e2afcabd726611fbe42a341c");
});
