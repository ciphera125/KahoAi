import assert from "node:assert/strict";
import { test } from "node:test";
import { agentFromQuery } from "./query.js";

const agents = [{ id: "ag_1" }, { id: "ag_2" }];

test("a Test call link opens Calls with that agent chosen", () => {
  assert.equal(agentFromQuery("?agent=ag_2", agents), "ag_2");
});

test("an agent that is not in this organization's list is ignored, not trusted", () => {
  assert.equal(agentFromQuery("?agent=ag_9", agents), "");
  assert.equal(agentFromQuery("?agent=%3Cscript%3E", agents), "");
  assert.equal(agentFromQuery("", agents), "");
  assert.equal(agentFromQuery("?agent=ag_1", []), "");
  assert.equal(agentFromQuery("?agent=ag_1", null), "");
});
