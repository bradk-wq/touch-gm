/**
 * Builds Touch GM's runtime (ctx) from an adapter, without touching Foundry globals,
 * so main.mjs stays a few lines of hook wiring and this part can be tested.
 */
import { createLog } from "./log.mjs";
import { createRegistry } from "./feature-registry.mjs";
import { shouldActivate, needsVersionReminder } from "./activation.mjs";
import { createModuleSettings, MODULE_ID, featureDefault } from "./settings.mjs";
import { createModifiers } from "../input/modifiers.mjs";
import { createInputState } from "../input/input-state.mjs";
import { findConflicts } from "./conflicts.mjs";
import { watchLayout } from "./layout.mjs";
import { describeTrail } from "./crash-trail.mjs";

/**
 * @param {{adapter: object, features: object[], env: {maxTouchPoints: number, primaryCoarse: boolean, platform: string},
 *   hub?: object, onInactive?: (ctx: object) => Promise<void>|void, trail?: object|null}} deps
 *   trail: the crash recorder (crash-trail.mjs); only used on devices where Touch GM is active.
 */
export function createBootstrap({ adapter, features, env, hub = null, onInactive = null, trail = null }) {
  const settings = createModuleSettings(adapter);
  const t = (key, data) => adapter.localize(key, data);
  const notify = { info: msg => adapter.notify("info", msg), warn: msg => adapter.notify("warn", msg) };
  const log = createLog();
  const registry = createRegistry({
    log, notify: notify.warn, t,
    isOn: id => settings.get(`feature-${id}`, featureDefault(id, env)) === true
  });
  const modifiers = createModifiers({ onChange: active => adapter.setModifierKeys(active) });
  const ctx = { moduleId: MODULE_ID, adapter, settings, log, notify, t, registry, hub, trail, conflicts: [], input: createInputState({ modifiers }) };

  const mode = settings.get("enabled", "auto");
  const active = shouldActivate({ mode, ...env });
  // For the status window: the decision and what it was based on.
  ctx.activation = { active, mode, maxTouchPoints: env?.maxTouchPoints ?? 0, primaryCoarse: !!env?.primaryCoarse, platform: env?.platform ?? "" };
  if (active) {
    const body = globalThis.document?.body;
    body?.classList.add("touch-gm");
    if (body && globalThis.window) watchLayout({ body, win: globalThis.window, viewport: () => adapter.viewport() });
  }
  for (const feature of features) registry.register(feature);
  log.add("info", "bootstrap", active ? "active on this device" : "not active on this device");

  return {
    active, ctx,
    async start() {
      if (!active) { await onInactive?.(ctx); return; }
      const prev = trail?.begin();
      trail?.watch?.(globalThis.window, globalThis.document);
      if (prev) {
        log.add("warn", "crash-trail", describeTrail(prev), JSON.stringify(prev.crumbs.slice(-5)));
        notify.warn(t("TOUCHGM.Notify.LastSessionEnded"));
      }
      await registry.enableAll(ctx);
      const { current, verified } = adapter.versionInfo();
      if (needsVersionReminder({ current, verified, lastAck: settings.get("lastVersionAck", "") })) {
        notify.warn(t("TOUCHGM.Notify.NewFoundryVersion", { current, verified }));
        await settings.set("lastVersionAck", current);
      }
      const conflicts = findConflicts(adapter.activeModuleIds());
      ctx.conflicts = conflicts;
      const key = conflicts.map(c => c.id).join(",");
      if (conflicts.length && settings.get("conflictAck", "") !== key) {
        notify.warn(t("TOUCHGM.Notify.Conflicts", { names: conflicts.map(c => c.name).join(", ") }));
        await settings.set("conflictAck", key);
      }
      if (!settings.get("welcomed", false)) {
        notify.info(t("TOUCHGM.Notify.Welcome"));
        await settings.set("welcomed", true);
      }
    }
  };
}
