// @vitest-environment jsdom
import { createBootstrap } from "../../scripts/core/bootstrap.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

const touchEnv = { maxTouchPoints: 5, primaryCoarse: true, platform: "MacIntel" };
const feature = () => ({ id: "browser", label: "B", requires: () => true, enable: vi.fn(), disable: vi.fn() });
beforeEach(() => { document.body.className = ""; });

test("inactive device: no body class, features never enabled", async () => {
  const f = feature();
  const boot = createBootstrap({ adapter: createFakeAdapter(), features: [f], env: { maxTouchPoints: 0, primaryCoarse: false, platform: "Win32" } });
  await boot.start();
  expect(boot.active).toBe(false);
  expect(document.body.classList.contains("touch-gm")).toBe(false);
  expect(f.enable).not.toHaveBeenCalled();
});

test("safe mode off wins on a touch device", async () => {
  const adapter = createFakeAdapter(); adapter.settings.set("touch-gm.enabled", "off");
  const boot = createBootstrap({ adapter, features: [feature()], env: touchEnv });
  expect(boot.active).toBe(false);
});

test("touch device: body class and features enabled on start", async () => {
  const f = feature();
  const boot = createBootstrap({ adapter: createFakeAdapter(), features: [f], env: touchEnv });
  expect(document.body.classList.contains("touch-gm")).toBe(true);
  await boot.start();
  expect(f.enable).toHaveBeenCalledWith(boot.ctx);
});

test("a feature that defaults off stays off until switched on", async () => {
  const f = { ...feature(), id: "drag-drop" };
  const boot = createBootstrap({ adapter: createFakeAdapter(), features: [f], env: touchEnv });
  await boot.start();
  expect(f.enable).not.toHaveBeenCalled();
});

test("a feature switched off in settings stays off", async () => {
  const adapter = createFakeAdapter(); adapter.settings.set("touch-gm.feature-browser", false);
  const f = feature();
  const boot = createBootstrap({ adapter, features: [f], env: touchEnv });
  await boot.start();
  expect(f.enable).not.toHaveBeenCalled();
});

test("version reminder once per newer Foundry version", async () => {
  const adapter = createFakeAdapter({ versionInfo: () => ({ current: "14.371", verified: "14.370" }) });
  adapter.settings.set("touch-gm.welcomed", true);
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  expect(adapter.calls.filter(c => c[0] === "notify" && c[1] === "warn")).toHaveLength(1);
  expect(adapter.settings.get("touch-gm.lastVersionAck")).toBe("14.371");
});

test("welcome notice only the first time", async () => {
  const adapter = createFakeAdapter();
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  expect(adapter.calls.filter(c => c[0] === "notify" && c[1] === "info")).toHaveLength(1);
});

test("ctx.input.modifiers keeps Foundry's held keys in sync", () => {
  const adapter = createFakeAdapter();
  const boot = createBootstrap({ adapter, features: [], env: touchEnv });
  boot.ctx.input.modifiers.tap("alt");
  expect(adapter.calls).toContainEqual(["setModifierKeys", { shift: false, ctrl: false, alt: true }]);
});

test("an inactive device runs onInactive (e.g. to undo the performance preset)", async () => {
  const onInactive = vi.fn();
  const boot = createBootstrap({ adapter: createFakeAdapter(), features: [], env: { maxTouchPoints: 0, primaryCoarse: false, platform: "Win32" }, onInactive });
  await boot.start();
  expect(onInactive).toHaveBeenCalledWith(boot.ctx);
});

test("an active device doesn't run onInactive", async () => {
  const onInactive = vi.fn();
  await createBootstrap({ adapter: createFakeAdapter(), features: [], env: touchEnv, onInactive }).start();
  expect(onInactive).not.toHaveBeenCalled();
});

test("ctx carries the pointer hub it was given", () => {
  const hub = { setHandler: () => () => {} };
  expect(createBootstrap({ adapter: createFakeAdapter(), features: [], env: touchEnv, hub }).ctx.hub).toBe(hub);
});

