/**
 * iPad performance preset (applied once per device, revertible) and a warning when a
 * scene is likely too heavy for iPad Safari's memory limits.
 */
export const PRESET = { "core.performanceMode": "MED", "core.maxFPS": 30, "core.pixelRatioResolutionScaling": false };
export const LIMITS = { MAX_SIDE: 8192, MAX_PIXELS: 50_000_000, MAX_TILES: 150, MAX_VIDEOS: 3 };
const VIDEO = /\.(webm|mp4|m4v|ogv|mov)(\?.*)?$/i;

const resolve = (ctx, key, value) => (key === "core.performanceMode" ? ctx.adapter.perfModeValue(value) : value);

/** @returns {Promise<{applied: string[], skipped: string[]}>} */
export async function applyPreset(ctx) {
  const { adapter, settings } = ctx;
  const applied = [], skipped = [];
  const backup = settings.get("presetBackup", null) ?? {};
  const hadBackup = Object.keys(backup).length > 0;
  for (const [key, raw] of Object.entries(PRESET)) {
    const value = resolve(ctx, key, raw);
    if (!adapter.hasSetting(key) || value === undefined) { skipped.push(key); continue; }
    if (!hadBackup) backup[key] = adapter.getSetting(key);
    await adapter.setSetting(key, value);
    applied.push(key);
  }
  await settings.set("presetBackup", backup);
  await settings.set("presetApplied", true);
  ctx.log.add("info", "perf", `preset applied: ${applied.join(", ") || "nothing"}; skipped: ${skipped.join(", ") || "nothing"}`);
  return { applied, skipped };
}

export async function revertPreset(ctx) {
  const { adapter, settings } = ctx;
  const backup = settings.get("presetBackup", null) ?? {};
  for (const [key, value] of Object.entries(backup)) {
    if (adapter.hasSetting(key)) await adapter.setSetting(key, value);
  }
  await settings.set("presetBackup", null);
  await settings.set("presetApplied", false);
  ctx.log.add("info", "perf", "preset reverted");
}

/** @param {{width: number, height: number, backgroundSrc?: string|null, tileSrcs: string[], videoCount: number}} info */
export function estimateSceneLoad(info) {
  const reasons = [];
  const { width = 0, height = 0 } = info;
  if (Math.max(width, height) > LIMITS.MAX_SIDE) reasons.push("size");
  if (width * height > LIMITS.MAX_PIXELS) reasons.push("pixels");
  if ((info.backgroundSrc && VIDEO.test(info.backgroundSrc)) || info.videoCount >= LIMITS.MAX_VIDEOS) reasons.push("video");
  if ((info.tileSrcs?.length ?? 0) > LIMITS.MAX_TILES) reasons.push("tiles");
  return { heavy: reasons.length > 0, reasons };
}

export function createPerfFeature() {
  const warned = new Set();
  let off = null;
  const check = ctx => {
    const info = ctx.adapter.sceneInfo();
    if (!info || warned.has(info.id)) return;
    const { heavy, reasons } = estimateSceneLoad(info);
    if (!heavy) return;
    warned.add(info.id);
    const why = reasons.map(r => ctx.t(`TOUCHGM.Perf.Reason.${r}`)).join(", ");
    ctx.notify.warn(ctx.t("TOUCHGM.Notify.HeavyScene", { reasons: why }));
    ctx.log.add("warn", "perf", `heavy scene ${info.id}: ${reasons.join(", ")}`);
  };
  return {
    id: "perf",
    label: "TOUCHGM.Feature.perf",
    requires: () => true,
    async enable(ctx) {
      // Only ever applied automatically once per device, so a Revert sticks.
      if (!ctx.settings.get("presetOffered", false) && !ctx.settings.get("presetApplied", false)) {
        await applyPreset(ctx);
        await ctx.settings.set("presetOffered", true);
        ctx.notify.info(ctx.t("TOUCHGM.Notify.PresetApplied"));
      }
      off = ctx.adapter.whenCanvasReady(ctx.registry.guard("perf", () => check(ctx)));
    },
    disable() {
      off?.();
      off = null;
    }
  };
}

/**
 * When Touch GM is off on a device (safe mode), put back the settings the preset changed. That isn't the user's
 * Revert, so the preset is offered (applied) again once Touch GM is back on.
 */
export async function undoPresetWhenInactive(ctx) {
  if (!ctx.settings.get("presetApplied", false)) return;
  await revertPreset(ctx);
  await ctx.settings.set("presetOffered", false);
  ctx.notify.info(ctx.t("TOUCHGM.Notify.PresetReverted"));
}
