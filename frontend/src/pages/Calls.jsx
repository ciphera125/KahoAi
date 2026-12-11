import { can, useMe } from "../auth.jsx";
import { messages, speakers } from "../transcript.js";
import { liveToolLine } from "../toolCalls.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError, get, post } from "../api.js";
import { debounce } from "../debounce.js";
import { callsUrl } from "../recording.js";
import { serverView } from "../paginate.js";
import { agentFromQuery } from "../query.js";
import CallDetail from "../components/CallDetail.jsx";
import { EmptyState, Info, fmtDur, Icon, initials, Modal, OutcomePill, Pager, SkeletonRows, useToast, Waveform, whenShort } from "../ui.jsx";

export default function Calls() {
  const toast = useToast();
  const me = useMe();
  const [agents, setAgents] = useState([]);
  const [numbers, setNumbers] = useState([]);
  const [watch, setWatch] = useState(null); // { uuid, label, sub }
  const [windowWarn, setWindowWarn] = useState(null);
  const [reload, setReload] = useState(0);
  const [draft, setDraft] = useState({}); // the agent and number being set up, shown quietly on the idle transcript

  const [languages, setLanguages] = useState([]);

  useEffect(() => {
    get("/api/agents").then(setAgents).catch(() => {});
    get("/api/numbers").then(setNumbers).catch(() => {});
    get("/api/config").then((c) => setLanguages(c.languages ?? [])).catch(() => {});
  }, []);

  const place = async ({ fromId, to, agentId, language }) => {
    try {
      const r = await post("/api/calls", { from_id: fromId, to, consent: true, agent_id: agentId || undefined,
        language: language || undefined });
      toast(`Ringing ${r.contact_name || r.to}.`);
      // A saved contact is shown by name on top, with the number and agent beneath it.
      if (r.request_uuid) setWatch({ uuid: r.request_uuid, label: r.contact_name || r.to, sub: [r.to, r.agent_name].filter(Boolean).join(" · ") });
      setReload((n) => n + 1);
    } catch (e) {
      if (e instanceof ApiError && e.data.code === "outside_call_window") { setWindowWarn({ message: e.message, window: e.data.call_window }); return; }
      throw e;
    }
  };

  return (
    <section>
      <header className="page"><div><h1>Calls<Info text="Place a call with one of your agents and watch it live. Every past call is listed with its recording and written conversation." /></h1><div className="sub">Call anyone with one of your agents, and follow the conversation live.</div></div></header>
      <div className="calls-layout">
        {can(me, "calls.place")
          ? <NewCall agents={agents} numbers={numbers} languages={languages} onPlace={place} onDraft={setDraft} />
          : <div className="card"><div className="card-head"><span className="card-title">New call</span></div>
            <EmptyState compact kind="setup" icon="shield" title="Your role can't place calls">You can look at calls and their transcripts. Ask an admin for a role that can call.</EmptyState></div>}
        <LiveTranscript watch={watch} draft={draft} onEnded={() => setReload((n) => n + 1)} />
      </div>
      <History reload={reload} onWatch={setWatch} />
      {windowWarn && (
        <Modal title="Outside the calling window" onClose={() => setWindowWarn(null)}>
          <p className="sub">{windowWarn.message}</p>
          {windowWarn.window && <p className="hint">This agent only calls between <b>{windowWarn.window.start}</b> and <b>{windowWarn.window.end}</b> ({windowWarn.window.timezone}).</p>}
          <div className="actions" style={{ justifyContent: "flex-end" }}><button className="primary" onClick={() => setWindowWarn(null)}>Got it</button></div>
        </Modal>
      )}
    </section>
  );
}

