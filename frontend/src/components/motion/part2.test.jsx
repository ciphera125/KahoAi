import { act, fireEvent, media, render, screen } from "../../../test/dom.mjs";
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { useState } from "react";
import { lifetime, MAX_TOASTS, PLAIN_MS, push, UNDO_MS } from "./toastQueue.js";
import * as store from "./undoStore.js";
import { ToastProvider, useToast } from "./Toasts.jsx";
import { useUndoDelete } from "./useUndoDelete.js";
import { Odometer } from "./Odometer.jsx";
import { Decode, scramble } from "./Decode.jsx";
import { clampPull, settle } from "./swipe.js";
import { Carousel } from "./Carousel.jsx";
import { Collapse } from "./Collapse.jsx";
import { SwipeRow } from "./SwipeRow.jsx";
import { TagFan } from "./TagFan.jsx";

test("toast queue: errors never time out, and are not pushed out by newer toasts", () => {
  assert.equal(lifetime({ isError: true }), Infinity);
  assert.equal(lifetime({}), PLAIN_MS);
  assert.equal(lifetime({ action: {} }), UNDO_MS);
  let list = [{ id: 0, isError: true }];
  let out = [];
  for (let id = 1; id <= MAX_TOASTS; id++) [list, out] = push(list, { id });
  assert.equal(list.length, MAX_TOASTS);
  assert.ok(list.some((t) => t.id === 0));
  assert.deepEqual(out.map((t) => t.id), [1]);
});

function Say({ error }) { const toast = useToast(); return <button type="button" onClick={() => toast(error ? "No credit" : "Saved", error)}>say</button>; }
test("toast: a plain one goes by itself; an error stays until dismissed and is announced", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  try {
    const view = render(<ToastProvider><Say /></ToastProvider>);
    fireEvent.click(screen.getByText("say"));
    assert.equal(screen.getAllByRole("button", { name: "Dismiss" }).length, 1);
    await act(async () => { mock.timers.tick(PLAIN_MS + 50); });
    view.rerender(<ToastProvider><Say error /></ToastProvider>);
    fireEvent.click(screen.getByText("say"));
    await act(async () => { mock.timers.tick(60_000); });
    assert.equal(screen.getByRole("alert").textContent, "No credit");
    assert.ok(screen.getAllByRole("button", { name: "Dismiss" }).length >= 1);
    assert.ok(screen.getByText("Something needs your attention"));
  } finally { mock.timers.reset(); }
});

test("undo store: undo means the server is never told; commit tells it once; a refusal brings the row back", async () => {
  let sent = 0;
  store.hold("a", async () => { sent++; });
  assert.ok(store.hiddenKeys().has("a"));
  store.undo("a");
  await store.commit("a");
  assert.equal(sent, 0);
  assert.ok(!store.hiddenKeys().has("a"));
  store.hold("b", async () => { sent++; });
  await store.commitAll();
  await store.commit("b");
  assert.equal(sent, 1);
  store.hold("c", async () => { throw new Error("no"); });
  await assert.rejects(store.commit("c"));
  assert.ok(!store.hiddenKeys().has("c"));
});

function Row({ send }) {
  const [hidden, remove] = useUndoDelete();
  return <>{hidden.has("row1") ? null : <span>the row</span>}<button type="button" onClick={() => remove("row1", "Deleted.", send)}>delete</button></>;
}
test("delete with Undo: the row hides at once and comes back on Undo", async () => {
  let sent = 0;
  render(<ToastProvider><Row send={async () => { sent++; }} /></ToastProvider>);
  fireEvent.click(screen.getByText("delete"));
  assert.equal(screen.queryByText("the row") === null, true);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Undo" })); });
  assert.ok(screen.getByText("the row"));
  assert.equal(sent, 0);
});

