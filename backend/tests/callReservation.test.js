// A call's place on the line, and its minute, are taken before it is dialled.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { config } from "../src/config/env.js";
import { db, freshDb, line, owner } from "./helpers.js";
import { startFakes } from "./fakes.js";

let fakes, seq, A;
beforeAll(async () => { config.BILLING_ENFORCED = true; fakes = await startFakes(); });
afterAll(async () => { config.BILLING_ENFORCED = false; await fakes.close(); });
const good = () => ({ status: 201, body: { request_uuid: `req-${String(++seq).padStart(4, "0")}-hold`, message: "call fired" } });
beforeEach(async () => {
  await freshDb(); seq = 0; fakes.plivo.requests.length = 0; fakes.plivo.reply = good;
  fakes.voice.reply = { status: 200, body: '<Response><Stream bidirectional="true">wss://x/ws</Stream></Response>' };
  A = await owner();
  const chosen = (await A.get("/api/plans")).body.find((p) => !p.custom);
  await A.post("/api/billing/subscribe").send({ plan_id: chosen.id });
  await plan(100, 1);
  await line(A);
});
const plan = (minutes, atOnce) => db.query(
  `UPDATE subscriptions SET status='active', unmetered=false, balance_minutes=$2, period_end=now()+interval '20 days',
     terms = terms || jsonb_build_object('simultaneous', $3::int) WHERE org_id=$1`, [A.user.org_id, minutes, atOnce]);
const call = (n) => A.post("/api/calls").send({ consent: true, to: `+9198444440${String(n).padStart(2, "0")}` });
const dials = () => fakes.plivo.requests.filter((q) => q.method === "POST").length;
const holds = async () => (await db.query("SELECT count(*)::int AS n FROM meta WHERE key LIKE 'hold:%'")).rows[0].n;

describe("calls placed at the same moment", () => {
  it("dials one of three on a plan that allows one", async () => {
    await plan(100, 1);
    const all = await Promise.all([1, 2, 3].map(call));
    expect(all.map((r) => r.status).sort()).toEqual([200, 429, 429]);
    expect(dials()).toBe(1);
    expect(await holds()).toBe(0);
  });
  it("dials only as many as there are minutes left", async () => {
    await plan(2, 10);
    const all = await Promise.all([1, 2, 3, 4].map(call));
    expect(all.filter((r) => r.status === 200)).toHaveLength(2);
    expect(dials()).toBe(2);
  });
  it("frees the place when the dial fails", async () => {
    await plan(100, 1);
    fakes.plivo.reply = () => ({ status: 400, body: { error: "bad number" } });
    expect((await call(1)).status).toBe(502);
    expect(await holds()).toBe(0);
    fakes.plivo.reply = good;
    expect((await call(2)).status).toBe(200);
  });
  it("frees the place when the call is hung up", async () => {
    await plan(100, 1);
    expect((await call(1)).status).toBe(200);
    expect((await call(2)).status).toBe(429);
    await db.query("UPDATE calls SET status='no_answer', ended_at=now()");
    expect((await call(3)).status).toBe(200);
  });
  it("does not let a forgotten hold block anyone", async () => {
    await plan(100, 1);
    await db.query("INSERT INTO meta (key, value) VALUES ($1, $2)", [`hold:${A.user.org_id}:dead`, String(Date.now() - 1000)]);
    expect((await call(1)).status).toBe(200);
  });
});
