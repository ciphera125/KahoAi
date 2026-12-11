import assert from "node:assert/strict";
import { test } from "node:test";
import { NAV } from "./nav.js";
import { STEPS } from "./tour.js";

const paths = NAV.flatMap(([, items]) => items.map(([path]) => path));

test("the tour visits every page in the sidebar, in the same order", () => {
  assert.deepEqual(STEPS.filter((s) => s.path).map((s) => s.path), paths);
});

test("every step says what the page is for in plain words", () => {
  for (const s of STEPS) {
    assert.ok(s.title && s.title.length <= 40, s.title);
    assert.ok(s.text && s.text.length >= 40 && s.text.length <= 320, `${s.title}: ${s.text?.length}`);
    assert.ok(!(s.title + s.text).includes(String.fromCharCode(0x2014)), "no em dashes");
  }
});

test("it starts with a welcome and ends with where to find help", () => {
  assert.equal(STEPS[0].path, undefined);
  assert.equal(STEPS.at(-1).path, undefined);
});

import { markTourSeen, NEW_ACCOUNT_MS, shouldAutoStartTour } from "./tour.js";

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const NOW = Date.parse("2026-12-12T10:00:00Z");
const fresh = { id: "u1", created_at: "2026-12-12T09:55:00Z" };

test("the tour starts by itself for someone who has just signed up, once", () => {
  const store = memory();
  assert.equal(shouldAutoStartTour(fresh, store, NOW), true);
  markTourSeen("u1", store);
  assert.equal(shouldAutoStartTour(fresh, store, NOW), false);
  assert.equal(shouldAutoStartTour({ ...fresh, id: "u2" }, store, NOW), true, "another person has not seen it");
});

test("it does not push itself on people who have had an account for a while", () => {
  const store = memory();
  assert.equal(shouldAutoStartTour({ id: "u1", created_at: new Date(NOW - NEW_ACCOUNT_MS - 1000).toISOString() }, store, NOW), false);
  assert.equal(shouldAutoStartTour({ id: "u1", created_at: new Date(NOW - NEW_ACCOUNT_MS + 60000).toISOString() }, store, NOW), true);
});

test("nothing to go on, or storage that fails, means no tour rather than a tour every time", () => {
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  for (const me of [null, undefined, {}, { id: "u1" }, { id: "u1", created_at: "not a date" }, { id: "", created_at: fresh.created_at }])
    assert.equal(shouldAutoStartTour(me, memory(), NOW), false, JSON.stringify(me));
  assert.equal(shouldAutoStartTour(fresh, broken, NOW), false);
  assert.doesNotThrow(() => markTourSeen("u1", broken));
  assert.equal(shouldAutoStartTour({ ...fresh, created_at: "2027-01-01T00:00:00Z" }, memory(), NOW), false, "a date in the future is not a new account");
});
