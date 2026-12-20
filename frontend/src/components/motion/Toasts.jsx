import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "./Check.jsx";
import { SPRING } from "./motion.js";
import { lifetime, push, remove } from "./toastQueue.js";

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
const PEEK = 8; // px of each older toast showing behind the newest
const GAP = 8;

/** Toasts, newest in front, older ones stacked behind. Pointing at or tabbing into the stack opens it out and stops
 * the clock. `show(text, isError, { action: { label, run }, onClose })`; onClose hears "action" or "gone". */
export function ToastProvider({ children }) {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [heights, setHeights] = useState({});
  const [said, setSaid] = useState({ polite: "", loud: "" });
  const current = useRef([]);
  const ids = useRef(0);
  const box = useRef(null);
  const before = useRef(null); // where the keyboard was before it came into the stack

  const set = (next) => { current.current = next; setList(next); };
  const close = useCallback((id, why = "gone") => {
    const t = current.current.find((x) => x.id === id);
    if (!t) return;
    set(remove(current.current, id));
    t.onClose?.(why);
  }, []);
  const show = useCallback((text, isError = false, { action, onClose } = {}) => {
    const id = ++ids.current;
    const [next, out] = push(current.current, { id, text, isError, action, onClose });
    set(next);
    out.forEach((t) => t.onClose?.("gone"));
    setSaid((s) => ({ ...s, [isError ? "loud" : "polite"]: action ? `${text} ${action.label} is available.` : text }));
    return id;
  }, []);

  /** Dismissed by hand: the keyboard moves to the next toast, or back to where it was. */
  const dismiss = (id, why) => {
    const inside = box.current?.contains(document.activeElement);
    close(id, why);
    if (!inside) return;
    requestAnimationFrame(() => {
      const next = box.current?.querySelector(`[data-toast]:not([data-toast="${id}"]) button`);
      if (next) next.focus();
      else { setOpen(false); (before.current?.isConnected ? before.current : document.querySelector("main button, main a[href]"))?.focus(); }
    });
  };

  const front = useMemo(() => [...list].reverse(), [list]);
  // how far up each toast sits when the stack is opened out: everything newer than it, plus the gaps
  const above = front.map((_, i) => front.slice(0, i).reduce((sum, t) => sum + (heights[t.id] ?? 48) + GAP, 0));
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {/* The words are announced from here, which is always on the page; a region that appears with its text is often missed. */}
      <div className="sr-only" role="status">{said.polite}</div>
      <div className="sr-only" role="alert">{said.loud}</div>
      <div ref={box} className={`mo-toasts${open ? " open" : ""}`} aria-label="Notices" role="region"
        onPointerEnter={(e) => e.pointerType !== "touch" && setOpen(true)} onPointerLeave={() => setOpen(false)}
        onFocus={(e) => { if (!box.current.contains(e.relatedTarget)) before.current = e.relatedTarget; setOpen(true); }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
        <AnimatePresence initial={false}>
          {front.map((t, i) => {
            const y = open ? -above[i] : -i * PEEK;
            return (
              <Toast key={t.id} t={t} y={y} scale={open ? 1 : 1 - Math.min(i, 3) * 0.05} depth={i} hidden={!open && i > 2} paused={open}
                onHeight={(h) => setHeights((m) => (m[t.id] === h ? m : { ...m, [t.id]: h }))} onDone={() => close(t.id)} onDismiss={dismiss} />
            );
          })}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

function Toast({ t, y, scale, depth, hidden, paused, onHeight, onDone, onDismiss }) {
  const left = useRef(lifetime(t));
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    if (paused || left.current === Infinity) return undefined;
    const from = Date.now();
    const timer = setTimeout(() => done.current(), left.current);
    return () => { clearTimeout(timer); left.current = Math.max(600, left.current - (Date.now() - from)); };
  }, [paused]);
  return (
    <motion.div data-toast={t.id} ref={(el) => { if (el) onHeight(el.offsetHeight); }}
      className={`mo-toast${t.isError ? " err" : ""}`} style={{ zIndex: 10 - depth, visibility: hidden ? "hidden" : "visible" }}
      drag="x" dragSnapToOrigin onDragEnd={(_, info) => Math.abs(info.offset.x) > 80 && onDismiss(t.id, "gone")}
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y, scale }} exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }} transition={SPRING}>
      {!t.isError && <Check />}
      <div className="mo-toast-text">{t.isError && <strong>Something needs your attention</strong>}<span>{t.text}</span></div>
      {t.action && <button type="button" className="ghost small-btn" onClick={() => { t.action.run?.(); onDismiss(t.id, "action"); }}>{t.action.label}</button>}
      <button type="button" className="mo-toast-x" aria-label="Dismiss" onClick={() => onDismiss(t.id, "gone")}>×</button>
    </motion.div>
  );
}
