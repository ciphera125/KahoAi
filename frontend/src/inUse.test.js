import assert from "node:assert/strict";
import { test } from "node:test";
import { publishedUsers } from "./inUse.js";

const agents = [
  { name: "Ria", tools: [], live_version: { tools: ["order_status"] } },
  { name: "Draft only", tools: ["order_status"], live_version: { tools: ["end_call"] } },
  { name: "Never published", tools: ["order_status"], live_version: null },
];

test("only agents whose published version has the tool count", () => {
  assert.deepEqual(publishedUsers(agents, "order_status"), ["Ria"]);
  assert.deepEqual(publishedUsers(agents, "nothing"), []);
});

test("a server that does not say what is published is not taken to mean nothing is", () => {
  assert.throws(() => publishedUsers([{ name: "Ria", live_version: { number: 1 } }], "order_status"));
});