test("warns once per set of conflicting modules", async () => {
  const adapter = createFakeAdapter({ activeModuleIds: () => ["touch-vtt"] });
  adapter.settings.set("touch-gm.welcomed", true);
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  const warns = adapter.calls.filter(c => c[0] === "notify" && c[1] === "warn");
  expect(warns).toHaveLength(1);
  expect(warns[0][2]).toContain("Touch VTT");
});

test("a new conflicting module warns again", async () => {
  let ids = ["touch-vtt"];
  const adapter = createFakeAdapter({ activeModuleIds: () => ids });
  adapter.settings.set("touch-gm.welcomed", true);
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  ids = ["touch-vtt", "swipe-vtt"];
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  expect(adapter.calls.filter(c => c[0] === "notify" && c[1] === "warn")).toHaveLength(2);
});

test("no warning without conflicts", async () => {
  const adapter = createFakeAdapter({ activeModuleIds: () => ["dice-so-nice"] });
  adapter.settings.set("touch-gm.welcomed", true);
  await createBootstrap({ adapter, features: [], env: touchEnv }).start();
  expect(adapter.calls.filter(c => c[0] === "notify" && c[1] === "warn")).toHaveLength(0);
});

test("an active device gets a layout class; an inactive one doesn't", async () => {
  document.body.className = "";
  createBootstrap({ adapter: createFakeAdapter(), features: [], env: { maxTouchPoints: 0, primaryCoarse: false, platform: "Win32" } });
  expect([...document.body.classList].some(c => c.startsWith("tgm-layout-"))).toBe(false);
  createBootstrap({ adapter: createFakeAdapter({ viewport: () => ({ w: 669, h: 902 }) }), features: [], env: touchEnv });
  expect(document.body.classList.contains("tgm-layout-compact")).toBe(true);
});

test("on an iPhone the drag-and-drop helper stays off unless switched on (Safari drags by itself)", async () => {
  const f = { ...feature(), id: "drag-drop" };
  const boot = createBootstrap({ adapter: createFakeAdapter(), features: [f], env: { maxTouchPoints: 5, primaryCoarse: true, platform: "iPhone" } });
  await boot.start();
  expect(f.enable).not.toHaveBeenCalled();
});

test("ctx.activation records the decision and what it was based on", () => {
  const boot = createBootstrap({ adapter: createFakeAdapter(), features: [], env: { maxTouchPoints: 5, primaryCoarse: false, platform: "MacIntel" } });
  expect(boot.ctx.activation).toEqual({ active: true, mode: "auto", maxTouchPoints: 5, primaryCoarse: false, platform: "MacIntel" });
});

test("on start, a previous session that ended unexpectedly is logged and the user is told once", async () => {
  const adapter = createFakeAdapter();
  const notices = [];
  adapter.notify = (level, msg) => notices.push([level, msg]);
  const prev = { started: 0, open: true, crumbs: [{ t: 0, kind: "pinch", scale: 1.9, max: 1.95, pageZoom: 1, w: 867, h: 585, dpr: 3 }] };
  const trail = { begin: vi.fn(() => prev), crumb: vi.fn() };
  const boot = createBootstrap({ adapter, features: [], env: touchEnv, trail });
  await boot.start();
  expect(trail.begin).toHaveBeenCalledTimes(1);
  expect(boot.ctx.trail).toBe(trail);
  const entry = boot.ctx.log.entries().find(e => e.source === "crash-trail");
  expect(entry.level).toBe("warn");
  expect(entry.message).toContain("map zoom 1.90×");
  expect(notices).toContainEqual(["warn", "TOUCHGM.Notify.LastSessionEnded"]);
});

test("on a device where Touch GM is off, nothing is recorded", async () => {
  const trail = { begin: vi.fn(() => null), crumb: vi.fn() };
  const boot = createBootstrap({ adapter: createFakeAdapter(), features: [], env: { maxTouchPoints: 0, primaryCoarse: false, platform: "Win32" }, trail });
  await boot.start();
  expect(trail.begin).not.toHaveBeenCalled();
});
