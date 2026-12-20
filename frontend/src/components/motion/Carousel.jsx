import { useRef } from "react";

/** Choose one of a few: the chosen card sits large in front, its neighbours behind it on each side.
 * items: [{ value, title, text }]. Arrows, Home and End, a swipe, or a press on a side card. */
export function Carousel({ items, value, onChange, label }) {
  const row = useRef(null);
  const from = useRef(null);
  const at = Math.max(0, items.findIndex((i) => i.value === value));
  const go = (to, focus = false) => {
    const next = Math.max(0, Math.min(items.length - 1, to));
    if (next !== at) onChange(items[next].value);
    if (focus) row.current.children[next]?.focus();
  };
  const key = (e) => {
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to, true);
  };
  return (
    <div ref={row} className="mo-carousel" role="radiogroup" aria-label={label} onKeyDown={key}
      onPointerDown={(e) => { from.current = e.clientX; }}
      onPointerUp={(e) => { const dx = e.clientX - (from.current ?? e.clientX); from.current = null; if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1)); }}>
      {items.map((item, i) => {
        const off = i - at;
        const far = Math.abs(off);
        return (
          <button key={item.value} type="button" role="radio" aria-checked={off === 0} tabIndex={off === 0 ? 0 : -1}
            className={`mo-slide${off === 0 ? " on" : ""}`} onClick={() => onChange(item.value)}
            style={{ transform: `translateX(${off * 62}%) scale(${off === 0 ? 1 : 0.82}) rotateY(${Math.sign(off) * -18}deg)`, zIndex: 10 - far, opacity: far > 2 ? 0 : far ? 0.65 : 1 }}>
            <b>{item.title}</b>{item.text && <span>{item.text}</span>}
          </button>
        );
      })}
    </div>
  );
}
