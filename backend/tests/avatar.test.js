import { beforeEach, describe, expect, it } from "vitest";
import { freshDb, member, owner } from "./helpers.js";
import { AVATARS } from "../src/models/avatars.js";

beforeEach(freshDb);

// A real 1x1 PNG.
const PNG_1PX = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("choosing an icon for yourself", () => {
  it("offers a short, playful list and starts with none chosen", async () => {
    const b = await owner();
    expect(AVATARS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(AVATARS).size).toBe(AVATARS.length);
    expect((await b.get("/api/me")).body.avatar).toBeNull();
    expect((await b.get("/api/avatars")).body).toEqual(AVATARS);
  });

  it("is saved, and shows next to the person's name for everyone", async () => {
    const b = await owner();
    const r = await b.patch("/api/me/profile").send({ avatar: AVATARS[3] });
    expect(r.status).toBe(200);
    expect(r.body.avatar).toBe(AVATARS[3]);
    expect((await b.get("/api/me")).body.avatar).toBe(AVATARS[3]);
    const m = await member(b);
    expect((await m.get("/api/team")).body.find((u) => u.id === b.user.id).avatar).toBe(AVATARS[3]);
  });

  it("can be taken off again, going back to the initials", async () => {
    const b = await owner();
    await b.patch("/api/me/profile").send({ avatar: AVATARS[0] });
    expect((await b.patch("/api/me/profile").send({ avatar: null })).body.avatar).toBeNull();
  });

  it("accepts only an icon from the list, never free text", async () => {
    const b = await owner();
    for (const bad of ["<script>alert(1)</script>", "x", "🦜🦜", 5, "", "../../etc/passwd"]) {
      const r = await b.patch("/api/me/profile").send({ avatar: bad });
      expect(r.status, JSON.stringify(bad)).toBe(400);
    }
  });

  it("takes any one emoji of the person's own, and still refuses words, two emoji, or emoji mixed with text", async () => {
    const b = await owner();
    for (const mine of ["🐘", "👩🏽‍💻", "🇮🇳", "❤️"]) {
      const r = await b.patch("/api/me/profile").send({ avatar: mine });
      expect(r.status, mine).toBe(200);
      expect(r.body.avatar).toBe(mine);
    }
    for (const bad of ["🐘 hi", "a🐘", "🐘🐘", "1", "#", "©", "\u202e🐘", "🐘\u200b", "🐘".repeat(20)]) {
      expect((await b.patch("/api/me/profile").send({ avatar: bad })).status, JSON.stringify(bad)).toBe(400);
    }
  });

  it("takes a small picture of the person's own (PNG, JPEG or WebP), checked by its bytes, and shows it to the team", async () => {
    const b = await owner();
    const png = `data:image/png;base64,${PNG_1PX}`;
    const r = await b.patch("/api/me/profile").send({ avatar: png });
    expect(r.status).toBe(200);
    expect((await b.get("/api/me")).body.avatar).toBe(png);
    const m = await member(b);
    expect((await m.get("/api/team")).body.find((u) => u.id === b.user.id).avatar).toBe(png);
  });

  it("refuses a picture that is not what it says, an SVG, another kind, or one that is too big", async () => {
    const b = await owner();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>').toString("base64");
    const big = Buffer.concat([Buffer.from(PNG_1PX, "base64"), Buffer.alloc(20 * 1024)]).toString("base64");
    for (const bad of [
      `data:image/svg+xml;base64,${svg}`,
      `data:image/png;base64,${svg}`, // says PNG, is SVG
      `data:image/jpeg;base64,${PNG_1PX}`, // says JPEG, is PNG
      `data:image/gif;base64,R0lGODlhAQABAAAAACw=`,
      `data:text/html;base64,${Buffer.from("<b>x</b>").toString("base64")}`,
      `data:image/png;base64,${big}`,
      `data:image/png;base64,${PNG_1PX}"><script>`,
      "data:image/png;base64,",
      `https://example.com/me.png`,
      `javascript:alert(1)`,
    ]) {
      expect((await b.patch("/api/me/profile").send({ avatar: bad })).status, bad.slice(0, 40)).toBe(400);
    }
  });

  it("is each person's own: a viewer can choose theirs, and it changes no one else's", async () => {
    const b = await owner();
    const m = await member(b);
    expect((await m.patch("/api/me/profile").send({ avatar: AVATARS[5] })).status).toBe(200);
    expect((await b.get("/api/me")).body.avatar).toBeNull();
  });
});
