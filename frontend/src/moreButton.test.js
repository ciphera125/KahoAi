// The three-dots button at the end of a row is big enough to see and to press.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const css = read("styles.css");
const rule = (selector) => {
  const at = css.indexOf(`\n${selector} {`);
  assert.ok(at >= 0, `styles.css has a "${selector}" rule`);
  return css.slice(at, css.indexOf("}", at));
};
const px = (selector, prop) => Number(rule(selector).match(new RegExp(`[ {;]${prop}:\\s*([\\d.]+)`))?.[1]);

test("the three dots are easy to see and to press", () => {
  assert.match(read("ui.jsx"), /className="icon-btn more-btn" title="More"/);
  assert.ok(px(".menu-wrap .more-btn", "width") >= 40);
  assert.ok(px(".menu-wrap .more-btn svg.i", "width") >= 28);
  assert.ok(px(".menu-wrap .more-btn svg.i", "stroke-width") >= 4.5);
  assert.match(rule(".menu-wrap .more-btn"), /color: var\(--text\)/);
});
