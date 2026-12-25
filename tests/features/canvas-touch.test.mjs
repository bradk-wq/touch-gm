// @vitest-environment jsdom
import { createCanvasTouchFeature } from "../../scripts/features/canvas-touch.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, fake, ctx, feature, board, input;
const pixi = [];
const PIXI_TYPES = ["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerover", "pointerout"];
const pixiSpy = e => pixi.push(e);

async function setup(overrides = {}) {
  document.body.innerHTML = '<canvas id="board"></canvas><input id="chat">';
  board = document.getElementById("board");
  input = document.getElementById("chat");
  clock = createFakeClock();
  fake = createFakeAdapter(overrides);
  ctx = createTestCtx({ adapter: fake, settings: { fingerDrag: "pan", longPressMs: 500 } });
  ctx.input.modifiers = createModifiers({ now: clock.now, onChange: a => fake.setModifierKeys(a) });
  for (const type of PIXI_TYPES) window.addEventListener(type, pixiSpy, true);
  feature = createCanvasTouchFeature({ now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer, raf: fn => fn() });
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
}
afterEach(() => {
  try { feature.disable(ctx); } catch { /* already disabled */ }
  for (const type of PIXI_TYPES) window.removeEventListener(type, pixiSpy, true);
  ctx.hub?.destroy();
  pixi.length = 0;
});

// Stand-in for PIXI/Foundry: like PIXI, it listens on window (capture) and was registered
// after Touch GM's pointer hub (module load) but before the feature was enabled (ready).
const pixiSeen = () => pixi.map(e => [e.type, e.pointerType, e.clientX, e.clientY, e.button]);

function touch(type, id, x, y, { target = board } = {}) {
  const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType: "touch", clientX: x, clientY: y, isPrimary: id === 1 });
  target.dispatchEvent(e);
  return e;
}
const tapAt = (x, y) => { touch("pointerdown", 1, x, y); touch("pointerup", 1, x, y); };
const hover = (x, y) => ["pointermove", "mouse", x, y, -1];
const noTouchReached = () => pixi.every(e => e.pointerType === "mouse");
const state = () => ctx.registry.status().find(s => s.id === "canvas-touch").state;

test("finger tap becomes a mouse down+up at the same point", async () => {
  await setup();
  tapAt(100, 100);
  expect(pixiSeen()).toEqual([hover(100, 100), ["pointerdown", "mouse", 100, 100, 0], ["pointerup", "mouse", 100, 100, 0]]);
});

test("PIXI listening on window capture before enable never sees real touch events", async () => {
  await setup({ placeableAt: () => true });
  tapAt(100, 100);
  touch("pointerdown", 1, 10, 10); touch("pointermove", 1, 40, 10); touch("pointerup", 1, 40, 10);
  touch("pointerover", 1, 40, 10); touch("pointerout", 1, 40, 10);
  expect(pixi.length).toBeGreaterThan(0);
  expect(noTouchReached()).toBe(true);
});

test("touch hover events on the map are swallowed", async () => {
  await setup();
  const e = touch("pointerover", 1, 5, 5);
  expect(e.defaultPrevented).toBe(true);
  expect(pixi).toEqual([]);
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

test("hardware Shift is carried on synthetic events", async () => {
  await setup({ heldModifiers: () => ({ shift: true, ctrl: false, alt: false }) });
  tapAt(1, 1);
  expect(pixi.filter(e => e.type === "pointerdown")[0].shiftKey).toBe(true);
  expect(fake.calls.filter(c => c[0] === "setModifierKeys").every(c => c[1].shift === false)).toBe(true);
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
  expect(pixiSeen().map(e => e[0])).toEqual(["pointermove", "pointerdown", "pointermove", "pointerup"]);
});

test("drag on a placeable is a left drag", async () => {
  await setup({ placeableAt: () => true });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 130, 100); touch("pointerup", 1, 130, 100);
  expect(pixiSeen()).toEqual([hover(100, 100), ["pointerdown", "mouse", 100, 100, 0], ["pointermove", "mouse", 130, 100, -1], ["pointerup", "mouse", 130, 100, 0]]);
  expect(fake.calls.some(c => c[0] === "pan")).toBe(false);
});

test("drag on the walls layer draws instead of panning", async () => {
  await setup({ activeLayerName: () => "walls" });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 130, 100);
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 100, 100, 0]);
});

