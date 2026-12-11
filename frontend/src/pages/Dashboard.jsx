import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { get } from "../api.js";
import { can, useMe } from "../auth.jsx";
import { chartFacts } from "../chart.js";
import { overviewTiles, setupSteps } from "../overview.js";
import { dayWord } from "../time.js";
import { EmptyState, fmtDur, Icon, OutcomePill, plural, SkeletonRows, useToast, whenShort } from "../ui.jsx";
import { startPolling } from "../poll.js";

export default function Dashboard() {
  const toast = useToast();
  const me = useMe();
  const [days, setDays] = useState(30);
  // Two more sources for the figures; either may fail, and then its figure is simply not shown.
  const [billing, setBilling] = useState(null);
  const [agents, setAgents] = useState(null);
  // The setup checklist's counts: a count that fails to load leaves its step open, never ticked.
  const [counts, setCounts] = useState({});
  useEffect(() => {
    get("/api/billing/summary").then(setBilling).catch(() => {});
    get("/api/agents").then((a) => { setAgents(a); setCounts((c) => ({ ...c, agents: a.length })); }).catch(() => {});
    get("/api/numbers").then((n) => setCounts((c) => ({ ...c, numbers: n.length }))).catch(() => {});
    get("/api/contacts?page=1&per_page=10").then((r) => setCounts((c) => ({ ...c, contacts: r.total }))).catch(() => {});
    get("/api/calls?page=1&per_page=10").then((r) => setCounts((c) => ({ ...c, calls: r.total }))).catch(() => {});
  }, []);
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  const [active, setActive] = useState(null);
  const load = () => { setErr(null); get(`/api/dashboard?days=${days}`).then(setD).catch((e) => { setErr(e.message); toast(e.message, true); }); };
  useEffect(() => { setD(null); load(); /* eslint-disable-next-line */ }, [days]);
  useEffect(() => {
    const poll = () => get("/api/calls/active").then((c) => setActive(c.length)).catch(() => {});
    poll();
    return startPolling(poll, 10000);
  }, []);

  if (err && !d) {
    return (
      <section>
        <header className="page"><div><h1>Overview</h1></div></header>
        <div className="card">
          <EmptyState kind="error" title="The overview did not load" action={<button className="ghost" onClick={load}><Icon name="refresh" />Try again</button>}>{err}</EmptyState>
        </div>
      </section>
    );
  }

  const tiles = d ? overviewTiles(d, billing, agents) : [];
  const t = d?.totals;
  const chart = d ? chartFacts(d.by_day) : null;
  const period = { 7: "the last 7 days", 30: "the last 30 days", 90: "the last 90 days" }[days];
  return (
    <section>
      <header className="page">
        <div><h1>Overview</h1><div className="sub">Calls, pickups and real conversations in {period}.</div></div>
        <div className="head-actions">
          {active > 0 && (
            <Link to="/live" className="btn ghost"><span className="live-dot" aria-hidden="true" />{plural(active, "call")} live</Link>
          )}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="period" aria-label="Period">
            <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
          </select>
          {can(me, "calls.place") && <Link to="/calls" className="btn primary"><Icon name="call" />New call</Link>}
        </div>
      </header>
      <Setup counts={counts} />
      {!d ? <div className="kpi-grid" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="kpi-tile sk-tile"><i className="sk sk-a" /><i className="sk sk-v" /><i className="sk sk-c" /></div>)}</div> : (
        <div className="kpi-grid">
          {tiles.map((tile) => {
            const body = (
              <>
                <span className="k"><span>{tile.label}</span><Icon name={TILE_ICON[tile.key] ?? "dash"} /></span>
                <span className={`v${tile.tone && tile.tone !== "ok" ? ` tone-${tile.tone}` : ""}`}>{tile.value}</span>
                <span className="kpi-sub">{tile.sub}</span>
                {tile.pct != null && <div className="meter" aria-hidden="true"><i style={{ width: `${Math.min(100, tile.pct)}%` }} /></div>}
              </>
            );
            return tile.to ? <Link className="kpi-tile kpi-link" key={tile.key} to={tile.to}>{body}</Link> : <div className="kpi-tile" key={tile.key}>{body}</div>;
          })}
        </div>
      )}
      <div className="section-label">Activity</div>
      <div className="grid-2 dash-charts">
        <div className="card">
          <div className="card-head"><div><div className="card-title">How calls ended</div><div className="card-sub">Each call's outcome, as a share of all calls.</div></div>{t && <span className="card-figure">{plural(t.calls, "call")}</span>}</div>
          {!d ? <SkeletonRows rows={5} /> : t.calls === 0 ? (
            <EmptyState compact icon="chart" title="No calls in this period">Outcomes appear here once calls are made.</EmptyState>
          ) : (
            <>
              {OUTCOMES.map(([k, l, tone]) => {
                const pct = t.calls ? Math.round((100 * t[k]) / t.calls) : 0;
                return (
                  <div key={k} className="outcome-row">
                    <div className="outcome-top"><span><i className={`dot tone-${tone}`} aria-hidden="true" />{l}</span><span className="num">{t[k].toLocaleString("en-IN")} <span className="muted">{pct}%</span></span></div>
                    <div className="meter"><i className={`tone-${tone}`} style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
              <p className="card-foot">{d.rates.conversion}% of answered calls became a real conversation: the person picked up and talked.</p>
            </>
          )}
        </div>
        <div className="card">
          <div className="card-head"><div><div className="card-title">Calls per day</div><div className="card-sub">Every call made each day, and how many were picked up.</div></div>{chart && <span className="card-figure">{plural(chart.calls, "call")}</span>}</div>
          {!d ? <SkeletonRows rows={5} /> : chart.calls === 0 ? (
            <EmptyState compact icon="wave" title="Nothing to chart yet">
              Each day's calls appear here as bars.
            </EmptyState>
          ) : (
            <>
              <div className="legend">
                <span><i className="swatch all" />Calls made</span><span><i className="swatch picked" />Picked up</span>
              </div>
              <div className="chart">
                <div className="y-axis" aria-hidden="true"><span>{chart.top}</span><span>{Math.round(chart.top / 2)}</span><span>0</span></div>
                <div className="bars" role="img" aria-label={`Calls per day: ${plural(chart.calls, "call")}, ${chart.answered} picked up`}>
                  {d.by_day.map((x) => (
                    <div className="b" key={x.date} data-tip={`${dayWord(x.date)} · ${plural(x.calls, "call")} · ${x.answered} picked up`} style={{ height: `${(100 * x.calls) / chart.top}%` }}>
                      <i style={{ height: `${x.calls ? (100 * x.answered) / x.calls : 0}%` }} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="x-axis" aria-hidden="true">{chart.ticks.map((x) => <span key={x.date}>{dayWord(x.date)}</span>)}</div>
              {chart.busiest && <p className="card-foot">Busiest day: {dayWord(chart.busiest.date)}, {plural(chart.busiest.calls, "call")} ({chart.busiest.answered} picked up).</p>}
            </>
          )}
        </div>
      </div>
      <div className="card list recent-card">
        <div className="list-bar"><span className="card-title">Latest calls</span><span className="grow" /><Link to="/calls" className="btn ghost small-btn">All calls<Icon name="chevron" /></Link></div>
        {!d ? <SkeletonRows rows={4} /> : d.recent.length === 0 ? (
          <EmptyState compact icon="call" title="No calls yet" action={can(me, "calls.place") ? <Link to="/calls" className="btn primary small-btn"><Icon name="call" />Place a call</Link> : null}>
            Your latest calls will be listed here.
          </EmptyState>
        ) : d.recent.map((c) => (
          <div key={c.call_id} className="recent-row">
            <span className="avatar"><Icon name="call" /></span>
            <div className="recent-who">
              <b className="ellip">{c.contact_name || c.peer || "Unknown number"}</b>
              <div className="muted ellip">{[whenShort(c.started_at), c.agent_name].filter(Boolean).join(" · ")}</div>
            </div>
            <span className="num muted recent-dur">{c.status === "answered" && c.duration_secs != null ? fmtDur(c.duration_secs) : ""}</span>
            <OutcomePill status={c.status} />
          </div>
        ))}
      </div>
    </section>
  );
}

const TILE_ICON = { calls: "call", answered: "check", success: "chat", talk: "clock", minutes: "wallet", agents: "agent" };
const OUTCOMES = [["answered", "Picked up", "ok"], ["no_answer", "No answer", "warn"], ["declined", "Declined or busy", "warn"], ["failed", "Failed", "bad"], ["ringing", "Ringing or not known yet", "muted"]];

const SETUP_KEY = "kaho.setup.hidden";
const readHidden = () => { try { return localStorage.getItem(SETUP_KEY) === "1"; } catch { return false; } };

/** The four steps to a first call, ticked from real counts. Hidden once all four are done; it can be folded away
 * before then, and opened again from the line that stays. */
function Setup({ counts }) {
  const [hidden, setHidden] = useState(readHidden);
  const s = setupSteps(counts);
  const loaded = ["numbers", "agents", "contacts", "calls"].some((k) => counts[k] !== undefined);
  if (!loaded || s.current === null) return null;
  const fold = (v) => { setHidden(v); try { localStorage.setItem(SETUP_KEY, v ? "1" : "0"); } catch { /* private window */ } };
  const pct = Math.round((100 * s.done) / s.total);
  if (hidden) {
    return (
      <button type="button" className="setup-folded" onClick={() => fold(false)}>
        <span className="setup-ring" aria-hidden="true"><b>{s.done}</b>/{s.total}</span>Finish setting up: {s.steps.find((x) => x.key === s.current).title.toLowerCase()}<Icon name="chevron" />
      </button>
    );
  }
  return (
    <section className="card setup" aria-label="Getting started">
      <div className="setup-head">
        <div><div className="card-title">Get ready for your first call</div><div className="card-sub">{s.done} of {s.total} steps done</div></div>
        <div className="setup-progress" aria-hidden="true"><div className="meter"><i style={{ width: `${pct}%` }} /></div></div>
        <button type="button" className="icon-btn" onClick={() => fold(true)} aria-label="Hide the setup steps" title="Hide for now"><Icon name="x" /></button>
      </div>
      <ol className="setup-steps">
        {s.steps.map((step, i) => (
          <li key={step.key} className={step.done ? "done" : step.key === s.current ? "current" : undefined}>
            <Link to={step.to}>
              <span className="setup-n" aria-hidden="true">{step.done ? <Icon name="check" /> : i + 1}</span>
              <span className="setup-text"><b>{step.title}</b><span>{step.text}</span></span>
              <span className="sr-only">{step.done ? "Done" : step.key === s.current ? "Next step" : "Not done yet"}</span>
              {step.key === s.current && <span className="setup-go">Start<Icon name="chevron" /></span>}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
