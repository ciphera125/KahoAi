// The design system's contract: one place for every colour (tokens.css), two themes with the same
// tokens, the brief's Terracotta & Charcoal palette, WCAG AA contrast for text, dark by default, and
// no colour written anywhere else.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import vm from "node:vm";
import { readTheme, THEME_KEY, toggleTheme } from "./theme.js";

const here = new URL(".", import.meta.url);
const read = (p) => readFileSync(new URL(p, here), "utf8");

function block(css, selector) {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `tokens.css has a "${selector}" block`);
  const body = css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
  return Object.fromEntries([...body.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}
const tokens = read("tokens.css");
const dark = block(tokens, ":root");
const light = block(tokens, ':root[data-theme="light"]');

const REQUIRED = ["bg", "sidebar", "surface", "surface-2", "hover", "input", "accent-border", "accent", "accent-hover", "accent-pressed", "accent-soft",
  "on-accent", "accent-text", "text", "text-2", "text-3", "border", "border-strong", "focus", "ok", "warn", "bad", "info",
  "ok-soft", "warn-soft", "bad-soft", "info-soft", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "chart-6",
  "logo-navy", "logo-face", "shadow-pop", "scrim"];

test("both themes define every token, and nothing one theme has is missing from the other", () => {
  for (const t of REQUIRED) {
    assert.ok(dark[t], `dark theme defines --${t}`);
    assert.ok(light[t], `light theme defines --${t}`);
  }
  const colours = (o) => Object.keys(o).filter((k) => /^#/.test(o[k])).sort();
  assert.deepEqual(colours(light), colours(dark));
});

test("dark is the Terracotta & Neutral Obsidian palette (iteration 2)", () => {
  const brief = { bg: "#101010", sidebar: "#161616", surface: "#1C1C1C", "surface-2": "#242424", hover: "#282828", input: "#141414",
    accent: "#DE9075", "accent-hover": "#E8A58E", "accent-pressed": "#C77A60", "accent-soft": "#35251F", "accent-border": "#52372D",
    "on-accent": "#171311", text: "#F5F3F0", "text-2": "#A5A5A5", border: "#303030", "border-strong": "#404040", focus: "#DE9075",
    ok: "#87B89B", warn: "#D4B477", bad: "#E18484", info: "#8EA9C1",
    "chart-1": "#DE9075", "chart-2": "#87B89B", "chart-3": "#D4B477", "chart-4": "#8EA9C1", "chart-5": "#A99AB8", "chart-6": "#8A8A8A" };
  for (const [k, v] of Object.entries(brief)) assert.equal(dark[k].toUpperCase(), v, `--${k}`);
  // No brown undertone left in the neutral surfaces: red, green and blue are equal.
  for (const k of ["bg", "sidebar", "surface", "surface-2", "hover", "input", "border", "border-strong"]) {
    const [r, g, b] = [1, 3, 5].map((i) => dark[k].slice(i, i + 2));
    assert.ok(r === g && g === b, `--${k} ${dark[k]} is neutral`);
  }
});

test("light keeps the brief's ivory surfaces and terracotta", () => {
  const brief = { bg: "#F7F4F0", sidebar: "#F0EBE5", surface: "#FFFDFA", "surface-2": "#FFFFFF", hover: "#EDE7E0",
    "accent-hover": "#A4543E", "accent-pressed": "#914733", "accent-soft": "#F3E2D9", "on-accent": "#FFFFFF",
    text: "#29231F", "text-2": "#6F6259", border: "#E5DDD5", "border-strong": "#CFC2B7",
    ok: "#397451", bad: "#B54141", "ok-soft": "#E5F0E8", "warn-soft": "#F5ECD9", "bad-soft": "#F8E5E5", "info-soft": "#E5EDF4" };
  for (const [k, v] of Object.entries(brief)) assert.equal(light[k].toUpperCase(), v, `--${k}`);
});

// WCAG 2.x relative luminance and contrast ratio.
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const [name, t] of [["dark", dark], ["light", light]]) {
  test(`${name}: every text colour reads at WCAG AA (4.5:1) on every surface it sits on`, () => {
    const surfaces = ["bg", "sidebar", "surface", "surface-2", "hover", "input", "accent-soft"];
    for (const fg of ["text", "text-2", "text-3"]) {
      for (const bg of surfaces) assert.ok(contrast(t[fg], t[bg]) >= 4.5, `--${fg} on --${bg}: ${contrast(t[fg], t[bg]).toFixed(2)}`);
    }
    for (const bg of ["bg", "sidebar", "surface", "surface-2", "accent-soft"]) {
      assert.ok(contrast(t["accent-text"], t[bg]) >= 4.5, `--accent-text on --${bg}: ${contrast(t["accent-text"], t[bg]).toFixed(2)}`);
    }
    for (const fill of ["accent", "accent-hover", "accent-pressed"]) {
      assert.ok(contrast(t["on-accent"], t[fill]) >= 4.5, `button text on --${fill}: ${contrast(t["on-accent"], t[fill]).toFixed(2)}`);
    }
    for (const s of ["ok", "warn", "bad", "info"]) {
      for (const bg of [`${s}-soft`, "bg", "surface"]) assert.ok(contrast(t[s], t[bg]) >= 4.5, `--${s} on --${bg}: ${contrast(t[s], t[bg]).toFixed(2)}`);
    }
    assert.ok(contrast(t.focus, t.bg) >= 3, "the focus ring stands out from the page (3:1)");
    assert.ok(contrast(t.focus, t.surface) >= 3, "the focus ring stands out from a card (3:1)");
  });
}

test("no colour is written outside tokens.css: styles.css and the components only use tokens", () => {
  const css = read("styles.css");
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/, "styles.css has a hex colour");
  assert.doesNotMatch(css, /\brgba?\(/, "styles.css has an rgb() colour");
  const files = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.jsx?$/.test(f) && !/\.test\.jsx?$/.test(f) && f !== "logo.jsx") files.push(p);
    }
  };
  walk(fileURLToPath(new URL(".", here))); // not .pathname: a space in the folder's name would become %20
  const hex = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/;
  const offenders = files.filter((f) => hex.test(readFileSync(f, "utf8")));
  assert.deepEqual(offenders, [], "components with a hex colour");
});

