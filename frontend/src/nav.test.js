import assert from "node:assert/strict";
import { test } from "node:test";
import { crumbs } from "./nav.js";

test("the header names the section the page belongs to, then the page", () => {
  assert.deepEqual(crumbs("/dashboard"), ["Operate", "Dashboard"]);
  assert.deepEqual(crumbs("/contacts"), ["Operate", "Contacts"]);
  assert.deepEqual(crumbs("/tool-calls"), ["Inspect", "Tool calls"]);
});

test("a page inside a section keeps its parent", () => {
  assert.deepEqual(crumbs("/agents/ag_0123456789ab"), ["Configure", "Agents", "Agent"]);
  assert.deepEqual(crumbs("/bulk/run_1"), ["Operate", "Bulk calls", "Run"]);
});

test("a Settings tab is named; an unknown one, or an unknown page, is not invented", () => {
  assert.deepEqual(crumbs("/settings", "?tab=billing"), ["Inspect", "Settings", "Billing"]);
  assert.deepEqual(crumbs("/settings", "?tab=<b>"), ["Inspect", "Settings"]);
  assert.deepEqual(crumbs("/nowhere"), []);
  assert.deepEqual(crumbs("/"), []);
});

test("another site's menu can be named, so the admin site's header reads its own sections", () => {
  const ADMIN = [["Money", [["topups", "wallet", "Top-ups"]]], ["Platform", [["orgs", "bulk", "Organizations"]]]];
  assert.deepEqual(crumbs("/topups", "", ADMIN), ["Money", "Top-ups"]);
  assert.deepEqual(crumbs("/orgs/o_1", "", ADMIN), ["Platform", "Organizations"]);
  assert.deepEqual(crumbs("/dashboard", "", ADMIN), []);
});
