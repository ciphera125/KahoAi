import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { motion } from "motion/react";
import { POP } from "./motion.js";

const isMac = () => /mac|iphone|ipad/i.test(navigator.userAgentData?.platform ?? navigator.platform ?? "");
const Glass = () => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z" /><path d="M21 21l-4.3-4.3" /></svg>;
const Cross = () => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>;

/** A search icon that opens into a box. Cmd+K or Ctrl+K opens it from anywhere on the page; Esc clears it, then folds
 * it away; leaving it empty folds it away too. Its full width is kept for it, so nothing beside it moves.
 * `onChange` gets the text. One to a page: the shortcut belongs to whichever is on screen. */
export function SearchExpand({ value, onChange, label, placeholder = "Search", maxLength = 100, width = 280 }) {
  const [wanted, setWanted] = useState(false);
  const open = wanted || value !== "";
  const input = useRef(null);
  const icon = useRef(null);
  // In the same tick as the press: a phone only shows its keyboard for a focus made during the tap itself.
  const show = useCallback(() => { flushSync(() => setWanted(true)); input.current?.focus(); input.current?.select(); }, []);
  const hide = () => { flushSync(() => setWanted(false)); icon.current?.focus(); };

  useEffect(() => {
    const key = (e) => {
      if (e.key?.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      if (document.querySelector('[role="dialog"]')) return; // a pop-up is in front of it
      e.preventDefault();
      show();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [show]);

  const keys = isMac() ? "⌘K" : "Ctrl K";
  return (
    <div className="mo-search" style={{ "--w": `${width}px` }}>
      {!open ? (
        <button ref={icon} type="button" className="mo-search-open" aria-label={label} aria-keyshortcuts="Meta+K Control+K" title={`${label} (${keys})`} onClick={show}>
          <Glass /><kbd aria-hidden="true">{keys}</kbd>
        </button>
      ) : (
        <div className="mo-search-box">
          <motion.span className="mo-search-bg" initial={{ scaleX: 0.3, opacity: 0.4 }} animate={{ scaleX: 1, opacity: 1 }} transition={POP} aria-hidden="true" />
          <motion.div className="mo-search-in" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={POP}>
            <Glass />
            <input ref={input} type="search" value={value} maxLength={maxLength} placeholder={placeholder} aria-label={label} onChange={(e) => onChange(e.target.value)}
              onBlur={() => setWanted(false)}
              onKeyDown={(e) => { if (e.key !== "Escape") return; e.preventDefault(); e.stopPropagation(); if (value) onChange(""); else hide(); }} />
            {value && <button type="button" className="icon-btn" aria-label="Clear search" onMouseDown={(e) => e.preventDefault()} onClick={() => { setWanted(true); onChange(""); input.current?.focus(); }}><Cross /></button>}
          </motion.div>
        </div>
      )}
    </div>
  );
}
