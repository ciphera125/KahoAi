import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { del, get, patch, post } from "../api.js";
import { can, useMe } from "../auth.jsx";
import { EmptyState, Info, Icon, Menu, Modal, Spinner, usePaged, useToast, whenShort, SaveButton } from "../ui.jsx";
import { useUndoDelete } from "../components/motion/useUndoDelete.js";
import { Collapse } from "../components/motion/Collapse.jsx";

export default function Prompts() {
  const me = useMe();
  const toast = useToast();
  const navigate = useNavigate();
  const [prompts, setPrompts] = useState(null);
  const [editing, setEditing] = useState(null);
  const load = () => get("/api/prompts").then(setPrompts).catch((e) => toast(e.message, true));
  useEffect(() => { load(); }, []);
  const [gone, drop] = useUndoDelete();
  const [shown, pager] = usePaged((prompts ?? []).filter((p) => !gone.has(`prompt:${p.id}`)));
  if (!prompts) return <Spinner />;

  const remove = (p) => {
    drop(`prompt:${p.id}`, `${p.name} deleted.`, () => del(`/api/prompts/${p.id}`), load);
  };
  return (
    <section>
      <header className="page">
        <div><h1>Prompts<Info text="A prompt is the written brief an agent follows. Every change is saved as a version you can go back to." /></h1><div className="sub">A prompt is the instructions an agent follows on a call. Here is every prompt in your organization and the agent it belongs to.</div></div>
        {can(me, "agents.edit") && <div className="head-actions"><button className="primary" onClick={() => setEditing({})}><Icon name="plus" />New prompt</button></div>}
      </header>
      <div className="card list">
        <div className="row head" style={{ gridTemplateColumns: "minmax(0,1.6fr) minmax(0,1fr) 80px 110px 56px" }}><span>Prompt</span><span>Agent</span><span>Versions</span><span>Last edited</span><span /></div>
        {prompts.length === 0 && <EmptyState icon="prompt" title="No prompts yet">An agent's prompt is its written brief. Each agent you make starts one.</EmptyState>}
        <Collapse as="div" items={shown} keyOf={(p) => p.id} render={(p) => ({ className: "row", style: { gridTemplateColumns: "minmax(0,1.6fr) minmax(0,1fr) 80px 110px 56px" }, children: (<>
            <div style={{ minWidth: 0 }}>
              <button type="button" className="link ellip" onClick={() => (p.agent_id ? navigate(`/agents/${p.agent_id}`) : setEditing(p))}>{p.name}</button>
              <div className="muted ellip">{p.prompt.split("\n")[0]}</div>
            </div>
            <div className="ellip">{p.agent_name || <span className="muted">Not assigned</span>}</div>
            <span className="num">{p.version_count}</span>
            <span className="muted">{whenShort(p.updated_at)}</span>
            <div className="row-actions"><Menu items={[can(me, "agents.edit") && ["Edit", () => setEditing(p)], can(me, "agents.delete") && ["Delete", () => remove(p), true]]} /></div>
          </>) })} />
      </div>
      {pager}
      {editing && <EditPrompt prompt={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </section>
  );
}

function EditPrompt({ prompt, onClose, onSaved }) {
  const toast = useToast();
  const isNew = !prompt.id;
  const [name, setName] = useState(prompt.name || "");
  const [text, setText] = useState(prompt.prompt || "");
  const save = async () => {
    try {
      if (isNew) await post("/api/prompts", { name, prompt: text });
      else await patch(`/api/prompts/${prompt.id}`, { name, text });
      toast("Prompt saved."); onSaved();
    } catch (e) { toast(e.message, true); }
  };
  return (
    <Modal title={isNew ? "New prompt" : "Edit prompt"} onClose={onClose} wide>
      <div className="field"><label className="f">Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="EMI reminder, Hindi" /></div>
      <div className="field"><label className="f">Prompt</label><textarea value={text} onChange={(e) => setText(e.target.value)} /></div>
      <div className="actions" style={{ justifyContent: "flex-end" }}><button className="ghost" onClick={onClose}>Cancel</button><SaveButton dirty={isNew ? Boolean(name.trim() && text.trim()) : name !== (prompt.name || "") || text !== (prompt.prompt || "")} onClick={save} label="Save prompt" /></div>
    </Modal>
  );
}