test("the stylesheet starts from the tokens", () => {
  assert.match(read("styles.css"), /^[\s\S]{0,400}@import "\.\/tokens\.css";/);
});

// The theme: dark unless this browser chose light.
const store = (v) => ({ getItem: (k) => (k === THEME_KEY ? v : null), setItem(k, x) { this.saved = [k, x]; } });

test("dark is the default; a saved light choice is kept; anything else is dark", () => {
  assert.equal(readTheme(store(null)), "dark");
  assert.equal(readTheme(store("light")), "light");
  assert.equal(readTheme(store("dark")), "dark");
  assert.equal(readTheme(store("<script>")), "dark");
  assert.equal(readTheme({ getItem() { throw new Error("private window"); } }), "dark");
  assert.equal(readTheme(undefined), "dark");
});

test("switching the theme sets it on the page and remembers it", () => {
  const root = { dataset: {} };
  const s = store(null);
  assert.equal(toggleTheme("dark", root, s), "light");
  assert.equal(root.dataset.theme, "light");
  assert.deepEqual(s.saved, [THEME_KEY, "light"]);
  assert.equal(toggleTheme("light", root, s), "dark");
  assert.equal(root.dataset.theme, "dark");
  const broken = { getItem: () => null, setItem() { throw new Error("full"); } };
  assert.equal(toggleTheme("dark", root, broken), "light", "a browser that cannot save still switches");
});

// The page sets the theme before anything paints: a plain script in <head> (the CSP allows only
// scripts from our own origin, so it cannot be inline).
function runInit(saved) {
  const html = { dataset: {} };
  const localStorage = { getItem: (k) => { if (saved instanceof Error) throw saved; return k === THEME_KEY ? saved : null; } };
  vm.runInNewContext(read("../public/theme-init.js"), { document: { documentElement: html }, localStorage });
  return html.dataset.theme;
}

test("theme-init.js picks the same theme as the app, before the first paint", () => {
  assert.equal(runInit(null), "dark");
  assert.equal(runInit("light"), "light");
  assert.equal(runInit("purple"), "dark");
  assert.equal(runInit(new Error("private window")), "dark");
});

test("index.html loads theme-init.js in <head>, before the app, and Geist as the font", () => {
  const html = read("../index.html");
  const head = html.slice(0, html.indexOf("</head>"));
  assert.match(head, /<script src="\/theme-init\.js"><\/script>/);
  assert.doesNotMatch(head, /<script>(?!<\/script>)/, "no inline script: the CSP would block it");
  assert.match(head, /family=Geist/);
  assert.match(head, /<meta name="theme-color" content="#171513">/);
});
