// @vitest-environment jsdom
// A feature that throws part-way through enable() must undo what it had already set up, and every feature
// must undo all of it on disable — also when the same instance is turned on and off again.
import { createModifierBarFeature } from "../../scripts/features/modifier-bar.mjs";
import { createTabletLayoutFeature } from "../../scripts/features/tablet-layout.mjs";
import { createCanvasTouchFeature } from "../../scripts/features/canvas-touch.mjs";
import { createWindowsFeature } from "../../scripts/features/windows.mjs";
import { createPencilFeature } from "../../scripts/features/pencil.mjs";
import { createUiTouchFeature } from "../../scripts/features/ui-touch.mjs";
import { createUiModifiersFeature } from "../../scripts/features/ui-modifiers.mjs";
import { createDragDropFeature } from "../../scripts/features/drag-drop.mjs";
import { createGamePauseFeature } from "../../scripts/features/game-pause.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createInputState } from "../../scripts/input/input-state.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

let ctx, spies;
const state = id => ctx.registry.status().find(s => s.id === id)?.state;

/** A test ctx with real sticky modifiers, whose subscriptions and the hub's pointer watchers are tracked. */
function makeCtx(adapter) {
  ctx = createTestCtx({ adapter });
  ctx.input = createInputState({ modifiers: createModifiers() });
  const offs = [];
  const track = (obj, name) => {
    const real = obj[name].bind(obj);
    obj[name] = (...args) => { const off = vi.fn(real(...args)); offs.push([name, off]); return off; };
  };
  track(ctx.input.modifiers, "subscribe");
  track(ctx.input, "onArmedChange");
  track(ctx.hub, "onPointerDown");
  track(ctx.hub, "setHandler");
  track(ctx.settings, "onChange");
  for (const spy of spies) spy.mockClear(); // the hub's own listeners are the test's, not a feature's
  return offs;
}
/** Wraps adapter.onHook so every hook registration's off is tracked (and the nth one can be made to throw). */
function trackedHooks(failAt = Infinity) {
  const offs = [];
  let n = 0;
  return { offs, onHook: () => { if (++n === failAt) throw new Error("hook broke"); const off = vi.fn(); offs.push(off); return off; } };
}
const allOff = offs => offs.every(entry => (Array.isArray(entry) ? entry[1] : entry).mock.calls.length > 0);

beforeEach(() => {
  document.body.innerHTML = '<canvas id="board"></canvas>';
  spies = [window, document].flatMap(target => [vi.spyOn(target, "addEventListener"), vi.spyOn(target, "removeEventListener")]);
});
afterEach(() => {
  for (const spy of spies) spy.mockRestore();
  ctx?.hub?.destroy?.();
});
/** Every listener added on window/document since the test began has been removed again (as often as added). */
function listenersBalanced() {
  const [wAdd, wRemove, dAdd, dRemove] = spies;
  const key = ([type, fn, options]) => `${type}|${typeof options === "object" ? !!options.capture : !!options}|${spies.indexOf(fn)}`;
  for (const [add, remove] of [[wAdd, wRemove], [dAdd, dRemove]]) {
    for (const call of add.mock.calls) {
      const same = c => c[0] === call[0] && c[1] === call[1] && key(c) === key(call);
      if (add.mock.calls.filter(same).length !== remove.mock.calls.filter(same).length) return `${call[0]} left behind`;
    }
  }
  return true;
}

test.each([
  ["early (tool list)", { toolNames: () => { throw new Error("no controls"); } }],
  ["late (scene-controls hook)", { onHook: () => { throw new Error("hooks broke"); } }]
])("the bar that failed %s leaves no bar, bar API, listener, watcher or locked key behind", async (_, overrides) => {
  const offs = makeCtx(createFakeAdapter(overrides));
  ctx.input.modifiers.tap("shift"); ctx.input.modifiers.tap("shift"); // locked
  ctx.registry.register(createModifierBarFeature());
  await ctx.registry.enableAll(ctx);
  expect(state("modifier-bar")).toBe("failed");
  expect(document.querySelector(".tgm-bar")).toBe(null);
  expect(ctx.bar ?? null).toBe(null);
  expect(ctx.input.modifiers.state("shift")).toBe("off");
  expect(allOff(offs)).toBe(true);
  expect(listenersBalanced()).toBe(true);
});

