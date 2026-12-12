import assert from "node:assert/strict";
import { test } from "node:test";
import { passwordForm } from "./profilePassword.js";

test("an account without a password sets one, with no current password asked", () => {
  const f = passwordForm({ has_password: false }, "", "long enough");
  assert.deepEqual([f.title, f.needsCurrent, f.ready, f.body], ["Set a password", false, true, { new: "long enough" }]);
});
test("an account with a password needs the current one", () => {
  assert.equal(passwordForm({ has_password: true }, "", "long enough").ready, false);
  assert.deepEqual(passwordForm({ has_password: true }, "old", "long enough").body, { current: "old", new: "long enough" });
  assert.equal(passwordForm({ has_password: true }, "old", "short").ready, false);
});
