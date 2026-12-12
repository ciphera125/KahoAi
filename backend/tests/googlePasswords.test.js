// Passwords around Google sign-in: a Google account can set its first password, and a password nobody proved
// they owned the e-mail for stops working when Google proves someone else's (or the same person's) ownership.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { browser, db, freshDb, owner } from "./helpers.js";
import { config } from "../src/config/env.js";

beforeEach(freshDb);
afterEach(() => vi.restoreAllMocks());

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");

async function google(b) {
  const to = new URL((await b.get("/api/auth/google/start")).headers.location);
  const claims = { iss: "https://accounts.google.com", aud: config.GOOGLE_CLIENT_ID, sub: "1098765", email: "meera@gmail.com",
    email_verified: true, name: "Meera Iyer", nonce: to.searchParams.get("nonce"), exp: Math.floor(Date.now() / 1000) + 3600 };
  const real = globalThis.fetch;
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => (String(url).startsWith("https://oauth2.googleapis.com/")
    ? new Response(JSON.stringify({ id_token: `${b64({ alg: "RS256" })}.${b64(claims)}.sig` }), { status: 200 })
    : real(url, init)));
  const r = await b.get(`/api/auth/google/callback?code=abc&state=${to.searchParams.get("state")}`);
  spy.mockRestore();
  return r;
}
const login = (password) => browser().post("/api/auth/login").send({ email: "meera@gmail.com", password });

describe("passwords and Google sign-in", () => {
  it("lets an account made with Google set its first password, then asks for it", async () => {
    const b = browser();
    await google(b);
    expect((await b.get("/api/me")).body.has_password).toBe(false);
    const set = await b.post("/api/auth/password").send({ new: "first password" });
    expect(set.status).toBe(200);
    expect(set.body.has_password).toBe(true);
    expect((await login("first password")).status).toBe(200);
    expect((await b.post("/api/auth/password").send({ new: "second password" })).status).toBe(401);
    expect((await b.post("/api/auth/password").send({ current: "first password", new: "second password" })).status).toBe(200);
  });

  it("still asks a password account for its current password", async () => {
    const o = await owner({ email: "meera@gmail.com" });
    const b = browser();
    await b.post("/api/auth/login").send({ email: "meera@gmail.com", password: "correct horse" });
    expect((await b.get("/api/me")).body.has_password).toBe(true);
    expect((await b.post("/api/auth/password").send({ new: "another password" })).status).toBe(401);
    expect(o.user.org_id).toBeTruthy();
  });

  it("ends an earlier, unproven password when Google links the account", async () => {
    await owner({ email: "meera@gmail.com" }); // could have been anyone: sign-up does not verify the address
    const squatter = browser();
    await squatter.post("/api/auth/login").send({ email: "meera@gmail.com", password: "correct horse" });
    const real = browser();
    await google(real);
    expect((await login("correct horse")).status).toBe(401);
    expect((await squatter.get("/api/me")).status).toBe(401);
    expect((await db.query("SELECT count(*)::int AS n FROM devices d JOIN users u ON u.id = d.user_id WHERE u.email = 'meera@gmail.com'")).rows[0].n).toBe(1);
    expect((await real.get("/api/me")).body.has_password).toBe(false);
  });
});
