// Calls: how each one ended and what its transcript says.
import { pageNumber } from "../utils/paging.js";
import { deliverCallCompleted } from "../services/webhook.js";
import { settleUsage } from "./Billing.js";
import { createHash } from "node:crypto";
import { asSystem, inOrg } from "../db/pool.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";
import { blankDigits, maskForAudit, maskSensitive } from "../utils/masking.js";
import { TOOL_CATALOG } from "./toolCatalog.js";
import { classify, describeCall, GROUPS, needsAttention, OUTCOME_LABELS, OUTCOMES, parseToolText } from "./toolOutcome.js";
import { labelsFor as customToolLabels } from "./CustomTool.js";
import { day, endOfDay, startOfDay } from "../utils/days.js";
import { AGENT_ID, CALL_ID, normalizeNumber } from "../utils/phone.js";

export const STATUSES = ["ringing", "answered", "declined", "no_answer", "failed"];

/** Outcome fields, cleaned like the Python Studio's call_outcomes._clean:
 * anything malformed is dropped rather than stored. */
export function cleanOutcome(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields ?? {})) {
    if (value === null || value === undefined || value === "") continue;
    if (key === "status") out.status = STATUSES.includes(value) ? value : "failed";
    else if (key === "peer" || key === "ours") {
      try { out[key] = normalizeNumber(String(value)); } catch { /* dropped */ }
    } else if (key === "direction") out.direction = String(value).toLowerCase().startsWith("in") ? "inbound" : "outbound";
    else if (key === "duration_secs" || key === "cost") {
      const n = Number(value);
      if (Number.isFinite(n)) out[key] = key === "cost" ? Math.round(n * 10000) / 10000 : Math.round(n);
    } else if (key === "request_uuid") { if (CALL_ID.test(String(value))) out.request_uuid = String(value); }
    else if (key === "agent_id") { if (AGENT_ID.test(String(value))) out.agent_id = String(value); }
    else if (key === "cause") out.cause = String(value).slice(0, 80);
    // Which published version of the agent answered this call, for the history.
    else if (key === "agent_version") { const n = Number(value); if (Number.isInteger(n) && n > 0) out.agent_version = n; }
    else if (key === "at") {
      const d = new Date(String(value));
      if (!Number.isNaN(d.getTime())) out.started_at = d.toISOString();
    }
  }
  return out;
}

/** Which organization a call belongs to: the one that placed it, else its
 * agent's, else the one that owns the number it was on. Null if none match;
 * such a call is shown to no one. */
async function resolveOrg(db, clean, orgId) {
  if (orgId) return orgId;
  if (clean.agent_id) {
    const a = (await db.query("SELECT org_id FROM agents WHERE id = $1", [clean.agent_id])).rows[0];
    if (a) return a.org_id;
  }
  if (clean.ours) {
    const n = (await db.query("SELECT org_id FROM phone_numbers WHERE number = $1 ORDER BY created_at, id LIMIT 1", [clean.ours])).rows[0];
    if (n) return n.org_id;
  }
  return null;
}

/** Merge an outcome into the call, field by field: the latest line wins. A call
 * never moves from one organization to another once it has one. */
export async function recordOutcome(callId, fields, { orgId = null } = {}) {
  if (typeof callId !== "string" || !CALL_ID.test(callId)) throw new ValidationError("not a call id");
  const clean = cleanOutcome(fields);
  await asSystem(async (db) => {
    const org = await resolveOrg(db, clean, orgId);
    const existing = (await db.query("SELECT org_id FROM calls WHERE call_id = $1 FOR UPDATE", [callId])).rows[0];
    if (existing?.org_id && org && existing.org_id !== org) return; // never cross organizations
    if (existing?.org_id && clean.agent_id) {
      const owner = (await db.query("SELECT org_id FROM agents WHERE id = $1", [clean.agent_id])).rows[0];
      if (owner?.org_id !== existing.org_id) delete clean.agent_id;
    }
    const cols = Object.keys(clean);
    const sets = cols.map((c, i) => (c === "started_at" ? `started_at = coalesce(calls.started_at, $${i + 3})` : `${c} = $${i + 3}`));
    await db.query(`INSERT INTO calls (call_id, org_id${cols.map((c) => `, ${c}`).join("")})
      VALUES ($1, $2${cols.map((_, i) => `, $${i + 3}`).join("")})
      ON CONFLICT (call_id) DO UPDATE SET ${[...sets, "org_id = coalesce(calls.org_id, $2)", "updated_at = now()"].join(", ")}`,
    [callId, org, ...cols.map((c) => clean[c])]);
    await db.query("UPDATE call_events e SET org_id = c.org_id FROM calls c WHERE c.call_id = $1 AND e.call_id = c.call_id AND e.org_id IS NULL", [callId]);
  });
  await settleUsage(callId); // its minutes, once; never raises
}

export async function countsByAgent(orgId) {
  const { rows } = await inOrg(orgId, (db) => db.query(
    "SELECT agent_id, count(*)::int AS n FROM calls WHERE org_id = $1 AND agent_id IS NOT NULL GROUP BY agent_id", [orgId]));
  return Object.fromEntries(rows.map((r) => [r.agent_id, r.n]));
}

