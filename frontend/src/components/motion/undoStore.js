// Deletes that are waiting to see whether "Undo" is pressed. The row is hidden at once; the server is only told when
// the toast goes, or when the page is being closed. Kept outside React so that leaving a screen does not bring a row back.
let hidden = new Set();
const waiting = new Map(); // key -> what tells the server
const listeners = new Set();
const changed = (next) => { hidden = next; listeners.forEach((fn) => fn()); };

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const hiddenKeys = () => hidden;

/** Hide `key` now; `send` deletes it for real when `commit` is called. */
export function hold(key, send) {
  waiting.set(key, send);
  changed(new Set(hidden).add(key));
}
function show(key) {
  const next = new Set(hidden);
  next.delete(key);
  changed(next);
}
export function undo(key) {
  if (waiting.delete(key)) show(key);
}
/** Delete for real. Does nothing if it was undone or already sent. If the server says no, the row comes back. */
export async function commit(key) {
  const send = waiting.get(key);
  if (!send) return;
  waiting.delete(key);
  try { await send(); } catch (e) { show(key); throw e; }
}
export const commitAll = () => Promise.allSettled([...waiting.keys()].map(commit));
if (typeof window !== "undefined") window.addEventListener?.("pagehide", commitAll);
