import { act, fireEvent, media, render, screen, waitFor } from "../../../test/dom.mjs";
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { ActionMenu } from "./Menu.jsx";
import { MotionRoot } from "./MotionRoot.jsx";

const setup = () => {
  const edit = mock.fn(); const remove = mock.fn(); const row = mock.fn();
  render(
    <MotionRoot>
      <button type="button">Outside</button>
      <div onClick={row}>
        <ActionMenu items={[["Edit", edit], false, ["Copy", () => {}], ["Delete", remove, true]]}>
          {(props) => <button type="button" aria-label="More" {...props} />}
        </ActionMenu>
      </div>
    </MotionRoot>);
  return { edit, remove, row, trigger: screen.getByRole("button", { name: "More" }) };
};
const items = () => screen.getAllByRole("menuitem");
const gone = () => waitFor(() => assert.ok(screen.queryByRole("menu") === null, "should be gone"));

test("the trigger opens and closes it, and says which", async () => {
  const { trigger, row } = setup();
  assert.equal(trigger.getAttribute("aria-haspopup"), "menu");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  fireEvent.click(trigger, { detail: 1 });
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.deepEqual(items().map((i) => i.textContent), ["Edit", "Copy", "Delete"]);
  fireEvent.click(trigger, { detail: 1 });
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  await gone();
  assert.equal(row.mock.callCount(), 0, "the row underneath is not clicked");
});

test("Esc closes it and puts focus back on the trigger", async () => {
  const { trigger } = setup();
  fireEvent.click(trigger, { detail: 1 });
  fireEvent.keyDown(document.activeElement, { key: "Escape" });
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.ok(document.activeElement === trigger, "focus is in the wrong place");
  await gone();
});

test("pressing outside closes it; pressing inside does not", async () => {
  const { trigger } = setup();
  fireEvent.click(trigger, { detail: 1 });
  fireEvent.pointerDown(screen.getByRole("menu"));
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  await gone();
});

test("arrow keys, Home and End move through the items and wrap round", () => {
  const { trigger } = setup();
  trigger.focus();
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  const [edit, copy, del] = items();
  const press = (key) => fireEvent.keyDown(document.activeElement, { key });
  assert.ok(document.activeElement === edit, "focus is in the wrong place");
  press("ArrowDown"); assert.ok(document.activeElement === copy, "focus is in the wrong place");
  press("End"); assert.ok(document.activeElement === del, "focus is in the wrong place");
  press("ArrowDown"); assert.ok(document.activeElement === edit, "focus is in the wrong place");
  press("ArrowUp"); assert.ok(document.activeElement === del, "focus is in the wrong place");
  press("Home"); assert.ok(document.activeElement === edit, "focus is in the wrong place");
});

test("Enter on the trigger (a click with no pointer) goes to the first item", () => {
  const { trigger } = setup();
  fireEvent.click(trigger, { detail: 0 });
  assert.ok(document.activeElement === items()[0], "focus is in the wrong place");
});

test("choosing an item runs it once, closes the menu and gives focus back first", async () => {
  const { trigger, edit, remove } = setup();
  let focused;
  edit.mock.mockImplementation(() => { focused = document.activeElement; });
  fireEvent.click(trigger, { detail: 1 });
  fireEvent.click(items()[0]);
  assert.equal(edit.mock.callCount(), 1);
  assert.equal(remove.mock.callCount(), 0);
  assert.ok(focused === trigger, "so a pop-up the item opens returns focus to the trigger");
  await gone();
});

test("Tab closes it", async () => {
  const { trigger } = setup();
  fireEvent.click(trigger, { detail: 1 });
  fireEvent.keyDown(document.activeElement, { key: "Tab" });
  await gone();
});

test("while it fades out it cannot be pressed", () => {
  const { trigger, edit } = setup();
  fireEvent.click(trigger, { detail: 1 });
  const first = items()[0];
  fireEvent.keyDown(document.activeElement, { key: "Escape" });
  act(() => first.click());
  assert.equal(edit.mock.callCount(), 0);
});

test("reduced motion: it is at full size the moment it opens", async () => {
  media.reduced(true);
  const { trigger } = setup();
  fireEvent.click(trigger, { detail: 1 });
  await act(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const style = screen.getByRole("menu").style;
  assert.ok(style.opacity === "" || Number(style.opacity) === 1, `opacity ${style.opacity}`);
  assert.ok(!/scale\(0/.test(style.transform), style.transform);
});
