// Nothing is given without an admin's yes (owner, 2026-12-13): a plan choice is a request an admin
// approves, an organization without an approved plan can change nothing by any door, and a phone
// number is added only with proof of owning it.
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "../src/config/env.js";
import { app, db, freshDb, owner, OURS } from "./helpers.js";
import { CODE, signedInAdmin } from "./adminHelpers.js";

beforeAll(() => { config.BILLING_ENFORCED = true; });
afterAll(() => { config.BILLING_ENFORCED = false; });
beforeEach(async () => { config.ADMIN_SIGNUP_CODE = CODE; config.BILLING_ENFORCED = true; await freshDb(); });
afterEach(() => { config.VERIFY_NUMBER_OWNERSHIP = false; vi.restoreAllMocks(); });

const planId = async () => (await db.query("SELECT id FROM plans WHERE active AND NOT custom ORDER BY id LIMIT 1")).rows[0].id;
const subOf = async (org) => (await db.query("SELECT status, balance_minutes::int AS minutes FROM subscriptions WHERE org_id = $1", [org])).rows[0];
const openRequests = async (a) => (await a.get("/requests?status=open")).body.requests;

describe("choosing a plan", () => {
  it("gives nothing, and puts a request in front of the admin", async () => {
    const b = await owner();
    const id = await planId();
    expect((await b.post("/api/billing/subscribe").send({ plan_id: id })).status).toBe(200);
    expect(await subOf(b.user.org_id)).toMatchObject({ status: "pending", minutes: 0 });
    const a = await signedInAdmin();
    expect(await openRequests(a)).toEqual([expect.objectContaining({ kind: "plan_change", plan_id: id, org_id: b.user.org_id })]);
  });

  it("starts the plan, with its minutes, only when the admin approves", async () => {
    const b = await owner();
    await b.post("/api/billing/subscribe").send({ plan_id: await planId() });
    const a = await signedInAdmin();
    const [r] = await openRequests(a);
    expect((await a.post(`/requests/${r.id}`).send({ action: "done" })).status).toBe(200);
    const sub = await subOf(b.user.org_id);
    expect(sub.status).toBe("active");
    expect(sub.minutes).toBeGreaterThan(0);
    expect((await a.post(`/requests/${r.id}`).send({ action: "done" })).status).toBe(400);
    expect((await subOf(b.user.org_id)).minutes).toBe(sub.minutes); // approving twice adds nothing
  });

  it("stays shut when the admin closes the request", async () => {
    const b = await owner();
    await b.post("/api/billing/subscribe").send({ plan_id: await planId() });
    const a = await signedInAdmin();
    const [r] = await openRequests(a);
    await a.post(`/requests/${r.id}`).send({ action: "dismiss" });
    expect((await subOf(b.user.org_id)).status).toBe("pending");
  });

  it("cannot be talked into being active by what the browser sends", async () => {
    const b = await owner();
    await b.post("/api/billing/subscribe").send({ plan_id: await planId(), status: "active", unmetered: true,
      balance_minutes: 99999, terms: { minutes_included: 99999 } });
    expect(await subOf(b.user.org_id)).toMatchObject({ status: "pending", minutes: 0 });
  });

  it("cannot be approved from the Studio", async () => {
    const b = await owner();
    await b.post("/api/billing/subscribe").send({ plan_id: await planId() });
    const rid = (await db.query("SELECT id FROM org_requests")).rows[0].id;
    expect((await b.post(`/api/admin/requests/${rid}`).send({ action: "done" })).status).toBeGreaterThanOrEqual(401);
    expect((await subOf(b.user.org_id)).status).toBe("pending");
  });
});

describe("without an approved plan", () => {
  it("nothing can be changed through an API key either", async () => {
    const b = await owner();
    await b.post("/api/billing/subscribe").send({ plan_id: await planId() });
    const a = await signedInAdmin();
    await a.post(`/requests/${(await openRequests(a))[0].id}`).send({ action: "done" });
    const key = (await b.post("/api/api-keys").send({ name: "CRM" })).body.key;
    await db.query("UPDATE subscriptions SET status = 'expired' WHERE org_id = $1", [b.user.org_id]);
    const api = (m, p) => request(app)[m](`/api/v1${p}`).set("Authorization", `Bearer ${key}`);
    expect((await api("post", "/contacts").send({ name: "A", phone: "+919343602016" })).status).toBe(402);
    expect((await api("post", "/tasks").send({ title: "x", phone: "+919343602016" })).status).toBe(402);
    expect((await api("get", "/calls")).status).toBe(402); // the key itself is shut
  });
});

describe("adding a phone number", () => {
  it("needs Plivo to say the account owns it, even the first time", async () => {
    config.BILLING_ENFORCED = false;
    config.VERIFY_NUMBER_OWNERSHIP = true;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
      const [, token] = Buffer.from(options.headers.Authorization.split(" ")[1], "base64").toString().split(":");
      return new Response("{}", { status: token === "real-token" ? 200 : 401 });
    });
    const b = await owner();
    const add = (token) => b.post("/api/numbers").send({ provider: "plivo", number: OURS, credentials: { auth_id: "MAID123", auth_token: token } });
    expect((await add("made-up")).status).toBe(400);
    expect((await add("real-token")).status).toBe(200);
  });
});
