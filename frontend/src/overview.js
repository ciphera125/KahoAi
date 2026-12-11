// The figures at the top of the Overview. Built only from what the Studio has already loaded (the dashboard, the
// billing summary, the agents list): a figure whose source did not load is left out, never guessed.
import { minutesText } from "./billing.js";

const n = (x) => (x ?? 0).toLocaleString("en-IN");
const talk = (s) => (!s ? "0s" : s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`);
const TONE = { ok: "ok", low: "warn", empty: "bad" };

export function overviewTiles(d, billing, agents) {
  const t = d.totals;
  const finished = t.calls - t.ringing;
  const tiles = [
    { key: "calls", label: "Calls made", value: n(t.calls), sub: `${n(t.people)} ${t.people === 1 ? "person" : "people"} called` },
    { key: "answered", label: "Picked up", value: `${d.rates.answer}%`, sub: `${n(t.answered)} of ${n(finished)} finished calls`, pct: d.rates.answer },
    { key: "success", label: "Real conversations", value: `${d.rates.success}%`, sub: `${n(t.successful)} where the person talked`, pct: d.rates.success },
    { key: "talk", label: "Talk time", value: minutesText(d.talk.total_minutes), sub: `${talk(d.talk.avg_secs)} average on answered calls` },
  ];
  if (billing?.enforced) {
    if (billing.locked) tiles.push({ key: "minutes", label: "Minutes left", value: minutesText(0), sub: billing.reason === "subscription_pending" ? "Waiting for payment" : "No plan yet", tone: "bad", to: "/plans" });
    else tiles.push({ key: "minutes", label: "Minutes left", value: billing.unmetered ? "No limit" : minutesText(billing.minutes_left),
      sub: `${billing.plan_name} plan`, tone: billing.unmetered ? "ok" : TONE[billing.level] ?? "ok", to: "/settings?tab=billing" });
  }
  if (Array.isArray(agents)) {
    const live = agents.filter((a) => a.numbers?.length > 0).length;
    tiles.push({ key: "agents", label: "Agents", value: n(agents.length), sub: live ? `${live} answering a number` : "None on a number yet", to: "/agents" });
  }
  return tiles;
}

// The setup checklist: each step is done only when a count that loaded says so (a count that did not load is not done).
const SETUP = [
  ["number", "numbers", "Add a phone number", "The number your agents call from and answer on.", "/numbers"],
  ["agent", "agents", "Make an agent", "Who it is, what it says, and what it may do on a call.", "/agents"],
  ["contact", "contacts", "Add someone to call", "A contact with their consent noted.", "/contacts"],
  ["call", "calls", "Place a call", "Ring a contact and watch the transcript live.", "/calls"],
];

export function setupSteps(counts) {
  const steps = SETUP.map(([key, count, title, text, to]) => ({ key, title, text, to, done: Number.isFinite(counts?.[count]) && counts[count] > 0 }));
  const open = steps.find((s) => !s.done);
  return { steps, done: steps.filter((s) => s.done).length, total: steps.length, current: open ? open.key : null };
}

/** The four counts the setup checklist needs, asked together and returned together, so the checklist is drawn once
 * with every answer rather than redrawn as each arrives. A count that fails is left out (its step stays open). */
export async function loadSetupCounts(get) {
  const [agents, numbers, contacts, calls] = await Promise.allSettled([
    get("/api/agents"), get("/api/numbers"), get("/api/contacts?page=1&per_page=10"), get("/api/calls?page=1&per_page=10")]);
  const out = {};
  if (agents.status === "fulfilled") out.agents = agents.value.length;
  if (numbers.status === "fulfilled") out.numbers = numbers.value.length;
  if (contacts.status === "fulfilled") out.contacts = contacts.value.total;
  if (calls.status === "fulfilled") out.calls = calls.value.total;
  return out;
}