// A call's status as the Studio shows it: a transcript is proof it was picked
// up, and "ringing" with no outcome after 15 minutes is unknown.
export const STATUS_SQL = `CASE WHEN has_transcript THEN 'answered'
  WHEN status = 'ringing' AND started_at < now() - interval '15 minutes' THEN 'unknown'
  ELSE coalesce(status, 'failed') END`;
// Successful: picked up and the person really talked, at least two turns of
// their own, or their details saved.
export const SUCCESS_MIN_CALLER_TURNS = 2;
export const SUCCESS_SQL = `((${STATUS_SQL}) = 'answered' AND (caller_turns >= ${SUCCESS_MIN_CALLER_TURNS} OR lead))`;

// --- what the voice service reports -------------------------------------------


export const MAX_BATCH = 500;
const SHOWN = new Set(["call_start", "recording_notice_played", "live", "turn", "tool", "tool_rejected",
  "filler_spoken", "call_failed", "call_end"]);

const when = (raw) => {
  const d = raw ? new Date(String(raw)) : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
};

/** The tool's own words say it ran a lookup ("found": true or false) and did not fail. */
function ranLookup(text) {
  try {
    const result = JSON.parse(text).result;
    return typeof result?.found === "boolean" && !("error" in result);
  } catch { return false; }
}

function leadSaved(e) {
  if (e.name !== "capture_lead") return false;
  if (typeof e.ok === "boolean") return e.ok;
  try { return !("error" in (JSON.parse(e.text || "{}").result ?? {})); } catch { return false; }
}

/** Transcript lines for one call, in order. Every text is masked here, whatever
 * the sender did, because this is a store of call content. */
export async function ingest(callId, events) {
  if (typeof callId !== "string" || !CALL_ID.test(callId)) throw new ValidationError("not a call id");
  if (!Array.isArray(events)) throw new ValidationError("events must be a list");
  if (events.length > MAX_BATCH) throw new ValidationError(`at most ${MAX_BATCH} events at a time`);
  await asSystem(async (db) => {
    await db.query("INSERT INTO calls (call_id) VALUES ($1) ON CONFLICT DO NOTHING", [callId]);
    const { rows: [call] } = await db.query("SELECT * FROM calls WHERE call_id = $1 FOR UPDATE", [callId]);
    for (const e of events) {
      if (!e || typeof e !== "object") continue;
      const event = String(e.event ?? "");
      const at = when(e.at);
      let role = null, text = null, name = null, secs = null, turn = null, ok = null, outcome = null;
      let count = () => {}; // counters move only when the line is new: a resent batch must not double them
      if (event === "call_start") { call.started_at = at; call.has_transcript = true; }
      else if (event === "call_party") {
        try { call.peer = normalizeNumber(String(e.number ?? "")); } catch { /* left as it was */ }
        if (e.direction) call.direction = String(e.direction).toLowerCase().startsWith("in") ? "inbound" : "outbound";
      } else if (event === "turn") {
        role = e.role === "user" ? "user" : "assistant";
        text = maskSensitive(String(e.text ?? "").slice(0, 4000));
        count = () => { call.turns += 1; if (role === "user") call.caller_turns += 1; call.has_transcript = true; };
      } else if (event === "live") {
        role = ["assistant", "agent"].includes(e.role) ? "agent" : "caller";
        text = maskSensitive(blankDigits(String(e.text ?? "").slice(0, 2000)));
      } else if (event === "tool") {
        name = String(e.name ?? "").slice(0, 40);
        // What it was sent and what it answered, so the history can say why a call went
        // wrong. Phone numbers go too: this is for showing whether a tool worked, not
        // for keeping another copy of someone's number (tests/calls.test.js).
        text = maskForAudit(String(e.text ?? "").slice(0, 4000));
        secs = Number.isFinite(Number(e.seconds)) ? Number(e.seconds) : null;
        turn = Number.isInteger(e.turn) ? e.turn : null;
        ok = typeof e.ok === "boolean" ? e.ok : null;
        // A document lookup says it ran with `found`, whether it found something or nothing. Older voice services
        // wrote ok:false for it (the advice that rides along was read as an error), so it is set right here.
        if (ok === false && ranLookup(text)) ok = true;
        outcome = classify({ event, name, ok, text });
        count = () => { call.lead = call.lead || leadSaved(e); };
      } else if (event === "tool_rejected") {
        // The tool the model tried to call when the provider refused the turn: the one
        // thing that says why a call went wrong (2026-11-07). "unknown" when it named none.
        name = String(e.tool ?? "unknown").slice(0, 40);
        text = maskSensitive(String(e.reason ?? "").slice(0, 500));
        ok = false;
        // Refused because the agent does not have it, or because what it sent did not fit a tool it has.
        outcome = classify({ event, name, attached: await attachedTools(db, call) });
      } else if (event === "call_agent") {
        // Which published version answered. Sent at the start of the call, since the
        // hangup webhook is a separate request from Plivo and knows nothing about it.
        const v = Number(e.version);
        if (Number.isInteger(v) && v > 0) call.agent_version = v;
      } else if (event === "call_end") { call.ended_at = at; }
      else if (event === "summary") { call.summary = maskSensitive(String(e.summary ?? "").slice(0, 2000)); }
      if (SHOWN.has(event)) {
        call.has_transcript = true;
        const dedupe = createHash("md5").update([callId, at.getTime(), event, role ?? "", name ?? "", text ?? ""].join("|")).digest("hex");
        const done = await db.query(`INSERT INTO call_events (call_id, at, event, role, text, name, org_id, dedupe, turn, secs, ok, outcome)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) ON CONFLICT (dedupe) DO NOTHING`,
        [callId, at, event, role, text, name, call.org_id, dedupe, turn, secs, ok, outcome]);
        if (done.rowCount) count();
      }
    }
    const duration = call.started_at && call.ended_at
      ? Math.round((new Date(call.ended_at) - new Date(call.started_at)) / 1000) : call.duration_secs;
    await db.query(`UPDATE calls SET started_at = $2, ended_at = $3, peer = $4, direction = $5, turns = $6,
        caller_turns = $7, lead = $8, summary = $9, has_transcript = $10, duration_secs = $11,
        agent_version = coalesce($12, agent_version), updated_at = now()
      WHERE call_id = $1`, [callId, call.started_at, call.ended_at, call.peer, call.direction, call.turns,
      call.caller_turns, call.lead, call.summary, call.has_transcript, duration, call.agent_version ?? null]);
    await db.query("SELECT pg_notify('call_events', $1)", [callId]); // delivered on commit
  });
  await settleUsage(callId); // a call's own start and end give its length too
  // A summary is the last thing a call writes. Sending is off the call path and never raises.
  if (events.some((e) => e?.event === "summary")) setImmediate(() => deliverCallCompleted(callId));
}

