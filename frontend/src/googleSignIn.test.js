import { test } from "node:test";
import assert from "node:assert/strict";
import { googleErrorText, googleStartUrl, takeGoogleError } from "./googleSignIn.js";

test("the button goes to our own start address, carrying only the organization and invite typed", () => {
  assert.equal(googleStartUrl(), "/api/auth/google/start");
  assert.equal(googleStartUrl({ organization: "  Bright Loans ", invite: "" }), "/api/auth/google/start?organization=Bright+Loans");
  assert.equal(googleStartUrl({ organization: "Acme", invite: " code1 " }), "/api/auth/google/start?invite=code1");
  assert.equal(googleStartUrl({ organization: "a&b=c" }), "/api/auth/google/start?organization=a%26b%3Dc");
});

test("every code the server sends back has plain words, and anything else gets a general message", () => {
  for (const code of ["cancelled", "exists", "unverified", "invite", "state", "token", "google", "disabled", "unconfigured", "organization", "server"]) {
    const t = googleErrorText(code);
    assert.ok(t && t.length > 10, code);
    assert.ok(!t.includes(code === "server" ? "server_" : "<"));
  }
  assert.equal(googleErrorText("<script>alert(1)</script>"), googleErrorText("server"));
  assert.match(googleErrorText("exists"), /password/i);
});

test("the error is read once from the address and removed from it", () => {
  let replaced = null;
  const loc = { search: "?google_error=exists", pathname: "/", hash: "" };
  const hist = { replaceState: (_s, _t, url) => { replaced = url; } };
  assert.equal(takeGoogleError(loc, hist), googleErrorText("exists"));
  assert.equal(replaced, "/");
  assert.equal(takeGoogleError({ search: "", pathname: "/", hash: "" }, hist), null);
  assert.equal(takeGoogleError({ search: "?x=1&google_error=state", pathname: "/calls", hash: "" }, hist), googleErrorText("state"));
  assert.equal(replaced, "/calls?x=1");
});
