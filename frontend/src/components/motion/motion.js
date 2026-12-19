// The Studio's motion in one place: how fast things move, and who has asked for less of it.
// Every effect in this folder uses these, so they feel like one system. Only transform and opacity are animated.
import { useSyncExternalStore } from "react";

export const SPRING = { type: "spring", stiffness: 520, damping: 40 };   // markers that glide (the sidebar's pill uses the same)
export const KNOB = { stiffness: 600, damping: 32 };                     // a switch's knob: a small overshoot, then still
export const MAGNET = { stiffness: 320, damping: 22 };                   // a button returning to its place
export const POP = { duration: 0.16, ease: [0.2, 0, 0, 1] };             // menus opening
export const FADE = { duration: 0.2, ease: "easeOut" };                  // skeleton to content

const REDUCED = "(prefers-reduced-motion: reduce)";
const FINE = "(hover: hover) and (pointer: fine)";

const ask = (query) => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false);
export const prefersReduced = () => ask(REDUCED);

function useMedia(query) {
  return useSyncExternalStore(
    (changed) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", changed);
      return () => list.removeEventListener("change", changed);
    },
    () => ask(query), () => false);
}
/** The person asked their computer for less motion: every effect becomes an instant change. */
export const useReduced = () => useMedia(REDUCED);
/** A real mouse or trackpad, not a finger. */
export const useFinePointer = () => useMedia(FINE);
