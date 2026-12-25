// @vitest-environment jsdom
import { createGamePauseFeature } from "../../scripts/features/game-pause.mjs";
import { createModifierBarFeature } from "../../scripts/features/modifier-bar.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { FEATURE_IDS } from "../../scripts/core/settings.mjs";
import { readFileSync } from "node:fs";

let fake, ctx, bar, pause, paused, gm;
const flush = () => new Promise(r => setTimeout(r, 0));
const btn = () => document.querySelector('.tgm-bar [data-tgm-panel="pause"]');

async function setup({ isGM = true } = {}) {
  document.body.innerHTML = '<canvas id="board"></canvas>';
  paused = false;
  gm = isGM;
  fake = createFakeAdapter({
    isGM: () => gm,
    isPaused: () => paused,
    setPaused: p => { paused = p; fake.fireHook("pauseGame", p, { broadcast: true }); return p; }
  });
  ctx = createTestCtx({ adapter: fake, settings: { modifierBar: "auto" } });
  ctx.input.modifiers = createModifiers();
  bar = createModifierBarFeature();
  pause = createGamePauseFeature();
  ctx.registry.register(bar);
  ctx.registry.register(pause);
  await ctx.registry.enableAll(ctx);
}
afterEach(() => { pause?.disable(ctx); bar?.disable(ctx); });

test("the GM gets a pause button on the bar", async () => {
  await setup();
  expect(btn()).not.toBeNull();
  // The label says what a tap does; a pressed state as well would make VoiceOver say "paused" twice.
  expect(btn().hasAttribute("aria-pressed")).toBe(false);
});

test("players don't get one (only the GM can pause)", async () => {
  await setup({ isGM: false });
  expect(btn()).toBeNull();
  expect(typeof pause.requires(ctx)).toBe("string");
});

test("it needs the on-screen bar", () => {
  const c = createTestCtx({ adapter: createFakeAdapter({ isGM: () => true }) });
  delete c.bar;
  expect(typeof createGamePauseFeature().requires(c)).toBe("string");
});

test("a tap pauses the game, the next tap resumes it", async () => {
  await setup();
  btn().click(); await flush();
  expect(fake.calls.filter(c => c[0] === "setPaused").map(c => c[1])).toEqual([true]);
  expect(btn().classList.contains("is-active")).toBe(true);
  expect(btn().hasAttribute("aria-pressed")).toBe(false);
  btn().click(); await flush();
  expect(fake.calls.filter(c => c[0] === "setPaused").map(c => c[1])).toEqual([true, false]);
  expect(btn().classList.contains("is-active")).toBe(false);
});

test("the button says what a tap will do (pause, or resume while paused)", async () => {
  await setup();
  expect(btn().title).toBe("TOUCHGM.Pause.Pause");
  expect(btn().querySelector("i").className).toContain("fa-pause");
  btn().click(); await flush();
  expect(btn().title).toBe("TOUCHGM.Pause.Resume");
  expect(btn().getAttribute("aria-label")).toBe("TOUCHGM.Pause.Resume");
  expect(btn().querySelector("i").className).toContain("fa-play");
});

test("it follows pausing done elsewhere (Space bar, another GM)", async () => {
  await setup();
  paused = true;
  fake.fireHook("pauseGame", true, {});
  expect(btn().classList.contains("is-active")).toBe(true);
  btn().click(); await flush();
  expect(fake.calls.filter(c => c[0] === "setPaused").map(c => c[1])).toEqual([false]);
});

test("it starts showing the current state (a world loaded paused)", async () => {
  document.body.innerHTML = "";
  fake = createFakeAdapter({ isGM: () => true, isPaused: () => true });
  ctx = createTestCtx({ adapter: fake, settings: { modifierBar: "auto" } });
  ctx.input.modifiers = createModifiers();
  bar = createModifierBarFeature();
  pause = createGamePauseFeature();
  ctx.registry.register(bar);
  ctx.registry.register(pause);
  await ctx.registry.enableAll(ctx);
  expect(btn().classList.contains("is-active")).toBe(true);
});

test("turning it off removes the button and stops following the pause state", async () => {
  await setup();
  const el = btn();
  pause.disable(ctx);
  expect(btn()).toBeNull();
  fake.fireHook("pauseGame", true, {});
  expect(el.classList.contains("is-active")).toBe(false);
});

test("a pause Foundry refuses leaves the button unlit", async () => {
  await setup();
  fake.setPaused = () => false; // nothing changes, no hook
  btn().click(); await flush();
  expect(btn().classList.contains("is-active")).toBe(false);
});

test("the button updates from the tap itself, even before Foundry's pause hook arrives", async () => {
  await setup();
  fake.setPaused = p => { paused = p; return p; }; // state changes, hook not (yet) fired
  btn().click(); await flush();
  expect(btn().classList.contains("is-active")).toBe(true);
});

test("it's a Touch GM feature with a setting and a label", () => {
  expect(FEATURE_IDS).toContain("game-pause");
  const en = JSON.parse(readFileSync("lang/en.json", "utf8"));
  expect(en.TOUCHGM.Feature["game-pause"]).toBeTruthy();
  expect(en.TOUCHGM.Pause.Pause).toBeTruthy();
  expect(en.TOUCHGM.Pause.Resume).toBeTruthy();
});
