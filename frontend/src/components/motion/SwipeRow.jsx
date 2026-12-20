import { motion } from "motion/react";
import { SwipeActions } from "./SwipeActions.jsx";
import { useSwipe } from "./swipe.js";
import { SPRING } from "./motion.js";

/** A list or table row that can be swiped on a narrow screen. `as` is "div" or "tr", `cell` the element its actions
 * sit in. Motion moves the row both when it is swiped and when Collapse slides it up, so the two add together. */
export function SwipeRow({ as = "div", cell = "div", actions = [], children, className = "", transition, ...rest }) {
  const swipe = useSwipe(actions.length);
  const Row = motion[as];
  return (
    <Row {...rest} {...swipe.row} className={`${className} mo-swipe`.trim()} initial={false} animate={{ x: swipe.x }}
      transition={{ ...transition, layout: SPRING, x: swipe.dragging ? { duration: 0 } : SPRING }}>
      {children}
      {actions.length > 0 && <SwipeActions as={cell} items={actions} open={swipe.open} close={swipe.close} />}
    </Row>
  );
}
