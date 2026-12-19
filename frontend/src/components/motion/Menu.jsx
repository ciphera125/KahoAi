import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { POP } from "./motion.js";

/** Opening and closing for anything that drops from a button: a press outside, Esc or Tab closes it, and Esc gives focus back. */
export function useDropdown() {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const trigger = useRef(null);
  const close = useCallback((refocus = false) => { setOpen(false); if (refocus) trigger.current?.focus(); }, []);
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => { if (!wrap.current?.contains(e.target)) close(); };
    const key = (e) => { if (e.key === "Escape") { e.preventDefault(); close(true); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  }, [open, close]);
  return { open, setOpen, close, wrap, trigger };
}

/** The panel itself. It grows out of the corner its button is at, and opens upward when there is no room below.
 * `align` is the side of the button it lines up with: "end" (right) or "start" (left). */
export function DropPanel({ open, align = "end", className = "menu", children, panelRef, ...rest }) {
  return <AnimatePresence>{open && <Panel key="panel" align={align} className={className} panelRef={panelRef} {...rest}>{children}</Panel>}</AnimatePresence>;
}
function Panel({ align, className, panelRef, children, ...rest }) {
  const own = useRef(null);
  const [up, setUp] = useState(false);
  useLayoutEffect(() => {
    const el = own.current;
    const button = el.parentElement.getBoundingClientRect();
    const need = el.offsetHeight + 12;
    setUp(button.bottom + need > window.innerHeight && button.top > need);
  }, []);
  const away = { opacity: 0, scale: 0.94 };
  return (
    <motion.div ref={(el) => { own.current = el; if (panelRef) panelRef.current = el; }} className={`${className} mo-panel ${align}${up ? " up" : ""}`}
      style={{ transformOrigin: `${up ? "bottom" : "top"} ${align === "end" ? "right" : "left"}` }}
      initial={away} animate={{ opacity: 1, scale: 1 }} exit={{ ...away, pointerEvents: "none", transition: { ...POP, duration: 0.1 } }} transition={POP}
      onClick={(e) => e.stopPropagation()} {...rest}>{children}</motion.div>
  );
}

/** A menu of actions. items: [label, what it does, is it destructive?]; a falsy item is left out.
 * `children` draws the button: (props) => <button {...props}>…</button>. */
export function ActionMenu({ items, align = "end", children }) {
  const { open, setOpen, close, wrap, trigger } = useDropdown();
  const panel = useRef(null);
  const start = useRef(null); // where focus goes when it opens: "first", "last" or the menu itself
  const live = useRef(false); // a menu that is fading out still has its old buttons, and they still think it is open
  const id = useId();
  useLayoutEffect(() => { live.current = open; }, [open]);
  const shown = items.filter(Boolean);
  const buttons = () => [...(panel.current?.querySelectorAll("[role=menuitem]") ?? [])];

  useEffect(() => {
    if (!open) return;
    const all = [...(panel.current?.querySelectorAll("[role=menuitem]") ?? [])];
    (start.current === "first" ? all[0] : start.current === "last" ? all.at(-1) : panel.current)?.focus({ preventScroll: true });
  }, [open]);

  const openAt = (where) => { start.current = where; setOpen(true); };
  const move = (e) => {
    if (e.key === "Tab") { close(); return; }
    const all = buttons();
    const i = all.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? all.length - 1 : i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[(to + all.length) % all.length]?.focus();
  };
  const choose = (fn) => { if (!live.current) return; live.current = false; close(true); fn(); };
  return (
    <div className="menu-wrap" ref={wrap}>
      {/* `trigger` is handed on as the button's ref, not read here. */}
      {/* eslint-disable-next-line react-hooks/refs */}
      {children({
        ref: trigger, "aria-haspopup": "menu", "aria-expanded": open, "aria-controls": open ? id : undefined,
        onClick: (e) => { e.stopPropagation(); if (open) close(); else openAt(e.detail === 0 ? "first" : "menu"); },
        onKeyDown: (e) => { if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); openAt(e.key === "ArrowDown" ? "first" : "last"); } },
      })}
      <DropPanel open={open} align={align} panelRef={panel} id={id} role="menu" tabIndex={-1} onKeyDown={move}>
        {shown.map(([label, fn, bad], i) => (
          <button key={i} type="button" role="menuitem" tabIndex={-1} className={bad ? "bad" : ""} onClick={() => choose(fn)}>{label}</button>
        ))}
      </DropPanel>
    </div>
  );
}
