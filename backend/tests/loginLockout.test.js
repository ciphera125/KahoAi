// A sign-in attempt is counted before the password is looked at, so a burst cannot all be checked.
import { beforeEach, describe, expect, it } from "vitest";
import * as User from "../src/models/User.js";
import * as Admin from "../src/models/Admin.js";
import { config } from "../src/config/env.js";
import { db, freshDb, owner } from "./helpers.js";

beforeEach(async () => { await freshDb(); });
const outcome = (p) => p.then(() => "in", (e) => (/Too many/.test(e.message) ? "locked" : /do not match/.test(e.message) ? "checked" : e.message));
const burst = async (n, one) => (await Promise.all(Array.from({ length: n }, (_, i) => outcome(one(i))))).reduce((a, k) => ({ ...a, [k]: (a[k] ?? 0) + 1 }), {});

describe("sign-in attempts at the same moment", () => {
  it("checks only five of fourteen for one account from one address", async () => {
    await owner();
    expect(await burst(14, (i) => User.checkPassword("asha@acme.in", `guess-${i}-xx`, undefined, "10.0.0.1"))).toEqual({ checked: 5, locked: 9 });
  });
  it("limits one address across many accounts", async () => {
    expect(await burst(40, (i) => User.checkPassword(`p${i}@x.in`, "guess-guess", undefined, "10.0.0.2"))).toEqual({ checked: 30, locked: 10 });
  });
  it("still lets the right password in after four typos, and forgets them", async () => {
    await owner();
    for (let i = 0; i < 4; i++) expect(await outcome(User.checkPassword("asha@acme.in", `typo-${i}-xx`, undefined, "10.0.0.3"))).toBe("checked");
    expect(await outcome(User.checkPassword("asha@acme.in", "correct horse", undefined, "10.0.0.3"))).toBe("in");
    expect((await db.query("SELECT count(*)::int AS n FROM login_failures WHERE key LIKE 'pair:%' OR key LIKE 'ip:%' AND at > now()")).rows[0].n).toBeLessThanOrEqual(4);
  });
  it("does not count a right password against the address", async () => {
    await owner();
    for (let i = 0; i < 35; i++) expect(await outcome(User.checkPassword("asha@acme.in", "correct horse", undefined, "10.0.0.4"))).toBe("in");
  });
  it("checks only five of fourteen on the admin site", async () => {
    config.ADMIN_EMAILS = config.ADMIN_EMAILS ?? "";
    expect(await burst(14, (i) => Admin.checkPassword("boss@kaho.test", `guess-${i}-xx`, "10.0.0.5"))).toEqual({ checked: 5, locked: 9 });
  });
});