test("odometer: keeps the page's own grouping and says the plain number", () => {
  const { container } = render(<Odometer value="1,25,000" />);
  assert.equal(container.querySelector(".sr-only").textContent, "1,25,000");
  const reels = [...container.querySelectorAll(".mo-reel")].map((r) => r.style.transform);
  assert.deepEqual(reels, ["translateY(-1em)", "translateY(-2em)", "translateY(-5em)", "translateY(0em)", "translateY(0em)", "translateY(0em)"]);
});

test("decode: spaces stay put, and reduced motion shows the words at once", () => {
  assert.equal(scramble("ab cd", 1, () => "#"), "a# ##");
  media.reduced(true);
  const { container } = render(<Decode text="Make your first agent" />);
  assert.equal(container.querySelector("[aria-hidden]").textContent, "Make your first agent");
});

test("swipe: rests open only when pulled far enough, and never past its actions", () => {
  assert.equal(settle(-20, 168), 0);
  assert.equal(settle(-90, 168), -168);
  assert.equal(clampPull(-500, 168), -168);
  assert.equal(clampPull(30, 168), 0);
});

test("carousel: arrows move the choice and stop at the ends", () => {
  const picked = [];
  render(<Carousel label="Voice" value="a" onChange={(v) => picked.push(v)} items={[{ value: "a", title: "A" }, { value: "b", title: "B" }]} />);
  const first = screen.getByRole("radio", { name: "A" });
  fireEvent.keyDown(first, { key: "ArrowLeft" });
  fireEvent.keyDown(first, { key: "ArrowRight" });
  assert.deepEqual(picked, ["b"]);
});

test("collapse: draws plain rows and swipeable rows, in a list and in a table", () => {
  const items = [{ id: 1 }, { id: 2 }];
  const list = render(<Collapse as={SwipeRow} items={items} keyOf={(i) => i.id} render={(i) => ({ className: "row", actions: [["Delete", () => {}, true]], children: <span>row {i.id}</span> })} />);
  assert.ok(screen.getByText("row 2"));
  assert.equal(list.container.querySelectorAll(".row.mo-swipe").length, 2);
  const table = render(<table><tbody><Collapse as={SwipeRow} items={items} keyOf={(i) => i.id} render={(i) => ({ as: "tr", cell: "td", children: <td>cell {i.id}</td> })} /></tbody></table>);
  assert.equal(table.container.querySelectorAll("tr").length, 2);
});

test("tag fan: every tag is named, and a press opens and closes it", () => {
  const tags = ["VIP", "Lead", "Pune", "Renewal"].map((name) => ({ id: name, name, color: "blue" }));
  const { container } = render(<TagFan items={tags} />);
  const more = screen.getByRole("button", { name: "2 more tags: Pune, Renewal" });
  fireEvent.click(more);
  assert.ok(container.querySelector(".mo-fan.open"));
  fireEvent.keyDown(more, { key: "Escape" });
  assert.ok(container.querySelector(".mo-fan.open") === null);
});

test("carousel: previous and next buttons move the choice, stop at the ends and keep the keyboard", () => {
  const items = ["A", "B", "C"].map((t) => ({ value: t, title: t }));
  function Held() {
    const [value, setValue] = useState("A");
    return <Carousel label="Voice" value={value} onChange={setValue} items={items} />;
  }
  render(<Held />);
  const prev = screen.getByRole("button", { name: "Previous voice" });
  const next = screen.getByRole("button", { name: "Next voice" });
  const chosen = () => screen.getByRole("radio", { checked: true }).textContent;
  assert.ok(prev.disabled && !next.disabled);
  next.focus();
  fireEvent.click(next);
  assert.equal(chosen(), "B");
  assert.ok(!prev.disabled);
  fireEvent.click(next);
  assert.equal(chosen(), "C");
  assert.ok(next.disabled);
  assert.ok(document.activeElement === prev); // a disabled button cannot keep focus
  fireEvent.click(prev);
  fireEvent.click(prev);
  assert.equal(chosen(), "A");
  assert.ok(prev.disabled && document.activeElement === next);
});
