// A delete takes the focused row with it, and the browser then drops the keyboard on <body>. This puts it on the same
// control of the row that moved up.
const CONTROLS = "button:not([disabled]):not([tabindex='-1']), a[href], input:not([disabled]), select:not([disabled])";
const AFTER = 350; // once the row has finished closing and any menu or dialog has handed focus back

let last = null; // the last thing on the page itself that had focus; a menu or dialog sits outside <main>
if (typeof document !== "undefined") document.addEventListener("focusin", (e) => { if (e.target.closest?.("main")) last = e.target; });

const controls = () => [...(document.querySelector("main")?.querySelectorAll(CONTROLS) ?? [])];

/** Call just before something on the page is removed. Leaves focus alone if it ends up somewhere real. */
export function keepFocus() {
  const at = controls().indexOf(last);
  if (at < 0) return;
  setTimeout(() => {
    const now = document.activeElement;
    if (now && now !== document.body && now.isConnected) return;
    const list = controls();
    list[Math.min(at, list.length - 1)]?.focus();
  }, AFTER);
}
