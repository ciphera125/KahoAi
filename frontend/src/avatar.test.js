import assert from "node:assert/strict";
import { test } from "node:test";
import { avatarKind, isOneEmoji, pictureBytes, PICTURE_MAX_BYTES } from "./avatar.js";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

test("a picture is drawn as an image only when it is a PNG, JPEG or WebP data image; anything else is text or nothing", () => {
  assert.equal(avatarKind(PNG), "picture");
  assert.equal(avatarKind("data:image/webp;base64,UklGRg=="), "picture");
  assert.equal(avatarKind("🐼"), "icon");
  assert.equal(avatarKind(null), null);
  assert.equal(avatarKind(""), null);
  for (const notPicture of ["data:image/svg+xml;base64,PHN2Zz4=", "javascript:alert(1)", "https://example.com/a.png", 'data:image/png;base64,AA" onerror="x']) {
    assert.notEqual(avatarKind(notPicture), "picture", notPicture);
  }
});

test("one emoji of your own: the same rule as the server", () => {
  for (const ok of ["🐘", "👩🏽‍💻", "🇮🇳", "❤️"]) assert.equal(isOneEmoji(ok), true, ok);
  for (const bad of ["", "hi", "🐘 hi", "a🐘", "🐘🐘", "1", "#", "©", "‮🐘", "🐘​"]) assert.equal(isOneEmoji(bad), false, JSON.stringify(bad));
});

test("a picture's size is counted from its data, and must be under the server's limit", () => {
  assert.equal(pictureBytes(PNG), 70);
  assert.equal(pictureBytes("data:image/png;base64,QUJD"), 3);
  assert.equal(pictureBytes("data:image/png;base64,QUI="), 2);
  assert.equal(PICTURE_MAX_BYTES, 16 * 1024);
});
