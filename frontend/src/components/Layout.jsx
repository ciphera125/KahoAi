// The frame around every signed-in screen: the sidebar (real links), the
// notifications bell and the profile menu. <Outlet/> is the current page.
import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { get, patch, post } from "../api.js";
import { useAuth } from "../auth.jsx";
import { addPage, withDays } from "../feed.js";
import { LogoMark, Wordmark } from "../logo.jsx";
import { crumbs, NAV } from "../nav.js";
import Tour from "./Tour.jsx";
import { PLANS_EVENT, shouldShowFirstLoginPlans } from "../planPrompt.js";
import { markTourSeen, shouldAutoStartTour } from "../tour.js";
import { ago, Avatar, ErrorBoundary, Icon, initials, Modal, PasswordInput, useToast } from "../ui.jsx";
import { passwordForm } from "../profilePassword.js";
import { startPolling } from "../poll.js";
import { minutesBadge } from "../billing.js";
import { readTheme, toggleTheme } from "../theme.js";
import { shrinkPicture } from "../avatar.js";
import { DropPanel } from "./motion/Menu.jsx";
import { themeWipe } from "./motion/themeWipe.js";
import { Odometer } from "./motion/Odometer.jsx";
import { commitAll } from "./motion/undoStore.js";

const RAIL_KEY = "kaho.rail.open";
const readRail = () => { try { return localStorage.getItem(RAIL_KEY) === "1"; } catch { return false; } };

// The sidebar stays folded to icons; moving the cursor onto it opens it over the
// page, and the panel button pins it open (remembered on this browser). On a
// phone it is a drawer behind the menu button instead.
export default function Layout() {
  const { me, signOut } = useAuth();
  const [pinned, setPinned] = useState(readRail);
  const [peek, setPeek] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [profile, setProfile] = useState(false);
  const peekTimer = useRef();
  const location = useLocation();
  useEffect(() => { setDrawer(false); setPeek(false); }, [location.pathname]);
  useEffect(() => {
    if (!drawer) return undefined;
    const esc = (e) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [drawer]);
  const togglePin = () => setPinned((v) => { try { localStorage.setItem(RAIL_KEY, v ? "0" : "1"); } catch { /* private window */ } setPeek(false); return !v; });
  // Opens the moment the cursor reaches it: any delay reads as the sidebar being slow.
  const enter = () => { clearTimeout(peekTimer.current); setPeek(true); };
  const leave = () => { clearTimeout(peekTimer.current); peekTimer.current = setTimeout(() => setPeek(false), 200); };
  const open = pinned || peek || drawer;
  return (
    <div className={`shell${pinned ? " rail-pinned" : ""}${open ? " rail-wide" : ""}${peek && !pinned ? " rail-peek" : ""}`}>
      {drawer && <div className="rail-scrim" onClick={() => setDrawer(false)} />}
      <Tooltip.Provider delayDuration={80} skipDelayDuration={300}>
      <nav className={`rail${drawer ? " open" : ""}`} aria-label="Sections" onMouseEnter={enter} onMouseLeave={leave}>
        <div className="logo">
          <LogoMark size={30} />
          <div className="rail-text brand">
            <b><Wordmark /></b>
            <OrgSwitcher />
          </div>
          <button type="button" className="icon-btn rail-pin" onClick={togglePin} aria-label={pinned ? "Unpin the sidebar" : "Keep the sidebar open"} aria-pressed={pinned} title={pinned ? "Unpin sidebar" : "Keep sidebar open"}>
            <Icon name="panel" />
          </button>
          <button type="button" className="icon-btn drawer-close" onClick={() => setDrawer(false)} aria-label="Close menu"><Icon name="x" /></button>
        </div>
        <div className="rail-scroll">
          {NAV.map(([group, items]) => (
            <div key={group} className="nav-section">
              <div className="nav-group"><span className="rail-text">{group}</span></div>
              {items.map(([path, icon, label]) => <RailLink key={path} path={path} icon={icon} label={label} showTip={!open} />)}
            </div>
          ))}
        </div>
        <button type="button" className="me" onClick={() => setProfile(true)} data-label={me.name}>
          <Avatar name={me.name} avatar={me.avatar} />
          <div className="rail-text" style={{ minWidth: 0 }}>
            <div className="ellip me-name">{me.name}</div>
            <div className="muted ellip role">{roleLabel(me.role)} · {me.org_name}</div>
          </div>
        </button>
      </nav>
      </Tooltip.Provider>
      <main className="wrap">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setDrawer(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <span className="topbar-brand"><LogoMark size={26} waves={false} /><Wordmark /></span>
          <Crumbs />
          <span className="grow" />
          <MinutesBadge />
          <span className="topbar-sep" aria-hidden="true" />
          <div className="topbar-tools">
            <Bell />
            <TourButton />
            <ThemeToggle />
          </div>
        </header>
        <div className="inner">
          {me.support && (
            <div className="support-bar" role="status"><Icon name="eye" />
              <span>Kaho support is signed in as you. What is changed here is recorded as support.</span>
              <button type="button" className="ghost small-btn" onClick={signOut}>End support session</button></div>
          )}
          <motion.div key={location.pathname} className="page-enter" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18, ease: "easeOut" }}>
            <ErrorBoundary resetKey={location.pathname}><Outlet /></ErrorBoundary>
          </motion.div>
        </div>
      </main>
      {profile && <Profile onClose={() => setProfile(false)} />}
      <AutoTour />
    </div>
  );
}

