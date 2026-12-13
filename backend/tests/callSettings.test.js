// Every Call setting a customer can change must survive Save -> Publish -> the live call.
// Each one is set to something other than its default, published, and read back the way the
// phone server reads it (/internal/v1/call-config).
import { beforeEach, describe, expect, it } from "vitest";
import { freshDb, internal, owner, publish } from "./helpers.js";
import { BACKGROUND_SOUNDS, VOICES } from "../src/models/Agent.js";

beforeEach(freshDb);

const make = (b) => b.post("/api/agents").send({ name: "EMI reminder", prompt: "You are Riya." });

const CHANGED = {
  opening_line: "Namaste, Riya here.",
  language: "hindi",
  max_minutes: 3,
  ring_secs: 25,
  keyterms: ["Dr. Mehta", "Apollo Clinic"],
  background_sound: "call_center",
  voice: "aman",
  voicemail: "hang_up",
  silence: { enabled: true, after_secs: 7, times: 3, message: "क्या आप हैं?", hang_up: true },
};

describe("the agent's call settings", () => {
  it("offers a background sound for the call, and none by default", async () => {
    const b = await owner();
    const a = (await make(b)).body;
    expect(a.settings.background_sound).toBe("none");
    expect(BACKGROUND_SOUNDS).toEqual(["none", "home", "call_center"]);
  });

  it("refuses a background sound it does not have", async () => {
    const b = await owner();
    const a = (await make(b)).body;
    const r = await b.patch(`/api/agents/${a.id}`).send({ settings: { background_sound: "jungle" } });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/background sound/i);
  });

  it("carries every one of them to the call, once published", async () => {
    const b = await owner();
    const a = (await make(b)).body;
    expect((await b.patch(`/api/agents/${a.id}`).send({ settings: CHANGED })).status).toBe(200);
    await publish(b, a.id);
    const { body } = await internal("get", `/internal/v1/call-config?agent_id=${a.id}`);
    expect(body.config).toMatchObject({
      opening_line: "Namaste, Riya here.",
      language: "hindi",
      max_secs: 180,
      ring_secs: 25,
      keyterms: ["Dr. Mehta", "Apollo Clinic"],
      background_sound: "call_center",
      voice: "aman",
      voicemail: "hang_up",
      silence: { enabled: true, after_secs: 7, times: 3, message: "क्या आप हैं?", hang_up: true },
    });
  });

  it("keeps the draft off the call until it is published", async () => {
    const b = await owner();
    const a = (await make(b)).body;
    await b.patch(`/api/agents/${a.id}`).send({ settings: { background_sound: "home" } });
    await publish(b, a.id);
    await b.patch(`/api/agents/${a.id}`).send({ settings: { background_sound: "call_center" } });
    const { body } = await internal("get", `/internal/v1/call-config?agent_id=${a.id}`);
    expect(body.config.background_sound).toBe("home");
    expect((await b.get(`/api/agents/${a.id}`)).body.draft_changed).toBe(true);
  });

  it("counts a changed background sound as something to publish", async () => {
    const b = await owner();
    const a = (await make(b)).body;
    await b.patch(`/api/agents/${a.id}`).send({ settings: { opening_line: "Namaste." } });
    await publish(b, a.id);
    expect((await b.get(`/api/agents/${a.id}`)).body.draft_changed).toBe(false);
    await b.patch(`/api/agents/${a.id}`).send({ settings: { background_sound: "home" } });
    expect((await b.get(`/api/agents/${a.id}`)).body.draft_changed).toBe(true);
  });
});

describe("the agent's voice", () => {
  it("offers three voices, two women and a man, and starts on the first", async () => {
    const b = await owner();
    const a = (await make(b)).body;
    expect(a.settings.voice).toBe("meera");
    expect(VOICES.map((v) => v.value)).toEqual(["meera", "ritika", "aman"]);
    expect(VOICES.map((v) => v.gender)).toEqual(["female", "female", "male"]);
    VOICES.forEach((v, i) => expect(v.label).toContain(`Voice ${i + 1}`));
  });

  it("lists them for the Studio to show", async () => {
    const b = await owner();
    const r = await b.get("/api/settings");
    expect(r.body.voices).toEqual(VOICES);
  });

  it("refuses a voice it does not have", async () => {
    const b = await owner();
    const a = (await make(b)).body;
    const r = await b.patch(`/api/agents/${a.id}`).send({ settings: { voice: "elvis" } });
    expect(r.status).toBe(400);
    expect(r.body.error).toMatch(/voice/i);
  });

  it("counts a changed voice as something to publish, and carries it to the call", async () => {
    const b = await owner();
    const a = (await make(b)).body;
    await b.patch(`/api/agents/${a.id}`).send({ settings: { voice: "ritika" } });
    expect((await b.get(`/api/agents/${a.id}`)).body.draft_changed).toBe(true);
    await publish(b, a.id);
    const { body } = await internal("get", `/internal/v1/call-config?agent_id=${a.id}`);
    expect(body.config.voice).toBe("ritika");
  });
});
