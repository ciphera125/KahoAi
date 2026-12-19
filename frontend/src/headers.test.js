// The Studio (app.kahoai.in) is a signed-in app, not a page for search engines (owner, 2026-12-19).
// Every page carries X-Robots-Tag, and there is no robots.txt Disallow: a crawler that is told not
// to fetch a page never sees the noindex, and Google can still list the bare address.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const path = (rel) => fileURLToPath(new URL(rel, import.meta.url));

test("every Studio page is sent with X-Robots-Tag: noindex, nofollow", () => {
  const headers = readFileSync(path("../public/_headers"), "utf8");
  const all = headers.split(/\n(?=\S)/).find((block) => block.startsWith("/*\n"));
  assert.ok(all, "a /* block");
  assert.match(all, /^ {2}X-Robots-Tag: noindex, nofollow$/m);
});

test("no robots.txt Disallow hides that header from crawlers", () => {
  const robots = path("../public/robots.txt");
  if (existsSync(robots)) assert.doesNotMatch(readFileSync(robots, "utf8"), /Disallow:\s*\//i);
});