// --- what the Studio shows -----------------------------------------------------

export const PAGE_SIZES = [10, 25, 50]; // the same three choices on every page of the Studio

const FIELDS = `call_id, peer, direction, started_at, duration_secs, turns, summary, sentiment, caller_turns, lead, has_transcript,
  ${STATUS_SQL} AS status, cause, cost, agent_id, ${SUCCESS_SQL} AS successful,
  (recording_path IS NOT NULL) AS has_recording`;

const shape = (c) => ({ ...c, started_at: c.started_at ? new Date(c.started_at).toISOString() : null });

export function checkPage(page, perPage) {
  const size = Number(perPage ?? 10);
  if (!PAGE_SIZES.includes(size)) throw new ValidationError(`per_page must be one of ${PAGE_SIZES.join(", ")}`);
  return { page: pageNumber(page), perPage: size };
}

/** One page of the organization's calls, newest first; only with `peers` if given. */
export async function page(orgId, { page: p, perPage, peers = null, q = null, agentId = null }) {
  const { page: n, perPage: size } = checkPage(p, perPage);
  const params = [orgId];
  let where = "WHERE org_id = $1";
  if (agentId) { params.push(agentId); where += ` AND agent_id = $${params.length}`; }
  if (peers) { params.push(peers); where += ` AND peer = ANY($${params.length})`; }
  if (q) { // what was said: the summary or any line of the call; websearch syntax never raises on odd input
    params.push(q);
    const k = `websearch_to_tsquery('simple', $${params.length})`;
    where += ` AND (summary_tsv @@ ${k} OR EXISTS (SELECT 1 FROM call_events e
      WHERE e.call_id = calls.call_id AND e.org_id = calls.org_id AND e.tsv @@ ${k}))`;
  }
  return inOrg(orgId, async (db) => {
    const list = await db.query(`SELECT ${FIELDS} FROM calls ${where} ORDER BY started_at DESC NULLS LAST, call_id
      LIMIT ${size} OFFSET ${(n - 1) * size}`, params);
    const total = await db.query(`SELECT count(*)::int AS n FROM calls ${where}`, params);
    return { total: total.rows[0].n, page: n, per_page: size, calls: list.rows.map(shape) };
  });
}

/** Calls currently in progress (ringing or on the line in the last 2 minutes). */
export async function activeCalls(orgId) {
  const { rows } = await inOrg(orgId, (db) => db.query(`SELECT ${FIELDS} FROM calls
    WHERE org_id = $1 AND (status = 'ringing' OR (status = 'answered' AND ended_at IS NULL AND coalesce(duration_secs, 0) = 0))
      AND started_at > now() - interval '2 hours'
    ORDER BY started_at DESC LIMIT 50`, [orgId]));
  return rows.map(shape);
}

/** Whether the organization has this call (for the live view). */
export async function owns(orgId, callId) {
  if (!CALL_ID.test(String(callId))) return false;
  return (await inOrg(orgId, (db) => db.query("SELECT 1 FROM calls WHERE call_id = $1 AND org_id = $2", [callId, orgId]))).rowCount > 0;
}

