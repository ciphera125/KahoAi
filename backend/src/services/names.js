// Names people can read, for what is filed in Storage: an organization's folder, a call's file, and the
// names that stand in for internal ids inside a spreadsheet. The ids stay inside the database.
import { systemQuery } from "../db/pool.js";

const IST = "Asia/Kolkata";

/** Storage takes plain English letters only in a path: accents are dropped, anything else becomes a space. */
export const safeName = (text) => String(text ?? "").normalize("NFKD").replace(/\p{M}/gu, "")
  .replace(/[^A-Za-z0-9 ._()-]+/g, " ").replace(/\s+/g, " ").replace(/^[ .]+/, "").slice(0, 60).replace(/[ .]+$/, "");

const parts = (when) => new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(when))
  .reduce((o, x) => ({ ...o, [x.type]: x.value }), {});

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dated = (year, month, day) => `${day} ${MONTHS[month - 1]} ${year}`;

/** A day's record file under its organization, the month folder numbered and named, so folders stay in order: 2026/12 December/20 December 2026. */
export const dayPath = (day) => {
  const [y, m, d] = day.split("-");
  return `${y}/${m} ${MONTHS[m - 1]}/${dated(y, m, d)}`;
};

/** The organization's folder, chosen once and saved. A second "Acme" gets "Acme 2". */
export async function orgFolder(orgId) {
  const read = async () => (await systemQuery("SELECT name, folder_name, created_at FROM organizations WHERE id = $1", [orgId])).rows[0];
  const row = await read();
  if (!row) throw new Error("no such organization");
  if (row.folder_name) return row.folder_name;
  // A name with no English letters at all (Hindi, say) cannot be a path: the day it joined stands in.
  const p = parts(row.created_at);
  const base = safeName(row.name) || `Organization ${dated(p.year, p.month, p.day)}`;
  for (let n = 1; n <= 500; n++) {
    try {
      await systemQuery("UPDATE organizations SET folder_name = $2 WHERE id = $1 AND folder_name IS NULL", [orgId, n === 1 ? base : `${base} ${n}`]);
      return (await read()).folder_name;
    } catch (err) {
      if (err.code !== "23505") throw err; // taken: try the next number
    }
  }
  throw new Error("could not choose a folder name");
}

/** "08 November 2026 15.55.00 - Ravi Kumar": when the call started and who it was with. */
export async function callLabel(orgId, callId) {
  const { rows: [c] } = await systemQuery(
    `SELECT c.started_at, c.peer,
       (SELECT ct.name FROM contact_numbers cn JOIN contacts ct ON ct.id = cn.contact_id AND ct.org_id = cn.org_id
         WHERE cn.number = c.peer AND cn.org_id = c.org_id LIMIT 1) AS name,
       (SELECT count(*)::int FROM calls o WHERE o.org_id = c.org_id AND o.call_id < c.call_id
         AND date_trunc('second', o.started_at) IS NOT DISTINCT FROM date_trunc('second', c.started_at)) AS earlier
     FROM calls c WHERE c.call_id = $1 AND c.org_id = $2`, [callId, orgId]);
  if (!c) return "";
  const last4 = String(c.peer ?? "").replace(/\D/g, "").slice(-4);
  const who = safeName(c.name) || (last4 ? `number ending ${last4}` : "unknown caller");
  let when = "undated";
  if (c.started_at) {
    const p = parts(c.started_at);
    when = `${dated(p.year, p.month, p.day)} ${p.hour}.${p.minute}.${p.second}`;
  }
  return `${when} - ${who}${c.earlier ? ` ${c.earlier + 1}` : ""}`; // two calls in one second stay two files
}

/** A function that swaps any organization, person or agent id in a cell for its name. */
export async function idNames() {
  const { rows } = await systemQuery(
    "SELECT id, name FROM organizations UNION ALL SELECT id, name FROM users UNION ALL SELECT id, name FROM agents");
  const names = new Map(rows.map((r) => [String(r.id), r.name]));
  if (!names.size) return (v) => v;
  const keys = [...names.keys()].map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const any = new RegExp(`(?<![A-Za-z0-9_-])(?:${keys})(?![A-Za-z0-9_-])`, "g");
  return (v) => (typeof v === "string" ? v.replace(any, (id) => names.get(id)) : v);
}
