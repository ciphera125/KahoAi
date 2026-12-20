import { flushSync } from "react-dom";
import { prefersReduced } from "./motion.js";

const MS = 280;

/** Runs `apply` (which switches the theme) so the new one spreads out in a circle from `button`. Without the View
 * Transitions API it fades in; with reduced motion it simply changes. */
export function themeWipe(button, apply) {
  const change = () => flushSync(apply);
  if (prefersReduced()) return change();
  if (!document.startViewTransition) {
    change();
    document.body.animate?.([{ opacity: 0.4 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
    return undefined;
  }
  const b = button.getBoundingClientRect();
  const x = b.left + b.width / 2;
  const y = b.top + b.height / 2;
  const far = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  document.startViewTransition(change).ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration: MS, easing: "ease-out", pseudoElement: "::view-transition-new(root)" });
  }).catch(() => {});
  return undefined;
}
