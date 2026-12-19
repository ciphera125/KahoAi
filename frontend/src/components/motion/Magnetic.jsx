import { useRef } from "react";
import { motion, useSpring } from "motion/react";
import { MAGNET, useFinePointer, useReduced } from "./motion.js";

const REACH = 5; // px, at the button's edge
const clamp = (v) => Math.max(-1, Math.min(1, v));

/** Wraps a page's main button: it leans a few pixels toward the mouse and springs back. For one or two buttons in the
 * whole product. The outer box stays put, so the button never slides out from under the cursor. */
export function Magnetic({ children }) {
  const fine = useFinePointer();
  const reduced = useReduced();
  const on = fine && !reduced;
  const x = useSpring(0, MAGNET);
  const y = useSpring(0, MAGNET);
  const box = useRef(null);
  const enter = (e) => { box.current = on && e.pointerType === "mouse" ? e.currentTarget.getBoundingClientRect() : null; };
  const move = (e) => {
    const b = box.current;
    if (!b) return;
    x.set(clamp((e.clientX - b.left - b.width / 2) / (b.width / 2)) * REACH);
    y.set(clamp((e.clientY - b.top - b.height / 2) / (b.height / 2)) * REACH);
  };
  const leave = () => { box.current = null; x.set(0); y.set(0); };
  return (
    <span className="mo-magnet" onPointerEnter={enter} onPointerMove={move} onPointerLeave={leave}>
      <motion.span className="mo-magnet-in" style={on ? { x, y } : undefined}>{children}</motion.span>
    </span>
  );
}
