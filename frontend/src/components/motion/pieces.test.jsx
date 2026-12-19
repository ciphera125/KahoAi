import { act, fireEvent, media, render, screen, waitFor } from "../../../test/dom.mjs";
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { useState } from "react";
import { MotionGlobalConfig } from "motion/react";
import { GlideTabs } from "./GlideTabs.jsx";
import { Handoff, RowsSkeleton } from "./Skeleton.jsx";
import { Magnetic } from "./Magnetic.jsx";
import { MotionRoot } from "./MotionRoot.jsx";
import { ProgressButton, useJob } from "./ProgressButton.jsx";
import { SearchExpand } from "./SearchExpand.jsx";
import { Switch } from "./Switch.jsx";

const frames = (n = 3) => act(async () => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); });

/* ---- reduced motion, everywhere ---- */
test("asking for reduced motion turns every Motion animation off, at once and back again", () => {
  render(<MotionRoot><i /></MotionRoot>);
  assert.equal(MotionGlobalConfig.skipAnimations, false);
  act(() => media.reduced(true));
  assert.equal(MotionGlobalConfig.skipAnimations, true);
  act(() => media.reduced(false));
  assert.equal(MotionGlobalConfig.skipAnimations, false);
});

/* ---- switch ---- */
function Toggle(props) { const [on, setOn] = useState(false); return <Switch label="Calling window" checked={on} onChange={(e) => setOn(e.target.checked)} {...props} />; }
const knobX = (c) => Number(/translateX\(([-\d.]+)px\)/.exec(c.querySelector(".mo-knob").style.transform)?.[1] ?? 0);

test("switch: a named on/off switch that a click turns on", () => {
  render(<Toggle />);
  const s = screen.getByRole("switch", { name: "Calling window" });
  assert.equal(s.checked, false);
  fireEvent.click(s);
  assert.equal(s.checked, true);
});

test("switch: the knob slides, rather than jumping", async () => {
  const { container } = render(<Toggle />);
  fireEvent.click(screen.getByRole("switch"));
  assert.ok(knobX(container) < 14);
  await waitFor(() => assert.equal(Math.round(knobX(container)), 14));
});

test("switch, reduced motion: the knob is simply there, not stretched", async () => {
  media.reduced(true);
  const { container } = render(<Toggle />);
  fireEvent.click(screen.getByRole("switch"));
  await frames(2);
  assert.equal(knobX(container), 14);
  assert.doesNotMatch(container.querySelector(".mo-knob").style.transform, /scaleX/);
});

test("switch: one that starts on does not slide into place", () => {
  const { container } = render(<Switch label="x" checked onChange={() => {}} />);
  assert.equal(knobX(container), 14);
});

/* ---- tabs ---- */
const TABS = [["a", "Prompt"], ["b", "Tools"], ["c", "Calls"]];
function Tabs({ spy = () => {}, ...props }) { const [v, setV] = useState("a"); return <GlideTabs label="Agent" items={TABS} value={v} onChange={(x) => { spy(x); setV(x); }} {...props} />; }

test("tabs: one marker, under the chosen tab", () => {
  const { container } = render(<Tabs />);
  const tab = (name) => screen.getByRole("tab", { name });
  assert.equal(tab("Prompt").getAttribute("aria-selected"), "true");
  fireEvent.click(tab("Calls"));
  assert.equal(tab("Calls").getAttribute("aria-selected"), "true");
  assert.equal(container.querySelectorAll(".mo-marker").length, 1);
  assert.ok(tab("Calls").contains(container.querySelector(".mo-marker")));
});

test("tabs: arrows move focus without switching, so unsaved work on a page is not thrown away", () => {
  const spy = mock.fn();
  render(<Tabs spy={spy} />);
  const [a, b, c] = screen.getAllByRole("tab");
  assert.deepEqual([a, b, c].map((t) => t.tabIndex), [0, -1, -1]);
  a.focus();
  fireEvent.keyDown(a, { key: "ArrowRight" }); assert.ok(document.activeElement === b, "focus is in the wrong place");
  fireEvent.keyDown(b, { key: "End" }); assert.ok(document.activeElement === c, "focus is in the wrong place");
  fireEvent.keyDown(c, { key: "ArrowRight" }); assert.ok(document.activeElement === a, "focus is in the wrong place");
  assert.equal(spy.mock.callCount(), 0);
});

test("a choice (7, 30 or 90 days) is a radio group, where arrows do choose", () => {
  const spy = mock.fn();
  render(<Tabs spy={spy} kind="choice" />);
  const [a, b] = screen.getAllByRole("radio");
  assert.equal(a.getAttribute("aria-checked"), "true");
  a.focus();
  fireEvent.keyDown(a, { key: "ArrowRight" });
  assert.ok(document.activeElement === b, "focus is in the wrong place");
  assert.deepEqual(spy.mock.calls.map((x) => x.arguments[0]), ["b"]);
});

/* ---- skeleton ---- */
test("skeleton: shown while loading, replaced by the content, which is there from the first frame", async () => {
  const body = (d) => <Handoff ready={d != null} skeleton={<RowsSkeleton rows={2} />}>{() => <p>{d.name}</p>}</Handoff>;
  const { rerender } = render(body(null));
  assert.ok(screen.getByRole("status", { name: "Loading" }));
  rerender(body({ name: "Asha" }));
  assert.ok(screen.getByText("Asha"));
  assert.ok(screen.queryByRole("status") === null, "a screen reader no longer hears Loading");
  await waitFor(() => assert.ok(document.querySelector(".mo-ghost") === null, "should be gone"));
});

test("skeleton: content that is already there does not fade in", () => {
  render(<Handoff ready skeleton={<RowsSkeleton />}>{() => <p>Here</p>}</Handoff>);
  assert.notEqual(screen.getByText("Here").parentElement.style.opacity, "0");
});

