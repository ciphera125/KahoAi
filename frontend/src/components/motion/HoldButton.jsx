import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useReduced } from "./motion.js";

export const HOLD_MS = 1200;
const ARMED_MS = 10_000; // how long a screen reader's first press counts
const SETTLE_MS = 500;   // a second press sooner than this is the same press heard twice

const SAYS = { armed: "Press again to confirm.", early: "Not done. Keep holding for a second to confirm.", done: "Confirmed." };

/** A destructive button that has to be held down for about a second. Letting go early cancels.
 * Mouse, touch, Enter and Space all hold. A press that cannot be held (a screen reader's, or voice control's)
 * asks for a second press instead. `onConfirm` is what the click used to do; it runs once per hold. */
export function HoldButton({ onConfirm, children, holdingText = "Keep holding…", className = "danger", disabled = false, ...rest }) {
  const reduced = useReduced();
  const hintId = useId();
  const [state, setState] = useState("idle"); // idle, holding, armed, early, done
  const timer = useRef(null);
  const physical = useRef(false); // the press came from a pointer or a key, so the click that follows it is not a decision
  const armedAt = useRef(0);
  const action = useRef(onConfirm);
  useEffect(() => { action.current = onConfirm; }, [onConfirm]);

  const clear = useCallback(() => { clearTimeout(timer.current); timer.current = null; }, []);
  const finish = useCallback(() => { clear(); setState("done"); action.current?.(); }, [clear]);
  const start = () => {
    if (disabled || timer.current) return;
    physical.current = true;
    armedAt.current = 0;
    setState("holding");
    timer.current = setTimeout(finish, HOLD_MS);
  };
  const cancel = useCallback(() => {
    const held = timer.current != null && armedAt.current === 0;
    if (held) clear();
    setState((s) => (s === "holding" ? "early" : s === "done" ? "idle" : s));
  }, [clear]);

  useEffect(() => clear, [clear]);
  useEffect(() => { if (disabled) { clear(); armedAt.current = 0; setState("idle"); } }, [disabled, clear]);
  // Switching window or tab while holding never sends the release, so it would otherwise confirm on its own.
  useEffect(() => {
    if (state !== "holding") return undefined;
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => { window.removeEventListener("blur", cancel); document.removeEventListener("visibilitychange", cancel); };
  }, [state, cancel]);

  const click = (e) => {
    if (physical.current && e.detail !== 0) { physical.current = false; return; }
    physical.current = false;
    if (disabled || state === "holding") return;
    const now = Date.now();
    if (armedAt.current) {
      if (now - armedAt.current < SETTLE_MS) return;
      armedAt.current = 0;
      finish();
      return;
    }
    armedAt.current = now;
    setState("armed");
    clear();
    timer.current = setTimeout(() => { timer.current = null; armedAt.current = 0; setState("idle"); }, ARMED_MS);
  };
  const holdKey = (e) => e.key === "Enter" || e.key === " ";
  const holding = state === "holding" || state === "done";

  return (
    <>
      <button type="button" {...rest} className={`mo-hold ${className}${holding ? " holding" : ""}`} disabled={disabled} aria-describedby={hintId}
        style={{ "--hold": `${HOLD_MS}ms` }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          // A finger is tied to the button it pressed, so sliding off would go unnoticed. Letting go of a pointer that is not tied throws.
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel} onBlur={cancel} onClick={click}
        onContextMenu={(e) => { if (timer.current) e.preventDefault(); }}
        onKeyDown={(e) => { if (holdKey(e)) { e.preventDefault(); if (!e.repeat) start(); } }}
        onKeyUp={(e) => { if (holdKey(e)) { e.preventDefault(); physical.current = false; cancel(); } }}>
        {!reduced && <span className="mo-hold-fill" aria-hidden="true" />}
        <span className="mo-stack">
          <span className={holding || state === "armed" ? "off" : ""} aria-hidden={holding || state === "armed"}>{children}</span>
          <span className={state === "armed" ? "" : "off"} aria-hidden={state !== "armed"}>Press again</span>
          <span className={holding ? "" : "off"} aria-hidden={!holding}>{holdingText}</span>
        </span>
      </button>
      <span id={hintId} className="sr-only">Hold down for about a second to confirm.</span>
      <span role="status" className="sr-only">{SAYS[state] ?? ""}</span>
    </>
  );
}
