// The admin sets passwords (a person's or another admin's), and sees numbers in full.
import { beforeEach, describe, expect, it } from "vitest";
import { config } from "../src/config/env.js";
import { browser, db, freshDb, internal, owner } from "./helpers.js";
import { adminBrowser, AADITYA, AYUSHI, CODE, signedInAdmin } from "./adminHelpers.js";

beforeEach(async () => { config.ADMIN_SIGNUP_CODE = CODE; await freshDb(); });
const login = (email, password) => browser().post("/api/auth/login").send({ email, password });

describe("setting a person's password", () => {
  it("uses the password the admin typed, everywhere, and ends the old one and its sessions", async () => {
    const b = await owner();
    const a = await signedInAdmin();
    const r = await a.post(`/users/${b.user.id}/reset-password`).send({ password: "brand new words" });
    expect(r.status).toBe(200);
    expect(r.body.temporary_password).toBeUndefined();
    expect((await b.get("/api/me")).status).toBe(401);
    expect((await login("asha@acme.in", "correct horse")).status).toBe(401);
    expect((await login("asha@acme.in", "brand new words")).status).toBe(200);
  });

  it("makes one up when none is typed, and refuses a weak one", async () => {
    const b = await owner();
    const a = await signedInAdmin();
    expect((await a.post(`/users/${b.user.id}/reset-password`).send({ password: "short" })).status).toBe(400);
    const made = (await a.post(`/users/${b.user.id}/reset-password`).send({})).body.temporary_password;
    expect((await login("asha@acme.in", made)).status).toBe(200);
  });

  it("is never written to the record", async () => {
    const b = await owner();
    const a = await signedInAdmin();
    await a.post(`/users/${b.user.id}/reset-password`).send({ password: "brand new words" });
    const rows = (await db.query("SELECT detail FROM admin_audit")).rows;
    expect(JSON.stringify(rows)).not.toContain("brand new words");
  });
});

describe("setting an admin's password", () => {
  const signIn = (email, password) => adminBrowser().post("/auth/login").send({ email, password });

  it("changes it for that admin, who is signed out and signs in with the new one", async () => {
    const a = await signedInAdmin(AADITYA, "Aditya");
    const other = await signedInAdmin(AYUSHI, "Aayushi");
    const r = await a.post(`/admins/${other.admin.id}/password`).send({ password: "a fresh admin phrase" });
    expect(r.status).toBe(200);
    expect((await other.get("/me")).status).toBe(401);
    expect((await signIn(AYUSHI, "a fresh admin phrase")).status).toBe(200);
  });

  it("takes 8 characters or more, and is for admins only", async () => {
    const a = await signedInAdmin();
    expect((await a.post(`/admins/${a.admin.id}/password`).send({ password: "seven77" })).status).toBe(400);
    expect((await a.post(`/admins/${(await signedInAdmin(AYUSHI, "Aayushi")).admin.id}/password`).send({ password: "eight888" })).status).toBe(200);
    expect((await adminBrowser().post(`/admins/${a.admin.id}/password`).send({ password: "a fresh admin phrase" })).status).toBe(401);
    const b = await owner();
    expect((await b.post(`/api/admin/admins/${a.admin.id}/password`).send({ password: "a fresh admin phrase" })).status).toBeGreaterThanOrEqual(401);
  });
});

describe("an organization's calls, for an admin", () => {
  it("shows the number in full", async () => {
    const b = await owner();
    await internal("put", "/internal/v1/calls/call-0001").send({ status: "answered", number: "+919343602016", direction: "outbound", at: new Date().toISOString() });
    await db.query("UPDATE calls SET org_id = $1, peer = '+919343602016'", [b.user.org_id]);
    const a = await signedInAdmin();
    expect((await a.get(`/orgs/${b.user.org_id}/calls`)).body.calls[0].peer).toBe("+919343602016");
  });
});
