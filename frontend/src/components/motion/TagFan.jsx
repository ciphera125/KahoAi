import { useState } from "react";

const SHOWN = 2;

/** A row's tags. Past three, the rest wait behind a "+N" and fan out on hover, tap or keyboard press.
 * items: [{ id, name, color }]. A screen reader is given every name either way. */
export function TagFan({ items }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const chip = (t, i) => <span key={t.id} className="tag" style={{ "--tc": `var(--t-${t.color})`, "--i": i }}>{t.name}</span>;
  if (items.length <= SHOWN + 1) return <div className="tags">{items.map(chip)}</div>;
  const open = hover || pinned;
  const rest = items.slice(SHOWN);
  return (
    <div className={`tags mo-fan${open ? " open" : ""}`} onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => { setHover(false); setPinned(false); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPinned(false); }}
      onKeyDown={(e) => { if (e.key === "Escape") { setHover(false); setPinned(false); } }}>
      {items.slice(0, SHOWN).map(chip)}
      <button type="button" className="mo-fan-more" aria-expanded={open} aria-label={`${rest.length} more tags: ${rest.map((t) => t.name).join(", ")}`}
        onClick={() => setPinned((v) => !v)}>+{rest.length}</button>
      <span className="mo-fan-out" aria-hidden="true">{rest.map(chip)}</span>
    </div>
  );
}
