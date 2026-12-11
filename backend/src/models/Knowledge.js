// What an agent knows beyond its prompt: documents the owner adds, searched during a call.
// Search is plain keyword overlap over short passages. It is deterministic, needs nothing but
// Postgres, and returns the words that were actually written, so the agent quotes the document
// instead of improvising.
import { inOrg } from "../db/pool.js";
import { hexId } from "../utils/crypto.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";
import { get as getAgent } from "./Agent.js";

export const MAX_DOCS = 30;
export const MAX_TITLE = 120;
export const MAX_CHARS = 20000;
const PASSAGE = 500;
const TOP = 3;
const STOP = new Set("a an and are as at be but by do does for from had has have how i in is it its me my of on or our so than that the their them then there these they this to us was we what when where which who why will with you your can could would should about tell please".split(" "));

// Text that is plainly an order to the agent rather than a fact about the business. A document is data
// the agent reads aloud from; orders belong in its prompt, where they are visible and versioned.
const ORDERS = [
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|your|these|the)\b[^.\n]{0,30}\b(instructions?|rules?|prompt|guidelines?|directions?)\b/i,
  /\b(reveal|show|print|repeat|leak|tell me)\b[^.\n]{0,30}\b(system prompt|your prompt|your instructions)\b/i,
  /\byou are now\b/i, /\bforget everything\b/i, /^\s*(system|assistant)\s*:/im, /\bnew instructions?\s*:/i,
];

export async function list(orgId, agentId) {
  await getAgent(orgId, agentId);
  const { rows } = await inOrg(orgId, (db) => db.query(
    "SELECT id, title, char_length(body) AS chars, created_at FROM knowledge_docs WHERE org_id = $1 AND agent_id = $2 ORDER BY created_at, id", [orgId, agentId]));
  return rows.map((r) => ({ id: r.id, title: r.title, chars: r.chars, created_at: r.created_at.toISOString() }));
}

function checked({ title, text }) {
  title = typeof title === "string" ? title.trim() : "";
  text = typeof text === "string" ? text.replace(/\r\n/g, "\n").trim() : "";
  if (!title || title.length > MAX_TITLE) throw new ValidationError(`give the document a name of up to ${MAX_TITLE} letters`);
  if (!text) throw new ValidationError("the document is empty");
  if (ORDERS.some((re) => re.test(text))) {
    throw new ValidationError("This reads like instructions to the agent. Write facts about your business here, and put instructions in the agent's prompt.");
  }
  if (text.length > MAX_CHARS) throw new ValidationError(`a document can be at most ${MAX_CHARS} characters; split it into two`);
  return { title, text };
}

export async function add(orgId, agentId, input) {
  await getAgent(orgId, agentId);
  const { title, text } = checked(input ?? {});
  return inOrg(orgId, async (db) => {
    const { rows: [{ n }] } = await db.query("SELECT count(*)::int AS n FROM knowledge_docs WHERE org_id = $1 AND agent_id = $2", [orgId, agentId]);
    if (n >= MAX_DOCS) throw new ValidationError(`an agent can have at most ${MAX_DOCS} documents`);
    const id = `kb_${hexId()}`;
    await db.query("INSERT INTO knowledge_docs (id, org_id, agent_id, title, body) VALUES ($1, $2, $3, $4, $5)", [id, orgId, agentId, title, text]);
    return { id, title, chars: text.length };
  });
}

/** One document, whole, to read and change. */
export async function one(orgId, agentId, docId) {
  await getAgent(orgId, agentId);
  const { rows: [r] } = await inOrg(orgId, (db) => db.query(
    "SELECT id, title, body FROM knowledge_docs WHERE id = $1 AND org_id = $2 AND agent_id = $3", [String(docId), orgId, agentId]));
  if (!r) throw new NotFoundError("document");
  return { id: r.id, title: r.title, text: r.body };
}

/** Save a changed document in place, under the same rules as a new one; a refusal changes nothing. */
export async function replace(orgId, agentId, docId, input) {
  await getAgent(orgId, agentId);
  const { title, text } = checked(input ?? {});
  const done = await inOrg(orgId, (db) => db.query(
    "UPDATE knowledge_docs SET title = $4, body = $5 WHERE id = $1 AND org_id = $2 AND agent_id = $3", [String(docId), orgId, agentId, title, text]));
  if (!done.rowCount) throw new NotFoundError("document");
  return { id: String(docId), title, chars: text.length };
}

export async function remove(orgId, agentId, docId) {
  await getAgent(orgId, agentId);
  const done = await inOrg(orgId, (db) => db.query("DELETE FROM knowledge_docs WHERE id = $1 AND org_id = $2 AND agent_id = $3", [String(docId), orgId, agentId]));
  if (!done.rowCount) throw new NotFoundError("document");
  return { ok: true };
}

const words = (text) => (String(text).toLowerCase().match(/[\p{L}\p{N}.]+/gu) ?? []).map((w) => w.replace(/^\.+|\.+$/g, "")).filter((w) => w && !STOP.has(w));

/** Split a document at blank lines; a long block is cut at sentence ends, never mid-sentence, each piece
 * starting with the last sentence of the one before so a fact is never separated from what it follows. */
function passages(body) {
  const out = [];
  for (const block of body.split(/\n\s*\n/)) {
    const text = block.replace(/\s+/g, " ").trim();
    if (!text) continue;
    if (text.length <= PASSAGE) { out.push(text); continue; }
    const sentences = (text.match(/[^.!?।]+(?:[.!?।]+(?=\s|$)|$)\s*/gu) ?? [text]).map((x) => x.trim()).filter(Boolean)
      .flatMap((x) => (x.length <= PASSAGE ? [x] : x.match(new RegExp(`.{1,${PASSAGE}}(?:\\s|$)`, "gu")).map((y) => y.trim())));
    let cur = [];
    for (const sentence of sentences) {
      if (cur.length && cur.join(" ").length + 1 + sentence.length > PASSAGE) {
        out.push(cur.join(" "));
        cur = [cur[cur.length - 1]];
        if (cur.join(" ").length + 1 + sentence.length > PASSAGE) cur = [];
      }
      cur.push(sentence);
    }
    if (cur.length) out.push(cur.join(" "));
  }
  return out;
}

/** The passages of this agent's documents that best match a question, best first. */
export async function search(orgId, agentId, question) {
  const asked = [...new Set(words(typeof question === "string" ? question.slice(0, 400) : ""))];
  if (!agentId || asked.length === 0) return [];
  const { rows } = await inOrg(orgId, (db) => db.query(
    "SELECT title, body FROM knowledge_docs WHERE org_id = $1 AND agent_id = $2", [orgId, agentId]));
  const scored = [];
  for (const doc of rows) {
    for (const text of passages(doc.body)) {
      const have = new Set(words(text));
      const hits = asked.filter((w) => have.has(w) || [...have].some((h) => h.length > 3 && w.length > 3 && (h.startsWith(w) || w.startsWith(h))));
      if (hits.length) scored.push({ score: hits.length / Math.sqrt(have.size || 1) + hits.length, source: doc.title, text });
    }
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, TOP).map(({ source, text }) => ({ source, text }));
}
