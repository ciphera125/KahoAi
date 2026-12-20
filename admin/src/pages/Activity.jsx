// Everyone on the platform and everything they have done: who signed up, who signed in, and every
// change since, across every organization. Nothing is hidden or shortened here: an admin looking
// into a complaint has to see exactly what was recorded.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { get, qs } from "../api.js";
import { serverView } from "../../../frontend/src/paginate.js";
import { Pager, useToast, ago } from "../../../frontend/src/ui.jsx";
import { Head, useDebounced } from "../parts.jsx";
import { Handoff, RowsSkeleton } from "../../../frontend/src/components/motion/Skeleton.jsx";

const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

export default function Activity() {
  const toast = useToast();
  const [who, setWho] = useState(null); // the person being looked at, or everyone
  return (
    <section>
      <Head title="What people do" sub="Everyone with an account, and every action they have taken. Shown exactly as it was recorded." />
      <People onPick={setWho} picked={who} toast={toast} />
      <Feed who={who} onClear={() => setWho(null)} toast={toast} />
      <Errors who={who} toast={toast} />
    </section>
  );
}

function People({ onPick, picked, toast }) {
  const [q, setQ] = useState("");
  const find = useDebounced(q);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [d, setD] = useState(null);
  const load = useCallback(() => get(`/activity/people${qs({ q: find, page, per_page: size })}`).then(setD)
    .catch((e) => toast(e.message, true)), [find, page, size, toast]);
  useEffect(() => { setPage(1); }, [find, size]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="card list">
      <div className="list-bar">
        <input type="search" value={q} placeholder="Search by name, e-mail or organization" aria-label="Search people" onChange={(e) => setQ(e.target.value)} />
        <span className="grow" /><span className="muted">{d ? `${d.total.toLocaleString("en-IN")} with an account` : ""}</span>
      </div>
      <Handoff ready={!!d} skeleton={<RowsSkeleton />}>{() => d.people.length === 0 ? <div className="empty">Nobody matches.</div> : (
        <div className="table-wrap"><table className="rows">
          <thead><tr><th>Person</th><th>Organization</th><th>Signed up</th><th>Last signed in</th><th>Actions</th><th /></tr></thead>
          <tbody>{d.people.map((p) => (
            <tr key={p.id} className={picked?.id === p.id ? "picked" : undefined}>
              <td><b>{p.name}</b><div className="hint">{p.email}</div></td>
              <td>{p.org_id ? <Link to={`/orgs/${p.org_id}`}>{p.org_name}</Link> : <span className="hint">none</span>}<div className="hint">{p.role}</div></td>
              <td>{when(p.created_at)}</td>
              <td>{p.last_login_at ? ago(p.last_login_at) : <span className="hint">never</span>}</td>
              <td>{p.actions.toLocaleString("en-IN")}{p.last_action_at && <div className="hint">last {ago(p.last_action_at)}</div>}</td>
              <td><div className="row-actions">
                {p.disabled && <span className="pill failed">Switched off</span>}
                <button type="button" className="ghost small-btn" onClick={() => onPick(p)}>See what they did</button>
              </div></td>
            </tr>))}
          </tbody></table></div>
      )}</Handoff>
      {d && <Pager view={serverView({ page: d.page, total: d.total, size: d.per_page })} size={d.per_page} onPage={setPage} onSize={(x) => { setSize(x); setPage(1); }} />}
    </div>
  );
}

