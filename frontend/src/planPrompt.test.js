import test from "node:test";
import assert from "node:assert/strict";
import { PLANS_EVENT, markPlansSeen, opensPlansOnRefusal, shouldShowFirstLoginPlans } from "./planPrompt.js";

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const noPlan = { enforced: true, locked: true, reason: "subscription_required" };

test("a person with no plan sees the rate card once, on their first sign-in", () => {
  const store = memory();
  assert.equal(shouldShowFirstLoginPlans(noPlan, "u1", store), true);
  markPlansSeen("u1", store);
  assert.equal(shouldShowFirstLoginPlans(noPlan, "u1", store), false);
  assert.equal(shouldShowFirstLoginPlans(noPlan, "u2", store), true, "another person has not seen it");
});

test("the rate card is not pushed on someone who already has, or is waiting on, a plan", () => {
  const store = memory();
  for (const b of [
    { enforced: true, locked: false }, { enforced: true, locked: false, unmetered: true },
    { enforced: true, locked: true, reason: "subscription_pending" }, { enforced: true, locked: true, reason: "subscription_expired" },
    { enforced: true, locked: true, reason: "subscription_suspended" }, { enforced: false, locked: true, reason: "subscription_required" }, null, undefined, {},
  ]) assert.equal(shouldShowFirstLoginPlans(b, "u1", store), false, JSON.stringify(b));
  assert.equal(shouldShowFirstLoginPlans(noPlan, "", store), false, "no person, no memory to keep");
  assert.equal(shouldShowFirstLoginPlans(noPlan, undefined, store), false);
});

test("storage that refuses or throws never breaks sign-in, and never shows the card on every page", () => {
  const broken = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.doesNotThrow(() => markPlansSeen("u1", broken));
  assert.equal(shouldShowFirstLoginPlans(noPlan, "u1", broken), false);
});

test("a refused change opens the rate card only when the missing thing is a plan", () => {
  assert.equal(opensPlansOnRefusal("subscription_required"), true);
  for (const c of ["subscription_pending", "subscription_expired", "subscription_suspended", "subscription_other", "x", "", null, undefined, 402])
    assert.equal(opensPlansOnRefusal(c), false, String(c));
  assert.equal(typeof PLANS_EVENT, "string");
});
