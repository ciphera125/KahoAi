// Files in Storage are named for the organization and the person, never for an internal id.
import http from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { config } from "../src/config/env.js";
import { dayPath } from "../src/services/names.js";
import { db, freshDb, internal, line, owner, publish, OURS } from "./helpers.js";
import { archiveOnce } from "../src/services/archive.js";
import { archiveAdmin } from "../src/services/archiveAdmin.js";
import { publishCallFiles } from "../src/services/callFiles.js";
import { orgFolder, safeName } from "../src/services/names.js";
import { forgetFiled } from "../src/services/storage.js";

let fake, puts;
beforeAll(async () => {
  fake = http.createServer((req, res) => {
    const c = [];
    req.on("data", (x) => c.push(x));
    req.on("end", () => {
      const m = req.url.match(/^\/storage\/v1\/object\/([^/]+)\/(.+)$/);
      if (req.method === "POST" && m && m[1] !== "move") puts.push({ path: decodeURIComponent(m[2]), body: Buffer.concat(c).toString("utf8") });
      res.writeHead(200); res.end("{}");
    });
  });
  await new Promise((r) => fake.listen(18767, "127.0.0.1", r));
});
afterAll(() => new Promise((r) => fake.close(r)));
beforeEach(async () => { await freshDb(); puts = []; config.SUPABASE_RECORDINGS_BUCKET = "kaho-customer-records"; config.SUPABASE_ADMIN_BUCKET = "kaho-admin-records"; });

const CALL = "99999999-9999-9999-9999-999999999999";
const orgs = async () => (await db.query("SELECT id FROM organizations ORDER BY created_at, id")).rows.map((r) => r.id);
const addOrg = async (id, name) => { await db.query("INSERT INTO organizations (id, name) VALUES ($1, $2)", [id, name]); return id; };

async function aCall(b) {
  await line(b);
  await b.post("/api/contacts").send({ name: "Ravi Kumar", numbers: ["+919876543210"] });
  const a = (await b.post("/api/agents").send({ name: "Ria", prompt: "You are Ria." })).body;
  await publish(b, a.id).catch(() => {});
  await internal("put", `/internal/v1/calls/${CALL}`).send({ status: "answered", peer: "+919876543210", ours: OURS, agent_id: a.id });
  await internal("post", `/internal/v1/calls/${CALL}/events`).send({ events: [
    { event: "call_start", at: "2026-11-08T10:25:00.000Z" },
    { event: "turn", role: "user", text: "Hi", at: "2026-11-08T10:25:20.000Z" },
    { event: "call_end", at: "2026-11-08T10:28:20.000Z" },
  ] });
  await new Promise((r) => setTimeout(r, 200));
  forgetFiled(); puts = [];
}

describe("readable names in Storage", () => {
  it("names a call's files for the organization, the time and the caller", async () => {
    const b = await owner(); await aCall(b);
    await db.query("UPDATE calls SET transcript_path = NULL");
    await publishCallFiles(CALL);
    const folder = await orgFolder((await orgs())[0]);
    expect(puts.map((p) => p.path)).toContain(`call-transcripts/${folder}/08 November 2026 15.55.00 - Ravi Kumar.csv`);
  });

  it("files records under the organization's name, with no internal id in any path or cell", async () => {
    const b = await owner(); await aCall(b);
    await archiveOnce({ days: 400 });
    await archiveAdmin({ days: 400 });
    expect(puts.length).toBeGreaterThan(3);
    for (const p of puts) {
      expect(p.path).not.toMatch(/org_[0-9a-f]{12}/);
      expect(p.body, p.path).not.toMatch(/org_[0-9a-f]{12}|u_[0-9a-f]{12}|99999999-9999/);
    }
  });

  it("never gives two organizations one folder, and keeps the folder after a rename", async () => {
    const a = await addOrg("org_aaaaaaaaaaaa", "Acme");
    const b = await addOrg("org_bbbbbbbbbbbb", "ACME");
    expect(await orgFolder(a)).toBe("Acme");
    expect(await orgFolder(b)).toBe("ACME 2");
    await db.query("UPDATE organizations SET name = 'Other' WHERE id = $1", [a]);
    expect(await orgFolder(a)).toBe("Acme");
  });

  it("makes a safe path out of any name", async () => {
    expect(safeName("  ../Café & Sons / Pune  ")).toBe("Cafe Sons Pune");
    const h = await addOrg("org_cccccccccccc", "आशा क्लिनिक");
    expect(await orgFolder(h)).toMatch(/^Organization \d{2} [A-Z][a-z]+ \d{4}$/);
  });
});

describe("dates in storage names", () => {
  it("writes the month as a word, in the folder and in the file", () => {
    expect(dayPath("2026-12-05")).toBe("2026/12 December/05 December 2026");
    expect(dayPath("2027-01-31")).toBe("2027/01 January/31 January 2027");
  });
});
