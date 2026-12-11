// The Overview's figures: only what the Studio already knows, nothing made up.
import assert from "node:assert/strict";
import { test } from "node:test";
import { overviewTiles } from "./overview.js";

const dash = {
  totals: { calls: 120, ringing: 20, people: 80, answered: 60, successful: 45, leads: 3 },
  rates: { answer: 60, success: 38 },
  talk: { avg_secs: 95, total_minutes: 1234 },
};
const byKey = (tiles) => Object.fromEntries(tiles.map((t) => [t.key, t]));

test("calls, pick-ups, conversations and talk time come from the dashboard", () => {
  const t = byKey(overviewTiles(dash, null, null));
  assert.equal(t.calls.value, "120");
  assert.equal(t.calls.sub, "80 people called");
  assert.equal(t.answered.value, "60%");
  assert.equal(t.answered.sub, "60 of 100 finished calls");
  assert.equal(t.answered.pct, 60);
  assert.equal(t.success.value, "38%");
  assert.equal(t.success.pct, 38);
  assert.equal(t.talk.value, "1,234 min");
  assert.equal(t.talk.sub, "1m 35s average on answered calls");
});

test("one person is a person", () => {
  const t = byKey(overviewTiles({ ...dash, totals: { ...dash.totals, people: 1 } }, null, null));
  assert.equal(t.calls.sub, "1 person called");
});

test("minutes left appear only when billing answered, and say what the plan says", () => {
  assert.equal(byKey(overviewTiles(dash, null, null)).minutes, undefined, "billing not loaded: no tile, no guess");
  assert.equal(byKey(overviewTiles(dash, { enforced: false }, null)).minutes, undefined, "billing not in force here");
  const metered = byKey(overviewTiles(dash, { enforced: true, locked: false, unmetered: false, minutes_left: 2500, plan_name: "Growth", level: "ok" }, null)).minutes;
  assert.deepEqual([metered.value, metered.sub, metered.tone], ["2,500 min", "Growth plan", "ok"]);
  const low = byKey(overviewTiles(dash, { enforced: true, locked: false, unmetered: false, minutes_left: 20, plan_name: "Starter", level: "low" }, null)).minutes;
  assert.equal(low.tone, "warn");
  const none = byKey(overviewTiles(dash, { enforced: true, locked: true, minutes_left: 0, level: "empty" }, null)).minutes;
  assert.deepEqual([none.value, none.sub, none.tone], ["0 min", "No plan yet", "bad"]);
  const unlimited = byKey(overviewTiles(dash, { enforced: true, locked: false, unmetered: true, minutes_left: null, plan_name: "Pilot" }, null)).minutes;
  assert.deepEqual([unlimited.value, unlimited.sub], ["No limit", "Pilot plan"]);
});

test("agents: how many there are and how many answer a number, only when the list loaded", () => {
  assert.equal(byKey(overviewTiles(dash, null, null)).agents, undefined);
  const a = byKey(overviewTiles(dash, null, [{ numbers: ["+91 1"] }, { numbers: [] }, { numbers: ["+91 2", "+91 3"] }])).agents;
  assert.deepEqual([a.value, a.sub], ["3", "2 answering a number"]);
  const one = byKey(overviewTiles(dash, null, [{ numbers: [] }])).agents;
  assert.deepEqual([one.value, one.sub], ["1", "None on a number yet"]);
});

test("no calls yet: rates read 0%, never NaN", () => {
  const empty = { totals: { calls: 0, ringing: 0, people: 0, answered: 0, successful: 0, leads: 0 }, rates: { answer: 0, success: 0 }, talk: { avg_secs: 0, total_minutes: 0 } };
  const t = byKey(overviewTiles(empty, null, null));
  assert.equal(t.answered.value, "0%");
  assert.equal(t.answered.sub, "0 of 0 finished calls");
  assert.equal(t.talk.sub, "0s average on answered calls");
});

import { setupSteps } from "./overview.js";

test("setup checklist: each step is done only when the data says so, and the first open one is current", () => {
  const s = setupSteps({ numbers: 1, agents: 0, contacts: 3, calls: 0 });
  assert.deepEqual(s.steps.map((x) => [x.key, x.done]), [["number", true], ["agent", false], ["contact", true], ["call", false]]);
  assert.equal(s.current, "agent");
  assert.equal(s.done, 2);
  assert.equal(s.total, 4);
  assert.deepEqual(s.steps.map((x) => x.to), ["/numbers", "/agents", "/contacts", "/calls"]);
});

test("setup checklist: a count that did not load is not counted as done", () => {
  const s = setupSteps({ numbers: null, agents: undefined, contacts: 0, calls: 0 });
  assert.equal(s.done, 0);
  assert.equal(s.current, "number");
});

test("setup checklist: everything done has no current step", () => {
  const s = setupSteps({ numbers: 2, agents: 1, contacts: 9, calls: 4 });
  assert.equal(s.done, 4);
  assert.equal(s.current, null);
});

test("minutes tile: a plan waiting for payment says so, instead of 'no plan'", () => {
  const d = { totals: { calls: 0, ringing: 0, people: 0, answered: 0, successful: 0 }, rates: { answer: 0, success: 0 }, talk: { total_minutes: 0, avg_secs: 0 } };
  const pending = overviewTiles(d, { enforced: true, locked: true, reason: "subscription_pending" }, null).find((t) => t.key === "minutes");
  assert.equal(pending.sub, "Waiting for payment");
  const none = overviewTiles(d, { enforced: true, locked: true, reason: "subscription_required" }, null).find((t) => t.key === "minutes");
  assert.equal(none.sub, "No plan yet");
});

import { loadSetupCounts } from "./overview.js";

// The Overview used to show the "Get ready for your first call" steps, all unticked, the moment the FIRST of four
// counts arrived, then redrew them a second later as the rest came in (owner, 2026-12-12).
test("setup counts are handed over once, after all four have answered, never one by one", async () => {
  const seen = [];
  const answers = { "/api/agents": [{}, {}], "/api/numbers": [{}], "/api/contacts?page=1&per_page=10": { total: 7 }, "/api/calls?page=1&per_page=10": { total: 3 } };
  const get = (path) => new Promise((resolve) => setTimeout(() => { seen.push(path); resolve(answers[path]); }, path.includes("calls") ? 20 : 1));
  const counts = await loadSetupCounts(get);
  assert.equal(seen.length, 4);
  assert.deepEqual(counts, { agents: 2, numbers: 1, contacts: 7, calls: 3 });
});

test("setup counts: one that fails is simply left out, and the others are still used", async () => {
  const get = (path) => (path === "/api/numbers" ? Promise.reject(new Error("down")) : Promise.resolve(path === "/api/agents" ? [{}] : { total: 0 }));
  const counts = await loadSetupCounts(get);
  assert.deepEqual(counts, { agents: 1, contacts: 0, calls: 0 });
});