export async function turns(orgId, callId) {
  if (!CALL_ID.test(String(callId))) throw new NotFoundError("call");
  const { rows } = await inOrg(orgId, (db) => db.query(`SELECT c.has_transcript, e.id, e.at, e.role, e.text FROM calls c
    LEFT JOIN call_events e ON e.call_id = c.call_id AND e.event = 'turn' AND e.org_id = c.org_id
    WHERE c.call_id = $1 AND c.org_id = $2 ORDER BY e.id`, [callId, orgId]));
  if (!rows.length || !rows[0].has_transcript) throw new NotFoundError("call");
  // `seq` is the line's place in the call, so a tool call can be shown exactly where it happened.
  return rows.filter((r) => r.at).map((r) => ({ seq: Number(r.id), at: r.at.toISOString(),
    role: r.role === "assistant" ? "agent" : "caller", text: r.text ?? "" }));
}

/** One call, shaped like a row of the call list, for opening it from anywhere in the Studio. */
export async function one(orgId, callId) {
  if (!CALL_ID.test(String(callId))) throw new NotFoundError("call");
  const { rows } = await inOrg(orgId, (db) => db.query(`SELECT ${FIELDS} FROM calls WHERE call_id = $1 AND org_id = $2`, [callId, orgId]));
  if (!rows[0]) throw new NotFoundError("call");
  return shape(rows[0]);
}

// --- tool calls ------------------------------------------------------------------
//
// What the agents did, as Call > what the caller had just said > Tool call. Each tool call carries what
// it came to (toolOutcome.js), one plain line saying what happened, and only then the technical detail.

/** A line's outcome as filters and counts read it: the one kept when it arrived, else the same reading
 * from what an older line has (services/toolOutcomes.js fills those in at start-up). */
const OUTCOME_SQL = `coalesce(e.outcome, CASE WHEN e.event = 'tool_rejected' THEN 'not_attached'
  WHEN e.ok IS TRUE THEN 'worked' WHEN e.ok IS FALSE THEN 'failed' ELSE 'unknown' END)`;
const GROUP_OF = Object.fromEntries(Object.entries(GROUPS).flatMap(([group, list]) => list.map((o) => [o, group])));
const STATUS_OF = (outcome) => (outcome === "worked" ? "worked" : outcome === "not_attached" ? "refused" : outcome === "unknown" ? "unknown" : "failed");

/** The tools the agent had on this call: the version that answered, else the agent as it is now. */
async function attachedTools(db, call) {
  if (!call.agent_id) return null;
  const { rows } = await db.query(`SELECT coalesce(
      (SELECT av.tools FROM agent_versions av WHERE av.agent_id = $1 AND av.number = $2),
      (SELECT a.tools FROM agents a WHERE a.id = $1)) AS tools`, [call.agent_id, call.agent_version ?? null]);
  return rows[0]?.tools ?? null;
}

async function toolLabels(orgId) {
  return { ...Object.fromEntries(TOOL_CATALOG.map((t) => [t.name, t.label])), ...(await customToolLabels(orgId)) };
}

/** The WHERE for tool lines, from the page's filters. Every value goes in as a parameter. */
function toolFilters(orgId, { tool = null, status = null, outcome = null, agentId = null, contact = null, from = null, to = null, callId = null }) {
  if (status && !["worked", "failed"].includes(status)) throw new ValidationError("status must be worked or failed");
  if (outcome && !Object.hasOwn(GROUPS, outcome)) throw new ValidationError(`outcome must be one of: ${Object.keys(GROUPS).join(", ")}`);
  for (const [key, value] of Object.entries({ tool, agent_id: agentId, contact })) {
    if (value !== null && value !== undefined && typeof value !== "string") throw new ValidationError(`${key} must be text`);
  }
  const first = day(from, "from"); const last = day(to, "to");
  if (first && last && first > last) throw new ValidationError("'from' is after 'to'");
  const where = ["e.org_id = $1", "e.event IN ('tool', 'tool_rejected')"];
  const params = [orgId];
  const add = (value) => { params.push(value); return `$${params.length}`; };
  if (callId) where.push(`e.call_id = ${add(callId)}`);
  if (tool) where.push(`e.name = ${add(tool.slice(0, 60))}`);
  if (status === "worked") where.push(`${OUTCOME_SQL} = 'worked'`);
  if (status === "failed") where.push(`${OUTCOME_SQL} <> 'worked'`);
  if (outcome) where.push(`${OUTCOME_SQL} = ANY(${add(GROUPS[outcome])})`);
  if (agentId) where.push(`c.agent_id = ${add(agentId.slice(0, 64))}`);
  const term = (contact ?? "").trim().slice(0, 100);
  if (term) {
    const digits = term.replace(/\D/g, "");
    if (/^[\d\s+().-]+$/.test(term) && digits.length >= 3) {
      // "98765 43210" and "+91 98765-43210" are the same person: compare the digits only.
      where.push(`regexp_replace(coalesce(c.peer, ''), '\\D', '', 'g') LIKE ${add(`%${digits}%`)}`);
    } else {
      const p = add(`%${term.replace(/[\\%_]/g, "\\$&")}%`);
      // Any contact saved with this number, so a number shared by two people is found by either name.
      where.push(`(c.peer ILIKE ${p} OR EXISTS (SELECT 1 FROM contact_numbers cn JOIN contacts ct ON ct.id = cn.contact_id AND ct.org_id = cn.org_id
        WHERE cn.number = c.peer AND cn.org_id = c.org_id AND ct.name ILIKE ${p}))`);
    }
  }
  // India's days, like the dashboard and the audit log: a call at 01:30 on the 9th is on the 9th.
  if (first) where.push(`e.at >= ${add(startOfDay(first))}`);
  if (last) where.push(`e.at <= ${add(endOfDay(last))}`);
  return { where: where.join(" AND "), params };
}

