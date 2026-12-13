// A guided walk through the whole Studio. Each step opens its page behind a small card that
// explains it; Next moves on, Back returns, and Skip leaves at any moment (Escape too).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { STEPS, tourPosition } from "../tour.js";

export default function Tour({ onClose }) {
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  useEffect(() => { if (step.path) navigate(`/${step.path}`); }, [step.path, navigate]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" && !last) setI((n) => n + 1);
      else if (e.key === "ArrowLeft" && i > 0) setI((n) => n - 1);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [i, last, onClose]);
  // Move beside the menu item this step is about, and ring it, so there is no doubt what is meant.
  const card = useRef(null);
  const [at, setAt] = useState(null);
  useLayoutEffect(() => {
    const target = step.path ? document.querySelector(`a.nav-item[href="/${step.path}"]`) : null;
    const place = () => {
      target?.scrollIntoView({ block: "nearest" });
      setAt(tourPosition(target?.getBoundingClientRect(), { width: card.current.offsetWidth, height: card.current.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight }));
    };
    place();
    target?.classList.add("tour-target");
    window.addEventListener("resize", place);
    return () => { target?.classList.remove("tour-target"); window.removeEventListener("resize", place); };
  }, [step]);
  return (
    <div className={`tour${at ? " pointing" : ""}`} ref={card} style={at ? { left: at.left, top: at.top, right: "auto", bottom: "auto" } : undefined}
      role="dialog" aria-modal="false" aria-label="Guided tour">
      {at && <span className="tour-arrow" style={{ top: at.arrow }} aria-hidden="true" />}
      <div className="tour-top">
        <span className="tour-count">Step {i + 1} of {STEPS.length}</span>
        <button type="button" className="link" onClick={onClose}>Skip tour</button>
      </div>
      <h3>{step.title}</h3>
      <ul className="tour-points">{step.points.map((p) => <li key={p}>{p}</li>)}</ul>
      <div className="tour-bar" aria-hidden="true"><i style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} /></div>
      <div className="tour-actions">
        <button type="button" className="ghost" onClick={() => setI((n) => n - 1)} disabled={i === 0}>Back</button>
        <button type="button" className="primary" onClick={() => (last ? onClose() : setI((n) => n + 1))} autoFocus>{last ? "Finish" : i === 0 ? "Start the tour" : "Next"}</button>
      </div>
    </div>
  );
}
