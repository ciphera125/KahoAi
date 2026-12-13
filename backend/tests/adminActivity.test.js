// What every person on the platform has done, for Kaho staff. An admin can see who signed up,
// who signed in, and every action since, across every organization, exactly as it was recorded.
import { beforeEach, describe, expect, it } from "vitest";
import { freshDb, internal, owner } from "./helpers.js";
import { adminBrowser, CODE, signedInAdmin } from "./adminHelpers.js";
import { config } from "../src/config/env.js";

beforeEach(async () => { config.ADMIN_SIGNUP_CODE = CODE; await freshDb(); });

const feed = (a, q = "") => a.get(`/activity${q}`);

describe("what people do, for an admin", () => {
  it("lists everyone with an account, with when they joined and when they last signed in", async () => {
    const b = await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    const a = await signedInAdmin();
    const { body, status } = await a.get("/activity/people");
    expect(status).toBe(200);
    const them = body.people.find((p) => p.email === "riya@acme.in");
    expect(them).toMatchObject({ name: "Riya", org_name: "Acme", role: "admin", disabled: false });
    expect(them.org_id).toBe(b.user.org_id);
    expect(them.created_at).toBeTruthy();
    expect(them.last_login_at).toBeTruthy();
    expect(typeof them.actions).toBe("number");
  });

  it("records signing up and signing in, so both show in what they did", async () => {
    const b = await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    const again = (await import("./helpers.js")).browser();
    expect((await again.post("/api/auth/login").send({ email: "riya@acme.in", password: "correct horse" })).status).toBe(200);
    const a = await signedInAdmin();
    const mine = (await feed(a, `?user_id=${b.user.id}`)).body.entries.map((e) => e.detail);
    expect(mine.some((t) => /signed up/i.test(t))).toBe(true);
    expect(mine.some((t) => /signed in/i.test(t))).toBe(true);
  });

  it("shows what they changed, with the person and the organization named", async () => {
    const b = await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    await b.post("/api/contacts").send({ name: "Aditya Nair", number: "+919343602016" });
    const a = await signedInAdmin();
    const entry = (await feed(a)).body.entries.find((e) => e.action === "contact");
    expect(entry).toMatchObject({ user_name: "Riya", user_email: "riya@acme.in", org_name: "Acme", role: "admin" });
    expect(entry.user_id).toBe(b.user.id);
    expect(entry.at).toBeTruthy();
  });

  it("hides nothing: the record is shown exactly as it was written", async () => {
    const b = await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    await b.post("/api/contacts").send({ name: "Aditya 123456789012", number: "+919343602016" });
    const a = await signedInAdmin();
    const entry = (await feed(a)).body.entries.find((e) => e.action === "contact");
    expect(entry.detail).toContain("123456789012");
  });

  it("can be narrowed to one person, one organization, or a search", async () => {
    const one = await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    const two = await owner({ email: "sam@globex.in", organization: "Globex", name: "Sam" });
    await one.post("/api/contacts").send({ name: "Aditya", number: "+919343602016" });
    await two.post("/api/contacts").send({ name: "Meera", number: "+919343602017" });
    const a = await signedInAdmin();
    const forOne = (await feed(a, `?user_id=${one.user.id}`)).body.entries;
    expect(forOne.every((e) => e.user_id === one.user.id)).toBe(true);
    const forOrg = (await feed(a, `?org_id=${two.user.org_id}`)).body.entries;
    expect(forOrg.every((e) => e.org_id === two.user.org_id)).toBe(true);
    const found = (await feed(a, "?q=Meera")).body.entries;
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((e) => /Meera/i.test(e.detail))).toBe(true);
  });

  it("comes in pages, newest first", async () => {
    const b = await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    for (let i = 0; i < 4; i += 1) await b.post("/api/contacts").send({ name: `Person ${i}`, number: `+91934360200${i}` });
    const a = await signedInAdmin();
    const { body } = await feed(a, "?per_page=10&page=1");
    expect(body.total).toBeGreaterThan(4);
    expect(body.entries.length).toBeLessThanOrEqual(10);
    const times = body.entries.map((e) => Date.parse(e.at));
    expect([...times].sort((x, y) => y - x)).toEqual(times);
  });

  it("is for Kaho staff only", async () => {
    await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    expect((await adminBrowser().get("/activity")).status).toBe(401);
    expect((await adminBrowser().get("/activity/people")).status).toBe(401);
  });
});

describe("errors, for an admin", () => {
  it("shows every organization's errors in one place, newest first", async () => {
    const b = await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    await internal("post", "/internal/v1/errors").send({ org_id: b.user.org_id, level: "error",
      source: "tts", message: "Koyal refused the reply (HTTP 429)", call_id: "call-0001" });
    const a = await signedInAdmin();
    const { body, status } = await a.get("/activity/errors");
    expect(status).toBe(200);
    expect(body.entries[0]).toMatchObject({ level: "error", source: "tts", org_name: "Acme",
      message: "Koyal refused the reply (HTTP 429)", call_id: "call-0001" });
    expect(body.entries[0].org_id).toBe(b.user.org_id);
    expect(body.entries[0].at).toBeTruthy();
  });

  it("can be narrowed to one organization or searched", async () => {
    const one = await owner({ email: "riya@acme.in", organization: "Acme", name: "Riya" });
    const two = await owner({ email: "sam@globex.in", organization: "Globex", name: "Sam" });
    await internal("post", "/internal/v1/errors").send({ org_id: one.user.org_id, level: "error", source: "tts", message: "voice failed" });
    await internal("post", "/internal/v1/errors").send({ org_id: two.user.org_id, level: "warn", source: "stt", message: "transcript was empty" });
    const a = await signedInAdmin();
    const mine = (await a.get(`/activity/errors?org_id=${two.user.org_id}`)).body.entries;
    expect(mine.every((e) => e.org_id === two.user.org_id)).toBe(true);
    const found = (await a.get("/activity/errors?q=empty")).body.entries;
    expect(found).toHaveLength(1);
    expect(found[0].message).toContain("empty");
  });

  it("is for Kaho staff only", async () => {
    expect((await adminBrowser().get("/activity/errors")).status).toBe(401);
  });
});
