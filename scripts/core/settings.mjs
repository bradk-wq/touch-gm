/** Client-scope settings only: Touch GM never stores anything in the world. */
export const MODULE_ID = "touch-gm";
export const FEATURE_IDS = ["browser", "perf", "canvas-touch", "pencil", "modifier-bar", "token-hud"];

const S = key => `TOUCHGM.Settings.${key}`;

/** @returns {Array<[string, object]>} */
function definitions() {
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
      type: Boolean, default: true, requiresReload: true
    }]),
    hidden("barPosition", Object, null),
    hidden("presetBackup", Object, null),
    hidden("presetApplied", Boolean, false),
    hidden("lastVersionAck", String, ""),
    hidden("welcomed", Boolean, false)
  ];
}

/** @param {{register(ns: string, key: string, data: object): void}} api  usually game.settings */
export function registerSettings(api) {
  for (const [key, data] of definitions()) api.register(MODULE_ID, key, { ...data, scope: "client" });
}