/** One tool call, as a person reads it. */
function asToolCall(row, labels, extra) {
  const parsed = row.event === "tool" ? parseToolText(row.text) : null;
  const outcome = OUTCOMES.includes(row.outcome) ? row.outcome
    : classify({ event: row.event, name: row.name, ok: row.ok, text: row.text, attached: row.attached });
  const label = labels[row.name] ?? row.name;
  const words = describeCall({ event: row.event, name: row.name, label, outcome, args: parsed?.args, result: parsed?.result,
    taskTitles: extra.taskTitles, fieldLabels: extra.fieldLabels });
  return {
    id: Number(row.id), tool: row.name, label, outcome, outcome_label: OUTCOME_LABELS[outcome],
    attention: needsAttention(outcome), status: STATUS_OF(outcome),
    summary: words.summary, why: words.why, fix: words.fix,
    secs: row.secs === null || row.secs === undefined ? null : Math.round(row.secs * 1000) / 1000,
    at: row.at?.toISOString() ?? null, sent: parsed?.args ?? null, answer: parsed?.result ?? null,
    detail: row.event === "tool_rejected" ? row.text : null,
  };
}

/** The tool lines of these calls that match the filters, grouped Call > what the caller had just said > Tool call. */
async function toolTree(db, orgId, { where, params }, callIds) {
  if (!callIds.length) return [];
  const { rows } = await db.query(
    `SELECT e.id, e.call_id, e.at, e.name, e.text, e.secs, e.ok, e.turn, e.event, e.outcome,
       c.peer, c.agent_id, c.agent_version, c.started_at, a.name AS agent_name,
       -- the first contact saved with this number, as the call list names it: a number on two contacts is one call
       (SELECT ct.name FROM contact_numbers cn JOIN contacts ct ON ct.id = cn.contact_id AND ct.org_id = cn.org_id
          WHERE cn.number = c.peer AND cn.org_id = c.org_id ORDER BY ct.created_at, ct.id LIMIT 1) AS contact_name,
       coalesce(av.tools, a.tools) AS attached, coalesce(av.settings, a.settings) -> 'capture_fields' AS fields,
       -- what the caller said just before, by order, not by a count that drifts when a spoken number is joined into one line
       said.id AS said_id, said.text AS said
     FROM call_events e
     JOIN calls c ON c.call_id = e.call_id AND c.org_id = e.org_id
     LEFT JOIN agents a ON a.id = c.agent_id AND a.org_id = c.org_id
     LEFT JOIN agent_versions av ON av.agent_id = c.agent_id AND av.number = c.agent_version AND av.org_id = c.org_id
     LEFT JOIN LATERAL (SELECT u.id, u.text FROM call_events u WHERE u.call_id = e.call_id AND u.org_id = e.org_id
        AND u.event = 'turn' AND u.role = 'user' AND u.id < e.id ORDER BY u.id DESC LIMIT 1) said ON true
     WHERE ${where} AND e.call_id = ANY($${params.length + 1}) ORDER BY e.id`, [...params, callIds]);

  const labels = await toolLabels(orgId);
  const taskIds = [...new Set(rows.filter((r) => ["reschedule_task", "mark_task_done"].includes(r.name))
    .map((r) => parseToolText(r.text)?.args?.task_id).filter((t) => typeof t === "string" && /^tk_[0-9a-f]{12}$/.test(t)))];
  const taskTitles = taskIds.length ? Object.fromEntries((await db.query(
    "SELECT id, title FROM tasks WHERE org_id = $1 AND id = ANY($2)", [orgId, taskIds])).rows.map((t) => [t.id, t.title])) : {};

  const byCall = new Map();
  for (const row of rows) {
    if (!byCall.has(row.call_id)) {
      const fields = Array.isArray(row.fields) ? row.fields : [];
      byCall.set(row.call_id, { call: { call_id: row.call_id, peer: row.peer, contact_name: row.contact_name,
        agent_id: row.agent_id, agent_name: row.agent_name, agent_version: row.agent_version,
        started_at: row.started_at?.toISOString() ?? null,
        tools_available: Array.isArray(row.attached) ? row.attached.map((name) => ({ name, label: labels[name] ?? name })) : null,
        turns: [] }, groups: new Map(),
      fieldLabels: Object.fromEntries(fields.filter((f) => f?.key).map((f) => [f.key, f.label || f.key])) });
    }
    const entry = byCall.get(row.call_id);
    const key = row.said_id ?? "before";
    if (!entry.groups.has(key)) {
      const group = { turn: null, said: row.said ?? null, calls: [] };
      entry.groups.set(key, group);
      entry.call.turns.push(group);
    }
    const group = entry.groups.get(key);
    if (group.turn === null && Number.isInteger(row.turn) && row.turn > 0) group.turn = row.turn;
    group.calls.push(asToolCall(row, labels, { taskTitles, fieldLabels: entry.fieldLabels }));
  }
  return callIds.filter((id) => byCall.has(id)).map((id) => byCall.get(id).call);
}

