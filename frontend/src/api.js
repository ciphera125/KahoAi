// One place every request goes through, so headers, errors and sign-out are
// handled the same way everywhere. Cookies are sent (the session lives in an
// HttpOnly cookie); a 401 means the session ended, handled by the auth layer.
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };
// A 402 with a `subscription_*` code means the organization's plan is not open, so a change was refused: the page
// asks who is signed in again (the minutes badge updates), and the error's own words say to choose a plan.
let onPaymentRequired = (_code) => {};
export const setPaymentRequiredHandler = (fn) => { onPaymentRequired = fn; };

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data || {};
  }
}

export async function api(method, path, body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      keepalive: method === "DELETE", // a delete waiting on "Undo" is still sent if the page is being closed
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  }
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith("/api/auth/")) {
    onUnauthorized();
    throw new ApiError("Please sign in again.", 401, data);
  }
  if (res.status === 402 && typeof data.code === "string" && data.code.startsWith("subscription_")) onPaymentRequired(data.code);
  if (!res.ok) throw new ApiError(data.error || `Something went wrong (HTTP ${res.status})`, res.status, data);
  return data;
}

export const get = (p) => api("GET", p);
export const post = (p, b) => api("POST", p, b);
export const put = (p, b) => api("PUT", p, b);
export const patch = (p, b) => api("PATCH", p, b);
export const del = (p, b) => api("DELETE", p, b);
