import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { FADE } from "./motion.js";

/** Shows `skeleton` until `ready`, then fades it out over the content. The content takes its real size in the same
 * frame, with the skeleton laid on top of it, so the page settles once. `children` is a function, so a page
 * can use its data without checking it is there. Nothing fades when the data was there from the start. */
export function Handoff({ ready, skeleton, children, className = "" }) {
  return (
    <div className={`mo-handoff ${className}`.trim()} aria-busy={!ready}>
      <AnimatePresence initial={false}>
        {!ready && <Wait key="wait">{skeleton}</Wait>}
        {ready && <motion.div key="content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FADE}>{children()}</motion.div>}
      </AnimatePresence>
    </div>
  );
}
/** "Loading" is only said while it is true: once the content is here, the skeleton fading over it is decoration. */
function Wait({ children }) {
  const says = useIsPresent() ? { role: "status", "aria-label": "Loading" } : { "aria-hidden": true };
  return <motion.div className="mo-wait" {...says} exit={{ opacity: 0 }} transition={FADE}><div className="mo-ghost">{children}</div></motion.div>;
}

/** One grey bone, with a light that passes over it. */
export const Bone = ({ w = "100%", h = 10, r, style }) => <i className="mo-bone" aria-hidden="true" style={{ width: w, height: h, borderRadius: r, ...style }} />;

const list = (n, draw) => Array.from({ length: n }, (_, i) => draw(i));
const WIDTHS = ["62%", "48%", "70%", "55%", "40%"];

/** Rows of a list. `cols` is the list's own gridTemplateColumns, so the columns line up with the real ones. */
export const RowsSkeleton = ({ rows = 6, cols = "minmax(0,2fr) minmax(0,1fr) 120px", height = 52, avatar = false }) => {
  const n = cols.replace(/\([^()]*\)/g, "").trim().split(/\s+/).length;
  return <div>{list(rows, (r) => (
    <div key={r} className="mo-row" style={{ gridTemplateColumns: cols, height }}>
      {list(n, (c) => (c === 0 && avatar
        ? <span key={c} className="mo-who"><Bone w={32} h={32} r="50%" /><Bone w={WIDTHS[r % 5]} /></span>
        : <Bone key={c} w={WIDTHS[(r + c) % 5]} />))}
    </div>))}</div>;
};

/** The agent cards, in the agent list's own grid. */
export const CardsSkeleton = ({ count = 4 }) => (
  <div className="agent-grid">{list(count, (i) => (
    <div key={i} className="card mo-card">
      <div className="mo-who"><Bone w={36} h={36} r="var(--r-md)" /><span className="grow" /><Bone w={110} h={22} r={11} /></div>
      <Bone w={WIDTHS[i % 5]} h={14} /><Bone w="85%" /><Bone w="45%" /><Bone w="100%" h={30} r="var(--r-md)" />
    </div>))}</div>
);

/** Number tiles along the top of a page. */
export const TilesSkeleton = ({ count = 6 }) => (
  <div className="kpi-grid">{list(count, (i) => <div key={i} className="kpi-tile"><Bone w="50%" /><Bone w="40%" h={24} /><Bone w="70%" /></div>)}</div>
);

/** A conversation: the two sides of it. */
export const ChatSkeleton = ({ lines = 5 }) => (
  <div className="mo-chat">{list(lines, (i) => <Bone key={i} w={["58%", "38%", "66%", "30%", "50%"][i % 5]} h={[44, 32, 56, 32, 44][i % 5]} r="var(--r-lg)" style={{ alignSelf: i % 2 ? "flex-end" : "flex-start" }} />)}</div>
);

/** A bar chart's bars. */
export const BarsSkeleton = ({ bars = 14, height = 160 }) => (
  <div className="mo-bars" style={{ height }}>{list(bars, (i) => <Bone key={i} h={`${[40, 65, 50, 80, 35, 60, 72][i % 7]}%`} />)}</div>
);
