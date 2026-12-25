import { readFileSync } from "node:fs";
import { registerSettings, FEATURE_IDS, MODULE_ID } from "../../scripts/core/settings.mjs";

const lang = JSON.parse(readFileSync("lang/en.json", "utf8"));
const lookup = key => key.split(".").reduce((o, k) => o?.[k], lang);
const collect = () => { const calls = []; registerSettings({ register: (...a) => calls.push(a) }); return calls; };

test("every setting is client scope in our namespace", () => {
  const calls = collect();
  expect(calls.length).toBeGreaterThan(10);
  for (const [ns, , d] of calls) { expect(ns).toBe(MODULE_ID); expect(d.scope).toBe("client"); }
});

test("a toggle per feature, needing reload", () => {
  const byKey = Object.fromEntries(collect().map(([, k, d]) => [k, d]));
  for (const id of FEATURE_IDS) expect(byKey[`feature-${id}`]).toMatchObject({ type: Boolean, requiresReload: true, config: true });
});

test("drag-drop toggle defaults off, the rest on", () => {
  const byKey = Object.fromEntries(collect().map(([, k, d]) => [k, d]));
  expect(FEATURE_IDS).toEqual(expect.arrayContaining(["windows", "ui-touch", "drag-drop", "ui-sizing", "dnd5e-sheets"]));
  for (const id of FEATURE_IDS) expect(byKey[`feature-${id}`].default).toBe(id !== "drag-drop");
});

test("no setting key contains a dot", () => {
  for (const [, key] of collect()) expect(key).not.toContain(".");
});

test("defaults match the design", () => {
  const byKey = Object.fromEntries(collect().map(([, k, d]) => [k, d]));
  expect(byKey.enabled).toMatchObject({ default: "auto", requiresReload: true });
  expect(byKey.fingerDrag.default).toBe("pan");
  expect(byKey.longPressMs).toMatchObject({ default: 500, range: { min: 300, max: 1200, step: 50 } });
  expect(byKey.modifierBar.default).toBe("auto");
  expect(byKey.barSide.default).toBe("right");
  for (const k of ["barPosition", "presetBackup", "presetApplied", "lastVersionAck", "welcomed"]) expect(byKey[k].config).toBe(false);
});

test("every visible setting's text is in en.json", () => {
  for (const [, , d] of collect().filter(([, , d]) => d.config)) {
    expect(typeof lookup(d.name)).toBe("string");
    expect(typeof lookup(d.hint)).toBe("string");
    for (const label of Object.values(d.choices ?? {})) expect(typeof lookup(label)).toBe("string");
  }
});

test("createModuleSettings maps short keys to touch-gm.<key>", async () => {
  const { createModuleSettings } = await import("../../scripts/core/settings.mjs");
  const store = new Map([["touch-gm.longPressMs", 600]]);
  const s = createModuleSettings({ getSetting: k => store.get(k), setSetting: async (k, v) => { store.set(k, v); } });
  expect(s.get("longPressMs")).toBe(600);
  await s.set("welcomed", true);
  expect(store.get("touch-gm.welcomed")).toBe(true);
});

test("createModuleSettings.get returns the fallback when reading throws", async () => {
  const { createModuleSettings } = await import("../../scripts/core/settings.mjs");
  const s = createModuleSettings({ getSetting: () => { throw new Error("not registered"); } });
  expect(s.get("enabled", "auto")).toBe("auto");
});

// The user's iPhone Duo (iOS 18.7 Safari, 2026-12-25): Safari's own drag-and-drop works; the helper's didn't.
test("the drag-and-drop helper defaults off everywhere, iPhone included", () => {
  const defaultFor = env => { const calls = []; registerSettings({ register: (...a) => calls.push(a) }, env); return calls.find(([, k]) => k === "feature-drag-drop")[2].default; };
  expect(defaultFor({ platform: "iPhone" })).toBe(false);
  expect(defaultFor({ platform: "MacIntel" })).toBe(false);
  expect(defaultFor(undefined)).toBe(false);
});

test("the settings that apply without a reload are exactly the ones listed as live, and only they get onChange", async () => {
  const { LIVE_SETTINGS } = await import("../../scripts/core/settings.mjs");
  const visible = collect().filter(([, , data]) => data.config);
  const noReload = visible.filter(([, , data]) => !data.requiresReload).map(([, key]) => key).sort();
  expect(noReload).toEqual([...LIVE_SETTINGS].sort());
  for (const [, key, data] of collect()) expect([key, typeof data.onChange === "function"]).toEqual([key, LIVE_SETTINGS.includes(key)]);
});

test("changing the bar's side forgets a dragged bar position, even while the bar isn't running", () => {
  const sets = [];
  const defs = {};
  registerSettings({ register: (ns, key, data) => { defs[key] = data; }, set: (...a) => { sets.push(a); return Promise.resolve(); } });
  defs.barSide.onChange("left");
  expect(sets).toContainEqual([MODULE_ID, "barPosition", null]);
  defs.longPressMs.onChange(700);
  expect(sets).toHaveLength(1);
});

test("long-press time and bar side apply at once, through onSettingChange", async () => {
  const { onSettingChange } = await import("../../scripts/core/settings.mjs");
  const defs = Object.fromEntries(collect().map(([, key, data]) => [key, data]));
  expect(defs.longPressMs.requiresReload).toBeFalsy();
  expect(defs.barSide.requiresReload).toBeFalsy();
  const seen = [];
  const off = onSettingChange("barSide", v => seen.push(v));
  const offBroken = onSettingChange("barSide", () => { throw new Error("listener broke"); });
  defs.barSide.onChange("left");
  off(); offBroken();
  defs.barSide.onChange("right");
  expect(seen).toEqual(["left"]);
});
