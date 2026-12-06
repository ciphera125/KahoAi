// The Cloudflare Pages Function that carries /api to the API. It is the one piece of our own
// code that sits between the public internet and the Studio's session, so it is tested like one:
// it must never take its target from the request, and never let a visitor choose the address
// the API sees.
import assert from "node:assert/strict";
import test from "node:test";
import { onRequest } from "../functions/api/[[path]].js";

const API = "https://api.kahoai.in";

/** Runs the function with fetch replaced, and returns what it tried to send upstream. */
async function run(request, env = { API_ORIGIN: API }) {
  const real = globalThis.fetch;
  let sent = null;
  globalThis.fetch = (url, init) => {
    sent = { url: String(url), init };
    return Promise.resolve(new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
  };
  try {
    const response = await onRequest({ request, env });
    return { sent, response };
  } finally {
    globalThis.fetch = real;
  }
}

test("a header cannot redirect the Studio's traffic to another server", async () => {
  const request = new Request("https://app.kahoai.in/api/me", {
    headers: { "x-api-origin": "https://evil.example.com", "x-forwarded-host": "evil.example.com" },
  });
  const { sent } = await run(request);
  assert.ok(sent.url.startsWith(API), `went to ${sent.url}`);
});

test("the path and query are passed to the configured API, unchanged", async () => {
  const { sent } = await run(new Request("https://app.kahoai.in/api/calls?limit=5"));
  assert.equal(sent.url, `${API}/api/calls?limit=5`);
});

test("with no API address set, it refuses instead of guessing", async () => {
  const { sent, response } = await run(new Request("https://app.kahoai.in/api/me"), {});
  assert.equal(sent, null);
  assert.equal(response.status, 503);
});

test("a plain-http or odd API address is refused", async () => {
  for (const bad of ["http://api.kahoai.in", "https://api.kahoai.in/@evil.com", "javascript:alert(1)", " https://api.kahoai.in"]) {
    const { sent, response } = await run(new Request("https://app.kahoai.in/api/me"), { API_ORIGIN: bad });
    assert.equal(sent, null, `${bad} must not be used`);
    assert.equal(response.status, 503);
  }
});

test("a visitor cannot choose the address the API sees", async () => {
  const request = new Request("https://app.kahoai.in/api/me", {
    headers: { "x-forwarded-for": "1.2.3.4", "x-real-ip": "1.2.3.4", "x-forwarded-host": "evil.com", "cf-connecting-ip": "203.0.113.9" },
  });
  const { sent } = await run(request);
  assert.equal(sent.init.headers.get("x-forwarded-for"), "203.0.113.9");
  assert.equal(sent.init.headers.get("x-forwarded-host"), "app.kahoai.in");
  assert.equal(sent.init.headers.get("x-real-ip"), null);
});

test("the host header is not forwarded, so the API applies its own host check", async () => {
  const { sent } = await run(new Request("https://app.kahoai.in/api/me"));
  assert.equal(sent.init.headers.get("host"), null);
});

test("the sign-in cookie and the page's origin do reach the API", async () => {
  const request = new Request("https://app.kahoai.in/api/me", {
    method: "POST",
    headers: { cookie: "kaho_session=abc", origin: "https://app.kahoai.in", "content-type": "application/json" },
    body: "{}",
  });
  const { sent } = await run(request);
  assert.equal(sent.init.headers.get("cookie"), "kaho_session=abc");
  assert.equal(sent.init.headers.get("origin"), "https://app.kahoai.in");
  assert.equal(sent.init.method, "POST");
});

test("a redirect from the API is handed back, never followed here", async () => {
  const { sent } = await run(new Request("https://app.kahoai.in/api/me"));
  assert.equal(sent.init.redirect, "manual");
});

test("answers are never cached", async () => {
  const { response } = await run(new Request("https://app.kahoai.in/api/me"));
  assert.equal(response.headers.get("cache-control"), "no-store");
});
