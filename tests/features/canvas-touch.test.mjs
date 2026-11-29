// @vitest-environment jsdom
import { createCanvasTouchFeature } from "../../scripts/features/canvas-touch.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, fake, ctx, feature, pixi, board, input;

async function setup(overrides = {}) {
  document.body.innerHTML = '<canvas id="board"></canvas><input id="chat">';
  board = document.getElementById("board");
  input = document.getElementById("chat");
  clock = createFakeClock();
  fake = createFakeAdapter(overrides);
  ctx = createTestCtx({ adapter: fake, settings: { fingerDrag: "pan", longPressMs: 500 } });
  ctx.input.modifiers = createModifiers({ now: clock.now, onChange: a => fake.setModifierKeys(a) });
  feature = createCanvasTouchFeature({ now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer, raf: fn => fn() });
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
}
afterEach(() => { try { feature.disable(ctx); } catch { /* already disabled */ } pixi.length = 0; });

// Stand-in for PIXI/Foundry: sees whatever gets past our window capture listener.
pixi = [];
for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) document.addEventListener(type, e => pixi.push(e), true);
const pixiSeen = () => pixi.map(e => [e.type, e.pointerType, e.clientX, e.clientY, e.button]);

function touch(type, id, x, y, { target = board } = {}) {
  const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: "touch", clientX: x, clientY: y, isPrimary: id === 1 });
  target.dispatchEvent(e);
  return e;
}
const tapAt = (x, y) => { touch("pointerdown", 1, x, y); touch("pointerup", 1, x, y); };
const state = () => ctx.registry.status().find(s => s.id === "canvas-touch").state;

test("finger tap becomes a mouse down+up at the same point", async () => {
  await setup();
  tapAt(100, 100);
  expect(pixiSeen()).toEqual([["pointerdown", "mouse", 100, 100, 0], ["pointerup", "mouse", 100, 100, 0]]);
});

test("real touch events never reach Foundry", async () => {
  await setup({ placeableAt: () => true });
  touch("pointerdown", 1, 10, 10); touch("pointermove", 1, 40, 10); touch("pointerup", 1, 40, 10);
  expect(pixi.length).toBeGreaterThan(0);
  expect(pixi.every(e => e.pointerType === "mouse")).toBe(true);
});

test("ignores touches outside #board", async () => {
  await setup();
  const e = touch("pointerdown", 1, 5, 5, { target: input });
  expect(e.defaultPrevented).toBe(false);
  expect(pixiSeen()).toEqual([["pointerdown", "touch", 5, 5, 0]]);
});

test("drag on empty token layer pans", async () => {
  await setup();
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 150, 100);
  expect(fake.calls.filter(c => c[0] === "pan").at(-1)).toEqual(["pan", { x: 450, y: 400, scale: 1 }]);
  expect(pixi.length).toBe(0);
});

test("finger drag set to select box-selects on the token layer", async () => {
  await setup();
  fake.settings.set("touch-gm.fingerDrag", "select");
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 150, 100); touch("pointerup", 1, 150, 100);
  expect(pixiSeen().map(e => e[0])).toEqual(["pointerdown", "pointermove", "pointerup"]);
});

test("drag on a placeable is a left drag", async () => {
  await setup({ placeableAt: () => true });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 130, 100); touch("pointerup", 1, 130, 100);
  expect(pixiSeen()).toEqual([["pointerdown", "mouse", 100, 100, 0], ["pointermove", "mouse", 130, 100, -1], ["pointerup", "mouse", 130, 100, 0]]);
  expect(fake.calls.some(c => c[0] === "pan")).toBe(false);
});

test("drag on the walls layer draws instead of panning", async () => {
  await setup({ activeLayerName: () => "walls" });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 130, 100);
  expect(pixiSeen()[0]).toEqual(["pointerdown", "mouse", 100, 100, 0]);
});

test("long-press is a right click", async () => {
  await setup();
  touch("pointerdown", 1, 20, 30); clock.advance(500); touch("pointerup", 1, 20, 30);
  expect(pixiSeen()).toEqual([["pointerdown", "mouse", 20, 30, 2], ["pointerup", "mouse", 20, 30, 2]]);
});

