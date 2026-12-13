// What the voice service asks of the Studio's data, and what it reports back.
import * as Activity from "../models/Activity.js";
import * as Agent from "../models/Agent.js";
import * as Call from "../models/Call.js";
import * as Contact from "../models/Contact.js";
import * as ErrorLog from "../models/ErrorLog.js";
import * as Lead from "../models/Lead.js";
import * as CallAnswer from "../models/CallAnswer.js";
import * as CallTool from "../models/CallTool.js";
import { publishCallFiles } from "../services/callFiles.js";
import * as PhoneNumber from "../models/PhoneNumber.js";
import * as Billing from "../models/Billing.js";
import { logger } from "../utils/logger.js";

/** Never an error: a call must start even if this lookup fails. */
export async function callConfig(req, res) {
  let agentId = typeof req.query.agent_id === "string" ? req.query.agent_id : null;
  if (!agentId && typeof req.query.number === "string") agentId = await Agent.agentForNumber(req.query.number);
  // The caller's own number, so {{customer_name}} and the rest are filled in before the
  // prompt ever reaches the model.
  const caller = typeof req.query.caller === "string" && req.query.caller ? req.query.caller : null;
  const config = agentId ? await Agent.callConfig(agentId, { caller }) : null;
  if (config) {
    // If the plan cannot be read, the call is answered: a caller must never be turned away because of a lookup that failed.
    config.blocked = await Billing.blockReason(config.org_id).catch((err) => {
      logger.warn({ err: err.message }, "could not read an organization's plan for a call; answering it");
      return null;
    });
  }
  res.json({ config });
}

export async function recordOutcome(req, res) {
  await Call.recordOutcome(req.params.callId, req.body ?? {});
  res.json({ ok: true });
}

/** Whether a number is marked Do not call. A number that cannot be read is refused
 * by the caller: not being able to check is not permission. */
export async function dnc(req, res) {
  const number = String(req.query.number ?? "");
  const orgs = req.query.from ? await PhoneNumber.orgsForNumber(String(req.query.from)) : [];
  // A shared number honours every holder's list. Our number unknown: refuse if any organization has them.
  const listed = orgs.length
    ? (await Promise.all(orgs.map((org) => Contact.isDnc(org, number)))).some(Boolean)
    : await Contact.isDncAnywhere(number);
  res.json({ dnc: listed });
}

export async function ingest(req, res) {
  await Call.ingest(req.params.callId, req.body?.events);
  res.json({ ok: true });
  // The call is over (or its summary has arrived): its transcript can be saved in Storage. After
  // the answer, so the voice service is never kept waiting on it.
  const events = Array.isArray(req.body?.events) ? req.body.events : [];
  if (events.some((e) => e && ["call_end", "summary"].includes(e.event))) publishCallFiles(req.params.callId);
}

export async function recordingReport(req, res) {
  await Call.setRecording(req.params.callId, req.body ?? {});
  res.json({ ok: true });
  publishCallFiles(req.params.callId); // gives it its readable name; never throws, and not waited for
}

/** The agent saving what the caller just said. Everything about who it belongs to comes
 * from the call, never from the body. Always 200 with a line the agent can act on. */
export async function saveAnswer(req, res) {
  res.json(await CallAnswer.record(req.params.callId, req.body ?? {}));
}

/** One of the agent's tools, run for the call named in the path. Which organization and
 * which person it may touch is worked out from the call, never from the body, and the
 * reply is always something the agent can say. */
export async function runTool(req, res) {
  res.json(await CallTool.run(req.params.callId, req.params.tool, req.body ?? {}));
}

/** One the organization defined itself. */
export async function runCustomTool(req, res) {
  res.json(await CallTool.runCustom(req.params.callId, req.params.name, req.body ?? {}));
}

export async function reportError(req, res) {
  const { level, source, message, call_id, org_id } = req.body ?? {};
  await ErrorLog.add(org_id || null, { level, source, message, call_id });
  // Never block the report on this: a notification is a convenience, the logged row is the record.
  if (org_id) await Activity.add(org_id, "error", `${source}: ${message}`, { view: "errors", ref: call_id || null })
    .catch(() => {});
  res.json({ ok: true });
}

export async function reportLead(req, res) {
  const { call_id, name, phone, phone_source, reason, org_id } = req.body ?? {};
  await Lead.add(org_id || null, { call_id, name, phone, phone_source, reason });
  // Same as reportError: never block the record on the notification.
  if (org_id) await Activity.add(org_id, "lead", `New lead: ${name}`, { view: "leads", ref: call_id || null })
    .catch(() => {});
  res.json({ ok: true });
}