function RailLink({ path, icon, label, showTip }) {
  const link = (
    <NavLink to={`/${path}`} className="nav-item">
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
          <span className="nav-icon"><Icon name={icon} /></span><span className="rail-text">{label}</span>
        </>
      )}
    </NavLink>
  );
  if (!showTip) return link;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
      <Tooltip.Portal><Tooltip.Content side="right" sideOffset={12} className="tip">{label}<Tooltip.Arrow className="tip-arrow" /></Tooltip.Content></Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** The organization name under KahoAI: switch to another of yours, make a new
 * one (a separate environment), or join one with an invite code. */
export function OrgSwitcher() {
  const { me } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [orgs, setOrgs] = useState([]);
  const [form, setForm] = useState(null); // "create" | "join"
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef();
  useEffect(() => {
    if (!open) return undefined;
    get("/api/orgs").then(setOrgs).catch(() => {});
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  // A full reload: every screen's data belongs to the organization it was loaded for.
  const land = () => window.location.assign("/dashboard");
  const switchTo = async (o) => {
    if (o.current) return setOpen(false);
    try { await commitAll(); await post(`/api/orgs/${o.id}/switch`); land(); } catch (e) { toast(e.message, true); }
  };
  const submit = async () => {
    if (!text.trim()) return toast(form === "create" ? "Give it a name." : "Enter the invite code.", true);
    setBusy(true);
    try {
      await commitAll(); // waiting deletes belong to the organization being left
      if (form === "create") await post("/api/orgs", { name: text.trim() });
      else await post("/api/orgs/join", { invite: text.trim() });
      land();
    } catch (e) { toast(e.message, true); setBusy(false); }
  };
  return (
    <div className="org-switch" ref={ref}>
      <button type="button" className="org-name" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} title="Switch organization">
        <span className="ellip">{me.org_name}</span><Icon name="updown" />
      </button>
      <DropPanel open={open} align="start" className="menu org-menu" role="menu">
          <div className="menu-label">Your organizations</div>
          {orgs.map((o) => (
            <button type="button" key={o.id} role="menuitemradio" aria-checked={o.current} onClick={() => switchTo(o)}>
              <span className="org-row"><span className="org-dot">{initials(o.name)}</span><span className="ellip">{o.name}</span></span>
              <span className="muted role">{o.current ? <Icon name="check" /> : o.role}</span>
            </button>
          ))}
          <div className="menu-sep" />
          <button type="button" onClick={() => { setForm("create"); setText(""); setOpen(false); }}><span className="org-row"><Icon name="plus" />New organization</span></button>
          <button type="button" onClick={() => { setForm("join"); setText(""); setOpen(false); }}><span className="org-row"><Icon name="team" />Join with an invite code</span></button>
      </DropPanel>
      {form && (
        <Modal title={form === "create" ? "New organization" : "Join an organization"} onClose={() => setForm(null)}>
          <p className="sub" style={{ marginBottom: "var(--s4)" }}>{form === "create"
            ? "A separate environment with its own agents, contacts, numbers, calls and team. You are its admin; invite people to it from Settings, then People."
            : "Enter the invite code someone in that organization gave you. You join it with the role the code was made for, and keep your other organizations."}</p>
          <div className="field">
            <label className="f" htmlFor="org-text">{form === "create" ? "Name" : "Invite code"}</label>
            <input id="org-text" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} autoFocus
              maxLength={form === "create" ? 80 : 100} placeholder={form === "create" ? "Acme staging" : "From your teammate"} autoComplete="off" />
          </div>
          <div className="actions" style={{ justifyContent: "flex-end" }}>
            <button className="ghost" onClick={() => setForm(null)}>Cancel</button>
            <button className="primary" onClick={submit} disabled={busy}>{form === "create" ? "Create and switch" : "Join"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** The minutes this organization has left, always in view, to the left of the theme switch. With no open plan it
 * shows 0 minutes and a way to choose one; otherwise it leads to Billing. */
function MinutesBadge() {
  const navigate = useNavigate();
  const { me, refresh } = useAuth();
  const [s, setS] = useState(null);
  const wasLocked = Boolean(me?.billing?.locked);
  // When the plan opens or closes since this page loaded, tell the app, so everything that depends on it updates.
  const load = useCallback(() => get("/api/billing/summary")
    .then((x) => { setS(x); if (Boolean(x.locked) !== wasLocked) refresh(); }).catch(() => {}), [refresh, wasLocked]);
  useEffect(() => { load(); return startPolling(load, 60000); }, [load]);
  // A top-up confirmation or a call's end changes the balance: look again when the bell hears of billing news.
  useEffect(() => {
    const again = () => load();
    window.addEventListener("kaho:billing-changed", again);
    return () => window.removeEventListener("kaho:billing-changed", again);
  }, [load]);
  const b = minutesBadge(s);
  if (!b) return null;
  // One quiet group: the minutes (with the plan's name beside them), then what needs doing. Waiting for payment is a
  // status, not a button; only choosing a plan, something the person can do, is drawn as an action.
  return (
    <div className="plan-status">
      <button type="button" className={`minutes-badge ${b.level}`} title={b.title} aria-label={`${b.text} left${s.plan_name && !s.locked ? ` on the ${s.plan_name} plan` : ""}. ${b.title}`} onClick={() => navigate(b.target)}>
        <Icon name="clock" /><span className="mb-num"><Odometer value={b.text} /></span><span className="mb-word"> left</span>
        {!s.locked && s.plan_name && <span className="mb-plan">{s.plan_name}</span>}
      </button>
      {b.actionKind === "status" && <span className="pay-status" role="status" title={b.title}><i aria-hidden="true" />{b.action}</span>}
      {b.actionKind === "action" && <button type="button" className="ghost small-btn" title={b.title} onClick={() => navigate(b.target)}>{b.action}</button>}
    </div>
  );
}

/** Where this page sits: its section, the page, and a tab or child page when there is one. */
function Crumbs() {
  const { pathname, search } = useLocation();
  const parts = crumbs(pathname, search);
  if (!parts.length) return null;
  return (
    <nav className="crumbs" aria-label="You are here">
      {parts.map((p, i) => (
        <span key={i} className={i === parts.length - 1 ? "here" : undefined} aria-current={i === parts.length - 1 ? "page" : undefined}>
          {i > 0 && <Icon name="chevron" />}{p}
        </span>
      ))}
    </nav>
  );
}

// Dark unless this browser chose light (theme.js; public/theme-init.js applied it before the first paint).
// Even reading window.localStorage can throw (storage blocked), so it is fetched inside a try.
const storage = () => { try { return window.localStorage; } catch { return undefined; } };
function ThemeToggle() {
  const [theme, setTheme] = useState(() => readTheme(storage()));
  const dark = theme === "dark";
  const toggle = (e) => themeWipe(e.currentTarget, () => setTheme((t) => toggleTheme(t, document.documentElement, storage())));
  return (
    <button type="button" className="icon-btn" title={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggle}>
      <Icon name={dark ? "sun" : "moon"} />
    </button>
  );
}

// What each kind of notification is about, as an icon.
const ROLE_LABEL = { admin: "Admin", manager: "Manager", builder: "Agent builder", operator: "Caller", viewer: "Viewer" };
const roleLabel = (id) => ROLE_LABEL[id] ?? id;

const KIND_ICON = { call: "call", agent: "agent", prompt: "prompt", account: "team", error: "warn", lead: "contacts", billing: "wallet" };

function Bell() {
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const wrap = useRef();
  const panel = useRef();
  const end = useRef();
  const navigate = useNavigate();

  // The newest page, now and every half minute: new things appear on top without losing what was scrolled to.
  const refresh = useCallback(() => get("/api/notifications?limit=20").then((r) => {
    if (r.items.some((n) => n.unread && n.kind === "billing")) window.dispatchEvent(new Event("kaho:billing-changed"));
    setItems((have) => addPage(have, r.items));
    setNext((have) => (have === null && !ready ? r.next : have));
    setUnread(r.unread);
    setReady(true);
  }).catch(() => {}), [ready]);
  useEffect(() => { refresh(); return startPolling(refresh, 30000); }, [refresh]);
  // A person's own action (a top-up request, a withdrawal) is news at once, not in half a minute.
  useEffect(() => {
    const again = () => { refresh(); };
    window.addEventListener("kaho:notifications-changed", again);
    return () => window.removeEventListener("kaho:notifications-changed", again);
  }, [refresh]);

  const loadMore = useCallback(async () => {
    if (!next || loading) return;
    setLoading(true);
    try {
      const r = await get(`/api/notifications?limit=20&before=${encodeURIComponent(next)}`);
      setItems((have) => addPage(have, r.items));
      setNext(r.next);
    } catch { /* the next scroll tries again */ } finally { setLoading(false); }
  }, [next, loading]);

  // Reaching the bottom of the list brings the next page.
  useEffect(() => {
    if (!open || !next || typeof IntersectionObserver === "undefined" || !end.current) return undefined;
    const watch = new IntersectionObserver((seen) => { if (seen[0]?.isIntersecting) loadMore(); }, { root: panel.current, rootMargin: "120px" });
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [open, next, loadMore, items.length]);

  // Anywhere outside the panel, or Escape, closes it.
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const markRead = async () => {
    await post("/api/notifications/seen").catch(() => {});
    setItems((have) => have.map((n) => ({ ...n, unread: false })));
    setUnread(0);
  };
  const openItem = (n) => { setOpen(false); if (n.view) navigate(`/${n.view}`); };
  const rows = withDays(items);
  return (
    <div className="menu-wrap" ref={wrap}>
      <button type="button" className="icon-btn" title="Notifications" aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"} aria-haspopup="true" aria-expanded={open}
        onClick={() => setOpen((v) => !v)} style={{ position: "relative" }}>
        <Icon name="bell" />
        {unread > 0 && <span className="bell-count">{unread > 9 ? "9+" : unread}</span>}
      </button>
      <DropPanel open={open} className="menu notif-panel" panelRef={panel}>
          <div className="notif-head">
            <div><b>Notifications</b><div className="muted">{unread > 0 ? `${unread} new` : "You are all caught up"}</div></div>
            {unread > 0 && <button type="button" className="ghost small-btn notif-mark" onClick={markRead}><Icon name="check" />Mark all as read</button>}
          </div>
          {ready && rows.length === 0 && <div className="empty" style={{ padding: "var(--s6)" }}>Nothing yet. Things that happen in your organization show up here.</div>}
          {rows.map((n) => (
            <div key={n.id}>
              {n.day && <div className="notif-day">{n.day}</div>}
              <button type="button" className={`notif-item${n.unread ? " new" : ""}`} onClick={() => openItem(n)}>
                <span className="notif-icon"><Icon name={KIND_ICON[n.kind] ?? "bell"} /></span>
                <span className="notif-body">
                  <span className="notif-text">{n.text}</span>
                  <span className="notif-meta">{[n.actor, ago(n.at)].filter(Boolean).join(" · ")}</span>
                </span>
                {n.unread && <i className="notif-dot" aria-label="New" />}
              </button>
            </div>
          ))}
          <div ref={end} className="notif-end" aria-hidden={!next && !loading}>
            {loading && <span className="muted">Loading…</span>}
            {!next && !loading && rows.length > 0 && <span className="muted">That is everything.</span>}
          </div>
      </DropPanel>
    </div>
  );
}

function Profile({ onClose }) {
  const { me, refresh, signOut: onSignOut } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(me.name);
  const [savingName, setSavingName] = useState(false);
  const [changing, setChanging] = useState(false);
  const [cur, setCur] = useState(""); const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();
  const tidy = name.replace(/\s+/g, " ").trim();
  const save = async (body, done) => {
    try { await patch("/api/me/profile", body); await refresh(); toast(done); return true; }
    catch (e) { toast(e.message, true); return false; }
  };
  // A picture is made small in this browser first; the server checks it again before keeping it.
  const savePicture = async (file) => {
    if (!file) return;
    setBusy(true);
    try { await save({ avatar: await shrinkPicture(file) }, "Photo changed."); }
    catch (e) { toast(e.message, true); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const saveName = async () => { setSavingName(true); await save({ name: tidy }, "Name saved."); setSavingName(false); };
  const pw = passwordForm(me, cur, next);
  const changePassword = async () => {
    try { await post("/api/auth/password", pw.body); await refresh(); toast(pw.done); setChanging(false); setCur(""); setNext(""); }
    catch (e) { toast(e.message, true); }
  };
  return (
    <Modal title="Your profile" onClose={onClose}>
      <div className="profile-head">
        <Avatar name={me.name} avatar={me.avatar} className="big" />
        <div className="profile-photo">
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => savePicture(e.target.files?.[0])} />
          <button type="button" className="ghost" onClick={() => fileRef.current?.click()} disabled={busy} aria-busy={busy}>
            {busy ? <><span className="btn-spinner" aria-hidden="true" />Preparing…</> : <><Icon name="upload" />{me.avatar ? "Change photo" : "Upload photo"}</>}
          </button>
          {me.avatar && <button type="button" className="ghost" onClick={() => save({ avatar: null }, "Photo removed.")}><Icon name="trash" />Remove photo</button>}
        </div>
      </div>
      <div className="field">
        <label className="f" htmlFor="profile-name">Name</label>
        <div className="own-emoji">
          <input id="profile-name" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && tidy && tidy !== me.name && saveName()} />
          <button type="button" className="primary" onClick={saveName} disabled={!tidy || tidy === me.name || savingName}>Save</button>
        </div>
      </div>
      <div className="field">
        <label className="f" htmlFor="profile-email">Email</label>
        <input id="profile-email" value={me.email} readOnly disabled />
        <span className="hint">{roleLabel(me.role)} at {me.org_name}</span>
      </div>
      {changing ? (
        <div className="card">
          {pw.needsCurrent && <div className="field"><label className="f">Current password</label><PasswordInput value={cur} onChange={(e) => setCur(e.target.value)} /></div>}
          <div className="field"><label className="f">New password</label><PasswordInput value={next} onChange={(e) => setNext(e.target.value)} placeholder="At least 8 characters" /></div>
          <div className="actions"><button className="primary" onClick={changePassword} disabled={!pw.ready}>{pw.title}</button><button className="ghost" onClick={() => setChanging(false)}>Cancel</button></div>
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="ghost" onClick={() => setChanging(true)}><Icon name="shield" />{pw.title}</button>
          <span className="grow" />
          <button type="button" className="danger" onClick={onSignOut}><Icon name="out" />Sign out</button>
        </div>
      )}
    </Modal>
  );
}

/** Someone who has just signed up is walked through the Studio without having to find the tour (owner, 2026-12-12).
 * The plan popup waits for it, then opens: two things should not fight for a new person's first minute. */
function AutoTour() {
  const { me } = useAuth();
  const [open, setOpen] = useState(() => shouldAutoStartTour(me, window.localStorage));
  if (!open) return null;
  const done = () => {
    markTourSeen(me.id, window.localStorage);
    setOpen(false);
    if (shouldShowFirstLoginPlans(me.billing, me.id, window.localStorage)) window.dispatchEvent(new Event(PLANS_EVENT));
  };
  return <Tour onClose={done} />;
}

/** The question mark beside the theme switch: opens the guided tour of every page. */
function TourButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="icon-btn" title="Take the tour" aria-label="Take the tour of the Studio" onClick={() => setOpen(true)}>
        <Icon name="help" />
      </button>
      {open && <Tour onClose={() => setOpen(false)} />}
    </>
  );
}
