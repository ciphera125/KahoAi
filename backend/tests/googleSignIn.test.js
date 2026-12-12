// "Continue with Google": sign up and sign in with a Google account (owner, 2026-12-11: open to anyone).
// Google itself is never called: its token endpoint is replaced by a stub that answers like Google does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { browser, db, freshDb, owner } from "./helpers.js";
import { config } from "../src/config/env.js";
import { maskUrl } from "../src/services/googleAuth.js";

beforeEach(freshDb);
afterEach(() => vi.restoreAllMocks());

const STUDIO = "http://localhost:5173";
const CALLBACK = `${STUDIO}/api/auth/google/callback`;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const idToken = (claims) => `${b64({ alg: "RS256", typ: "JWT" })}.${b64(claims)}.c2lnbmF0dXJl`;

/** Google's token endpoint, answering with an ID token carrying these claims (or failing as told). */
function googleAnswers(claims, { status = 200, fail = null } = {}) {
  const real = globalThis.fetch;
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    if (!String(url).startsWith("https://oauth2.googleapis.com/")) return real(url, init);
    if (fail) throw fail;
    return new Response(JSON.stringify(status === 200 ? { id_token: idToken(claims), access_token: "ya29.x" } : { error: "invalid_grant" }),
      { status, headers: { "content-type": "application/json" } });
  });
}

/** Press the button: the browser is sent to Google. Returns what the Studio asked Google for. */
async function start(b, query = "") {
  const r = await b.get(`/api/auth/google/start${query}`);
  expect(r.status).toBe(302);
  const to = new URL(r.headers.location);
  return { r, to, state: to.searchParams.get("state"), nonce: to.searchParams.get("nonce") };
}

const person = (nonce, extra = {}) => ({
  iss: "https://accounts.google.com", aud: config.GOOGLE_CLIENT_ID, sub: "109876543210987654321",
  email: "meera@gmail.com", email_verified: true, name: "Meera Iyer", nonce,
  iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, ...extra,
});

/** The whole round trip: start, Google says yes for `claims(nonce)`, back to the callback. */
async function googleSignIn(b, { query = "", claims = (n) => person(n), opts } = {}) {
  const { state, nonce } = await start(b, query);
  const spy = googleAnswers(claims(nonce), opts);
  const r = await b.get(`/api/auth/google/callback?code=4%2F0AQabc&state=${state}`);
  return { r, spy, state };
}

const errorOf = (r) => new URL(r.headers.location).searchParams.get("google_error");

