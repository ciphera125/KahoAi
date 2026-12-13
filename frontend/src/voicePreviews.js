// The Studio's voice previews. The three clips are fetched when the app loads, so Preview
// plays at once and nothing is synthesised (or billed) while someone is choosing.
// They are 8kHz, the same as a phone line, so what is heard here is what a caller hears.
export const PREVIEW_VOICES = ["meera", "ritika", "aman"];

const clips = new Map();

if (typeof Audio !== "undefined") {
  for (const name of PREVIEW_VOICES) {
    const clip = new Audio(`/voices/${name}.wav`);
    clip.preload = "auto";
    clip.load();
    clips.set(name, clip);
  }
}

/** Stop whatever is playing. Safe to call when nothing is. */
export function stopPreview() {
  for (const clip of clips.values()) {
    clip.pause();
    clip.currentTime = 0;
  }
}

/** Play one voice from the start, stopping any other. `onEnded` runs when it finishes. */
export function playPreview(name, onEnded) {
  stopPreview();
  const clip = clips.get(name);
  if (!clip) return false;
  clip.onended = onEnded ?? null;
  const started = clip.play();
  if (started && typeof started.catch === "function") started.catch(() => onEnded?.());
  return true;
}
