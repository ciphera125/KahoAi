// A browser page for component tests: import this first, before React or a component.
// `media` answers matchMedia, so a test can say "this person asked for less motion" or "this is a touch screen".
import { after, afterEach } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
const { window } = dom;

const state = { reduced: false, fine: true };
const lists = new Set();
const answer = (query) => (query.includes("reduced-motion") ? state.reduced : query.includes("pointer: fine") ? state.fine : false);
window.matchMedia = (query) => {
  const heard = new Set();
  const list = {
    media: query, get matches() { return answer(query); },
    addEventListener: (_, fn) => heard.add(fn), removeEventListener: (_, fn) => heard.delete(fn),
    addListener: (fn) => heard.add(fn), removeListener: (fn) => heard.delete(fn),
    tell: () => heard.forEach((fn) => fn({ matches: answer(query), media: query })),
  };
  lists.add(list);
  return list;
};
const set = (patch) => { Object.assign(state, patch); lists.forEach((l) => l.tell()); };
export const media = { reduced: (v) => set({ reduced: v }), fine: (v) => set({ fine: v }) };

for (const key of ["window", "document", "navigator", "HTMLElement", "HTMLInputElement", "SVGElement", "Element", "Node", "Event", "MouseEvent",
  "KeyboardEvent", "PointerEvent", "FocusEvent", "MutationObserver", "CustomEvent", "NodeFilter", "DocumentFragment", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia"]) {
  const value = key === "window" ? window : window[key];
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: typeof value === "function" && /^[a-z]/.test(key) ? value.bind(window) : value });
}

const rtl = await import("@testing-library/react");
export const { render, screen, fireEvent, act, cleanup, waitFor, within } = rtl;
afterEach(() => { cleanup(); set({ reduced: false, fine: true }); });
after(() => window.close()); // its frame timer would otherwise keep the test process alive for ever
