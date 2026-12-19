import { useLayoutEffect, useRef } from "react";
import { motion, useSpring, useTransform, useVelocity } from "motion/react";
import { KNOB, useReduced } from "./motion.js";

const TRAVEL = 14; // px from off to on
const STRETCH = 0.4; // at most 40% wider, at full speed

/** An on/off switch. The knob stretches as it slides and settles with a small spring. Still a real checkbox
 * underneath, so a form, the keyboard and a screen reader treat it as one. `label` is what it switches. */
export function Switch({ checked, onChange, label, disabled = false, ...rest }) {
  const reduced = useReduced();
  const x = useSpring(checked ? TRAVEL : 0, KNOB);
  const speed = useVelocity(x);
  const scaleX = useTransform(speed, (v) => 1 + Math.min(Math.abs(v) / 500, 1) * STRETCH);
  const first = useRef(true);
  useLayoutEffect(() => {
    const to = checked ? TRAVEL : 0;
    if (first.current || reduced) x.jump(to); else x.set(to);
    first.current = false;
  }, [checked, reduced, x]);
  return (
    <label className="switch mo-switch">
      <input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={onChange} {...rest} />
      <span><motion.i className="mo-knob" style={reduced ? { x } : { x, scaleX }} /></span>
    </label>
  );
}
