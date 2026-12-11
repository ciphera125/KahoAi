// A person's icon: one from the offered list, one emoji of their own, or a small picture of their own. The server
// (backend/src/models/avatars.js) decides what is saved; these are the same rules, for an answer before sending.

/** The largest picture the server keeps, in bytes. */
export const PICTURE_MAX_BYTES = 16 * 1024;
const PICTURE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** How to draw a saved icon: "picture" (an <img>), "icon" (the emoji as text) or null (the initials). */
export function avatarKind(value) {
  if (typeof value !== "string" || value === "") return null;
  if (value.startsWith("data:")) return PICTURE.test(value) ? "picture" : null;
  return "icon";
}

const EMOJI_PART = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|‍|️|\p{Regional_Indicator}|[\u{e0020}-\u{e007f}])$/u;

export function isOneEmoji(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 32) return false;
  if ([...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(value)].length !== 1) return false;
  const parts = [...value];
  if (!parts.every((c) => EMOJI_PART.test(c))) return false;
  return parts.some((c) => /\p{Emoji_Presentation}/u.test(c)) || value.includes("️") || parts.every((c) => /\p{Regional_Indicator}/u.test(c));
}

/** The bytes a data URL holds, from its base64 length. */
export function pictureBytes(dataUrl) {
  const b64 = String(dataUrl).split(",")[1] ?? "";
  return Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
}

/** A chosen file made into a small square picture the server accepts: cropped to the middle, 128 pixels, WebP
 * (JPEG where WebP cannot be made), at the best quality under the limit. Browser only. */
export async function shrinkPicture(file) {
  if (!/^image\/(png|jpeg|webp|gif|heic|heif|avif)$/.test(file.type)) throw new Error("Choose a PNG, JPEG or WebP picture.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That picture is too large. Choose one under 15 MB.");
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("That file could not be read as a picture."); });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 128;
  canvas.getContext("2d").drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 128, 128);
  bitmap.close?.();
  for (const type of ["image/webp", "image/jpeg"]) {
    for (const quality of [0.9, 0.8, 0.7, 0.55, 0.4]) {
      const url = canvas.toDataURL(type, quality);
      if (url.startsWith(`data:${type};`) && pictureBytes(url) <= PICTURE_MAX_BYTES) return url;
    }
  }
  throw new Error("That picture could not be made small enough. Try another one.");
}
