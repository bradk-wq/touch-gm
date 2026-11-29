// @vitest-environment jsdom
import { createSynth, isSynthetic } from "../../scripts/input/synth.mjs";

let target, seen, order, mods, s;
beforeEach(() => {
  document.body.innerHTML = '<canvas id="board"></canvas>';
  target = document.getElementById("board");
  seen = []; order = [];
  mods = { shift: false, ctrl: false, alt: false };
  for (const type of ["pointerdown", "pointermove", "pointerup"]) target.addEventListener(type, e => { seen.push(e); order.push(type); });
  s = createSynth({ target, getModifiers: () => mods, beforeEmit: () => order.push("before") });
});

test("down emits a mouse pointerdown with modifiers and is marked synthetic", () => {
  mods.shift = true;
  s.down(10, 20);
  const e = seen.find(ev => ev.type === "pointerdown");
  expect([e.type, e.pointerType, e.pointerId, e.isPrimary, e.button, e.buttons, e.clientX, e.clientY, e.shiftKey, e.ctrlKey]).toEqual(["pointerdown", "mouse", 1, true, 0, 1, 10, 20, true, false]);
  expect(e.bubbles).toBe(true);
  expect(isSynthetic(e)).toBe(true);
});

test("a press from rest is preceded by a hover move", () => {
  s.down(10, 20);
  expect(seen.map(e => [e.type, e.buttons])).toEqual([["pointermove", 0], ["pointerdown", 1]]);
});

test("reset forgets held buttons without dispatching", () => {
  s.down(1, 1); seen.length = 0;
  s.reset();
  expect(seen).toEqual([]);
  expect(s.pressed).toBe(false);
});

test("real events are not synthetic", () => {
  expect(isSynthetic(new PointerEvent("pointerdown"))).toBe(false);
});

test("move reports the left button only while pressed", () => {
  s.move(1, 1); s.down(1, 1); s.move(2, 2); s.up(2, 2); s.move(3, 3);
  expect(seen.filter(e => e.type === "pointermove").map(e => e.buttons)).toEqual([0, 0, 1, 0]);
});

test("rightClick emits button 2 down and up", () => {
  s.rightClick(5, 5);
  expect(seen.map(e => [e.type, e.button, e.buttons])).toEqual([["pointermove", -1, 0], ["pointerdown", 2, 2], ["pointerup", 2, 0]]);
});

test("beforeEmit runs before every dispatch", () => {
  s.down(1, 1); s.up(1, 1);
  expect(order).toEqual(["before", "pointermove", "before", "pointerdown", "before", "pointerup"]);
});
