import { useLayoutEffect } from "react";
import { MotionConfig, MotionGlobalConfig } from "motion/react";
import { prefersReduced, useReduced } from "./motion.js";

// Before the first paint, so nothing moves while React is still starting.
MotionGlobalConfig.skipAnimations = prefersReduced();

/** Wraps the whole app. The stylesheet already stops CSS animation for someone who asked for less motion; this does
 * the same for everything Motion drives (pop-ups, the sidebar's pill, page fades), and follows a change straight away. */
export function MotionRoot({ children }) {
  const reduced = useReduced();
  useLayoutEffect(() => { MotionGlobalConfig.skipAnimations = reduced; }, [reduced]);
  return <MotionConfig reducedMotion={reduced ? "always" : "never"}>{children}</MotionConfig>;
}
