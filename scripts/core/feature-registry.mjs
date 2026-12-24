/**
 * Runs features and keeps a broken one from breaking Foundry: each feature checks
 * what it needs before it starts, and any error turns that feature off (once, with
 * one notice) while the rest keep working.
 *
 * @typedef {{id: string, label: string, requires(ctx): true|string, enable(ctx): void|Promise<void>, disable(ctx): void}} Feature
 * @typedef {"off"|"unavailable"|"enabled"|"failed"} FeatureState
 */

/**
 * @param {{log: ReturnType<import("./log.mjs").createLog>, notify: (msg: string) => void,
 *   t: (key: string, data?: object) => string, isOn: (id: string) => boolean}} deps
 */
export function createRegistry({ log, notify, t, isOn }) {
  /** @type {Map<string, {feature: Feature, state: FeatureState|null, reason?: string}>} */
  const entries = new Map();
  let currentCtx = null;

  const bodyClass = id => `tgm-f-${id}`;
  const body = () => globalThis.document?.body;

  function fail(id, err) {
    const entry = entries.get(id);
    if (!entry || entry.state === "failed") return;
    const message = err?.message ?? String(err);
    log.add("error", id, message, err?.stack);
    try { entry.feature.disable(currentCtx); }
    catch (disableErr) { log.add("error", id, `disable failed: ${disableErr?.message ?? disableErr}`, disableErr?.stack); }
    body()?.classList.remove(bodyClass(id));
    entry.state = "failed";
    entry.reason = message;
    // The notice must never stop the remaining features from starting.
    try { notify(t("TOUCHGM.Notify.FeatureFailed", { label: t(entry.feature.label) })); }
    catch (noticeErr) { log.add("error", id, `failure notice failed: ${noticeErr?.message ?? noticeErr}`, noticeErr?.stack); }
  }

  return {
    register(feature) {
      entries.set(feature.id, { feature, state: null });
    },

    async enableAll(ctx) {
      currentCtx = ctx;
      for (const [id, entry] of entries) {
        if (!isOn(id)) { entry.state = "off"; continue; }
        let check;
        try { check = entry.feature.requires(ctx); }
        catch (err) { check = err?.message ?? String(err); }
        if (check !== true) {
          entry.state = "unavailable";
          entry.reason = String(check);
          log.add("warn", id, `unavailable: ${entry.reason}`);
          continue;
        }
        try {
          await entry.feature.enable(ctx);
          entry.state = "enabled";
          body()?.classList.add(bodyClass(id));
          log.add("info", id, "enabled");
        } catch (err) {
          fail(id, err);
        }
      }
    },

    disableAll(ctx) {
      for (const [id, entry] of entries) {
        if (entry.state !== "enabled") continue;
        try { entry.feature.disable(ctx); }
        catch (err) { log.add("error", id, `disable failed: ${err?.message ?? err}`, err?.stack); }
        body()?.classList.remove(bodyClass(id));
        entry.state = "off";
      }
    },

    guard(id, fn) {
      return (...args) => {
        if (entries.get(id)?.state === "failed") return undefined;
        try { return fn(...args); }
        catch (err) { fail(id, err); return undefined; }
      };
    },

    status() {
      return [...entries.values()].map(({ feature, state, reason }) => ({
        id: feature.id, label: feature.label, state: state ?? "off", ...(reason ? { reason } : {})
      }));
    }
  };
}