describe("Continue with Google", () => {
  it("sends the browser to Google asking only for name and e-mail, with a state and nonce kept in a short Lax cookie", async () => {
    const { r, to, state, nonce } = await start(browser());
    expect(`${to.origin}${to.pathname}`).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(to.searchParams.get("client_id")).toBe(config.GOOGLE_CLIENT_ID);
    expect(to.searchParams.get("redirect_uri")).toBe(CALLBACK);
    expect(to.searchParams.get("response_type")).toBe("code");
    expect(to.searchParams.get("scope")).toBe("openid email profile");
    expect(state).toMatch(/^[A-Za-z0-9_-]{32,}$/);
    expect(nonce).toMatch(/^[A-Za-z0-9_-]{32,}$/);
    expect(nonce).not.toBe(state);
    const cookie = r.headers["set-cookie"].find((c) => c.startsWith("kaho_google="));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i); // Google's redirect back is a cross-site navigation: Strict would not be sent
    expect(cookie).toMatch(/Path=\/api\/auth\/google/);
    expect(Number(cookie.match(/Max-Age=(\d+)/)[1])).toBeLessThanOrEqual(600);
    expect(cookie).not.toContain(state); // the browser holds a sealed value, not the state in the clear
  });

  it("signs a new person up: their own organization, as its admin, and they land in the Studio", async () => {
    const b = browser();
    const { r } = await googleSignIn(b, { query: "?organization=Bright%20Loans" });
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe(`${STUDIO}/`);
    const session = r.headers["set-cookie"].find((c) => c.startsWith("kaho_session="));
    expect(session).toMatch(/SameSite=Strict/i);
    const me = await b.get("/api/me");
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ name: "Meera Iyer", email: "meera@gmail.com", role: "admin", org_name: "Bright Loans" });
  });

  it("names the organization after the person when none was typed", async () => {
    const b = browser();
    await googleSignIn(b);
    expect((await b.get("/api/me")).body.org_name).toBe("Meera Iyer's team");
  });

  it("signs the same Google account straight back in, with no second organization", async () => {
    await googleSignIn(browser(), { query: "?organization=Bright" });
    const again = browser();
    const { r } = await googleSignIn(again, { query: "?organization=Something%20else" });
    expect(r.headers.location).toBe(`${STUDIO}/`);
    expect((await again.get("/api/me")).body.org_name).toBe("Bright");
    expect((await db.query("SELECT count(*)::int AS n FROM organizations")).rows[0].n).toBe(1);
    expect((await db.query("SELECT count(*)::int AS n FROM users")).rows[0].n).toBe(1);
  });

  it("joins a team with its invite code, at the code's role", async () => {
    const o = await owner();
    await db.query("INSERT INTO invites (code, org_id, role, made_by, expires_at) VALUES ('gcode123', $1, 'builder', 'test', now() + interval '1 day')", [o.user.org_id]);
    const b = browser();
    const { r } = await googleSignIn(b, { query: "?invite=gcode123" });
    expect(r.headers.location).toBe(`${STUDIO}/`);
    expect((await b.get("/api/me")).body).toMatchObject({ org_name: "Acme", role: "builder" });
    expect((await db.query("SELECT 1 FROM invites WHERE code = 'gcode123'")).rowCount).toBe(0); // a code works once
  });

  it("refuses a bad invite code and makes no account", async () => {
    const { r } = await googleSignIn(browser(), { query: "?invite=guess" });
    expect(errorOf(r)).toBe("invite");
    expect((await db.query("SELECT count(*)::int AS n FROM users")).rows[0].n).toBe(0);
  });

  // Owner, 2026-12-12: someone who signed up with a password and later presses "Continue with Google" with the same
  // verified e-mail is the same person; refusing them was a bug. Google's verified e-mail is the proof.
  it("signs an existing password account in with Google and links it, ending the password set before", async () => {
    const o = await owner({ email: "meera@gmail.com" });
    const old = browser();
    await old.post("/api/auth/login").send({ email: "meera@gmail.com", password: "correct horse" });
    const b = browser();
    const { r } = await googleSignIn(b);
    expect(r.headers.location).toBe(`${STUDIO}/`);
    expect((await b.get("/api/me")).body).toMatchObject({ email: "meera@gmail.com", org_id: o.user.org_id });
    expect((await db.query("SELECT count(*)::int AS n FROM users")).rows[0].n).toBe(1);
    expect((await db.query("SELECT google_sub FROM users")).rows[0].google_sub).toBe("109876543210987654321");
    expect((await browser().post("/api/auth/login").send({ email: "meera@gmail.com", password: "correct horse" })).status).toBe(401);
    expect((await old.get("/api/me")).status).toBe(401); // linking signs every other session out
    const again = browser();
    expect((await googleSignIn(again)).r.headers.location).toBe(`${STUDIO}/`); // next time it is matched by Google's id
    expect((await again.get("/api/me")).status).toBe(200);
  });

  it("does not link a different Google identity to an account already linked to another", async () => {
    await owner({ email: "meera@gmail.com" });
    await googleSignIn(browser());
    const b = browser();
    const { r } = await googleSignIn(b, { claims: (n) => person(n, { sub: "999999999999999999999" }) });
    expect(errorOf(r)).toBe("exists");
    expect((await b.get("/api/me")).status).toBe(401);
    expect((await db.query("SELECT google_sub FROM users")).rows[0].google_sub).toBe("109876543210987654321");
  });

  it("does not link, or sign in, a switched-off password account", async () => {
    await owner({ email: "meera@gmail.com" });
    await db.query("UPDATE users SET disabled_at = now()");
    const b = browser();
    const { r } = await googleSignIn(b);
    expect(errorOf(r)).toBe("disabled");
    expect((await b.get("/api/me")).status).toBe(401);
    expect((await db.query("SELECT google_sub FROM users")).rows[0].google_sub).toBeNull();
  });

  it("refuses an e-mail Google has not verified", async () => {
    const { r } = await googleSignIn(browser(), { claims: (n) => person(n, { email_verified: false }) });
    expect(errorOf(r)).toBe("unverified");
    expect((await db.query("SELECT count(*)::int AS n FROM users")).rows[0].n).toBe(0);
  });

  it("refuses a token meant for another app, from another issuer, expired, or with the wrong nonce", async () => {
    const bad = [
      (n) => person(n, { aud: "someone-else.apps.googleusercontent.com" }),
      (n) => person(n, { iss: "https://evil.example" }),
      (n) => person(n, { exp: Math.floor(Date.now() / 1000) - 10 }),
      () => person("not-the-nonce"),
      (n) => person(n, { sub: "" }),
      (n) => person(n, { email: "not-an-email" }),
    ];
    for (const claims of bad) {
      const { r } = await googleSignIn(browser(), { claims });
      expect(errorOf(r)).toBe("token");
    }
    expect((await db.query("SELECT count(*)::int AS n FROM users")).rows[0].n).toBe(0);
  });

  it("refuses a callback whose state does not match this browser's, without asking Google", async () => {
    const b = browser();
    await start(b);
    const spy = googleAnswers(person("x"));
    const r = await b.get("/api/auth/google/callback?code=abc&state=forged");
    expect(errorOf(r)).toBe("state");
    expect(spy).not.toHaveBeenCalled();
  });

  it("refuses a callback from a browser that never pressed the button (login CSRF)", async () => {
    const victim = browser();
    const { state } = await start(browser()); // the attacker's own start
    const spy = googleAnswers(person("x"));
    const r = await victim.get(`/api/auth/google/callback?code=abc&state=${state}`);
    expect(errorOf(r)).toBe("state");
    expect(spy).not.toHaveBeenCalled();
  });

  it("uses each start once: the cookie is cleared by the callback, so the same return cannot be replayed", async () => {
    const b = browser();
    const { r, state } = await googleSignIn(b);
    expect(r.headers["set-cookie"].some((c) => /^kaho_google=;/.test(c))).toBe(true);
    const again = await b.get(`/api/auth/google/callback?code=4%2F0AQabc&state=${state}`);
    expect(errorOf(again)).toBe("state");
  });

  it("refuses a start cookie that has been tampered with", async () => {
    const { r: started, state } = await start(browser());
    const real = started.headers["set-cookie"].find((c) => c.startsWith("kaho_google=")).split(";")[0].slice("kaho_google=".length);
    const flipped = real.slice(0, -3) + (real.at(-3) === "A" ? "B" : "A") + real.slice(-2);
    const spy = googleAnswers(person("x"));
    for (const value of ["v1.AAAA.BBBB.CCCC", flipped, "", "x".repeat(5000)]) {
      const r = await browser().get(`/api/auth/google/callback?code=abc&state=${state}`).set("Cookie", `kaho_google=${value}`);
      expect(errorOf(r)).toBe("state");
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it("goes back to the sign-in page when the person cancels at Google", async () => {
    const b = browser();
    const { state } = await start(b);
    const spy = googleAnswers(person("x"));
    const r = await b.get(`/api/auth/google/callback?error=access_denied&state=${state}`);
    expect(errorOf(r)).toBe("cancelled");
    expect(spy).not.toHaveBeenCalled();
  });

  it("says Google failed when its token endpoint refuses or does not answer", async () => {
    expect(errorOf((await googleSignIn(browser(), { opts: { status: 400 } })).r)).toBe("google");
    expect(errorOf((await googleSignIn(browser(), { opts: { fail: new Error("timeout") } })).r)).toBe("google");
  });

  it("sends the code, the secret and our own return address to Google, never anything from the request", async () => {
    const { spy } = await googleSignIn(browser(), { query: "?redirect_uri=https%3A%2F%2Fevil.example" });
    const [url, init] = spy.mock.calls.find(([u]) => String(u).startsWith("https://oauth2.googleapis.com/"));
    expect(url).toBe("https://oauth2.googleapis.com/token");
    const body = new URLSearchParams(init.body);
    expect(body.get("redirect_uri")).toBe(CALLBACK);
    expect(body.get("client_secret")).toBe(config.GOOGLE_CLIENT_SECRET);
    expect(body.get("grant_type")).toBe("authorization_code");
    expect(init.signal).toBeDefined(); // a deadline on the call
  });

  it("refuses a switched-off account", async () => {
    await googleSignIn(browser());
    await db.query("UPDATE users SET disabled_at = now()");
    const { r } = await googleSignIn(browser());
    expect(errorOf(r)).toBe("disabled");
  });

  it("gives a Google account no password that could ever be used", async () => {
    await googleSignIn(browser());
    for (const password of ["", "correct horse", "undefined", "null"]) {
      expect((await browser().post("/api/auth/login").send({ email: "meera@gmail.com", password })).status).toBe(401);
    }
  });

  it("stores no Google token, only the account's Google id", async () => {
    await googleSignIn(browser());
    const { rows: [u] } = await db.query("SELECT * FROM users");
    expect(u.google_sub).toBe("109876543210987654321");
    expect(JSON.stringify(u)).not.toMatch(/ya29|4\/0AQabc|eyJ/);
  });

  it("says plainly when Google sign-in is not set up on this server", async () => {
    const saved = config.GOOGLE_CLIENT_ID;
    config.GOOGLE_CLIENT_ID = "";
    try {
      const r = await browser().get("/api/auth/google/start");
      expect(r.status).toBe(302);
      expect(errorOf(r)).toBe("unconfigured");
    } finally { config.GOOGLE_CLIENT_ID = saved; }
  });

  it("refuses an over-long organization name or invite before going to Google", async () => {
    expect(errorOf(await browser().get(`/api/auth/google/start?organization=${"x".repeat(81)}`))).toBe("organization");
    expect(errorOf(await browser().get(`/api/auth/google/start?invite=${"x".repeat(201)}`))).toBe("invite");
  });

  it("keeps the code and state out of the request log", () => {
    expect(maskUrl("/api/auth/google/callback?state=abc&code=4%2F0AQ&scope=email"))
      .toBe("/api/auth/google/callback?state=***&code=***&scope=email");
    expect(maskUrl("/api/me")).toBe("/api/me");
  });
});
