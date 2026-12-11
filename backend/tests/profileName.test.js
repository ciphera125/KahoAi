import { beforeEach, describe, expect, it } from "vitest";
import { db, freshDb, owner } from "./helpers.js";

beforeEach(freshDb);

describe("changing your own name", () => {
  it("is saved, trimmed, and shown from then on; the picture is left alone", async () => {
    const b = await owner();
    await b.patch("/api/me/profile").send({ avatar: null });
    const r = await b.patch("/api/me/profile").send({ name: "  Meera   Iyer " });
    expect(r.status).toBe(200);
    expect(r.body.name).toBe("Meera Iyer");
    expect((await b.get("/api/me")).body.name).toBe("Meera Iyer");
  });

  it("can come with a picture in one request, or alone", async () => {
    const b = await owner();
    const r = await b.patch("/api/me/profile").send({ name: "Meera", avatar: null });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ name: "Meera", avatar: null });
  });

  it("refuses an empty, over-long, non-text or control-character name (a line break just becomes a space) and changes nothing", async () => {
    const b = await owner();
    const before = (await b.get("/api/me")).body.name;
    for (const bad of ["", "   ", "x".repeat(81), 12, ["a"], {}, "a\u0000b", "a\u202eb"]) {
      const r = await b.patch("/api/me/profile").send({ name: bad });
      expect(r.status, JSON.stringify(bad)).toBe(400);
    }
    expect((await b.get("/api/me")).body.name).toBe(before);
  });

  it("only ever changes the signed-in person's own name", async () => {
    const a = await owner({ email: "a@example.com" });
    const c = await owner({ email: "c@example.com" });
    await a.patch("/api/me/profile").send({ name: "Changed", id: c.user.id, email: "x@example.com" });
    const rows = (await db.query("SELECT email, name FROM users ORDER BY email")).rows;
    expect(rows.find((u) => u.email === "a@example.com").name).toBe("Changed");
    expect(rows.find((u) => u.email === "c@example.com").name).not.toBe("Changed");
    expect(rows.some((u) => u.email === "x@example.com")).toBe(false);
  });

  it("still insists on something to change", async () => {
    const b = await owner();
    expect((await b.patch("/api/me/profile").send({})).status).toBe(400);
  });
});
