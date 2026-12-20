// Everyone with an account, across every organization. Switch an account off (its sessions end at once), switch it
// back on, or give someone a temporary password. A temporary password is shown once, here, and never written down.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { get, post, qs } from "../api.js";
import { serverView } from "../../../frontend/src/paginate.js";
import { Modal, Pager, Spinner, useConfirm, useToast, ago } from "../../../frontend/src/ui.jsx";
import { Head, useDebounced } from "../parts.jsx";
import { GlideTabs } from "../../../frontend/src/components/motion/GlideTabs.jsx";
import { Handoff, RowsSkeleton } from "../../../frontend/src/components/motion/Skeleton.jsx";

export default function People() {
  const toast = useToast();
  const [confirm, confirmNode] = useConfirm();
  const [q, setQ] = useState("");
  const find = useDebounced(q);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [d, setD] = useState(null);
  const [fresh, setFresh] = useState(null);
  const [tab, setTab] = useState("studio");
  const load = useCallback(() => get(`/users${qs({ q: find, page, per_page: size })}`).then(setD).catch((e) => toast(e.message, true)), [find, page, size, toast]);
  useEffect(() => { setPage(1); }, [find, size]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (u) => {
    if (!u.disabled && !(await confirm({ title: `Switch off ${u.name}?`, text: "They are signed out everywhere at once and cannot sign in until you switch the account back on. Nothing is deleted.", ok: "Switch it off" }))) return;
    try { await post(`/users/${u.id}/${u.disabled ? "enable" : "disable"}`); toast(u.disabled ? "Switched on." : "Switched off."); await load(); } catch (e) { toast(e.message, true); }
  };
  const [changing, setChanging] = useState(null); // { who, admin }
  return (
    <section>
      <Head title="People" sub="Two kinds of account, each with its own password." />
      <GlideTabs label="Kind of account" style={{ marginBottom: "var(--s4)" }} items={[["studio", "Studio accounts"], ["admin", "Admin accounts"]]} value={tab} onChange={setTab} />
      <p className="hint" style={{ marginBottom: "var(--s3)" }}>{tab === "studio"
        ? "Customers and their teams, who sign in to the Studio. Changing a password here changes it for the Studio only."
        : "Kaho staff, who sign in to this admin site. Changing a password here changes it for the admin site only. The same e-mail may also have a Studio account, with a different password."}</p>
      {tab === "admin" && !d && <Spinner />}
      {tab === "admin" && d?.staff?.length > 0 && (
        <div className="card list">
          <div className="list-bar"><b>Admin accounts</b><span className="grow" /><span className="muted">{d.staff.length} admin{d.staff.length === 1 ? "" : "s"}</span></div>
          <div className="table-wrap"><table className="rows"><thead><tr><th>Person</th><th>Last signed in</th><th>Account</th><th /></tr></thead>
            <tbody>{d.staff.map((a) => (
              <tr key={a.id}><td><b>{a.name}</b><div className="hint">{a.email}</div></td>
                <td>{a.last_login_at ? ago(a.last_login_at) : "never"}</td>
                <td><span className={`pill ${a.disabled ? "failed" : "active"}`}>{a.disabled ? "Switched off" : "On"}</span></td>
                <td><div className="row-actions"><button type="button" className="ghost small-btn" onClick={() => setChanging({ who: a, admin: true })}>Reset password</button></div></td></tr>))}</tbody></table></div>
        </div>
      )}
      {tab === "studio" && (<>
      <div className="card list">
        <div className="list-bar"><input type="search" value={q} placeholder="Search by name or e-mail" aria-label="Search people" onChange={(e) => setQ(e.target.value)} />
          <span className="grow" /><span className="muted">{d ? `${d.total.toLocaleString("en-IN")} found` : ""}</span></div>
        <Handoff ready={!!d} skeleton={<RowsSkeleton />}>{() => d.users.length === 0 ? <div className="empty">Nobody matches.</div> : (
          <div className="table-wrap"><table className="rows"><thead><tr><th>Person</th><th>Organizations</th><th>Last signed in</th><th>Account</th><th /></tr></thead>
            <tbody>{d.users.map((u) => (
              <tr key={u.id}><td><b>{u.name}</b><div className="hint">{u.email}</div></td>
                <td>{u.orgs.map((o) => <div key={o.id}><Link to={`/orgs/${o.id}`}>{o.name}</Link> <span className="hint">{o.role}</span></div>)}</td>
                <td>{u.last_login_at ? ago(u.last_login_at) : "never"}</td>
                <td><span className={`pill ${u.disabled ? "failed" : "active"}`}>{u.disabled ? "Switched off" : "On"}</span></td>
                <td><div className="row-actions"><button type="button" className="ghost small-btn" onClick={() => toggle(u)}>{u.disabled ? "Switch on" : "Switch off"}</button>
                  <button type="button" className="ghost small-btn" onClick={() => setChanging({ who: u, admin: false })}>Reset password</button></div></td></tr>))}</tbody></table></div>
        )}</Handoff>
      </div>
      {d && <Pager view={serverView({ page: d.page, total: d.total, size: d.per_page })} size={d.per_page} onPage={setPage} onSize={(x) => { setSize(x); setPage(1); }} />}
      </>)}
      {changing && <SetPassword {...changing} onClose={() => setChanging(null)} onMade={setFresh} />}
      {fresh && <TempPassword who={fresh} onClose={() => setFresh(null)} />}
      {confirmNode}
    </section>
  );
}

/** The admin types the new password. For a Studio account it may be left empty, and one is made up. */
export function SetPassword({ who, admin, onClose, onMade }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const min = 8;
  const ok = password.length >= min || (!admin && password === "");
  const save = async () => {
    try {
      const out = await post(admin ? `/admins/${who.id}/password` : `/users/${who.id}/reset-password`, { password });
      onClose();
      if (out.temporary_password) onMade(out);
      else toast(`Password changed for ${who.name}. They sign in with the new one.`);
    } catch (e) { toast(e.message, true); }
  };
  return (
    <Modal title={`New password for ${who.name}`} onClose={onClose}>
      <p className="sub">{who.email}. The old password stops working and they are signed out everywhere.</p>
      <div className="field"><label className="f" htmlFor="new-pass">New password</label>
        <input id="new-pass" type={show ? "text" : "password"} value={password} autoFocus autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ok && save()} />
        <span className="hint">At least {min} characters.{admin ? "" : " Leave it empty to have one made for you."}</span></div>
      <label className="hint"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show it</label>
      <div className="actions" style={{ justifyContent: "flex-end" }}><button type="button" className="ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="primary" disabled={!ok} onClick={save}>Save password</button></div>
    </Modal>
  );
}

/** Shown once. Give it to the person over a channel you trust; it is not stored anywhere readable. */
export function TempPassword({ who, onClose }) {
  const toast = useToast();
  return (
    <Modal title="Temporary password" onClose={onClose}>
      <p className="sub">For <b>{who.name}</b> ({who.email}). Give it to them now; this window is the only place it is ever shown.</p>
      <code className="temp-pass">{who.temporary_password}</code>
      <div className="actions" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="ghost" onClick={() => navigator.clipboard.writeText(who.temporary_password).then(() => toast("Copied."), () => toast("Could not copy; select it instead.", true))}>Copy</button>
        <button type="button" className="primary" onClick={onClose}>Done</button>
      </div>
    </Modal>
  );
}
