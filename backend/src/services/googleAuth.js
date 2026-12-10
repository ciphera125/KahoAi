// "Continue with Google": OpenID Connect's authorization-code flow, server side.
//
// 1. start: a random state (against forged returns, login CSRF) and nonce (against a replayed ID token) are
//    sealed with SECRETS_KEY into a short HttpOnly cookie, and the browser goes to Google.
// 2. callback: the state Google hands back must match the sealed one; the code is exchanged at Google's
//    token endpoint with our secret and our own return address (never one from the request), under a deadline.
// 3. The ID token came straight from Google's token endpoint over TLS, which OpenID Connect Core 3.1.3.7(6)
//    accepts in place of checking its signature; its claims are still checked: issuer, audience, expiry, nonce,
//    a subject, and an e-mail Google says is verified.
// No Google token is kept; only the account's Google id (`sub`) is stored.
import { config } from "../config/env.js";
import { decryptJson, encryptJson, safeEqual, token } from "../utils/crypto.js";

export const FLOW_COOKIE = "kaho_google";
export const FLOW_PATH = "/api/auth/google";
export const FLOW_SECS = 600;
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
const TOKEN_TIMEOUT_MS = 8000;
const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,24}$/;

/** A failure with one of a fixed set of codes: only these ever reach the address bar, never provider text. */
export class GoogleError extends Error {
  constructor(code, detail = code) { super(detail); this.code = code; }
}

export const configured = () => Boolean(config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET);
export const redirectUri = () => `${config.studioUrl.replace(/\/+$/, "")}${FLOW_PATH}/callback`;

/** Where to send the browser, and the sealed cookie value that must come back with it. */
export function begin({ organization = "", invite = "" } = {}) {
  const state = token(32), nonce = token(32);
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: config.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: "code",
    scope: "openid email profile", state, nonce, prompt: "select_account",
  }).toString();
  const sealed = encryptJson({ state, nonce, organization, invite, at: Date.now() });
  return { url: url.toString(), sealed };
}

/** The flow this browser started, if `state` is the one it was given and it is still fresh; otherwise null. */
export function resume(sealed, state) {
  if (typeof sealed !== "string" || sealed.length > 4096 || typeof state !== "string" || !state) return null;
  let flow;
  try { flow = decryptJson(sealed); } catch { return null; }
  if (!flow?.state || !safeEqual(flow.state, state)) return null;
  if (!(Date.now() - Number(flow.at) < FLOW_SECS * 1000)) return null;
  return flow;
}

/** Google's answer for this code: the checked claims of the person who signed in. */
export async function exchange(code, nonce) {
  if (typeof code !== "string" || !code || code.length > 2048) throw new GoogleError("google", "no code");
  let res;
  try {
    res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
      body: new URLSearchParams({ code, client_id: config.GOOGLE_CLIENT_ID, client_secret: config.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri(), grant_type: "authorization_code" }).toString(),
      signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
      redirect: "error",
    });
  } catch {
    throw new GoogleError("google", "token endpoint did not answer");
  }
  if (!res.ok) throw new GoogleError("google", `token endpoint answered ${res.status}`);
  const body = await res.json().catch(() => null);
  return checkClaims(claimsOf(body?.id_token), nonce);
}

function claimsOf(idToken) {
  const parts = typeof idToken === "string" ? idToken.split(".") : [];
  if (parts.length !== 3) throw new GoogleError("token", "no ID token");
  try { return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")); }
  catch { throw new GoogleError("token", "unreadable ID token"); }
}

export function checkClaims(c, nonce) {
  const now = Date.now() / 1000;
  const aud = Array.isArray(c?.aud) ? c.aud : [c?.aud];
  if (!c || !ISSUERS.has(c.iss)) throw new GoogleError("token", "wrong issuer");
  if (!aud.includes(config.GOOGLE_CLIENT_ID) || (aud.length > 1 && c.azp !== config.GOOGLE_CLIENT_ID)) throw new GoogleError("token", "wrong audience");
  if (!(Number(c.exp) > now)) throw new GoogleError("token", "expired");
  if (typeof c.nonce !== "string" || !safeEqual(c.nonce, nonce)) throw new GoogleError("token", "wrong nonce");
  if (typeof c.sub !== "string" || !/^[0-9A-Za-z_-]{1,255}$/.test(c.sub)) throw new GoogleError("token", "no subject");
  const email = String(c.email ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) throw new GoogleError("token", "no e-mail");
  if (c.email_verified !== true && c.email_verified !== "true") throw new GoogleError("unverified");
  const name = String(c.name ?? "").split(/\s+/).filter(Boolean).join(" ").slice(0, 80) || email.split("@")[0].slice(0, 80);
  return { sub: c.sub, email, name };
}

/** A request URL as it may be logged: Google's code and our state are single-use, but still never written down. */
export const maskUrl = (url) => String(url).replace(/([?&](?:code|state)=)[^&#]*/g, "$1***");
