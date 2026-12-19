// The admin site (admin.kahoai.in) is Kaho staff only and must never be listed by a search engine
// (owner, 2026-12-19). The page already says noindex in a meta tag; the header covers every file,
// not only index.html. No robots.txt Disallow: a crawler told not to fetch never sees the noindex.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const path = (rel) => fileURLToPath(new URL(rel, import.meta.url));

test("every admin page is sent with X-Robots-Tag: noindex, nofollow", () => {
  const headers = readFileSync(path("../public/_headers"), "utf8");
  const all = headers.split(/\n(?=\S)/).find((block) => block.startsWith("/*\n"));
  assert.ok(all, "a /* block");
  assert.match(all, /^ {2}X-Robots-Tag: noindex, nofollow$/m);
});

test("no robots.txt Disallow hides that header from crawlers", () => {
  const robots = path("../public/robots.txt");
  if (existsSync(robots)) assert.doesNotMatch(readFileSync(robots, "utf8"), /Disallow:\s*\//i);
});