test("a second finger cancels an unlocked wall drag instead of committing it", async () => {
  await setup({ activeLayerName: () => "walls" });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 130, 100); touch("pointerdown", 2, 300, 100);
  expect(fake.calls.some(c => c[0] === "cancelDrag")).toBe(true);
  expect(pixiSeen().some(e => e[0] === "pointerup")).toBe(false);
});

test("long-press is a right click", async () => {
  await setup();
  touch("pointerdown", 1, 20, 30); clock.advance(500); touch("pointerup", 1, 20, 30);
  expect(pixiSeen()).toEqual([hover(20, 30), ["pointerdown", "mouse", 20, 30, 2], ["pointerup", "mouse", 20, 30, 2]]);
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
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 110, 100, 0]);
});

test("tap near a light icon snaps to it", async () => {
  await setup({ controlIconPoints: () => [{ x: 115, y: 100 }] });
  tapAt(100, 100);
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 115, 100, 0]);
});

test("drag starting near a resize handle starts on the handle", async () => {
  await setup({ activeLayerName: () => "lighting", handlePoints: () => [{ x: 110, y: 100 }] });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100);
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 110, 100, 0]);
  touch("pointerdown", 2, 300, 300); touch("pointermove", 2, 320, 300);
  expect(fake.calls.some(c => c[0] === "pan")).toBe(false);
});

test("drag starting slightly off a light icon moves the light", async () => {
  await setup({ activeLayerName: () => "lighting", controlIconPoints: () => [{ x: 115, y: 100 }] });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100);
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 115, 100, 0]);
  touch("pointerdown", 2, 300, 300); touch("pointermove", 2, 320, 300);
  expect(fake.calls.some(c => c[0] === "pan")).toBe(false);
});

test("drag from the centre of a small controlled tile moves it", async () => {
  await setup({ activeLayerName: () => "tiles", placeableAt: () => true, handlePoints: () => [{ x: 118, y: 100 }] });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100);
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 100, 100, 0]);
});

test("drag on a placeable right next to a handle grabs the handle", async () => {
  await setup({ activeLayerName: () => "tiles", placeableAt: () => true, handlePoints: () => [{ x: 108, y: 100 }] });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100);
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 108, 100, 0]);
});

test("a finger exactly on a handle locks the drag", async () => {
  await setup({ activeLayerName: () => "lighting", handlePoints: () => [{ x: 100, y: 100 }] });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100);
  touch("pointerdown", 2, 300, 300); touch("pointermove", 2, 320, 300);
  expect(fake.calls.some(c => c[0] === "pan")).toBe(false);
});

test("drag starting on a placeable body away from handles isn't snapped", async () => {
  await setup({ placeableAt: () => true, handlePoints: () => [{ x: 300, y: 300 }] });
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100);
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 100, 100, 0]);
});

test("tap on a token near a door selects the token, not the door", async () => {
  await setup({ doorControlPoints: () => [{ x: 110, y: 100 }], placeableAt: () => true });
  tapAt(100, 100);
  expect(pixiSeen()[1]).toEqual(["pointerdown", "mouse", 100, 100, 0]);
});

test("pinch zooms around the midpoint", async () => {
  const live = liveView();
  await setupWith(live, fn => fn());
  touch("pointerdown", 1, 100, 100); touch("pointerdown", 2, 200, 100);
  const world = live.clientToCanvas({ x: 150, y: 100 });
  touch("pointermove", 2, 300, 100);
  expect(live.view.scale).toBeCloseTo(2);
  expect(live.canvasToClient(world).x).toBeCloseTo(200);
  expect(fake.calls.filter(c => c[0] === "pan")).toHaveLength(1); // no second pan below the zoom limit
});

test("pointercancel ends synthetic drag by cancelling it, not committing it", async () => {
  await setup({ placeableAt: () => true });
  touch("pointerdown", 1, 10, 10); touch("pointermove", 1, 40, 10); touch("pointercancel", 1, 40, 10);
  expect(fake.calls.some(c => c[0] === "cancelDrag")).toBe(true);
  expect(pixiSeen().some(e => e[0] === "pointerup")).toBe(false);
});

test("falls back to mouse-up when Foundry has no drag to cancel", async () => {
  await setup({ placeableAt: () => true, cancelDrag: () => false });
  touch("pointerdown", 1, 10, 10); touch("pointermove", 1, 40, 10); touch("pointercancel", 1, 40, 10);
  expect(pixiSeen().at(-1)).toEqual(["pointerup", "mouse", 40, 10, 0]);
});

