import { act, fireEvent, render, screen } from "../test/dom.mjs";
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { useConfirm } from "./ui.jsx";
import { HOLD_MS } from "./components/motion/HoldButton.jsx";

function Ask({ opts, told }) {
  const [confirm, node] = useConfirm();
  return <><button type="button" onClick={async () => told(await confirm(opts))}>Ask</button>{node}</>;
}

test("a costly confirm has to be held; a tap does not do it", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const told = [];
    render(<Ask opts={{ title: "Delete agent?", ok: "Delete agent", hold: true }} told={(v) => told.push(v)} />);
    fireEvent.click(screen.getByText("Ask"));
    const ok = screen.getByRole("button", { name: /Delete agent/ });
    fireEvent.pointerDown(ok, { button: 0 });
    fireEvent.pointerUp(ok);
    fireEvent.click(ok, { detail: 1 });
    await act(async () => { mock.timers.tick(HOLD_MS); });
    assert.deepEqual(told, []);
    fireEvent.pointerDown(ok, { button: 0 });
    await act(async () => { mock.timers.tick(HOLD_MS); });
    assert.deepEqual(told, [true]);
  } finally { mock.timers.reset(); }
});

test("an ordinary confirm is still one press", async () => {
  const told = [];
  render(<Ask opts={{ title: "Withdraw?", ok: "Withdraw" }} told={(v) => told.push(v)} />);
  fireEvent.click(screen.getByText("Ask"));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Withdraw" })); });
  assert.deepEqual(told, [true]);
});