function NewCall({ agents, numbers, languages, onPlace, onDraft }) {
  const toast = useToast();
  const [agentId, setAgentId] = useState("");
  const [fromId, setFromId] = useState("");
  const [language, setLanguage] = useState("auto");
  const [to, setTo] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState([]);
  const active = numbers.filter((n) => n.status === "active");
  // Arriving from an agent's "Test call": that agent is chosen, with its own language.
  useEffect(() => {
    const id = agentFromQuery(window.location.search, agents);
    if (!id) return;
    setAgentId(id);
    const own = agents.find((a) => a.id === id)?.settings?.language;
    setLanguage(languages.some((l) => l.value === own) ? own : "auto");
  }, [agents, languages]);
  useEffect(() => { if (!fromId && active[0]) setFromId((numbers.find((n) => n.is_default && n.status === "active") || active[0]).id); }, [numbers]);

  useEffect(() => {
    onDraft?.({ agent: agents.find((a) => a.id === agentId)?.name ?? null, to: to.trim() || null });
  }, [agentId, to, agents, onDraft]);
  useEffect(() => {
    if (to.trim().length < 2) { setMatches([]); return undefined; }
    const t = setTimeout(() => get(`/api/contacts/lookup?q=${encodeURIComponent(to.trim())}`).then(setMatches).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [to]);

  const go = async () => {
    if (!to.trim()) return toast("Type a number to call.", true);
    if (!consent) return toast("Confirm that this person agreed to be called.", true);
    setBusy(true);
    try { await onPlace({ fromId, to: to.trim(), agentId, language }); setTo(""); setConsent(false); }
    catch (e) { toast(e.message, true); } finally { setBusy(false); }
  };

  return (
    <div className="card new-call">
      <div className="card-head"><div><div className="card-title">New call</div><div className="card-sub">Choose who speaks, and who to ring.</div></div></div>
      <div className="field"><label className="f" htmlFor="nc-agent">Agent</label>
        <select id="nc-agent" value={agentId} onChange={(e) => {
          setAgentId(e.target.value);
          // Start from what the agent is set to; it can still be changed for this one call.
          const own = agents.find((a) => a.id === e.target.value)?.settings?.language;
          setLanguage(languages.some((l) => l.value === own) ? own : "auto");
        }}>
          <option value="">Default persona (no agent)</option>
          {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      <div className="field-row">
      <div className="field"><label className="f" htmlFor="nc-lang">Language</label>
        <select id="nc-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
          {languages.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select>
      </div>
      <div className="field"><label className="f" htmlFor="nc-from">Call from</label>
        <select id="nc-from" value={fromId} onChange={(e) => setFromId(e.target.value)}>
          {numbers.length === 0 && <option value="">No numbers yet, add one on Numbers</option>}
          {numbers.map((n) => <option key={n.id} value={n.id} disabled={n.status !== "active"}>{n.number} · {n.provider_label}{n.status !== "active" ? " (not ready)" : ""}</option>)}
        </select>
      </div>
      </div>
      {languages.find((l) => l.value === language)?.hint && <p className="field-hint">{languages.find((l) => l.value === language).hint}</p>}
      <div className="field"><label className="f" htmlFor="nc-to">Number to call</label>
        <input id="nc-to" list="contact-matches" type="tel" value={to} onChange={(e) => setTo(e.target.value)} placeholder="98765 43210 or a contact's number" autoComplete="off" />
        <datalist id="contact-matches">{matches.map((m) => <option key={m.number} value={m.number}>{m.name}</option>)}</datalist>
      </div>
      <label className="check consent-check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span><b>This person has agreed to be called.</b><span className="hint">India's TRAI/DND rules apply, and the call is recorded.</span></span></label>
      <div className="call-go">
        <button className="primary xl" onClick={go} disabled={busy || !to.trim() || !consent} aria-busy={busy}>
          {busy ? <><span className="btn-spinner" aria-hidden="true" />Calling…</> : <><Icon name="call" />Call now</>}
        </button>
        {!busy && (!to.trim() || !consent) && <span className="hint">{!to.trim() ? "Type a number to call." : "Confirm consent to call."}</span>}
      </div>
    </div>
  );
}

function History({ reload, onWatch }) {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [view, setView] = useState(null);
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const applyQuery = useMemo(() => debounce((v) => { setQ(v); setPage(1); }, 300), []);
  useEffect(() => () => applyQuery.cancel(), [applyQuery]);
  useEffect(() => {
    let live = true;
    setFailed(false);
    get(callsUrl({ page, perPage: size, q })).then((d) => { if (live) setData(d); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [page, size, reload, q]);
  return (
    <div className="card list history">
      <div className="list-bar">
        <div className="section-title"><h2>Call history</h2>{data && <span className="count">{data.total.toLocaleString("en-IN")}</span>}</div>
        <span className="grow" />
      <div className="call-search">
        <Icon name="search" />
        <input type="search" value={text} maxLength={100} placeholder="Search transcripts and summaries" aria-label="Search transcripts and summaries"
          onChange={(e) => { setText(e.target.value); applyQuery(e.target.value); }} />
        {text && <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => { setText(""); applyQuery.cancel(); setQ(""); setPage(1); }}><Icon name="x" /></button>}
      </div>
      </div>
      {failed && <EmptyState compact kind="error" title="The call history did not load">Check the connection. It tries again when you search or change page.</EmptyState>}
      {!failed && !data && <SkeletonRows rows={4} />}
      {!failed && data?.calls.length === 0 && (q.trim()
        ? <EmptyState compact kind="search" title="No calls match that search">Search looks through what was said and each call's summary.</EmptyState>
        : <EmptyState compact icon="call" title="No calls yet">Calls you place, and calls your agents answer, are listed here with their recordings.</EmptyState>)}
      {data?.calls.map((c) => (
        <button key={c.call_id} type="button" className="call-row"
          onClick={() => (c.has_transcript ? setView(c) : c.status === "ringing" ? onWatch({ uuid: c.call_id, label: c.contact_name || c.peer || "Call", sub: [c.peer, c.agent_name].filter(Boolean).join(" · ") }) : null)}>
          <span className="avatar"><Icon name="call" /></span>
          <div style={{ minWidth: 0, textAlign: "left" }}>
            <b className="ellip">{c.contact_name || c.peer || "Unknown number"}</b>
            <div className="muted ellip">{[whenShort(c.started_at), c.agent_name].filter(Boolean).join(" · ")}</div>
          </div>
          <span className="num muted call-dur">{c.status === "answered" && c.duration_secs != null ? fmtDur(c.duration_secs) : ""}</span>
          <span className="call-meta">{c.has_recording && <span className="rec-badge" title="This call was recorded"><Icon name="mic" />Recording</span>}<OutcomePill status={c.status} />{c.sentiment && <span className={`mood ${c.sentiment}`} title={`The caller left ${c.sentiment === "positive" ? "happy" : c.sentiment === "negative" ? "unhappy" : "neutral"}`}>{c.sentiment === "positive" ? "Happy" : c.sentiment === "negative" ? "Unhappy" : "Neutral"}</span>}</span>
        </button>
      ))}
      {data && <Pager view={serverView({ page, total: data.total, size })} size={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />}
      {view && <CallDetail call={view} onClose={() => setView(null)} />}
    </div>
  );
}

const clock = (iso) => { const d = iso ? new Date(iso) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : null; };

function LiveTranscript({ watch, draft, onEnded }) {
  const [events, setEvents] = useState([]);
  const [state, setState] = useState("Idle");
  const boxRef = useRef();
  const endedRef = useRef(onEnded);
  useEffect(() => { endedRef.current = onEnded; }, [onEnded]);

  useEffect(() => {
    if (!watch) return undefined;
    setEvents([]); setState("Ringing");
    const src = new EventSource(`/api/calls/${encodeURIComponent(watch.uuid)}/stream`);
    src.onmessage = (m) => {
      const e = JSON.parse(m.data);
      if (e.event === "call_start") setState("Live");
      else if (e.event === "no_answer") { setState("Not picked up"); src.close(); }
      else if (e.event === "call_end") { setState("Ended"); src.close(); endedRef.current?.(); }
      // The stream carries no time; a line's time is when it reached this page, a second or so after it was said.
      setEvents((list) => [...list, { ...e, at: new Date().toISOString() }]);
    };
    src.onerror = () => { if (src.readyState === EventSource.CLOSED) setState("Disconnected"); };
    return () => src.close();
  }, [watch?.uuid]);

  useEffect(() => { if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight; }, [events]);

  return (
    <div className="card chat-card">
      <div className="chat-head">
        <div className="who"><div className="avatar">{watch ? (watch.label.startsWith("+") ? "#" : initials(watch.label)) : <Icon name="wave" />}</div>
          <div style={{ minWidth: 0 }}><b className="ellip">{watch ? watch.label : "Live transcript"}</b><div className="muted ellip">{watch ? watch.sub : "Follows the call as it happens"}</div></div>
        </div>
        <span className={`pill ${state === "Live" ? "live" : state === "Ringing" ? "ringing" : state === "Idle" ? "standby" : "muted"}`}>{state === "Idle" ? "Standby" : state}</span>
      </div>
      <div className="chat" ref={boxRef} aria-live="polite">
        {events.length === 0 && (
          <div className="chat-idle">
            <Waveform />
            <div className="es-title">{watch ? "Waiting for the call to connect" : "Ready for your next conversation"}</div>
            <p className="es-text">{watch ? "The transcript starts the moment they pick up." : "Start a call to view the live transcript here."}</p>
            {!watch && (draft?.agent || draft?.to) && (
              <div className="idle-facts">
                {draft.agent && <span><Icon name="agent" />{draft.agent}</span>}
                {draft.to && <span><Icon name="call" /><span className="num">{draft.to}</span></span>}
              </div>
            )}
          </div>
        )}
        {speakers(messages(events)).map((e, i) => {
          if (e.event === "turn" || e.event === "live") {
            const side = e.role === "agent" ? "agent" : "caller";
            const at = clock(e.at);
            return (
              <div key={i} className={`msg-group ${side}`}>
                {e.label && <span className="msg-who">{e.label}</span>}
                <div className={`msg ${side}${e.event === "live" ? " draft" : ""}`}>{e.text}{at && <time>{at}</time>}</div>
              </div>
            );
          }
          // Which tool, in words, and how it went: "Details saved" used to show even when nothing was saved.
          if (e.event === "tool" || e.event === "tool_rejected") {
            const bad = ["failed", "not_attached"].includes(e.outcome);
            return <div key={i} className={`sys${bad ? " warn-line" : ""}`}>{liveToolLine(e)}</div>;
          }
          if (e.event === "recording_notice_played") return <div key={i} className="sys">Recording notice played</div>;
          if (e.event === "call_failed") return <div key={i} className="sys">A provider failed during the call</div>;
          if (e.event === "no_answer") return <div key={i} className="sys">Not picked up</div>;
          if (e.event === "call_end") return <div key={i} className="sys">Call ended</div>;
          return null;
        })}
      </div>
    </div>
  );
}
