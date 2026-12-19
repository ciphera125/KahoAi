import { act, fireEvent, media, render, screen } from "../../../test/dom.mjs";
import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { HOLD_MS, HoldButton } from "./HoldButton.jsx";

// A real date: the mock clock otherwise starts at 0, which the button reads as "no first press yet".
beforeEach(() => mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.UTC(2026, 0, 1) }));
afterEach(() => mock.timers.reset());
const pass = (ms) => act(() => mock.timers.tick(ms));
const setup = (props = {}) => {
  const done = mock.fn();
  const view = render(<HoldButton onConfirm={done} {...props}>Hold to delete</HoldButton>);
  return { done, button: screen.getByRole("button"), ...view };
};

test("holding for the full time confirms once, and goes on holding without confirming again", () => {
  const { done, button } = setup();
  fireEvent.pointerDown(button, { button: 0 });
  pass(HOLD_MS - 1);
  assert.equal(done.mock.callCount(), 0);
  pass(1);
  assert.equal(done.mock.callCount(), 1);
  pass(HOLD_MS * 3);
  fireEvent.pointerUp(button);
  fireEvent.click(button, { detail: 1 }); // the browser's own click after a release
  pass(HOLD_MS * 3);
  assert.equal(done.mock.callCount(), 1);
});

test("the hold is about 1.2 seconds", () => assert.equal(HOLD_MS, 1200));

for (const [name, stop] of [
  ["releasing", (b) => fireEvent.pointerUp(b)],
  ["sliding off the button", (b) => fireEvent.pointerLeave(b)],
  ["a scroll taking the touch over", (b) => fireEvent.pointerCancel(b)],
  ["switching to another window", () => fireEvent.blur(window)],
  ["moving focus away", (b) => fireEvent.blur(b)],
]) {
  test(`${name} early cancels, and the time held does not count towards the next try`, () => {
    const { done, button } = setup();
    fireEvent.pointerDown(button, { button: 0 });
    pass(HOLD_MS - 50);
    stop(button);
    pass(HOLD_MS * 2);
    assert.equal(done.mock.callCount(), 0);
    fireEvent.pointerDown(button, { button: 0 });
    pass(60);
    assert.equal(done.mock.callCount(), 0);
  });
}

test("an ordinary click does nothing", () => {
  const { done, button } = setup();
  fireEvent.pointerDown(button, { button: 0 }); fireEvent.pointerUp(button); fireEvent.click(button, { detail: 1 });
  fireEvent.pointerDown(button, { button: 0 }); fireEvent.pointerUp(button); fireEvent.click(button, { detail: 2 });
  pass(HOLD_MS * 2);
  assert.equal(done.mock.callCount(), 0);
});

test("the right mouse button does not start a hold", () => {
  const { done, button } = setup();
  fireEvent.pointerDown(button, { button: 2 });
  pass(HOLD_MS * 2);
  assert.equal(done.mock.callCount(), 0);
});

for (const key of ["Enter", " "]) {
  test(`keyboard: holding ${key === " " ? "Space" : key} confirms once; letting go early cancels`, () => {
    const { done, button } = setup();
    fireEvent.keyDown(button, { key });
    pass(HOLD_MS / 2);
    fireEvent.keyUp(button, { key });
    pass(HOLD_MS * 2);
    assert.equal(done.mock.callCount(), 0);
    fireEvent.keyDown(button, { key });
    for (let i = 0; i < 20; i++) { fireEvent.keyDown(button, { key, repeat: true }); pass(100); }
    assert.equal(done.mock.callCount(), 1);
  });
}

test("a key already held when the button appears (a repeat) does not start it", () => {
  const { done, button } = setup();
  fireEvent.keyDown(button, { key: "Enter", repeat: true });
  pass(HOLD_MS * 2);
  assert.equal(done.mock.callCount(), 0);
});

test("a screen reader's press, which cannot be held, asks for a second press", () => {
  const { done, button } = setup();
  fireEvent.click(button, { detail: 0 });
  assert.equal(done.mock.callCount(), 0);
  assert.match(screen.getByRole("status").textContent, /press again/i);
  fireEvent.click(button, { detail: 0 }); // a double-fire straight away is not a decision
  assert.equal(done.mock.callCount(), 0);
  pass(600);
  fireEvent.click(button, { detail: 0 });
  assert.equal(done.mock.callCount(), 1);
});

test("the second press has to come within ten seconds", () => {
  const { done, button } = setup();
  fireEvent.click(button, { detail: 0 });
  pass(10_001);
  fireEvent.click(button, { detail: 0 });
  assert.equal(done.mock.callCount(), 0);
});

test("a disabled button cannot be held, and being disabled part-way cancels", () => {
  const { done, button, rerender } = setup({ disabled: true });
  fireEvent.pointerDown(button, { button: 0 });
  pass(HOLD_MS * 2);
  assert.equal(done.mock.callCount(), 0);
  rerender(<HoldButton onConfirm={done}>Hold to delete</HoldButton>);
  fireEvent.pointerDown(button, { button: 0 });
  pass(HOLD_MS / 2);
  rerender(<HoldButton onConfirm={done} disabled>Hold to delete</HoldButton>);
  pass(HOLD_MS * 2);
  assert.equal(done.mock.callCount(), 0);
});

test("closing the dialog part-way through never confirms", () => {
  const { done, button, unmount } = setup();
  fireEvent.pointerDown(button, { button: 0 });
  pass(HOLD_MS / 2);
  unmount();
  pass(HOLD_MS * 2);
  assert.equal(done.mock.callCount(), 0);
});

test("reduced motion: no fill bar, but it still has to be held", () => {
  media.reduced(true);
  const { done, button, container } = setup();
  fireEvent.pointerDown(button, { button: 0 });
  assert.ok(container.querySelector(".mo-hold-fill") === null, "should be gone");
  pass(HOLD_MS - 1);
  assert.equal(done.mock.callCount(), 0);
  pass(1);
  assert.equal(done.mock.callCount(), 1);
});

test("it says how to use it to a screen reader", () => {
  const { button } = setup();
  const id = button.getAttribute("aria-describedby");
  assert.match(document.getElementById(id).textContent, /hold/i);
});