function Feed({ who, onClear, toast }) {
  const [q, setQ] = useState("");
  const find = useDebounced(q);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [d, setD] = useState(null);
  const load = useCallback(() => get(`/activity${qs({ q: find, user_id: who?.id, page, per_page: size })}`).then(setD)
    .catch((e) => toast(e.message, true)), [find, who, page, size, toast]);
  useEffect(() => { setPage(1); }, [find, who, size]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="card list">
      <div className="list-bar">
        <b>{who ? `What ${who.name} did` : "Everything, newest first"}</b>
        {who && <button type="button" className="ghost small-btn" onClick={onClear}>Show everyone</button>}
        <input type="search" value={q} placeholder="Search what was done" aria-label="Search activity" onChange={(e) => setQ(e.target.value)} />
        <span className="grow" /><span className="muted">{d ? `${d.total.toLocaleString("en-IN")} recorded` : ""}</span>
      </div>
      <Handoff ready={!!d} skeleton={<RowsSkeleton />}>{() => d.entries.length === 0 ? <div className="empty">Nothing recorded yet.</div> : (
        <div className="table-wrap"><table className="rows">
          <thead><tr><th>When</th><th>Who</th><th>Organization</th><th>Kind</th><th>What they did</th></tr></thead>
          <tbody>{d.entries.map((e) => (
            <tr key={e.id}>
              <td className="nowrap">{when(e.at)}</td>
              <td><b>{e.user_name}</b>{e.user_email && <div className="hint">{e.user_email}</div>}</td>
              <td>{e.org_id ? <Link to={`/orgs/${e.org_id}`}>{e.org_name ?? e.org_id}</Link> : ""}<div className="hint">{e.role}</div></td>
              <td><span className="pill">{e.action}</span></td>
              <td>{e.detail}{e.ref && <div className="hint">{e.ref}</div>}</td>
            </tr>))}
          </tbody></table></div>
      )}</Handoff>
      {d && <Pager view={serverView({ page: d.page, total: d.total, size: d.per_page })} size={d.per_page} onPage={setPage} onSize={(x) => { setSize(x); setPage(1); }} />}
    </div>
  );
}

/** What broke, across every organization. When a customer says something went wrong, this is
 * where it is: the provider that failed, the call it happened on, and when. */
function Errors({ who, toast }) {
  const [q, setQ] = useState("");
  const find = useDebounced(q);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [d, setD] = useState(null);
  const load = useCallback(() => get(`/activity/errors${qs({ q: find, org_id: who?.org_id, page, per_page: size })}`).then(setD)
    .catch((e) => toast(e.message, true)), [find, who, page, size, toast]);
  useEffect(() => { setPage(1); }, [find, who, size]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="card list">
      <div className="list-bar">
        <b>{who ? `What broke for ${who.org_name ?? "their organization"}` : "What broke, everywhere"}</b>
        <input type="search" value={q} placeholder="Search errors" aria-label="Search errors" onChange={(e) => setQ(e.target.value)} />
        <span className="grow" /><span className="muted">{d ? `${d.total.toLocaleString("en-IN")} recorded` : ""}</span>
      </div>
      <Handoff ready={!!d} skeleton={<RowsSkeleton />}>{() => d.entries.length === 0 ? <div className="empty">Nothing has gone wrong here.</div> : (
        <div className="table-wrap"><table className="rows">
          <thead><tr><th>When</th><th>Organization</th><th>Where</th><th>What happened</th><th>Call</th></tr></thead>
          <tbody>{d.entries.map((e) => (
            <tr key={e.id}>
              <td className="nowrap">{when(e.at)}</td>
              <td>{e.org_id ? <Link to={`/orgs/${e.org_id}`}>{e.org_name ?? e.org_id}</Link> : ""}</td>
              <td><span className={`pill ${e.level === "error" ? "failed" : ""}`}>{e.level}</span><div className="hint">{e.source}</div></td>
              <td>{e.message}{e.acknowledged_at && <div className="hint">seen by {e.acknowledged_by}</div>}</td>
              <td className="hint">{e.call_id ?? ""}</td>
            </tr>))}
          </tbody></table></div>
      )}</Handoff>
      {d && <Pager view={serverView({ page: d.page, total: d.total, size: d.per_page })} size={d.per_page} onPage={setPage} onSize={(x) => { setSize(x); setPage(1); }} />}
    </div>
  );
}
