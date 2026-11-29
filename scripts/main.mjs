/**
 * Touch GM entry point: Foundry hook wiring only. Everything else lives behind the
 * adapter (scripts/core/foundry-adapter.mjs) and is built by scripts/core/bootstrap.mjs.
 */
import { registerSettings, MODULE_ID } from "./core/settings.mjs";
import { createFoundryAdapter } from "./core/foundry-adapter.mjs";
import { createBootstrap } from "./core/bootstrap.mjs";
import { captureWindowErrors } from "./core/log.mjs";
import { createStatusAppClass } from "./ui/status-app.mjs";
import { createBrowserFeature } from "./features/browser.mjs";
import { createPerfFeature, applyPreset, revertPreset } from "./features/perf.mjs";
import { createCanvasTouchFeature } from "./features/canvas-touch.mjs";
import { createPencilFeature } from "./features/pencil.mjs";
import { createModifierBarFeature } from "./features/modifier-bar.mjs";
import { createTokenHudFeature } from "./features/token-hud.mjs";

let boot = null;

Hooks.once("init", () => {
  registerSettings(game.settings);
  const adapter = createFoundryAdapter();
  const env = {
    maxTouchPoints: globalThis.navigator?.maxTouchPoints ?? 0,
    anyCoarse: globalThis.matchMedia?.("(any-pointer: coarse)")?.matches ?? false
  };
  const features = [createBrowserFeature(), createPerfFeature(), createCanvasTouchFeature(), createPencilFeature(), createModifierBarFeature(), createTokenHudFeature()];
  boot = createBootstrap({ adapter, features, env });
  captureWindowErrors(boot.ctx.log);
  const ctx = boot.ctx;
  const preset = {
    applied: () => ctx.settings.get("presetApplied", false),
    apply: async () => { await applyPreset(ctx); adapter.reload(); },
    revert: async () => { await revertPreset(ctx); adapter.reload(); }
  };
  // Registered even when inactive, so safe mode can always be found and undone.
  game.settings.registerMenu(MODULE_ID, "status", {
    name: "TOUCHGM.Settings.status.Name",
    label: "TOUCHGM.Settings.status.Label",
    hint: "TOUCHGM.Settings.status.Hint",
    icon: "fa-solid fa-tablet-screen-button",
    type: createStatusAppClass(ctx, { preset }),
    restricted: false
  });
});

Hooks.once("ready", () => {
  boot?.start().catch(err => boot.ctx.log.add("error", "bootstrap", err?.message ?? String(err), err?.stack));
});
