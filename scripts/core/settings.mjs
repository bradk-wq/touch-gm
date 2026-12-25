/** Client-scope settings only: Touch GM never stores anything in the world. */
export const MODULE_ID = "touch-gm";
export const FEATURE_IDS = [
  "browser", "small-screen", "perf", "canvas-touch", "pencil", "modifier-bar", "token-hud",
  "windows", "ui-touch", "drag-drop", "ui-sizing", "dnd5e-sheets",
  "ui-modifiers", "combat-chat", "dnd5e-chat", "tah", "scene-tools", "tablet-layout", "game-pause"
];
/** Features that start switched off (the rest default on). */
export const FEATURE_DEFAULTS = { "drag-drop": false };
/**
 * Defaults that differ on an iPhone (incl. iPhone Duo): it isn't certain that iPhone Safari
 * supports native HTML5 drag-and-drop for web pages (WebKit first enabled it on iPad), so the
 * touch helper starts on; when it's on, native drag is switched off for draggable items, so the
 * two never compete. VERIFY on iOS 27.
 */
export const IPHONE_DEFAULTS = { "drag-drop": true };
/** @param {string} id  @param {{platform?: string}} [env] */
export const featureDefault = (id, env) =>
  (env?.platform === "iPhone" && id in IPHONE_DEFAULTS ? IPHONE_DEFAULTS[id] : FEATURE_DEFAULTS[id] ?? true);

const S = key => `TOUCHGM.Settings.${key}`;

/**
 * The settings in the settings window that apply without a reload (every other one has requiresReload).
 * Foundry calls each one's onChange; features listen through onSettingChange / ctx.settings.onChange.
 */
export const LIVE_SETTINGS = ["fingerDrag", "longPressMs", "barSide"];
const changeListeners = new Map();
/** Run `fn(value)` whenever this Touch GM setting changes. Returns an unsubscribe function. */
export function onSettingChange(key, fn) {
  if (!changeListeners.has(key)) changeListeners.set(key, new Set());
  changeListeners.get(key).add(fn);
  return () => changeListeners.get(key)?.delete(fn);
}
export function emitSettingChange(key, value) {
  for (const fn of [...(changeListeners.get(key) ?? [])]) {
    try { fn(value); } catch { /* one listener must not stop the others */ }
  }
}

/** @returns {Array<[string, object]>} */
function definitions(env) {
  const visible = (key, data) => [key, { name: S(`${key}.Name`), hint: S(`${key}.Hint`), config: true, ...data }];
  const hidden = (key, type, def) => [key, { type, default: def, config: false }];
  return [
    visible("enabled", {
      type: String, default: "auto", requiresReload: true,
      choices: { auto: S("enabled.Auto"), on: S("enabled.On"), off: S("enabled.Off") }
    }),
    visible("fingerDrag", { type: String, default: "pan", choices: { pan: S("fingerDrag.Pan"), select: S("fingerDrag.Select") } }),
    visible("longPressMs", { type: Number, default: 500, range: { min: 300, max: 1200, step: 50 } }),
    visible("modifierBar", {
      type: String, default: "auto", requiresReload: true,
      choices: { auto: S("modifierBar.Auto"), always: S("modifierBar.Always"), never: S("modifierBar.Never") }
    }),
    visible("barSide", { type: String, default: "right", choices: { left: S("barSide.Left"), right: S("barSide.Right") } }),
    ...FEATURE_IDS.map(id => [`feature-${id}`, {
      name: `TOUCHGM.Feature.${id}`, hint: S("featureToggle.Hint"), config: true,
      type: Boolean, default: featureDefault(id, env), requiresReload: true
    }]),
    hidden("barPosition", Object, null),
    hidden("presetBackup", Object, null),
    hidden("presetApplied", Boolean, false),
    hidden("presetOffered", Boolean, false),
    hidden("lastVersionAck", String, ""),
    hidden("welcomed", Boolean, false),
    hidden("conflictAck", String, "")
  ];
}

/**
 * @param {{register(ns: string, key: string, data: object): void}} api  usually game.settings
 * @param {{platform?: string}} [env]  the device, for device-specific defaults
 */
export function registerSettings(api, env) {
  for (const [key, data] of definitions(env)) {
    const live = LIVE_SETTINGS.includes(key) ? {
      onChange: value => {
        // A new side means "dock it there": forget a dragged position, even while the bar isn't running.
        if (key === "barSide") api.set?.(MODULE_ID, "barPosition", null)?.catch?.(() => {});
        emitSettingChange(key, value);
      }
    } : {};
    api.register(MODULE_ID, key, { ...data, scope: "client", ...live });
  }
}

/**
 * Short-key access to this module's settings through the adapter.
 * `get` returns `fallback` when the value is unset or can't be read.
 */
export function createModuleSettings(adapter) {
  return {
    get(key, fallback) {
      try { return adapter.getSetting(`${MODULE_ID}.${key}`) ?? fallback; }
      catch { return fallback; }
    },
    set: (key, value) => adapter.setSetting(`${MODULE_ID}.${key}`, value),
    onChange: (key, fn) => onSettingChange(key, fn)
  };
}
