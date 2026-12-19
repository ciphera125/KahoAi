import { useEffect, useId, useRef } from "react";
import { motion } from "motion/react";
import { SPRING } from "./motion.js";

const LOOK = { line: ["seg", "mo-line"], box: ["tabs", "mo-box"], chips: ["chips", "mo-box chip-on"] };

/** Tabs, or a small set of choices, whose marker slides to the one you pick.
 * items: [value, label, count?]. `look`: "line" (underlined page tabs), "box" (a framed pair) or "chips".
 * `kind`: "tabs" switches a page, so the arrow keys only move focus and Enter opens it (changing tab can drop
 * unsaved work); "choice" is one setting among several (7, 30 or 90 days), so the arrows choose, like radio buttons. */
export function GlideTabs({ items, value, onChange, label, look = "line", kind = "tabs", className = "", style, children }) {
  const id = useId();
  const row = useRef(null);
  const choice = kind === "choice";
  const [rowClass, markerClass] = LOOK[look];
  const at = items.findIndex(([v]) => v === value);

  // On a phone the row scrolls: keep the chosen tab in view without moving the page.
  useEffect(() => {
    const el = row.current;
    const tab = el?.children[at];
    if (!tab || el.scrollWidth <= el.clientWidth) return;
    const left = tab.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft) el.scrollLeft = left;
    else if (left + tab.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollLeft = left + tab.offsetWidth - el.clientWidth;
  }, [at]);

  const key = (e, i) => {
    const to = { ArrowRight: i + 1, ArrowDown: choice ? i + 1 : undefined, ArrowLeft: i - 1, ArrowUp: choice ? i - 1 : undefined, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + items.length) % items.length;
    row.current.children[next].focus();
    if (choice) onChange(items[next][0]);
  };
  return (
    <motion.div ref={row} layoutScroll className={`${rowClass} mo-tabs ${className}`.trim()} style={style} role={choice ? "radiogroup" : "tablist"} aria-label={label}>
      {items.map(([v, text, count], i) => {
        const on = v === value;
        return (
          <button key={v} type="button" role={choice ? "radio" : "tab"} {...{ [choice ? "aria-checked" : "aria-selected"]: on }}
            tabIndex={on || (at < 0 && i === 0) ? 0 : -1} className={`${look === "chips" ? "chip " : ""}${on ? "on" : ""}`} onClick={() => onChange(v)} onKeyDown={(e) => key(e, i)}>
            {on && <motion.span layoutId={id} layoutDependency={value} className={`mo-marker ${markerClass}`} transition={SPRING} aria-hidden="true" />}
            <span className="mo-tab-text">{text}{count != null && <> <span className="count">{count}</span></>}</span>
          </button>
        );
      })}
      {children}
    </motion.div>
  );
}
