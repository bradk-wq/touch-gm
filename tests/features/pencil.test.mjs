// @vitest-environment jsdom
import { createPencilFeature } from "../../scripts/features/pencil.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

let ctx, feature, board, input;
const pixi = [];
const PIXI_TYPES = ["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerover", "pointerout"];
const pixiSpy = e => pixi.push(e);
const pixiSeen = () => pixi.map(e => [e.type, e.pointerType, e.clientX, e.clientY, e.button]);
const pixiEvents = () => pixi;

beforeEach(async () => {
  document.body.innerHTML = '<canvas id="board"></canvas><input id="chat">';
  board = document.getElementById("board"); input = document.getElementById("chat");
  ctx = createTestCtx({ adapter: createFakeAdapter() });
  ctx.input.modifiers = createModifiers();
  // PIXI stand-in: window capture, registered after the hub but before enable.
  for (const type of PIXI_TYPES) window.addEventListener(type, pixiSpy, true);
  feature = createPencilFeature();
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
  pixi.length = 0;
});
afterEach(() => {
  feature.disable(ctx);
  for (const type of PIXI_TYPES) window.removeEventListener(type, pixiSpy, true);
  ctx.hub?.destroy();
});

function pen(type, id, x, y, { buttons = type === "pointerdown" || type === "pointermove" ? 1 : 0, target = board } = {}) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: "pen", clientX: x, clientY: y, button: type === "pointermove" ? -1 : 0, buttons }));
}

test("pen down/move/up are re-emitted as mouse with same coords", () => {
  pen("pointerdown", 7, 10, 20); pen("pointermove", 7, 15, 25); pen("pointerup", 7, 15, 25);
  expect(pixiSeen()).toEqual([["pointermove", "mouse", 10, 20, -1], ["pointerdown", "mouse", 10, 20, 0], ["pointermove", "mouse", 15, 25, -1], ["pointerup", "mouse", 15, 25, 0]]);
});

test("PIXI listening on window capture before enable never sees real pen events", () => {
  pen("pointerdown", 7, 10, 20); pen("pointermove", 7, 15, 25); pen("pointerup", 7, 15, 25);
  pen("pointerover", 7, 15, 25, { buttons: 0 }); pen("pointerout", 7, 15, 25, { buttons: 0 });
  expect(pixi.length).toBeGreaterThan(0);
  expect(pixi.every(e => e.pointerType === "mouse")).toBe(true);
});

test("hardware Alt is carried on pen events", async () => {
  feature.disable(ctx);
  // Keep the real load order: hub first, then PIXI's listener, then enable.
  for (const type of PIXI_TYPES) window.removeEventListener(type, pixiSpy, true);
  const fake = createFakeAdapter({ heldModifiers: () => ({ shift: false, ctrl: false, alt: true }) });
  const c = createTestCtx({ adapter: fake });
  for (const type of PIXI_TYPES) window.addEventListener(type, pixiSpy, true);
  c.input.modifiers = createModifiers();
  const f = createPencilFeature();
  try {
    c.registry.register(f); await c.registry.enableAll(c);
    pixi.length = 0;
    pen("pointerdown", 7, 1, 1);
    expect(pixiEvents().find(e => e.type === "pointerdown").altKey).toBe(true);
  } finally {
    f.disable(c); c.hub.destroy();
  }
});

test("pencil marks pen activity for palm rejection", () => {
  pen("pointerdown", 7, 1, 1);
  expect(ctx.input.pen.down).toBe(true);
  pen("pointerup", 7, 1, 1);
  expect(ctx.input.pen.down).toBe(false);
  expect(ctx.input.pen.lastAt).toBeGreaterThan(-Infinity);
});

test("disable mid-stroke releases the mouse", () => {
  pen("pointerdown", 7, 5, 6);
  pixi.length = 0;
  feature.disable(ctx);
  expect(pixiSeen()).toEqual([["pointerup", "mouse", 5, 6, 0]]);
});

test("pen hover (buttons 0) is re-emitted as mouse move", () => {
  pen("pointermove", 7, 30, 30, { buttons: 0 });
  expect(pixiSeen()).toEqual([["pointermove", "mouse", 30, 30, -1]]);
  expect(pixiEvents()[0].buttons).toBe(0);
});

test("pen events carry active virtual modifiers", () => {
  ctx.input.modifiers.tap("alt");
  pen("pointerdown", 7, 1, 1);
  expect(pixiEvents().find(e => e.type === "pointerdown").altKey).toBe(true);
});

test("modifiers are consumed when the pen lifts", () => {
  ctx.input.modifiers.tap("shift");
  pen("pointerdown", 7, 1, 1); pen("pointerup", 7, 1, 1);
  expect(ctx.input.modifiers.state("shift")).toBe("off");
});

test("pen cancel ends with a mouse up", () => {
  pen("pointerdown", 7, 1, 1); pen("pointercancel", 7, 1, 1);
  expect(pixiSeen().at(-1)[0]).toBe("pointerup");
});

test("pen outside #board passes through untouched", () => {
  pen("pointerdown", 7, 1, 1, { target: input });
  expect(pixiEvents()[0].pointerType).toBe("pen");
});

test("fingers are left to the canvas-touch feature", () => {
  board.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch", clientX: 1, clientY: 1 }));
  expect(pixiEvents()[0].pointerType).toBe("touch");
});
