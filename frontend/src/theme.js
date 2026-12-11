// Light or dark. Dark is the Studio's default; a person's own choice is remembered on this browser.
// public/theme-init.js applies the same rule before the first paint (tested to agree with this).
export const THEME_KEY = "kaho.theme";

/** The theme this browser should show: "light" only if it was chosen, otherwise "dark". */
export function readTheme(storage) {
  try { return storage?.getItem(THEME_KEY) === "light" ? "light" : "dark"; } catch { return "dark"; }
}

/** Switch from `current` to the other theme: set it on the page, remember it, return it. */
export function toggleTheme(current, root, storage) {
  const next = current === "light" ? "dark" : "light";
  root.dataset.theme = next;
  try { storage?.setItem(THEME_KEY, next); } catch { /* private window or full storage: it still switches */ }
  return next;
}
