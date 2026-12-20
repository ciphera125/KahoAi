import { useEffect, useState } from "react";
import { prefersReduced } from "./motion.js";

const GLYPHS = "abcdefghijklmnopqrstuvwxyz#%&*+=?";
const MS = 450;

/** The text with everything after `solved` letters scrambled. Spaces stay, so the shape does not jump. */
export const scramble = (text, solved, pick = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]) =>
  [...text].map((c, i) => (i < solved || c === " " ? c : pick())).join("");

/** Letters scramble, then settle into the words. For a heading that appears once; never for anything read quickly.
 * A screen reader only ever gets the real words. */
export function Decode({ text }) {
  const [shown, setShown] = useState(() => (prefersReduced() ? text : scramble(text, 0)));
  useEffect(() => {
    if (prefersReduced()) { setShown(text); return undefined; }
    const from = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const done = Math.min(1, Math.max(0, (now - from) / MS));
      setShown(done === 1 ? text : scramble(text, Math.floor(done * text.length)));
      if (done < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [text]);
  return <span className="mo-decode"><span className="sr-only">{text}</span><span aria-hidden="true">{shown}</span></span>;
}
