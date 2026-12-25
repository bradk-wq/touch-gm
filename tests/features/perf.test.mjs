// @vitest-environment jsdom
import { applyPreset, revertPreset, estimateSceneLoad, createPerfFeature, undoPresetWhenInactive, PRESET } from "../../scripts/features/perf.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

function ctxWithCore(core = { "core.performanceMode": 2, "core.maxFPS": 60, "core.pixelRatioResolutionScaling": true }, over = {}) {
  const adapter = createFakeAdapter(over);
  for (const [k, v] of Object.entries(core)) adapter.settings.set(k, v);
  const ctx = createTestCtx({ adapter });
  const store = new Proxy({}, { get: (_, k) => adapter.settings.get(k) ?? null });
  return { ctx, adapter, store };
}

test("preset values match the design", () => {
  expect(PRESET).toEqual({ "core.performanceMode": "MED", "core.maxFPS": 30, "core.pixelRatioResolutionScaling": false });
});

test("applyPreset skips unknown keys and backs up old values", async () => {
  const { ctx, store } = ctxWithCore({ "core.performanceMode": 2, "core.maxFPS": 60 });
  const result = await applyPreset(ctx);
  expect(result).toEqual({ applied: ["core.performanceMode", "core.maxFPS"], skipped: ["core.pixelRatioResolutionScaling"] });
  expect(store["core.performanceMode"]).toBe(1);
  expect(store["core.maxFPS"]).toBe(30);
  expect(store["touch-gm.presetBackup"]).toEqual({ "core.performanceMode": 2, "core.maxFPS": 60 });
  expect(store["touch-gm.presetApplied"]).toBe(true);
});

test("applyPreset twice keeps the original backup", async () => {
  const { ctx, store } = ctxWithCore();
  await applyPreset(ctx); await applyPreset(ctx);
  expect(store["touch-gm.presetBackup"]["core.maxFPS"]).toBe(60);
});

test("revertPreset restores and clears backup", async () => {
  const { ctx, store } = ctxWithCore();
  await applyPreset(ctx); await revertPreset(ctx);
  expect(store["core.maxFPS"]).toBe(60);
  expect(store["touch-gm.presetBackup"]).toBe(null);
  expect(store["touch-gm.presetApplied"]).toBe(false);
});

test.each([
  [{ width: 9000, height: 4000, videoCount: 0, tileSrcs: [] }, ["size"]],
  [{ width: 8000, height: 7000, videoCount: 0, tileSrcs: [] }, ["pixels"]],
  [{ width: 4000, height: 4000, backgroundSrc: "a.webm", videoCount: 1, tileSrcs: [] }, ["video"]],
  [{ width: 4000, height: 4000, videoCount: 3, tileSrcs: ["a.mp4", "b.mp4", "c.mp4"] }, ["video"]],
  [{ width: 4000, height: 4000, videoCount: 2, tileSrcs: ["a.mp4", "b.mp4"] }, []],
  [{ width: 4000, height: 4000, videoCount: 0, tileSrcs: Array(151).fill("t.webp") }, ["tiles"]],
  [{ width: 4000, height: 4000, videoCount: 0, tileSrcs: [] }, []]
])("estimateSceneLoad %#", (info, reasons) => {
  const r = estimateSceneLoad(info);
  expect(r.reasons).toEqual(reasons);
  expect(r.heavy).toBe(reasons.length > 0);
});

test("enable applies the preset only the first time and says how to revert", async () => {
  const { ctx, adapter } = ctxWithCore();
  const f = createPerfFeature();
  await f.enable(ctx);
  await f.enable(ctx);
  expect(adapter.calls.filter(c => c[0] === "setSetting" && c[1] === "core.maxFPS")).toHaveLength(1);
  expect(ctx.notices.filter(n => n[0] === "info")).toHaveLength(1);
});

test("Revert sticks: the next load doesn't re-apply the preset", async () => {
  const { ctx, store } = ctxWithCore();
  await createPerfFeature().enable(ctx);       // first load: applied
  await revertPreset(ctx);                     // user taps Revert
  await createPerfFeature().enable(ctx);       // next load
  expect(store["core.maxFPS"]).toBe(60);
});

test("the first load on a device still applies the preset", async () => {
  const { ctx, store } = ctxWithCore();
  await createPerfFeature().enable(ctx);
  expect(store["core.maxFPS"]).toBe(30);
  expect(store["touch-gm.presetOffered"]).toBe(true);
});

test("warns once per scene", async () => {
  const heavy = { id: "s1", width: 9000, height: 9000, videoCount: 0, tileSrcs: [] };
  const { ctx, adapter } = ctxWithCore(undefined, { sceneInfo: () => heavy });
  adapter.settings.set("touch-gm.presetApplied", true);
  const f = createPerfFeature();
  await f.enable(ctx);
  adapter.fireHook("canvasReady");
  expect(ctx.notices.filter(n => n[0] === "warn")).toHaveLength(1);
  f.disable(ctx);
  adapter.fireHook("canvasReady");
  expect(ctx.notices.filter(n => n[0] === "warn")).toHaveLength(1);
});

test("no warning for a light scene or no scene", async () => {
  const { ctx } = ctxWithCore(undefined, { sceneInfo: () => null });
  ctx.adapter.settings.set("touch-gm.presetApplied", true);
  await createPerfFeature().enable(ctx);
  expect(ctx.notices.filter(n => n[0] === "warn")).toHaveLength(0);
});

test("safe mode / inactive device: an applied preset is undone and the user is told", async () => {
  const { ctx, store } = ctxWithCore();
  await applyPreset(ctx);
  await undoPresetWhenInactive(ctx);
  expect(store["core.maxFPS"]).toBe(60);
  expect(ctx.notices).toContainEqual(["info", "TOUCHGM.Notify.PresetReverted"]);
});

test("inactive device without a preset: nothing changes", async () => {
  const { ctx, adapter } = ctxWithCore();
  await undoPresetWhenInactive(ctx);
  expect(adapter.calls.some(c => c[0] === "setSetting")).toBe(false);
  expect(ctx.notices).toEqual([]);
});

test("Touch GM off, then on again: the preset comes back (safe mode's undo is not the user's Revert)", async () => {
  const { ctx, store } = ctxWithCore();
  await createPerfFeature().enable(ctx);   // first load: applied
  await undoPresetWhenInactive(ctx);       // a load with Touch GM Off on this device
  expect(store["core.maxFPS"]).toBe(60);
  await createPerfFeature().enable(ctx);   // Touch GM back on
  expect(store["core.maxFPS"]).toBe(30);
  expect(store["core.pixelRatioResolutionScaling"]).toBe(false);
});

test("a Revert still sticks through Touch GM off and on", async () => {
  const { ctx, store } = ctxWithCore();
  await createPerfFeature().enable(ctx);   // applied
  await revertPreset(ctx);                 // user taps Revert
  await undoPresetWhenInactive(ctx);       // Touch GM Off
  await createPerfFeature().enable(ctx);   // back on
  expect(store["core.maxFPS"]).toBe(60);
});