test("disable mid-drag cancels the drag", async () => {
  await setup({ placeableAt: () => true });
  touch("pointerdown", 1, 10, 10); touch("pointermove", 1, 40, 10);
  feature.disable(ctx);
  expect(fake.calls.some(c => c[0] === "cancelDrag")).toBe(true);
});

test("touches are ignored while the Pencil is down (palm rejection)", async () => {
  await setup();
  ctx.input.pen.down = true;
  const e = touch("pointerdown", 1, 50, 50);
  clock.advance(600);
  touch("pointerup", 1, 50, 50);
  expect(e.defaultPrevented).toBe(true);
  expect(pixi).toEqual([]);
});

test("palm touches right after the Pencil lifts are ignored", async () => {
  await setup();
  ctx.input.pen.lastAt = clock.now();
  clock.advance(200);
  tapAt(50, 50);
  expect(pixi).toEqual([]);
  clock.advance(400);
  tapAt(50, 50);
  expect(pixi.length).toBe(3);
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
  expect(pixi.map(e => e.shiftKey)).toEqual([true, true, true, false, false, false]);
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

// A view that behaves like Foundry's: pan clamps the scale to [min, max], screen ↔ canvas follow the view.
function liveView({ min = 0.25, max = 3, scale = 1, limitsKnown = false } = {}) {
  const view = { x: 0, y: 0, scale };
  const c = { x: 500, y: 400 };
  return {
    view,
    getView: () => ({ ...view }),
    pan: v => {
      if (Number.isFinite(v.scale)) view.scale = Math.min(max, Math.max(min, v.scale));
      if (Number.isFinite(v.x)) view.x = v.x;
      if (Number.isFinite(v.y)) view.y = v.y;
    },
    clientToCanvas: p => ({ x: view.x + (p.x - c.x) / view.scale, y: view.y + (p.y - c.y) / view.scale }),
    canvasToClient: p => ({ x: c.x + (p.x - view.x) * view.scale, y: c.y + (p.y - view.y) * view.scale }),
    zoomLimits: () => (limitsKnown ? { min, max } : null)
  };
}
function manualFrames() {
  const queue = [];
  return { raf: fn => queue.push(fn), flush: () => { while (queue.length) queue.shift()(); } };
}
async function setupWith(adapterOverrides, raf) {
  document.body.innerHTML = '<canvas id="board"></canvas><input id="chat">';
  board = document.getElementById("board");
  clock = createFakeClock();
  fake = createFakeAdapter(adapterOverrides);
  ctx = createTestCtx({ adapter: fake, settings: { fingerDrag: "pan", longPressMs: 500 } });
  ctx.input.modifiers = createModifiers({ now: clock.now, onChange: a => fake.setModifierKeys(a) });
  feature = createCanvasTouchFeature({ now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer, raf });
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
}

test("pinching past Foundry's zoom limit keeps the map under the fingers instead of sliding it", async () => {
  const live = liveView({ max: 3 });
  await setupWith(live, fn => fn());
  touch("pointerdown", 1, 100, 100); touch("pointerdown", 2, 200, 100);
  const world = live.clientToCanvas({ x: 150, y: 100 });
  touch("pointermove", 2, 600, 100); // ratio 5 → Foundry stops at 3
  expect(live.view.scale).toBe(3);
  const onScreen = live.canvasToClient(world);
  expect(onScreen.x).toBeCloseTo(350);
  expect(onScreen.y).toBeCloseTo(100);
});

test("pinching back in after the zoom limit zooms out at once, with no dead zone", async () => {
  const live = liveView({ max: 3 });
  await setupWith(live, fn => fn());
  touch("pointerdown", 1, 100, 100); touch("pointerdown", 2, 200, 100);
  touch("pointermove", 2, 600, 100); // fingers 500 apart, stopped at 3
  touch("pointermove", 2, 500, 100); // fingers 400 apart: 4/5 of the way back
  expect(live.view.scale).toBeCloseTo(2.4);
});

test("a one-finger pan frame still pending when the second finger lands doesn't jolt the pinch", async () => {
  const live = liveView();
  const frames = manualFrames();
  await setupWith(live, frames.raf);
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100); touch("pointermove", 1, 160, 100);
  touch("pointerdown", 2, 300, 100); // pinch starts before the pan's frame ran
  const world = live.clientToCanvas({ x: 230, y: 100 });
  frames.flush();
  expect(live.canvasToClient(world).x).toBeCloseTo(230);
});

test("a pan ends where the finger lifted, even if its last frame hadn't run yet", async () => {
  const live = liveView();
  const frames = manualFrames();
  await setupWith(live, frames.raf);
  touch("pointerdown", 1, 100, 100);
  const world = live.clientToCanvas({ x: 100, y: 100 });
  touch("pointermove", 1, 140, 100); touch("pointermove", 1, 180, 100); touch("pointerup", 1, 180, 100);
  frames.flush();
  expect(live.canvasToClient(world).x).toBeCloseTo(180);
});

test("a pan ends at the spot the finger lifted from, not its last move", async () => {
  const live = liveView();
  await setupWith(live, fn => fn());
  touch("pointerdown", 1, 100, 100);
  const world = live.clientToCanvas({ x: 100, y: 100 });
  touch("pointermove", 1, 140, 100); touch("pointerup", 1, 190, 100);
  expect(live.canvasToClient(world).x).toBeCloseTo(190);
});

test.each([[true], [false]])("zooming out at a big map's minimum keeps the map under the fingers (limits known: %s)", async limitsKnown => {
  const live = liveView({ min: 0.08, scale: 0.1, limitsKnown });
  await setupWith(live, fn => fn());
  touch("pointerdown", 1, 100, 100); touch("pointerdown", 2, 300, 100);
  const world = live.clientToCanvas({ x: 200, y: 100 });
  touch("pointermove", 2, 250, 100); // 200 → 150 apart: asks for 0.075, Foundry stops at 0.08
  expect(live.view.scale).toBeCloseTo(0.08);
  expect(live.canvasToClient(world).x).toBeCloseTo(175);
});

test("with Foundry's limits known, the limit costs one pan per frame, not two", async () => {
  const live = liveView({ max: 3, limitsKnown: true });
  await setupWith(live, fn => fn());
  touch("pointerdown", 1, 100, 100); touch("pointerdown", 2, 200, 100);
  touch("pointermove", 2, 600, 100);
  expect(fake.calls.filter(c => c[0] === "pan")).toHaveLength(1);
  expect(live.view.scale).toBe(3);
});

test("a pan frame still pending when the scene is torn down is dropped", async () => {
  const live = liveView();
  const frames = manualFrames();
  await setupWith(live, frames.raf);
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100);
  fake.fireHook("canvasTearDown");
  frames.flush();
  expect(fake.calls.some(c => c[0] === "pan")).toBe(false);
});

