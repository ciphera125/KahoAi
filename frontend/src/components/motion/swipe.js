// Swipe a row to the left to show its actions: a finger, a pen or a two-finger trackpad swipe, on a narrow screen only.
// A mouse keeps the row's own buttons and menu, which stay there for the keyboard too.
import { useEffect, useRef, useState } from "react";

export const ACTION_W = 84;
const NARROW = "(max-width: 860px)";

/** Where the row rests after being let go: open if it was pulled past a third of the actions. */
export const settle = (x, width) => (x < -width / 3 ? -width : 0);
export const clampPull = (x, width) => Math.max(-width, Math.min(0, x));

export function useSwipe(count) {
  const width = count * ACTION_W;
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const from = useRef(null);
  const at = useRef(0);
  const idle = useRef(null);
  const node = useRef(null);
  const narrow = () => window.matchMedia?.(NARROW).matches;
  const move = (v) => { at.current = v; setX(v); };
  const release = () => { setDragging(false); move(settle(at.current, width)); };

  // A trackpad swipe arrives as sideways wheel movement; it has to be stopped from also going "back" a page.
  useEffect(() => {
    const el = node.current;
    if (!el) return undefined;
    const wheel = (e) => {
      if (!narrow() || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      setDragging(true);
      move(clampPull(at.current - e.deltaX, width));
      clearTimeout(idle.current);
      idle.current = setTimeout(release, 160);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { el.removeEventListener("wheel", wheel); clearTimeout(idle.current); };
  });

  const row = {
    ref: node,
    "data-swipe": x !== 0 ? "open" : "closed",
    style: { transform: x ? `translateX(${x}px)` : undefined },
    className: `mo-swipe${dragging ? " dragging" : ""}`,
    onPointerDown: (e) => { if (e.pointerType !== "mouse" && narrow()) from.current = { x: e.clientX, y: e.clientY, at: at.current, on: false }; },
    onPointerMove: (e) => {
      const f = from.current;
      if (!f) return;
      const dx = e.clientX - f.x;
      if (!f.on) {
        if (Math.abs(dx) < 10) return;
        if (Math.abs(e.clientY - f.y) > Math.abs(dx)) { from.current = null; return; } // they are scrolling
        f.on = true;
        setDragging(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }
      move(clampPull(f.at + dx, width));
    },
    onPointerUp: () => { if (from.current?.on) release(); from.current = null; },
    onPointerCancel: () => { if (from.current?.on) release(); from.current = null; },
  };
  return { row, open: x !== 0, close: () => move(0), width };
}
