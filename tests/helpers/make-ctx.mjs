import { createFakeAdapter } from "./fake-adapter.mjs";
import { createLog } from "../../scripts/core/log.mjs";
import { createRegistry } from "../../scripts/core/feature-registry.mjs";
import { createModuleSettings, MODULE_ID } from "../../scripts/core/settings.mjs";
import { createInputState } from "../../scripts/input/input-state.mjs";
import { createPointerHub } from "../../scripts/input/pointer-hub.mjs";

/** A ctx like the one bootstrap builds, on top of the fake adapter. */
export function createTestCtx({ adapter = createFakeAdapter(), settings: initial = {} } = {}) {
  for (const [key, value] of Object.entries(initial)) adapter.settings.set(`${MODULE_ID}.${key}`, value);
  const log = createLog();
  const notices = [];
  const notify = { info: msg => notices.push(["info", msg]), warn: msg => notices.push(["warn", msg]) };
  const t = (key, data) => adapter.localize(key, data);
  const settings = createModuleSettings(adapter);
  const registry = createRegistry({ log, notify: notify.warn, t, isOn: () => true });
  const hub = typeof window === "undefined" ? null : createPointerHub(window);
  return { moduleId: MODULE_ID, adapter, settings, log, notify, notices, t, registry, hub, input: createInputState({ modifiers: null }) };
}
