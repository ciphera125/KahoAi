// This Mac: recordings are played from disk, and nothing is masked unless MASKING=on.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { freshDb, internal, line, owner, OURS } from "./helpers.js";
import { config } from "../src/config/env.js";
import { maskForAudit, maskSensitive, blankDigits } from "../src/utils/masking.js";

const SAVED = { ...config };
const MASKING = process.env.MASKING;
beforeEach(freshDb);
afterEach(() => { Object.assign(config, SAVED); process.env.MASKING = MASKING; });

describe("masking", () => {
  it("leaves everything as it was said unless switched on", () => {
    delete process.env.MASKING;
    const said = "आधार 2345 6789 0123, मोबाइल 9876543210";
    expect([maskSensitive(said), maskForAudit(said), blankDigits(said)]).toEqual([said, said, said]);
    process.env.MASKING = "on";
    expect(maskSensitive(said)).not.toContain("2345");
  });
});

describe("a recording on this machine", () => {
  async function recorded() {
    const dir = mkdtempSync(path.join(tmpdir(), "rec-"));
    Object.assign(config, { SUPABASE_URL: "", RECORDINGS_LOCAL_DIR: dir });
    const a = await owner();
    await line(a);
    await internal("put", "/internal/v1/calls/call-r001").send({ ours: OURS, status: "answered" });
    writeFileSync(path.join(dir, "call-r001.recording.wav"), "RIFF1234");
    await internal("post", "/internal/v1/calls/call-r001/recording")
      .send({ path: "2026/12/call-r001.wav", bytes: 8, mime: "audio/wav" });
    return a;
  }

  it("plays from disk, for its own organization only", async () => {
    const a = await recorded();
    const link = (await a.get("/api/calls/call-r001/recording")).body;
    expect(link.url).toBe("/api/calls/call-r001/recording/file");
    const file = await a.get(link.url);
    expect(file.status).toBe(200);
    expect(file.headers["content-type"]).toMatch(/audio/);
    const b = await owner({ name: "Bilal", email: "bilal@beta.in", organization: "Beta" });
    expect((await b.get(link.url)).status).toBe(404);
  });

  it("is not served from disk when no folder is configured", async () => {
    const a = await recorded();
    config.RECORDINGS_LOCAL_DIR = undefined;
    expect((await a.get("/api/calls/call-r001/recording/file")).status).toBe(404);
  });
});

describe("the health check on a computer with no Storage", () => {
  it("says recordings are kept on this computer, rather than that they are broken", async () => {
    const { platformHealth, systemHealth } = await import("../src/services/health.js");
    const { config } = await import("../src/config/env.js");
    const was = config.RECORDINGS_LOCAL_DIR, url = config.SUPABASE_URL;
    config.RECORDINGS_LOCAL_DIR = "/tmp"; config.SUPABASE_URL = "";
    try {
      const all = await systemHealth(null);
      const list = Array.isArray(all) ? all : all.checks;
      for (const id of ["storage", "recordings"]) {
        const check = list.find((c) => c.id === id);
        expect(check.ok, id).toBe(true);
        expect(check.detail).toMatch(/this computer/i);
        expect(check.detail).toMatch(/not.*Supabase/i);
      }
      expect(platformHealth).toBeTypeOf("function");
    } finally { config.RECORDINGS_LOCAL_DIR = was; config.SUPABASE_URL = url; }
  });
});
