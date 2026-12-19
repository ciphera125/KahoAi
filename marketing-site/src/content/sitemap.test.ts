// The sitemap lists the public pages only, each with the date it last changed (owner, 2026-12-19).
// /privacy and /terms are "coming soon" and noindex, so they stay out until their real text is up.
import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const sitemap = read("../../public/sitemap.xml");
const urls = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);

test("the public pages, and only those", () => {
  const locs = urls.map((u) => u.match(/<loc>([^<]+)<\/loc>/)?.[1]);
  expect(locs).toEqual(["https://kahoai.in/", "https://kahoai.in/features", "https://kahoai.in/book-a-call"]);
  expect(sitemap).not.toMatch(/(app|admin|api|voice)\.kahoai\.in/);
});

test("every page has a real lastmod date, not in the future", () => {
  for (const u of urls) {
    const d = u.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1];
    expect(d, u).toBeTruthy();
    expect(Number.isNaN(Date.parse(d!)), d).toBe(false);
    expect(Date.parse(d!)).toBeLessThanOrEqual(Date.now());
  }
});

test("robots.txt allows the site and points to the sitemap", () => {
  const robots = read("../../public/robots.txt");
  expect(robots).toContain("Sitemap: https://kahoai.in/sitemap.xml");
  expect(robots).not.toMatch(/Disallow:\s*\/\s*$/m);
});
