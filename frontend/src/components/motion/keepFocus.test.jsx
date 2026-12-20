import "../../../test/dom.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { keepFocus } from "./keepFocus.js";

const wait = () => new Promise((r) => setTimeout(r, 450));
const rows = () => {
  document.body.innerHTML = `<main>${[1, 2, 3].map((n) => `<div id="r${n}"><button id="call${n}">Call</button><button id="more${n}">More</button></div>`).join("")}</main>`;
};
const at = (id) => document.getElementById(id);

test("after a row goes, the keyboard lands on the same control of the row that took its place", async () => {
  rows();
  at("more2").focus();
  keepFocus();
  at("r2").remove();
  await wait();
  assert.ok(document.activeElement === at("more3"));
});

test("after the last row goes, it lands on the control before; focus that went somewhere else is left alone", async () => {
  rows();
  at("more3").focus();
  keepFocus();
  at("r3").remove();
  await wait();
  assert.ok(document.activeElement === at("more2"));

  at("more1").focus();
  keepFocus();
  at("call2").focus();
  await wait();
  assert.ok(document.activeElement === at("call2"));
});
