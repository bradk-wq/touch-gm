// @vitest-environment jsdom
// A feature that throws part-way through enable() must undo what it had already set up.
import { createModifierBarFeature } from "../../scripts/features/modifier-bar.mjs";
import { createTabletLayoutFeature } from "../../scripts/features/tablet-layout.mjs";
import { createCanvasTouchFeature } from "../../scripts/features/canvas-touch.mjs";
import { createWindowsFeature } from "../../scripts/features/windows.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

const state = (ctx, id) => ctx.registry.status().find(s => s.id === id)?.state;
beforeEach(() => { document.body.innerHTML = '<canvas id="board"></canvas>'; });

test.each([
  ["early (tool list)", { toolNames: () => { throw new Error("no controls"); } }],
  ["late (scene-controls hook)", { onHook: () => { throw new Error("hooks broke"); } }]
])("the bar that failed %s leaves no bar, bar API or listener behind", async (_, overrides) => {
  const ctx = createTestCtx({ adapter: createFakeAdapter(overrides) });
  const add = vi.spyOn(window, "addEventListener");
  const remove = vi.spyOn(window, "removeEventListener");
  const bar = createModifierBarFeature();
  ctx.registry.register(bar);
  await ctx.registry.enableAll(ctx);
  expect(state(ctx, "modifier-bar")).toBe("failed");
  expect(document.querySelector(".tgm-bar")).toBe(null);
  expect(ctx.bar ?? null).toBe(null);
  for (const [type, fn] of add.mock.calls) expect(remove.mock.calls.some(([t, f]) => t === type && f === fn)).toBe(true);
  add.mockRestore(); remove.mockRestore();
});

test("tablet-layout that fails after adding its buttons takes them off the bar", async () => {
  const fake = createFakeAdapter({ sidebarState: () => { throw new Error("no sidebar"); } });
  const ctx = createTestCtx({ adapter: fake });
  ctx.registry.register(createModifierBarFeature());
  ctx.registry.register(createTabletLayoutFeature());
  await ctx.registry.enableAll(ctx);
  expect(state(ctx, "tablet-layout")).toBe("failed");
  expect(document.querySelector(".tgm-bar")).not.toBe(null);
  expect(document.querySelectorAll(".tgm-bar [data-tgm-panel]")).toHaveLength(0);
});

test("canvas-touch that fails after taking over touches gives them back", async () => {
  const ctx = createTestCtx({ adapter: createFakeAdapter({ setDoubleClickTime: () => { throw new Error("no mouse manager"); } }) });
  const offs = [];
  const setHandler = ctx.hub.setHandler.bind(ctx.hub);
  ctx.hub.setHandler = (type, fn) => { const off = vi.fn(setHandler(type, fn)); offs.push(off); return off; };
  ctx.registry.register(createCanvasTouchFeature({ raf: fn => fn() }));
  await ctx.registry.enableAll(ctx);
  expect(state(ctx, "canvas-touch")).toBe("failed");
  expect(offs).toHaveLength(1);
  expect(offs[0]).toHaveBeenCalled();
  ctx.hub.destroy?.();
});

test("windows that fails on its second hook removes the first", async () => {
  const offs = [];
  let n = 0;
  const fake = createFakeAdapter({ onHook: () => { if (++n === 2) throw new Error("hook broke"); const off = vi.fn(); offs.push(off); return off; } });
  const ctx = createTestCtx({ adapter: fake });
  ctx.registry.register(createWindowsFeature());
  await ctx.registry.enableAll(ctx);
  expect(state(ctx, "windows")).toBe("failed");
  expect(offs).toHaveLength(1);
  expect(offs[0]).toHaveBeenCalled();
});
