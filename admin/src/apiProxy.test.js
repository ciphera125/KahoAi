// The admin site carries /api to the API with the same Pages Function as the Studio. One copy of the
// logic, tested once (frontend/src/apiProxy.test.js): this checks the two copies have not drifted,
// so a fix to one can never silently miss the admin site, which is the more dangerous of the two.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

test("the admin site's API proxy is the same code as the Studio's", () => {
  assert.equal(read("../functions/api/[[path]].js"), read("../../frontend/functions/api/[[path]].js"));
});
