import { useRef } from "react";
import { Icon } from "../../ui.jsx";

/** Choose one of a few: the chosen card sits large in front, its neighbours behind it on each side.
 * items: [{ value, title, text }]. Previous and next buttons, arrow keys, Home and End, a swipe, or a press on a side card. */
export function Carousel({ items, value, onChange, label }) {
  const row = useRef(null);
  const from = useRef(null);
  const at = Math.max(0, items.findIndex((i) => i.value === value));
  const go = (to, focus = false) => {
    const next = Math.max(0, Math.min(items.length - 1, to));
    if (next !== at) onChange(items[next].value);
    if (focus) row.current.children[next]?.focus();
  };
  // An arrow that reaches its end is disabled, and a disabled button cannot hold the keyboard: it goes to the other one.
  const step = (by, button) => {
    const to = at + by;
    if (to === 0 || to === items.length - 1) {
      const other = button.parentElement.querySelector(by < 0 ? ".mo-next" : ".mo-prev");
      other.disabled = false; // React has not caught up yet, and focus() ignores a disabled button
      if (document.activeElement === button) other.focus();
    }
    go(to);
  };
  const arrow = (by, name, off) => (
    <button type="button" className={`icon-btn mo-arrow ${by < 0 ? "mo-prev" : "mo-next"}`} disabled={off}
      title={`${name} ${label.toLowerCase()}`} aria-label={`${name} ${label.toLowerCase()}`} onClick={(e) => step(by, e.currentTarget)}>
      <Icon name="chevron" />
    </button>
  );
  const key = (e) => {
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to, true);
  };
  return (
    <div className="mo-carousel-box">
      {arrow(-1, "Previous", at === 0)}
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
      {arrow(1, "Next", at === items.length - 1)}
    </div>
  );
}
