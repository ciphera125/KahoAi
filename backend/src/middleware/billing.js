// No plan, look but do not touch. While the organization has no active plan, the Studio still opens: every
// page can be read (owner, 2026-12-10: people should see the whole platform before they pay), but nothing can be
// created, changed or deleted, and a call can never be placed (assertCanCall checks that separately). The only
// writes allowed are what a person needs to choose a plan and manage themselves: who they are, the rate card,
// their billing page, their organizations, their notifications.
import { BillingError, lockMessage } from "../models/Billing.js";

const OPEN = ["/me", "/billing", "/plans", "/orgs", "/notifications", "/avatars"];
const READ = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireSubscription(req, _res, next) {
  const plan = req.user?.billing;
  if (!plan?.locked) return next();
  if (READ.has(req.method)) return next();
  if (OPEN.some((p) => req.path === p || req.path.startsWith(`${p}/`))) return next();
  next(new BillingError(402, plan.reason, lockMessage(plan.reason)));
}