test("long-press shows a progress ring that goes away", async () => {
  await setup();
  touch("pointerdown", 1, 20, 30);
  expect(document.querySelector(".tgm-press-ring")).not.toBe(null);
  clock.advance(500);
  expect(document.querySelector(".tgm-press-ring")).toBe(null);
});

test("tap while ping armed pings and disarms", async () => {
  await setup();
  ctx.input.armed = "ping";
  tapAt(50, 60);
  expect(fake.calls).toContainEqual(["ping", { x: 50, y: 60 }]);
  expect(ctx.input.armed).toBe(null);
  expect(pixiSeen()).toEqual([]);
});

test("tap near a door snaps to it", async () => {
  await setup({ doorControlPoints: () => [{ x: 110, y: 100 }] });
  tapAt(100, 100);
  expect(pixiSeen()[0]).toEqual(["pointerdown", "mouse", 110, 100, 0]);
});

test("pinch zooms around the midpoint", async () => {
  await setup();
  touch("pointerdown", 1, 100, 100); touch("pointerdown", 2, 200, 100); touch("pointermove", 2, 300, 100);
  expect(fake.calls.filter(c => c[0] === "pan").at(-1)[1].scale).toBeCloseTo(2);
});

test("pointercancel ends synthetic drag", async () => {
  await setup({ placeableAt: () => true });
  touch("pointerdown", 1, 10, 10); touch("pointermove", 1, 40, 10); touch("pointercancel", 1, 40, 10);
  expect(pixiSeen().at(-1)).toEqual(["pointerup", "mouse", 40, 10, 0]);
});

test("ignores input while canvas not ready", async () => {
  await setup({ canvasReady: () => false });
  const e = touch("pointerdown", 1, 5, 5);
  expect(() => touch("pointerup", 1, 5, 5)).not.toThrow();
  expect(e.defaultPrevented).toBe(false);
  expect(pixiSeen().map(p => p[1])).toEqual(["touch", "touch"]);
});

test("recogniser resets on canvasTearDown", async () => {
  await setup();
  touch("pointerdown", 1, 5, 5);
  fake.fireHook("canvasTearDown");
  clock.advance(600);
  expect(pixiSeen()).toEqual([]);
});

test("failure removes listeners", async () => {
  await setup({ pan: () => { throw new Error("pan broke"); } });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 150, 100);
  expect(state()).toBe("failed");
  pixi.length = 0;
  touch("pointerdown", 1, 100, 100);
  expect(pixiSeen()).toEqual([["pointerdown", "touch", 100, 100, 0]]);
});

test("Shift once applies to the next tap only", async () => {
  await setup();
  ctx.input.modifiers.tap("shift");
  tapAt(1, 1); tapAt(300, 300);
  expect(pixi.map(e => e.shiftKey)).toEqual([true, true, false, false]);
});

test("downKeys resynced after external clear", async () => {
  await setup();
  ctx.input.modifiers.tap("shift");
  fake.calls.length = 0;
  tapAt(1, 1);
  expect(fake.calls.find(c => c[0] === "setModifierKeys")).toEqual(["setModifierKeys", { shift: true, ctrl: false, alt: false }]);
});

test("enable lengthens Foundry's double-click time; disable restores it", async () => {
  await setup();
  expect(fake.calls).toContainEqual(["setDoubleClickTime", 400]);
  feature.disable(ctx);
  expect(fake.calls.at(-1)).toEqual(["setDoubleClickTime", 250]);
});

test("requires the map canvas", async () => {
  document.body.innerHTML = "";
  expect(typeof createCanvasTouchFeature().requires(createTestCtx({ adapter: createFakeAdapter() }))).toBe("string");
});

test("requires the Foundry functions it uses", async () => {
  document.body.innerHTML = '<canvas id="board"></canvas>';
  const adapter = createFakeAdapter({ probe: () => [{ name: "canvas.pan", ok: false }] });
  expect(createCanvasTouchFeature().requires(createTestCtx({ adapter }))).toMatch(/canvas\.pan/);
});
