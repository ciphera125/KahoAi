// One Plivo number in several organizations. Whoever added it first answers its incoming
// calls; anyone else must prove their Plivo account owns it, and may only call out from it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, freshDb, internal, owner, OURS } from "./helpers.js";
import * as PhoneNumber from "../src/models/PhoneNumber.js";

beforeEach(freshDb);
afterEach(() => vi.restoreAllMocks());

const add = (b, token = "real-token", number = OURS) => b.post("/api/numbers")
  .send({ provider: "plivo", number, credentials: { auth_id: "MAID123", auth_token: token } });

// Plivo says yes only to the token that really owns the number.
const fakePlivo = () => vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
  const [, token] = Buffer.from(options.headers.Authorization.split(" ")[1], "base64").toString().split(":");
  const mine = String(url).endsWith("/v1/Account/MAID123/Number/918065520552/") && token === "real-token";
  return new Response("{}", { status: mine ? 200 : 401 });
});

async function twoOrgs() {
  const a = await owner();
  const b = await owner({ name: "Bilal", email: "bilal@beta.in", organization: "Beta" });
  expect((await add(a)).status).toBe(200);
  return { a, b };
}

describe("a shared number", () => {
  it("can be added by a second organization whose Plivo account owns it", async () => {
    const plivo = fakePlivo();
    const { b } = await twoOrgs();
    expect((await add(b)).status).toBe(200);
    expect(plivo).toHaveBeenCalledTimes(1); // the first add is as before
  });

  it("is refused without proof: wrong token, Plivo unreachable, or another provider", async () => {
    const plivo = fakePlivo();
    const { b } = await twoOrgs();
    expect((await add(b, "guess")).body.error).toMatch(/already in use/);
    plivo.mockRejectedValue(new Error("offline real-token"));
    const down = await add(b);
    expect(down.status).toBe(400);
    expect(down.body.error).not.toContain("real-token");
    const other = await b.post("/api/numbers").send({ provider: "exotel", number: OURS,
      credentials: { account_sid: "a", api_key: "b", api_token: "c", subdomain: "d" } });
    expect(other.body.error).toMatch(/already in use/);
    expect((await db.query("SELECT 1 FROM phone_numbers")).rowCount).toBe(1);
  });

  it("keeps incoming calls with the first organization", async () => {
    fakePlivo();
    const { a, b } = await twoOrgs();
    await add(b);
    expect((await PhoneNumber.orgsForNumber(OURS))[0]).toBe(a.user.org_id);
    await internal("put", "/internal/v1/calls/call-in001").send({ ours: OURS, status: "answered" });
    expect((await db.query("SELECT org_id FROM calls")).rows[0].org_id).toBe(a.user.org_id);
    const agent = (await b.post("/api/agents").send({ name: "B agent", prompt: "hello there" })).body;
    const [line] = (await b.get("/api/numbers")).body;
    const routed = await b.post(`/api/numbers/${line.id}/agent`).send({ agent_id: agent.id });
    expect(routed.status).toBe(400);
    expect(routed.body.error).toMatch(/incoming calls/);
  });

  it("honours either organization's Do not call list", async () => {
    fakePlivo();
    const { b } = await twoOrgs();
    await add(b);
    const c = (await b.post("/api/contacts").send({ name: "No calls", numbers: ["9876543210"] })).body;
    await b.patch(`/api/contacts/${c.id}`).send({ dnc: true });
    const r = await internal("get", `/internal/v1/dnc?number=%2B919876543210&from=${encodeURIComponent(OURS)}`);
    expect(r.body).toEqual({ dnc: true });
  });

  it("tells the call sync which records belong to another organization", async () => {
    fakePlivo();
    const { a, b } = await twoOrgs();
    await add(b);
    expect(await PhoneNumber.answeredElsewhere(b.user.org_id, OURS)).toBe(true);
    expect(await PhoneNumber.answeredElsewhere(a.user.org_id, OURS)).toBe(false);
  });
});
