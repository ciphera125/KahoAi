// The icons a person can pick for themselves: one from this short list, any single emoji of their own, or a
// small picture of their own. What is saved is checked here, so it is never words, markup or a link: an emoji is
// exactly one emoji, and a picture is a PNG, JPEG or WebP whose bytes say so (an SVG can carry script; refused).
export const AVATARS = ["🦜", "🦊", "🐼", "🐯", "🦉", "🐬", "🦋", "🐙", "🦄", "🐢", "🌻", "🌈", "🚀", "🎧", "⭐", "🍀"];

/** The largest picture kept, in bytes. The Studio shrinks a picture to a small square before sending it. */
export const PICTURE_MAX_BYTES = 16 * 1024;

// Every code point an emoji may be made of: pictographs, skin tones, the joiner, the emoji selector, flag letters
// and the tag letters of subdivision flags. Anything else (a letter, a digit, a space, an invisible mark) refuses it.
const EMOJI_PART = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|‍|️|\p{Regional_Indicator}|[\u{e0020}-\u{e007f}])$/u;
const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

export function isOneEmoji(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 32) return false;
  if ([...segmenter.segment(value)].length !== 1) return false;
  const parts = [...value];
  if (!parts.every((c) => EMOJI_PART.test(c))) return false;
  // Drawn as an emoji, not as a text symbol such as ©: an emoji-styled character, the emoji selector, or a flag.
  return parts.some((c) => /\p{Emoji_Presentation}/u.test(c)) || value.includes("️") || parts.every((c) => /\p{Regional_Indicator}/u.test(c));
}

const SIGNATURES = {
  png: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  jpeg: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  webp: (b) => b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
};

export function isPicture(value) {
  if (typeof value !== "string" || value.length > 4 * Math.ceil(PICTURE_MAX_BYTES / 3) + 40) return false;
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!m) return false;
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length === 0 || bytes.length > PICTURE_MAX_BYTES || bytes.toString("base64") !== m[2]) return false;
  return SIGNATURES[m[1]](bytes);
}

/** Whether a value may be saved as someone's icon. null means their initials. */
export function validAvatar(value) {
  return value === null || AVATARS.includes(value) || isOneEmoji(value) || isPicture(value);
}