/* ---- progress button ---- */
function Job({ work, spy }) {
  const [job, run] = useJob({ doneMs: 30 });
  return <ProgressButton {...job} busyText="Publishing…" doneText="Published" onClick={() => { spy?.(); run(work); }}>Publish</ProgressButton>;
}

test("progress: no percentage unless the work reports one", async () => {
  let finish;
  render(<Job work={() => new Promise((r) => { finish = r; })} />);
  fireEvent.click(screen.getByRole("button"));
  const bar = await screen.findByRole("progressbar");
  assert.equal(bar.hasAttribute("aria-valuenow"), false);
  assert.doesNotMatch(document.body.textContent, /%/);
  await act(async () => finish());
  assert.match(screen.getByRole("status").textContent, /Published/);
  await waitFor(() => assert.equal(screen.getByRole("button").getAttribute("aria-busy"), null));
});

test("progress: shows the real share that is done", async () => {
  let report; let finish;
  render(<Job work={(r) => { report = r; return new Promise((f) => { finish = f; }); }} />);
  fireEvent.click(screen.getByRole("button"));
  await act(async () => report(1, 3));
  assert.equal(screen.getByRole("progressbar").getAttribute("aria-valuenow"), "33");
  assert.match(screen.getByRole("button").textContent, /33%/);
  await act(async () => finish());
});

test("progress: work that fails goes back to the start and never says done", async () => {
  for (const work of [async () => false, async () => { throw new Error("no"); }]) {
    const { unmount } = render(<Job work={work} />);
    await act(async () => fireEvent.click(screen.getByRole("button")));
    assert.equal(screen.getByRole("button").getAttribute("aria-busy"), null);
    assert.doesNotMatch(screen.getByRole("status").textContent, /Published/);
    unmount();
  }
});

test("progress: pressing again while it works does nothing, and focus stays on the button", async () => {
  const work = mock.fn(() => new Promise(() => {})); const spy = mock.fn();
  render(<Job work={work} spy={spy} />);
  const b = screen.getByRole("button");
  b.focus();
  fireEvent.click(b); fireEvent.click(b); fireEvent.click(b);
  await act(async () => {});
  assert.equal(work.mock.callCount(), 1);
  assert.equal(spy.mock.callCount(), 1);
  assert.ok(document.activeElement === b, "focus is in the wrong place");
  assert.equal(b.disabled, false);
});

/* ---- search ---- */
function Find({ spy }) { const [v, setV] = useState(""); return <SearchExpand label="Search contacts" placeholder="Name or number" value={v} onChange={(x) => { spy?.(x); setV(x); }} />; }
const box = () => screen.queryByRole("searchbox");

test("search: an icon that opens into a focused box, and folds away when left empty", () => {
  render(<Find />);
  assert.ok(box() === null, "should be gone");
  fireEvent.click(screen.getByRole("button", { name: "Search contacts" }));
  assert.ok(document.activeElement === box(), "focus is in the wrong place");
  fireEvent.blur(box());
  assert.ok(box() === null, "should be gone");
});

test("search: stays open while there is something in it", () => {
  render(<Find />);
  fireEvent.click(screen.getByRole("button", { name: "Search contacts" }));
  fireEvent.change(box(), { target: { value: "asha" } });
  fireEvent.blur(box());
  assert.equal(box().value, "asha");
});

test("search: Cmd+K and Ctrl+K open it; not while a pop-up is open", () => {
  for (const mod of [{ metaKey: true }, { ctrlKey: true }]) {
    const { unmount } = render(<Find />);
    fireEvent.keyDown(window, { key: "k", ...mod });
    assert.ok(document.activeElement === box(), "focus is in the wrong place");
    unmount();
  }
  render(<><Find /><div role="dialog" /></>);
  fireEvent.keyDown(window, { key: "k", metaKey: true });
  assert.ok(box() === null, "should be gone");
});

test("search: Esc clears, then folds away and gives focus back", () => {
  const spy = mock.fn();
  render(<Find spy={spy} />);
  fireEvent.keyDown(window, { key: "k", ctrlKey: true });
  fireEvent.change(box(), { target: { value: "a" } });
  fireEvent.keyDown(box(), { key: "Escape" });
  assert.equal(box().value, "");
  fireEvent.keyDown(box(), { key: "Escape" });
  assert.ok(box() === null, "should be gone");
  assert.ok(document.activeElement === screen.getByRole("button", { name: "Search contacts" }), "focus is in the wrong place");
  assert.deepEqual(spy.mock.calls.map((c) => c.arguments[0]), ["a", ""]);
});

/* ---- magnetic ---- */
const pull = async () => {
  const { container, unmount } = render(<Magnetic><button type="button">New agent</button></Magnetic>);
  const area = container.querySelector(".mo-magnet");
  area.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 40 });
  fireEvent.pointerEnter(area, { pointerType: "mouse" });
  fireEvent.pointerMove(area, { pointerType: "mouse", clientX: 100, clientY: 20 });
  await frames(12);
  const moved = area.firstElementChild.style.transform;
  fireEvent.pointerLeave(area, { pointerType: "mouse" });
  unmount();
  return moved;
};

test("magnetic: leans a few pixels toward a mouse", async () => {
  const x = Number(/translateX\(([-\d.]+)px\)/.exec(await pull())?.[1]);
  assert.ok(x > 0 && x <= 7, `moved ${x}px`);
});
test("magnetic: still on a touch screen", async () => { media.fine(false); assert.doesNotMatch(await pull(), /translate/); });
test("magnetic: still with reduced motion", async () => { media.reduced(true); assert.doesNotMatch(await pull(), /translate/); });