test("a pan frame still pending when the feature is turned off is dropped", async () => {
  const live = liveView();
  const frames = manualFrames();
  await setupWith(live, frames.raf);
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 140, 100);
  feature.disable(ctx);
  frames.flush();
  expect(fake.calls.some(c => c[0] === "pan")).toBe(false);
});

test("a new long-press time applies without a reload", async () => {
  await setup();
  fake.settings.set("touch-gm.longPressMs", 900);
  touch("pointerdown", 1, 20, 30);
  clock.advance(600);
  expect(pixiSeen().some(e => e[4] === 2)).toBe(false);
  clock.advance(300);
  expect(pixiSeen().some(e => e[4] === 2)).toBe(true);
  touch("pointerup", 1, 20, 30);
});

test("each pinch frame leaves a reading for the crash report: the zoom Foundry used and its limit", async () => {
  const live = liveView({ max: 3, limitsKnown: true });
  await setupWith(live, fn => fn());
  ctx.trail = { crumb: vi.fn() };
  touch("pointerdown", 1, 100, 100); touch("pointerdown", 2, 200, 100);
  touch("pointermove", 2, 600, 100); // asks for 5×, Foundry stops at 3×
  expect(ctx.trail.crumb).toHaveBeenLastCalledWith({ kind: "pinch", scale: 3, max: 3 });
});

test("a one-finger pan leaves a reading too, and no trail at all is fine", async () => {
  const live = liveView({ max: 3, limitsKnown: true });
  await setupWith(live, fn => fn());
  ctx.trail = { crumb: vi.fn() };
  touch("pointerdown", 1, 100, 100); touch("pointermove", 1, 160, 100);
  expect(ctx.trail.crumb).toHaveBeenLastCalledWith({ kind: "pan", scale: 1, max: 3 });
  delete ctx.trail;
  expect(() => touch("pointermove", 1, 220, 100)).not.toThrow();
});
