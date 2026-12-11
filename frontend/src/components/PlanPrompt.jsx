// The rate card as a popup: once on a first sign-in without a plan, and whenever a change is refused for want of a
// plan. "Look around first" always closes it; the Studio stays open without a plan. Choosing is the same call as the
// /plans page makes; when a payment gateway exists, this is where the payment step goes.
import { useEffect, useState } from "react";
import { get, post } from "../api.js";
import { can, useAuth } from "../auth.jsx";
import { planFacts, rupees } from "../billing.js";
import { markPlansSeen, PLANS_EVENT, shouldShowFirstLoginPlans } from "../planPrompt.js";
import { shouldAutoStartTour } from "../tour.js";
import { Modal, Spinner, useToast } from "../ui.jsx";

export default function PlanPrompt() {
  const { me, refresh } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [plans, setPlans] = useState(null);
  const [busy, setBusy] = useState(null);
  const allowed = can(me, "billing.manage");

  const close = () => { setOpen(false); if (me?.id) markPlansSeen(me.id, window.localStorage); };

  useEffect(() => { // first sign-in without a plan
    // A brand-new person is shown the tour first; it opens this popup when it ends.
    if (shouldShowFirstLoginPlans(me?.billing, me?.id, window.localStorage) && !shouldAutoStartTour(me, window.localStorage)) setOpen(true);
  }, [me]);
  useEffect(() => { // a change was refused for want of a plan
    const on = () => setOpen(true);
    window.addEventListener(PLANS_EVENT, on);
    return () => window.removeEventListener(PLANS_EVENT, on);
  }, []);
  useEffect(() => {
    if (open && !plans) get("/api/plans").then(setPlans).catch((e) => { toast(e.message, true); setOpen(false); });
  }, [open, plans, toast]);

  if (!open || !me?.billing?.locked) return null;
  const choose = async (p) => {
    setBusy(p.id);
    try {
      await post("/api/billing/subscribe", { plan_id: p.id });
      toast(p.custom ? `Thanks. Kaho will be in touch to set up ${p.name}.` : `${p.name} chosen. It starts when payment is confirmed.`);
      close();
      await refresh();
    } catch (e) { toast(e.message, true); } finally { setBusy(null); }
  };

  return (
    <Modal title="Choose your plan" onClose={close} wide>
      <p className="sub">You have 0 minutes. Pick the plan that fits your calling. You can also look around first; nothing is lost.</p>
      {!allowed && <div className="banner"><span>Only an admin of {me.org_name} can choose the plan. Ask them.</span></div>}
      {!plans ? <Spinner /> : (
        <div className="plan-grid">
          {plans.map((p) => (
            <article key={p.id} className={`plan-card${p.highlighted ? " hot" : ""}`}>
              <h2>{p.name}</h2>
              {p.highlighted && <span className="pill live">Most chosen</span>}
              <div className="plan-price">{p.custom ? "Custom" : <>{rupees(p.price_paise)}<span>/month</span></>}</div>
              <dl className="plan-facts">
                {planFacts(p).slice(1, 5).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              <button type="button" className={p.highlighted ? "primary" : "ghost"} disabled={!allowed || busy !== null} onClick={() => choose(p)}>
                {busy === p.id ? "One moment…" : p.custom ? "Talk to us" : `Choose ${p.name}`}
              </button>
            </article>
          ))}
        </div>
      )}
      <div className="actions" style={{ justifyContent: "flex-end", marginTop: "var(--s4)" }}>
        <button type="button" className="ghost" onClick={close}>Look around first</button>
      </div>
    </Modal>
  );
}
