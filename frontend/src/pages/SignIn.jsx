// Sign in, or create an account. Creating one without an invite starts a new
// organization (you are its admin); with an invite you join that organization.
import { LogoMark, Wordmark } from "../logo.jsx";
import { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { useAuth } from "../auth.jsx";
import { PasswordInput, useToast } from "../ui.jsx";
import { googleStartUrl, takeGoogleError } from "../googleSignIn.js";

const ERR_FIELDS = {
  name: /name/i, email: /email/i, password: /password/i,
  organization: /organization/i, invite: /invite/i,
};

function fieldFor(msg) {
  for (const [k, re] of Object.entries(ERR_FIELDS)) if (re.test(msg)) return k;
  return null;
}

export default function SignIn() {
  const { setMe } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState("in");
  const [hasAccounts, setHasAccounts] = useState(true);
  const [busy, setBusy] = useState(false);
  const [fieldErr, setFieldErr] = useState({});
  const [haveCode, setHaveCode] = useState(false);
  const [f, setF] = useState({ name: "", organization: "", email: "", password: "", invite: "" });
  // Back from Google refused: say why, once (the code is taken out of the address).
  const [googleErr] = useState(() => takeGoogleError());
  const set = (k) => (e) => { setF((v) => ({ ...v, [k]: e.target.value })); setFieldErr((v) => ({ ...v, [k]: null })); };

  useEffect(() => { get("/api/auth/state").then((s) => { setHasAccounts(s.has_accounts); if (!s.has_accounts) setMode("up"); }).catch(() => {}); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setFieldErr({});
    setBusy(true);
    try {
      const code = haveCode ? f.invite.trim() : "";
      if (mode === "in") {
        await post("/api/auth/login", { email: f.email, password: f.password });
        // Someone with an account who was handed a code joins that team as soon as they are in.
        if (code) {
          try { await post("/api/orgs/join", { invite: code }); }
          catch (err) { toast(`You are signed in, but the code did not work: ${err.message}`, true); }
        }
      } else await post("/api/auth/signup", { name: f.name, organization: code ? undefined : f.organization || undefined, email: f.email, password: f.password, invite: code || undefined });
      setMe(await get("/api/me"));
    } catch (err) {
      const field = fieldFor(err.message);
      if (field) setFieldErr({ [field]: err.message });
      else toast(err.message, true);
    } finally { setBusy(false); }
  };

  const err = (k) => fieldErr[k] ? "err" : "";
  const joining = mode === "up" && haveCode && !!f.invite.trim();
  return (
    <div className="auth">
      <div className="card auth-card">
        <div className="logo" style={{ marginBottom: "var(--s5)" }}><LogoMark size={48} /><b><Wordmark /> <span className="studio-tag">Studio</span></b></div>
        <h1>{mode === "in" ? "Welcome back" : joining ? "Join your team" : "Create your organization"}</h1>
        <div className="sub">{mode === "in" ? "Sign in to run your calling agents." : joining ? "You have an invite code from your team." : "You will be its admin. Invite your team after."}</div>
        {googleErr && <div className="google-err" role="alert">{googleErr}</div>}
        <div className="tabs" role="tablist">
          <button type="button" className={mode === "in" ? "on" : ""} onClick={() => { setMode("in"); setFieldErr({}); }}>Sign in</button>
          <button type="button" className={mode === "up" ? "on" : ""} onClick={() => { setMode("up"); setFieldErr({}); }}>Create account</button>
        </div>
        <form onSubmit={submit} autoComplete="on">
          <label className="check code-ask">
            <input type="checkbox" checked={haveCode} onChange={(e) => { setHaveCode(e.target.checked); setFieldErr({}); }} />
            <span><b>Do you have an invite code?</b><span className="hint" style={{ display: "block" }}>A teammate sends it to you. Enter it to join their team instead of starting a new one.</span></span>
          </label>
          {haveCode && (
            <div className="field">
              <label className="f">Invite code</label>
              <input className={err("invite")} value={f.invite} onChange={set("invite")} placeholder="Paste the code here" autoComplete="off" autoFocus />
              {fieldErr.invite && <span className="field-err">{fieldErr.invite}</span>}
            </div>
          )}
          {mode === "up" && (
            <>
              <div className="field">
                <label className="f">Your name</label>
                <input className={err("name")} value={f.name} onChange={set("name")} autoComplete="name" placeholder="Asha Rao" required />
                {fieldErr.name && <span className="field-err">{fieldErr.name}</span>}
              </div>
              {!joining && <div className="field">
                <label className="f">Organization name</label>
                <input className={err("organization")} value={f.organization} onChange={set("organization")} placeholder="Acme Finance" required />
                {fieldErr.organization && <span className="field-err">{fieldErr.organization}</span>}
              </div>}
            </>
          )}
          <div className="field">
            <label className="f">Email</label>
            <input className={err("email")} type="email" value={f.email} onChange={set("email")} autoComplete="email" placeholder="you@company.com" required />
            {fieldErr.email && <span className="field-err">{fieldErr.email}</span>}
          </div>
          <div className="field">
            <label className="f">Password</label>
            <PasswordInput className={err("password")} value={f.password} onChange={set("password")} autoComplete={mode === "in" ? "current-password" : "new-password"} placeholder="At least 8 characters" required />
            {fieldErr.password && <span className="field-err">{fieldErr.password}</span>}
          </div>
          <div className="actions">
            <button type="submit" className="primary xl" style={{ width: "100%" }} disabled={busy}>
              {busy && <span className="spinner btn-spinner" />}
              {mode === "in" ? (haveCode ? "Sign in and join" : "Sign in") : joining ? "Join the team" : "Create organization"}
            </button>
          </div>
        </form>
        <div className="or-line"><span>or</span></div>
        <a className="google-btn" href={googleStartUrl({ organization: mode === "up" ? f.organization : "", invite: haveCode ? f.invite : "" })}>
          <GoogleG /> {mode === "in" ? "Continue with Google" : joining ? "Join with Google" : "Sign up with Google"}
        </a>
        {mode === "up" && !joining && <p className="hint" style={{ marginTop: "var(--s2)" }}>With Google you only need the organization name above; it is named after you if left empty.</p>}
        {mode === "up" && !hasAccounts && <p className="hint" style={{ marginTop: "var(--s4)" }}>This is the first account on this server.</p>}
      </div>
    </div>
  );
}

/** Google's "G" mark, as Google's sign-in branding guidelines ask for on the button. */
function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