function toolSummary(rows, labels) {
  const summary = { total: 0, worked: 0, attention: 0, held: 0, unknown: 0, by_tool: [] };
  const byTool = new Map();
  for (const r of rows) {
    const group = GROUP_OF[r.outcome] ?? "attention";
    const n = Number(r.n);
    summary.total += n;
    summary[group] += n;
    if (!byTool.has(r.name)) byTool.set(r.name, { name: r.name, label: labels[r.name] ?? r.name, total: 0, worked: 0, attention: 0, held: 0, unknown: 0 });
    const t = byTool.get(r.name);
    t.total += n;
    t[group] += n;
  }
  summary.by_tool = [...byTool.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
  return summary;
}

/**
 * The Tool calls page: one page of calls (newest first) with every matching tool call they had, so no call
 * is cut in half; `calls_total` and `total` (tool calls) count every match, `summary` adds them up by outcome
 * and by tool, and `tools` is every tool this organization's calls have used, whatever is filtered.
 */
export async function toolCalls(orgId, { page: p = 1, perPage = 10, ...filters } = {}) {
  const { page: n, perPage: size } = checkPage(p, perPage);
  const filter = toolFilters(orgId, filters);
  const from = `FROM call_events e JOIN calls c ON c.call_id = e.call_id AND c.org_id = e.org_id WHERE ${filter.where}`;
  return inOrg(orgId, async (db) => {
    const [pageRows, totals, sums, used] = [
      await db.query(`SELECT e.call_id, max(e.id) AS last ${from} GROUP BY e.call_id ORDER BY last DESC
        LIMIT ${size} OFFSET ${(n - 1) * size}`, filter.params),
      await db.query(`SELECT count(DISTINCT e.call_id)::int AS calls, count(*)::int AS events ${from}`, filter.params),
      await db.query(`SELECT e.name, ${OUTCOME_SQL} AS outcome, count(*)::int AS n ${from} GROUP BY 1, 2`, filter.params),
      await db.query(`SELECT DISTINCT name FROM call_events WHERE org_id = $1 AND event IN ('tool', 'tool_rejected')
        AND name IS NOT NULL ORDER BY name`, [orgId]),
    ];
    const calls = await toolTree(db, orgId, filter, pageRows.rows.map((r) => r.call_id));
    const labels = await toolLabels(orgId);
    const shown = calls.reduce((s, c) => s + c.turns.reduce((t, g) => t + g.calls.length, 0), 0);
    const total = totals.rows[0].events;
    return { calls, page: n, per_page: size, calls_total: totals.rows[0].calls, total, shown, truncated: shown < total,
      summary: toolSummary(sums.rows, labels), tools: used.rows.map((r) => ({ name: r.name, label: labels[r.name] ?? r.name })) };
  });
}

/** One call's own tool calls, for the call when it is opened. Another organization's call is not found. */
export async function toolCallsForCall(orgId, callId) {
  const call = await one(orgId, callId);
  const filter = toolFilters(orgId, { callId: call.call_id });
  const [tree] = await inOrg(orgId, (db) => toolTree(db, orgId, filter, [call.call_id]));
  return tree ?? { call_id: call.call_id, peer: call.peer, agent_id: call.agent_id, started_at: call.started_at, tools_available: null, turns: [] };
}

/** Transcript lines after `afterId` that the live view shows; a tool line says which tool and how it went. */
export async function shownEvents(orgId, callId, afterId, limit = 500) {
  const { rows } = await inOrg(orgId, (db) => db.query(`SELECT id, event, role, text, name, ok, outcome FROM call_events
    WHERE call_id = $1 AND org_id = $4 AND id > $2 ORDER BY id LIMIT $3`, [callId, afterId, limit, orgId]));
  const named = rows.some((r) => r.event === "tool" || r.event === "tool_rejected");
  const labels = named ? await toolLabels(orgId) : {};
  return rows.map((r) => {
    const out = { event: r.event };
    if (r.event === "tool" || r.event === "tool_rejected") {
      out.name = r.name;
      out.label = labels[r.name] ?? r.name;
      out.outcome = OUTCOMES.includes(r.outcome) ? r.outcome : classify({ event: r.event, name: r.name, ok: r.ok, text: r.text });
    }
    if (r.event === "live" || r.event === "turn") {
      out.role = ["assistant", "agent"].includes(r.role) ? "agent" : "caller";
      out.text = r.text ?? "";
    }
    return { id: Number(r.id), shown: out };
  });
}

// --- the dashboard -------------------------------------------------------------

const pct = (part, whole) => (whole ? Math.round((1000 * part) / whole) / 10 : 0);

export async function dashboard(orgId, days) {
  const params = [days, orgId];
  const window = `WITH w AS (SELECT c.*, (${STATUS_SQL}) AS st, ${SUCCESS_SQL} AS ok,
      (c.started_at AT TIME ZONE 'Asia/Kolkata') AS local
    FROM calls c WHERE c.org_id = $2 AND c.started_at IS NOT NULL
      AND (c.started_at AT TIME ZONE 'Asia/Kolkata')::date >= (now() AT TIME ZONE 'Asia/Kolkata')::date - ($1::int - 1))`;
  const [totals, byDay, byHour, byAgent, recent] = await inOrg(orgId, async (db) => [
    await db.query(`${window} SELECT count(*)::int AS calls,
        count(*) FILTER (WHERE st = 'answered')::int AS answered, count(*) FILTER (WHERE st = 'declined')::int AS declined,
        count(*) FILTER (WHERE st = 'no_answer')::int AS no_answer, count(*) FILTER (WHERE st = 'failed')::int AS failed,
        count(*) FILTER (WHERE st IN ('ringing', 'unknown'))::int AS ringing, count(*) FILTER (WHERE ok)::int AS successful,
        count(*) FILTER (WHERE lead)::int AS leads, count(*) FILTER (WHERE direction IS DISTINCT FROM 'inbound')::int AS outbound,
        count(*) FILTER (WHERE direction = 'inbound')::int AS inbound, count(DISTINCT peer)::int AS people,
        coalesce(avg(duration_secs) FILTER (WHERE st = 'answered'), 0) AS avg_talk,
        coalesce(sum(duration_secs) FILTER (WHERE st = 'answered'), 0)::float AS sum_talk,
        coalesce(sum(cost), 0)::float AS cost FROM w`, params),
    await db.query(`${window} SELECT to_char(d, 'YYYY-MM-DD') AS date, count(w.call_id)::int AS calls,
        count(w.call_id) FILTER (WHERE w.st = 'answered')::int AS answered, count(w.call_id) FILTER (WHERE w.ok)::int AS successful
      FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - ($1::int - 1), (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') d
      LEFT JOIN w ON w.local::date = d::date GROUP BY d ORDER BY d`, params),
    await db.query(`${window} SELECT h AS hour, count(w.call_id)::int AS calls, count(w.call_id) FILTER (WHERE w.st = 'answered')::int AS answered
      FROM generate_series(0, 23) h LEFT JOIN w ON extract(hour FROM w.local) = h GROUP BY h ORDER BY h`, params),
    await db.query(`${window} SELECT w.agent_id, a.name, count(*)::int AS calls, count(*) FILTER (WHERE st = 'answered')::int AS answered,
        count(*) FILTER (WHERE ok)::int AS successful FROM w LEFT JOIN agents a ON a.id = w.agent_id AND a.org_id = w.org_id
      WHERE w.agent_id IS NOT NULL GROUP BY w.agent_id, a.name ORDER BY calls DESC, w.agent_id`, params),
    await db.query(`${window} SELECT ${FIELDS.replaceAll(STATUS_SQL, "st").replace(`${SUCCESS_SQL} AS successful`, "ok AS successful")}
      FROM w ORDER BY started_at DESC, call_id LIMIT 8`, params),
  ]);
  const t = totals.rows[0];
  const finished = t.calls - t.ringing;
  const hours = byHour.rows.map((h) => ({ ...h, answer_rate: pct(h.answered, h.calls) }));
  const best = hours.filter((h) => h.calls >= 2)
    .reduce((top, h) => (!top || h.answer_rate > top.answer_rate || (h.answer_rate === top.answer_rate && h.calls > top.calls) ? h : top), null);
  return {
    days,
    totals: { calls: t.calls, answered: t.answered, declined: t.declined, no_answer: t.no_answer, failed: t.failed,
      ringing: t.ringing, successful: t.successful, leads: t.leads, outbound: t.outbound, inbound: t.inbound, people: t.people },
    rates: { answer: pct(t.answered, finished), success: pct(t.successful, finished), conversion: pct(t.successful, t.answered) },
    talk: { avg_secs: Math.round(Number(t.avg_talk)), total_minutes: Math.round(t.sum_talk / 6) / 10 },
    cost: Math.round(t.cost * 100) / 100,
    by_day: byDay.rows, by_hour: hours,
    by_agent: byAgent.rows.map((a) => ({ agent_id: a.agent_id, name: a.name, calls: a.calls, answered: a.answered,
      successful: a.successful, success_rate: pct(a.successful, a.calls) })),
    best_hour: best,
    recent: recent.rows.map(shape),
  };
}

// --- recordings ---------------------------------------------------------------

const RECORDING_MIMES = ["audio/opus", "audio/ogg", "audio/wav"];
export const MAX_RECORDING_BYTES = 200 * 1024 * 1024;

/** The voice service says where a finished call's audio now lives in Storage. */
export async function setRecording(callId, { path, bytes, mime } = {}) {
  if (typeof callId !== "string" || !CALL_ID.test(callId)) throw new ValidationError("not a call id");
  if (typeof path !== "string" || !new RegExp(`^[0-9]{4}/[0-9]{2}/${callId}\\.(opus|wav)$`).test(path)) throw new ValidationError("not this call's recording path");
  if (!RECORDING_MIMES.includes(mime)) throw new ValidationError("mime must be audio/opus, audio/ogg or audio/wav");
  if (!Number.isInteger(bytes) || bytes < 1 || bytes > MAX_RECORDING_BYTES) throw new ValidationError("bytes must be a whole number up to 200 MB");
  await asSystem(async (db) => {
    await db.query("INSERT INTO calls (call_id) VALUES ($1) ON CONFLICT DO NOTHING", [callId]);
    await db.query(`UPDATE calls SET recording_path = $2, recording_bytes = $3, recording_mime = $4, recording_at = now(), updated_at = now()
      WHERE call_id = $1`, [callId, path, bytes, mime]);
  });
}

/** The organization's recording for a call, or null. */
export async function recordingOf(orgId, callId) {
  if (!CALL_ID.test(String(callId))) return null;
  const { rows } = await inOrg(orgId, (db) => db.query(
    "SELECT recording_path AS path, recording_bytes::int AS bytes, recording_mime AS mime FROM calls WHERE call_id = $1 AND org_id = $2 AND recording_path IS NOT NULL",
    [callId, orgId]));
  return rows[0] ?? null;
}

/** The path of the organization's newest recording, or null: the system check tries to open it. */
export async function newestRecordingPath(orgId) {
  const { rows } = await inOrg(orgId, (db) => db.query(
    "SELECT recording_path AS path FROM calls WHERE org_id = $1 AND recording_path IS NOT NULL ORDER BY started_at DESC LIMIT 1", [orgId]));
  return rows[0]?.path ?? null;
}

/** Minutes used over the last `days` days. Each call counts up to its next whole minute, the way carriers bill. */
export async function usage(orgId, days) {
  const d = Number(days);
  if (!Number.isInteger(d) || d < 1 || d > 366) throw new ValidationError("days must be a whole number from 1 to 366");
  const MIN = "GREATEST(CEIL(coalesce(c.duration_secs, 0) / 60.0), 0)::int";
  const base = "FROM calls c WHERE c.org_id = $1 AND coalesce(c.duration_secs, 0) > 0 AND c.started_at > now() - make_interval(days => $2)";
  return inOrg(orgId, async (db) => {
    const [total, byAgent, byDay] = await Promise.all([
      db.query(`SELECT count(*)::int AS calls, coalesce(sum(c.duration_secs), 0)::int AS seconds, coalesce(sum(${MIN}), 0)::int AS minutes ${base}`, [orgId, d]),
      db.query(`SELECT c.agent_id, coalesce(a.name, 'Deleted agent') AS name, count(*)::int AS calls, sum(${MIN})::int AS minutes
        FROM calls c LEFT JOIN agents a ON a.id = c.agent_id AND a.org_id = c.org_id
        WHERE c.org_id = $1 AND coalesce(c.duration_secs, 0) > 0 AND c.started_at > now() - make_interval(days => $2)
        GROUP BY c.agent_id, a.name ORDER BY minutes DESC, name`, [orgId, d]),
      db.query(`SELECT to_char((c.started_at AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day, count(*)::int AS calls, sum(${MIN})::int AS minutes ${base}
        GROUP BY 1 ORDER BY 1`, [orgId, d]),
    ]);
    return { days: d, total: total.rows[0], by_agent: byAgent.rows, by_day: byDay.rows };
  });
}

/** How a call ended, in a few fields, for the public API. */
export async function summaryOf(orgId, callId) {
  const { rows } = await inOrg(orgId, (db) => db.query(
    "SELECT direction, summary, lead, sentiment FROM calls WHERE call_id = $1 AND org_id = $2", [String(callId), orgId]));
  if (!rows[0]) throw new NotFoundError("call");
  return { direction: rows[0].direction, summary: rows[0].summary, lead: Boolean(rows[0].lead), sentiment: rows[0].sentiment };
}

/** What a call's text transcript and its file names are built from. */
export async function forFiles(orgId, callId) {
  if (!CALL_ID.test(String(callId))) throw new NotFoundError("call");
  const { rows } = await inOrg(orgId, (db) => db.query(
    `SELECT c.call_id, c.peer, c.started_at, c.duration_secs, c.agent_id, a.name AS agent_name,
       (SELECT ct.name FROM contact_numbers cn JOIN contacts ct ON ct.id = cn.contact_id AND ct.org_id = cn.org_id
        WHERE cn.number = c.peer AND cn.org_id = c.org_id LIMIT 1) AS contact_name
     FROM calls c LEFT JOIN agents a ON a.id = c.agent_id AND a.org_id = c.org_id
     WHERE c.call_id = $1 AND c.org_id = $2`, [callId, orgId]));
  if (!rows[0]) throw new NotFoundError("call");
  const r = rows[0];
  return { callId: r.call_id, peer: r.peer, name: r.contact_name, agent: r.agent_name, agentId: r.agent_id,
    startedAt: r.started_at ? r.started_at.toISOString() : null, durationSecs: r.duration_secs };
}
