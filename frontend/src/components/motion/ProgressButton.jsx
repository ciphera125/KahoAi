import { useCallback, useEffect, useRef, useState } from "react";

/** Runs one long action for a ProgressButton. Returns [job, run]:
 *   run(async (report) => { ... report(done, total) ... })
 * Call report only with real numbers; without it the bar just moves and no percentage is shown. Work that throws or
 * returns false goes back to the start (the page shows its own error); anything else ends in "done" for a moment. */
export function useJob({ doneMs = 1400 } = {}) {
  const [job, setJob] = useState({ phase: "idle", progress: null });
  const busy = useRef(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = useCallback(async (work) => {
    if (busy.current) return false;
    busy.current = true;
    clearTimeout(timer.current);
    setJob({ phase: "busy", progress: null });
    let ok;
    try {
      ok = (await work((done, total) => { if (total > 0) setJob({ phase: "busy", progress: Math.min(1, Math.max(0, done / total)) }); })) !== false;
    } catch { ok = false; }
    busy.current = false;
    setJob({ phase: ok ? "done" : "idle", progress: null });
    if (ok) timer.current = setTimeout(() => setJob({ phase: "idle", progress: null }), doneMs);
    return ok;
  }, [doneMs]);
  return [job, run];
}

/** A button that turns into its own progress bar, then says it is done, without changing size.
 * It stays focusable while it works (a disabled button drops the keyboard's place) and simply ignores presses. */
export function ProgressButton({ phase = "idle", progress = null, busyText = "Working…", doneText = "Done", className = "primary", disabled = false, onClick, children, ...rest }) {
  const busy = phase === "busy";
  const done = phase === "done";
  const pct = progress == null ? null : Math.round(progress * 100);
  return (
    <span className="mo-job">
      <button type="button" {...rest} className={`mo-progress ${className}`} data-phase={phase} disabled={disabled && !busy && !done} aria-busy={busy || undefined}
        aria-disabled={busy || undefined} onClick={(e) => { if (phase === "idle") onClick?.(e); }}>
        {busy && <span className={`mo-bar${pct == null ? " moving" : ""}`} style={pct == null ? undefined : { transform: `scaleX(${progress})` }} aria-hidden="true" />}
        <span className="mo-stack">
          <span className={phase === "idle" ? "" : "off"} aria-hidden={phase !== "idle"}>{children}</span>
          <span className={busy ? "" : "off"} aria-hidden={!busy}>{busyText}{pct != null && <b className="num">{pct}%</b>}</span>
          <span className={done ? "" : "off"} aria-hidden={!done}><Tick />{doneText}</span>
        </span>
      </button>
      {busy && <span className="sr-only" role="progressbar" aria-label={busyText} {...(pct == null ? {} : { "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 })} />}
      <span className="sr-only" role="status">{busy ? busyText : done ? doneText : ""}</span>
    </span>
  );
}
const Tick = () => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>;
