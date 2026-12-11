import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// The admin site looks like the Studio because it has no colours of its own: every colour comes from the
// Studio's tokens.css. A hex, rgb() or gradient here would be a second palette that drifts.
export function strayColours(css) {
  const out = [];
  css.split("\n").forEach((line, i) => {
    if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|gradient\(/.test(line)) out.push(i + 1);
  });
  return out;
}

test("admin.css takes every colour from the Studio's tokens", () => {
  assert.deepEqual(strayColours(readFileSync(new URL("./admin.css", import.meta.url), "utf8")), []);
});

test("the check itself catches a stray colour", () => {
  assert.deepEqual(strayColours(".a { color: #fff; }\n.b { color: var(--text); }\n.c { background: linear-gradient(red, blue); }"), [1, 3]);
});
