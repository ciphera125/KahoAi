// A file that has not changed is not uploaded again: the archive runs every few minutes.
import http from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, freshDb, owner } from "./helpers.js";
import { archiveOnce } from "../src/services/archive.js";
import { deleteRecording, moveRecording, putCsv } from "../src/services/storage.js";

let fake, sent, refuse, n = 0;
beforeAll(async () => {
  fake = http.createServer((req, res) => {
    req.resume();
    req.on("end", () => { if (req.method === "POST" && !req.url.includes("/move")) sent++; res.writeHead(refuse ? 500 : 200); res.end("{}"); });
  });
  await new Promise((r) => fake.listen(18767, "127.0.0.1", r));
});
afterAll(() => new Promise((r) => fake.close(r)));
beforeEach(() => { sent = 0; refuse = false; });
const path = () => `skip/${++n}.csv`; // each test its own file: what was sent is remembered for the process

describe("unchanged files are not uploaded again", () => {
  it("sends a file once, and again when it changes", async () => {
    const p = path();
    expect(await putCsv(p, "a,b")).toBe(true);
    expect(await putCsv(p, "a,b")).toBe(true);
    expect(sent).toBe(1);
    await putCsv(p, "a,c");
    expect(sent).toBe(2);
  });

  it("tries again after Storage refused it", async () => {
    const p = path();
    refuse = true;
    expect(await putCsv(p, "a")).toBe(false);
    refuse = false;
    expect(await putCsv(p, "a")).toBe(true);
    expect(sent).toBe(2);
  });

  it("keeps the two buckets apart", async () => {
    const p = path();
    await putCsv(p, "a");
    await putCsv(p, "a", "admin-records");
    expect(sent).toBe(2);
  });

  it("sends it again once it was deleted or moved away", async () => {
    const p = path();
    await putCsv(p, "a");
    await deleteRecording(p);
    await putCsv(p, "a");
    await moveRecording(p, path());
    await putCsv(p, "a");
    expect(sent).toBe(3);
  });

  it("sends it again after a day, in case it was removed by hand", async () => {
    const p = path();
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await putCsv(p, "a");
      vi.setSystemTime(Date.now() + 25 * 3600 * 1000);
      await putCsv(p, "a");
    } finally { vi.useRealTimers(); }
    expect(sent).toBe(2);
  });

  it("a second archive pass with nothing new sends nothing", async () => {
    await freshDb();
    const b = await owner();
    await db.query("INSERT INTO audit_log (org_id, actor, role, action, detail) SELECT id, 'x', 'owner', 'did a thing', '' FROM organizations LIMIT 1");
    expect((await archiveOnce()).filed).toBeGreaterThan(0);
    const first = sent;
    expect((await archiveOnce()).failed).toBe(0);
    expect(sent).toBe(first);
    expect(b.user.email).toBeTruthy();
  });
});
