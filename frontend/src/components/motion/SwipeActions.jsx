import { ACTION_W } from "./swipe.js";

/** The buttons a swipe uncovers. They sit just past the row's right edge and travel with it. Hidden from the keyboard
 * and screen readers: the row already has the same actions as buttons or in its menu.
 * items: [label, what it does, is it destructive?]. `as` is "div" in a list and "td" in a table. */
export function SwipeActions({ items, open, close, as: Tag = "div" }) {
  return (
    <Tag className="mo-swipe-actions" aria-hidden="true" style={{ width: items.length * ACTION_W }}>
      {items.map(([label, run, bad]) => (
        <button key={label} type="button" tabIndex={-1} disabled={!open} className={bad ? "bad" : ""} style={{ width: ACTION_W }}
          onClick={() => { close(); run(); }}>{label}</button>
      ))}
    </Tag>
  );
}
