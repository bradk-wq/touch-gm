// @vitest-environment jsdom
import { createPointerHub } from "../../scripts/input/pointer-hub.mjs";
import { createSynth } from "../../scripts/input/synth.mjs";

let hub, later;
beforeEach(() => {
  document.body.innerHTML = '<canvas id="board"></canvas>';
  hub = createPointerHub(window);            // module load
  later = vi.fn();
  window.addEventListener("pointerup", later, true); // PIXI, registered afterwards
});
afterEach(() => { hub.destroy(); window.removeEventListener("pointerup", later, true); });

const up = type => { const e = new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerType: type }); document.getElementById("board").dispatchEvent(e); return e; };

test("a consumed event never reaches listeners registered after the hub", () => {
  hub.setHandler("touch", () => true);
  const e = up("touch");
  expect(e.defaultPrevented).toBe(true);
  expect(later).not.toHaveBeenCalled();
});

test("an event the handler declines passes through", () => {
  hub.setHandler("touch", () => false);
  up("touch");
  expect(later).toHaveBeenCalled();
});

test("no handler for a pointer type means no interference", () => {
  hub.setHandler("touch", () => true);
  up("mouse");
  expect(later).toHaveBeenCalled();
});

test("synthetic events are never handed to handlers", () => {
  const handler = vi.fn(() => true);
  hub.setHandler("mouse", handler);
  createSynth({ target: document.getElementById("board"), getModifiers: () => ({}) }).up(1, 1);
  expect(handler).not.toHaveBeenCalled();
  expect(later).toHaveBeenCalled();
});

test("removing a handler restores native behaviour", () => {
  const off = hub.setHandler("touch", () => true);
  off();
  up("touch");
  expect(later).toHaveBeenCalled();
});

test("a thrown handler error lets the event through", () => {
  hub.setHandler("touch", () => { throw new Error("boom"); });
  expect(() => up("touch")).not.toThrow();
  expect(later).toHaveBeenCalled();
});
