// What a call hands the model holds no credential.
import { beforeEach, expect, it } from "vitest";
import * as Agent from "../src/models/Agent.js";
import { freshDb, line, owner, publish } from "./helpers.js";

beforeEach(async () => { await freshDb(); });

it("gives the call no tool address, header, key or number credential", async () => {
  const a = await owner(); await line(a);
  const tool = (await a.post("/api/custom-tools").send({ label: "Order status", url: "https://example.com/private-path",
    headers: { Authorization: "Bearer canary-header-value" } })).body;
  const agent = (await a.post("/api/agents").send({ name: "Ria", prompt: "You are Ria. Help callers politely and briefly." })).body;
  await a.patch(`/api/agents/${agent.id}`).send({ tools: [tool.name] });
  await publish(a, agent.id);
  const sent = JSON.stringify(await Agent.callConfig(agent.id));
  expect(sent).toContain(tool.name);
  expect(sent).not.toMatch(/canary-header-value|private-path|"tok"|auth_token/);
});
