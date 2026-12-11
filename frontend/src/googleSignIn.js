// "Continue with Google": the button is a plain link to our own server, which sends the browser on to Google and
// back. When it comes back refused, the server adds ?google_error=<code>; only these codes have words here, so
// nothing from the address bar is ever shown as it is.

/** Where the button goes: our own start address, with the organization or invite code typed on the form. */
export function googleStartUrl({ organization = "", invite = "" } = {}) {
  const q = new URLSearchParams();
  const code = String(invite).trim(), org = String(organization).trim();
  if (code) q.set("invite", code); // joining a team: the team's organization, not a new one
  else if (org) q.set("organization", org);
  const s = q.toString();
  return `/api/auth/google/start${s ? `?${s}` : ""}`;
}

const TEXT = {
  cancelled: "Google sign-in was cancelled. Try again whenever you are ready.",
  exists: "This e-mail is already linked to a different Google account. Use that one, or sign in with your password.",
  unverified: "Google has not verified this e-mail address, so it cannot be used to sign in.",
  invite: "That invite code is not valid. Codes work once, for a week; ask for a new one.",
  organization: "The organization name is over 80 characters.",
  disabled: "This account has been switched off. Contact Kaho AI.",
  unconfigured: "Google sign-in is not set up on this server yet. Use your e-mail and password.",
  state: "That Google sign-in had expired or did not start here. Please try again.",
  token: "Google's answer could not be checked. Please try again.",
  google: "Google did not answer in time. Please try again.",
  server: "Something went wrong signing in with Google. Please try again.",
};

export const googleErrorText = (code) => (Object.hasOwn(TEXT, code) ? TEXT[code] : TEXT.server);

/** The refusal in this address, in words, once: the code is taken out of the address so a reload does not repeat it. */
export function takeGoogleError(loc = window.location, hist = window.history) {
  const params = new URLSearchParams(loc.search);
  const code = params.get("google_error");
  if (code === null) return null;
  params.delete("google_error");
  const rest = params.toString();
  hist.replaceState(null, "", `${loc.pathname}${rest ? `?${rest}` : ""}${loc.hash}`);
  return googleErrorText(code);
}
