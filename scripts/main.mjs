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
import { createSmallScreenFeature } from "./features/small-screen.mjs";
import { createPerfFeature, applyPreset, revertPreset, undoPresetWhenInactive } from "./features/perf.mjs";
import { createPointerHub } from "./input/pointer-hub.mjs";
import { createCanvasTouchFeature } from "./features/canvas-touch.mjs";
import { createPencilFeature } from "./features/pencil.mjs";
import { createModifierBarFeature } from "./features/modifier-bar.mjs";
import { createTokenHudFeature } from "./features/token-hud.mjs";
import { createWindowsFeature } from "./features/windows.mjs";
import { createUiTouchFeature } from "./features/ui-touch.mjs";
import { createDragDropFeature } from "./features/drag-drop.mjs";
import { createUiSizingFeature } from "./features/ui-sizing.mjs";
import { createDnd5eSheetsFeature } from "./systems/dnd5e/sheets.mjs";
import { createUiModifiersFeature } from "./features/ui-modifiers.mjs";
import { createCombatChatFeature } from "./features/combat-chat.mjs";
import { createDnd5eChatFeature } from "./systems/dnd5e/chat.mjs";
import { createTahFeature } from "./features/tah.mjs";
import { createSceneToolsFeature } from "./features/scene-tools.mjs";
import { createTabletLayoutFeature } from "./features/tablet-layout.mjs";
import { createGamePauseFeature } from "./features/game-pause.mjs";
import { createCrashTrail } from "./core/crash-trail.mjs";

let boot = null;

// Installed at module load, before Foundry creates the canvas: PIXI's own window listeners
// come later, so this one runs first and can keep real touch/pen events away from Foundry.
// It does nothing until a feature plugs in a handler (only on active devices).
const hub = createPointerHub(window, { onError: err => boot?.ctx.log.add("error", "pointer-hub", err?.message ?? String(err), err?.stack) });

Hooks.once("init", () => {
  const env = {
    maxTouchPoints: globalThis.navigator?.maxTouchPoints ?? 0,
    primaryCoarse: globalThis.matchMedia?.("(pointer: coarse)")?.matches ?? false,
    platform: globalThis.navigator?.platform ?? ""
  };
  registerSettings(game.settings, env); // device-specific defaults (none at the moment; see IPHONE_DEFAULTS)
  const adapter = createFoundryAdapter();
  const features = [
    createBrowserFeature(), createSmallScreenFeature(), createPerfFeature(), createCanvasTouchFeature(), createPencilFeature(), createModifierBarFeature(), createTokenHudFeature(),
    createWindowsFeature(), createUiTouchFeature(), createDragDropFeature(),
    createUiSizingFeature(), createDnd5eSheetsFeature(),
    createUiModifiersFeature(), createCombatChatFeature(), createDnd5eChatFeature(), createTahFeature(),
    createSceneToolsFeature(),
    createTabletLayoutFeature(), // after the modifier bar: it adds its tabs to the bar
    createGamePauseFeature() // after the panel buttons: GM-only pause / resume on the bar
  ];
  const trail = createCrashTrail({
    storage: safeLocalStorage(),
    env: () => ({
      pageZoom: window.visualViewport?.scale, w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio,
      res: globalThis.canvas?.app?.renderer?.resolution, // 1 once the iPad preset turns off pixel-ratio scaling
      scene: [globalThis.canvas?.dimensions?.sceneWidth, globalThis.canvas?.dimensions?.sceneHeight]
    })
  });
  boot = createBootstrap({ adapter, features, env, hub, onInactive: undoPresetWhenInactive, trail });
  captureWindowErrors(boot.ctx.log);
  const ctx = boot.ctx;
  const preset = {
    applied: () => ctx.settings.get("presetApplied", false),
    available: () => boot.active, // on a device where Touch GM is off, an applied preset is undone at load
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

/** localStorage, or null where reading it throws (some private-browsing modes). */
function safeLocalStorage() {
  try { return window.localStorage ?? null; } catch { return null; }
}
