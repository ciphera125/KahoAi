import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { SPRING } from "./motion.js";

/** A list whose rows fade out when they go, and whose other rows then slide up instead of jumping. Only transform and
 * opacity move, nothing animates when the list first appears, and rows are measured only when the set of rows changes.
 * `as` is the row's element ("div", "tr") or a component such as SwipeRow; `render(item)` returns its props and children. */
export function Collapse({ items, keyOf, as = "div", render }) {
  const Row = typeof as === "string" ? motion[as] : as;
  const shape = items.map(keyOf).join("|");
  return (
    <LayoutGroup>
      <AnimatePresence initial={false}>
        {items.map((item) => (
          <Row key={keyOf(item)} layout="position" layoutDependency={shape} transition={SPRING}
            exit={{ opacity: 0, transition: { duration: 0.15 } }} {...render(item)} />
        ))}
      </AnimatePresence>
    </LayoutGroup>
  );
}
