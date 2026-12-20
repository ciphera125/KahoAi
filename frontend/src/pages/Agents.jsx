import { can, useMe } from "../auth.jsx";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { get, post } from "../api.js";
import { EmptyState, Info, Icon, Modal, plural, usePaged, useToast } from "../ui.jsx";
import { Handoff, CardsSkeleton } from "../components/motion/Skeleton.jsx";
import { Magnetic } from "../components/motion/Magnetic.jsx";
import { Carousel } from "../components/motion/Carousel.jsx";
import { Decode } from "../components/motion/Decode.jsx";

// What the agent's language setting means on a call (the setting itself is chosen on the agent's Call settings).
const LANGUAGE_WORDS = { auto: "Follows the caller's language", english: "English", hindi: "Hindi", mix: "Hinglish" };

export default function Agents() {
  const toast = useToast();
  const me = useMe();
  const navigate = useNavigate();
  const [agents, setAgents] = useState(null);
  const [creating, setCreating] = useState(false);
  useEffect(() => { get("/api/agents").then(setAgents).catch((e) => toast(e.message, true)); }, []);
  const [shown, pager] = usePaged(agents ?? [], 10);
  return (
    <section>
      <header className="page">
        <div><h1>Agents<Info text="An agent is the AI voice that makes and answers your calls. It has a written brief (prompt), tools it may use, a voice and a language. Make one per job." /></h1><div className="sub">Each agent has its own prompts, tools and call settings. Make one per job, like EMI reminders.</div></div>
        {can(me, "agents.edit") && <div className="head-actions"><Magnetic><button className="primary" onClick={() => setCreating(true)}><Icon name="plus" />New agent</button></Magnetic></div>}
      </header>
      <Handoff ready={!!agents} skeleton={<CardsSkeleton />}>{() => agents.length === 0 ? (
        <div className="card"><EmptyState icon="agent" title={<Decode text="Make your first agent" />}
          action={can(me, "agents.edit") ? <button className="primary" onClick={() => setCreating(true)}><Icon name="plus" />New agent</button> : null}>
          An agent is the voice on your calls. Make one for each kind of call, like EMI reminders.</EmptyState></div>
      ) : (
        <div className="agent-grid">
          {shown.map((a) => (
            <div key={a.id} className="card agent-card" role="button" tabIndex={0} aria-label={`Configure ${a.name}`}
              onClick={() => navigate(`/agents/${a.id}`)} onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && navigate(`/agents/${a.id}`)}>
              <div className="agent-top">
                <div className="avatar agent-mark"><Icon name="agent" /></div>
                <span className="grow" />
                {a.numbers.length > 0
                  ? <span className="pill active">Answers {a.numbers.length > 1 ? plural(a.numbers.length, "number") : a.numbers[0]}</span>
                  : <span className="pill muted">Not on a number</span>}
              </div>
              <h3>{a.name}</h3>
              <div className="muted" style={{ minHeight: 36 }}>{a.description || "No description yet."}</div>
              <div className="agent-facts">
                <span><Icon name="chat" />{LANGUAGE_WORDS[a.settings?.language] ?? "Follows the caller's language"}</span>
                {a.settings?.call_window?.enabled && <span><Icon name="clock" /><span className="num">{a.settings.call_window.start}–{a.settings.call_window.end}</span></span>}
              </div>
              <div className="agent-stats">
                <span><b>{a.call_count || 0}</b> {a.call_count === 1 ? "call" : "calls"}</span><span><b>{a.prompt_ids.length}</b> {a.prompt_ids.length === 1 ? "prompt" : "prompts"}</span><span><b>{a.tools.length}</b> {a.tools.length === 1 ? "tool" : "tools"}</span>
                <span className="grow" />
                <span className="agent-actions">
                  {can(me, "calls.place") && <button type="button" className="ghost small-btn" onClick={(e) => { e.stopPropagation(); navigate(`/calls?agent=${encodeURIComponent(a.id)}`); }}><Icon name="call" />Test call</button>}
                  <button type="button" className="ghost small-btn" onClick={(e) => { e.stopPropagation(); navigate(`/agents/${a.id}`); }}>Configure</button>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}</Handoff>
      {pager}
      {creating && <NewAgent onClose={() => setCreating(false)} onCreated={(a) => navigate(`/agents/${a.id}`)} />}
    </section>
  );
}

function NewAgent({ onClose, onCreated }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", description: "", prompt: "" });
  const [templates, setTemplates] = useState([]);
  const [template, setTemplate] = useState(null);
  useEffect(() => { get("/api/templates").then(setTemplates).catch(() => {}); }, []);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((v) => ({ ...v, [k]: e.target.value }));
  const create = async () => {
    setBusy(true);
    try { const a = await post("/api/agents", template ? { template: template.id, name: f.name || undefined } : f); toast("Agent created."); onCreated(a); } catch (e) { toast(e.message, true); } finally { setBusy(false); }
  };
  return (
    <Modal title="New agent" onClose={onClose} wide>
      {templates.length > 0 && (
        <div className="field"><label className="f">Start from a ready-made agent</label>
          <Carousel label="Ready-made agents" value={template?.id ?? "blank"}
            items={[{ value: "blank", title: "Blank", text: "Write your own prompt." }, ...templates.map((t) => ({ value: t.id, title: t.name, text: t.summary }))]}
            onChange={(id) => { const t = templates.find((x) => x.id === id) ?? null; setTemplate(t); if (t) setF((v) => ({ ...v, name: v.name || t.name })); }} />
        </div>
      )}
      <div className="field"><label className="f">Name</label><input value={f.name} onChange={set("name")} placeholder="EMI reminder" /></div>
      {!template && <div className="field"><label className="f">Description</label><input value={f.description} onChange={set("description")} placeholder="Reminds borrowers a day before their EMI is due" /></div>}
      {!template && <div className="field"><label className="f">Prompt</label><textarea value={f.prompt} onChange={set("prompt")} placeholder="You are Riya from Acme Finance, calling to remind the person their EMI is due on…" /></div>}
      <div className="actions" style={{ justifyContent: "flex-end" }}><button className="ghost" onClick={onClose}>Cancel</button><button className="primary" onClick={create} disabled={busy}>Create agent</button></div>
    </Modal>
  );
}