test("the late failure really had set up the watchers it then removed", async () => {
  const offs = makeCtx(createFakeAdapter({ onHook: () => { throw new Error("hooks broke"); } }));
  ctx.registry.register(createModifierBarFeature());
  await ctx.registry.enableAll(ctx);
  expect(offs.map(([name]) => name).sort()).toEqual(["onArmedChange", "onChange", "onPointerDown", "subscribe"]);
});

test("tablet-layout that fails after adding its buttons takes them off the bar and drops its hooks", async () => {
  const hooks = trackedHooks();
  makeCtx(createFakeAdapter({ sidebarState: () => { throw new Error("no sidebar"); }, onHook: hooks.onHook }));
  ctx.registry.register(createModifierBarFeature());
  ctx.registry.register(createTabletLayoutFeature());
  await ctx.registry.enableAll(ctx);
  expect(state("tablet-layout")).toBe("failed");
  expect(document.querySelector(".tgm-bar")).not.toBe(null);
  expect(document.querySelectorAll(".tgm-bar [data-tgm-panel]")).toHaveLength(0);
  // the bar's own hook is the first; tablet-layout's come after it and must all be off
  expect(hooks.offs.length).toBeGreaterThan(1);
  expect(allOff(hooks.offs.slice(1))).toBe(true);
  expect(hooks.offs[0]).not.toHaveBeenCalled();
});

test("canvas-touch that fails after taking over touches gives them back", async () => {
  const offs = makeCtx(createFakeAdapter({ setDoubleClickTime: () => { throw new Error("no mouse manager"); } }));
  ctx.registry.register(createCanvasTouchFeature({ raf: fn => fn() }));
  await ctx.registry.enableAll(ctx);
  expect(state("canvas-touch")).toBe("failed");
  expect(offs.map(([name]) => name)).toEqual(["setHandler"]);
  expect(allOff(offs)).toBe(true);
});

test("windows that fails on its second hook removes the first", async () => {
  const hooks = trackedHooks(2);
  makeCtx(createFakeAdapter({ onHook: hooks.onHook }));
  ctx.registry.register(createWindowsFeature());
  await ctx.registry.enableAll(ctx);
  expect(state("windows")).toBe("failed");
  expect(hooks.offs).toHaveLength(1);
  expect(allOff(hooks.offs)).toBe(true);
});

test("all nine features can be turned on and off twice, leaving no listener, hook, handler or bar behind", async () => {
  const hooks = trackedHooks();
  const offs = makeCtx(createFakeAdapter({ onHook: hooks.onHook, isGM: () => true }));
  for (const f of [createModifierBarFeature(), createTabletLayoutFeature(), createCanvasTouchFeature({ raf: fn => fn() }),
    createWindowsFeature(), createPencilFeature(), createUiTouchFeature(), createUiModifiersFeature(), createDragDropFeature(),
    createGamePauseFeature()]) {
    ctx.registry.register(f);
  }
  for (let round = 0; round < 2; round++) {
    await ctx.registry.enableAll(ctx);
    expect(ctx.registry.status().filter(s => s.state !== "enabled")).toEqual([]);
    ctx.registry.disableAll(ctx);
  }
  expect(document.querySelector(".tgm-bar")).toBe(null);
  expect(ctx.input.dragHelper).toBe(false);
  expect(hooks.offs.length).toBeGreaterThan(0);
  expect(allOff(hooks.offs)).toBe(true);
  expect(allOff(offs)).toBe(true);
  expect(listenersBalanced()).toBe(true);
});
