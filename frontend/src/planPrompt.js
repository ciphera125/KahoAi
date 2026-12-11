// When the Studio puts the rate card in front of someone. Pure, so the rules are tested without a browser.
// Once on a person's first sign-in without a plan (they can dismiss it and look around), and again at the moment a
// change is refused for want of a plan. Never on every page load.
export const PLANS_EVENT = "kaho:open-plans";
const key = (userId) => `kaho.plans-seen.${userId}`;

export function shouldShowFirstLoginPlans(billing, userId, store) {
  if (!userId || !billing?.enforced || !billing.locked || billing.reason !== "subscription_required") return false;
  try { return store.getItem(key(userId)) === null; } catch { return false; } // cannot remember: do not nag
}

export function markPlansSeen(userId, store) {
  try { store.setItem(key(userId), "1"); } catch { /* storage blocked: shouldShowFirstLoginPlans then stays quiet */ }
}

/** A refused change opens the rate card only when what is missing is a plan; pending, ended or suspended have their own words. */
export const opensPlansOnRefusal = (code) => code === "subscription_required";
