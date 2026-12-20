// What is on screen as toasts, and for how long. Pure, so it can be tested without a page.
export const PLAIN_MS = 3200;
export const UNDO_MS = 6000;
export const MAX_TOASTS = 5;

/** How long a toast stays by itself. An error stays until someone dismisses it. */
export const lifetime = (t) => (t.isError ? Infinity : t.action ? UNDO_MS : PLAIN_MS);

/** Newest last. When there are too many, the oldest that is not an error goes; errors are only removed by a person.
 * Returns [the new list, what was pushed out]. */
export function push(list, toast) {
  const next = [...list.filter((t) => t.id !== toast.id), toast];
  if (next.length <= MAX_TOASTS) return [next, []];
  const out = next.find((t) => !t.isError && t !== toast);
  return out ? [next.filter((t) => t !== out), [out]] : [next, []];
}
export const remove = (list, id) => list.filter((t) => t.id !== id);
