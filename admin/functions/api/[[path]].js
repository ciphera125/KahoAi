// Cloudflare Pages Function: the browser keeps talking to its own address (/api/...), and this passes the
// request to the API. That keeps the sign-in cookie same-site, needs no CORS, and keeps the page's
// Content-Security-Policy at connect-src 'self'.
//
// The target is a setting (API_ORIGIN, https only), never taken from the request, so this cannot be
// turned into an open relay. Only /api paths reach it (the file's location).
const DROP = ["host", "cf-connecting-ip", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-real-ip", "forwarded"];

export async function onRequest({ request, env }) {
  const base = env.API_ORIGIN;
  if (!base || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) {
    return new Response(JSON.stringify({ error: "the API address is not set" }), { status: 503, headers: { "content-type": "application/json" } });
  }
  const url = new URL(request.url);
  const target = new URL(url.pathname + url.search, base);
  const headers = new Headers(request.headers);
  for (const h of DROP) headers.delete(h);
  // Overwritten here, so a visitor cannot choose the address the API sees.
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) headers.set("x-forwarded-for", ip);
  headers.set("x-forwarded-host", url.host);
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
    redirect: "manual",
  });
  const out = new Headers(upstream.headers);
  out.set("cache-control", "no-store");
  return new Response(upstream.body, { status: upstream.status, headers: out });
}
