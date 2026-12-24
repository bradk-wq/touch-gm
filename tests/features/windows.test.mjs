// @vitest-environment jsdom
import { createWindowsFeature, fitPosition } from "../../scripts/features/windows.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

let fake, ctx, feature, vp;
const flush = () => new Promise(r => setTimeout(r, 0));
function makeApp(position = { left: 10, top: 10, width: 400, height: 300 }) {
  const element = document.createElement("div");
  element.innerHTML = '<header class="window-header"><h1>T</h1><button type="button" data-action="close">x</button></header><section class="window-content"></section>';
  document.body.appendChild(element);
  return { position: { ...position }, element, minimized: false };
}
const render = app => fake.fireHook("renderApplicationV2", app, app.element);
const positions = () => fake.calls.filter(c => c[0] === "setAppPosition").map(c => c[2]);

beforeEach(async () => {
  document.body.innerHTML = "";
  vp = { w: 1180, h: 820 };
  fake = createFakeAdapter({ viewport: () => vp });
  ctx = createTestCtx({ adapter: fake });
  feature = createWindowsFeature();
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
});
afterEach(() => feature.disable(ctx));

test.each([
  [{ left: 10, top: 10, width: 400, height: 300 }, { w: 1180, h: 820 }, null],
  [{ left: 900, top: 10, width: 400, height: 300 }, { w: 1180, h: 820 }, { left: 772 }],
  [{ left: 10, top: 10, width: 1400, height: 1000 }, { w: 1180, h: 820 }, { left: 8, top: 8, width: 1164, height: 804 }],
  [{ left: -50, top: -20, width: 400, height: 300 }, { w: 1180, h: 820 }, { left: 8, top: 8 }]
])("fitPosition %#", (pos, viewport, want) => expect(fitPosition(pos, viewport)).toEqual(want));

test("first render fits an oversized window", () => {
  render(makeApp({ left: 10, top: 10, width: 1400, height: 1000 }));
  expect(positions()).toEqual([{ left: 8, top: 8, width: 1164, height: 804 }]);
});

test("re-render doesn't move a window the user placed", () => {
  const app = makeApp({ left: 900, top: 10, width: 400, height: 300 });
  render(app); app.position.left = 950; render(app);
  expect(positions()).toEqual([{ left: 772 }]);
});

test("V1 render hook is handled too", () => {
  const app = makeApp({ left: 10, top: 10, width: 1400, height: 300 });
  fake.fireHook("renderApplication", app, [app.element]);
  expect(positions()).toHaveLength(1);
});

test("adds one maximize button before close", () => {
  const app = makeApp();
  render(app); render(app);
  const buttons = app.element.querySelectorAll(".tgm-maximize");
  expect(buttons).toHaveLength(1);
  expect(buttons[0].nextElementSibling.dataset.action).toBe("close");
});

test("maximize fills the screen and restore returns the previous position", async () => {
  const app = makeApp({ left: 100, top: 50, width: 400, height: 300 });
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  expect(positions().at(-1)).toEqual({ left: 8, top: 8, width: 1164, height: 804 });
  expect(app.element.classList.contains("tgm-maximized")).toBe(true);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  expect(positions().at(-1)).toEqual({ left: 100, top: 50, width: 400, height: 300 });
  expect(app.element.classList.contains("tgm-maximized")).toBe(false);
});

test("maximize leaves the bar's column free", async () => {
  ctx.bar = { rect: () => ({ left: 1100, right: 1172, top: 100, bottom: 700, width: 72, height: 600 }) };
  const app = makeApp();
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  expect(positions().at(-1)).toEqual({ left: 8, top: 8, width: 1084, height: 804 });
});

test("maximize restores a minimized window first", async () => {
  const app = makeApp(); app.minimized = true;
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  const order = fake.calls.map(c => c[0]).filter(n => n === "restoreApp" || n === "setAppPosition");
  expect(order).toEqual(["restoreApp", "setAppPosition"]);
});

test("viewport resize re-fits open windows", () => {
  const app = makeApp({ left: 900, top: 10, width: 400, height: 300 });
  ctx.adapter.openApps = () => [app];
  vp = { w: 1024, h: 820 };
  window.dispatchEvent(new Event("resize"));
  expect(positions()).toEqual([{ left: 616 }]);
});

test("a maximized window is re-maximized to the new screen size", async () => {
  const app = makeApp();
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  ctx.adapter.openApps = () => [app];
  vp = { w: 820, h: 1180 };
  window.dispatchEvent(new Event("resize"));
  expect(positions().at(-1)).toEqual({ left: 8, top: 8, width: 804, height: 1164 });
});

test.skipIf(typeof globalThis.gc !== "function")("closed windows aren't kept alive by the feature", async () => {
  let ref;
  (() => {
    const app = makeApp();
    render(app);
    app.element.remove();
    ref = new WeakRef(app.element);
  })();
  fake.calls.length = 0;
  await new Promise(r => setTimeout(r, 0));
  globalThis.gc();
  await new Promise(r => setTimeout(r, 0));
  globalThis.gc();
  expect(ref.deref()).toBeUndefined();
});

test("disable removes maximize buttons and stops listening", () => {
  const app = makeApp();
  render(app);
  ctx.adapter.openApps = () => [app];
  feature.disable(ctx);
  expect(app.element.querySelector(".tgm-maximize")).toBe(null);
  render(makeApp({ left: 10, top: 10, width: 1400, height: 300 }));
  expect(positions()).toEqual([]);
});

test("Foundry's frameless UI (sidebar, scene controls, HUDs) is never re-positioned", async () => {
  feature.disable(ctx);
  fake = createFakeAdapter({ viewport: () => vp, isWindow: app => app.frameless !== true });
  ctx = createTestCtx({ adapter: fake });
  feature = createWindowsFeature();
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
  const sidebar = Object.assign(makeApp({ left: 10, top: 10, width: 1400, height: 1000 }), { frameless: true });
  render(sidebar);
  expect(positions()).toEqual([]);
});

test("a maximized window keeps clear of the bar when the bar moves", async () => {
  feature.disable(ctx);
  const apps = [];
  fake = createFakeAdapter({ viewport: () => vp, openApps: () => apps });
  ctx = createTestCtx({ adapter: fake });
  let r = { left: 1100, right: 1172, top: 100, bottom: 700, width: 72, height: 600 };
  const moves = new Set();
  ctx.bar = { rect: () => r, onMove: fn => { moves.add(fn); return () => moves.delete(fn); } };
  feature = createWindowsFeature();
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
  const app = makeApp();
  apps.push(app);
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  expect(positions().at(-1)).toEqual({ left: 8, top: 8, width: 1084, height: 804 });
  r = { left: 8, right: 80, top: 100, bottom: 700, width: 72, height: 600 };
  for (const fn of moves) fn();
  expect(positions().at(-1)).toEqual({ left: 88, top: 8, width: 1084, height: 804 });
  feature.disable(ctx);
  expect(moves.size).toBe(0);
});

// B13: turning the feature off used to leave a maximized window at full size (only its class was removed).
async function withOpenApps() {
  feature.disable(ctx);
  const apps = [];
  fake = createFakeAdapter({ viewport: () => vp, openApps: () => apps });
  ctx = createTestCtx({ adapter: fake });
  feature = createWindowsFeature();
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
  return apps;
}

test("turning the feature off puts a maximized window back where it was", async () => {
  const apps = await withOpenApps();
  const app = makeApp({ left: 100, top: 50, width: 400, height: 300 });
  const other = makeApp({ left: 30, top: 40, width: 200, height: 200 });
  apps.push(app, other);
  render(app); render(other);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  expect(app.position).toEqual({ left: 8, top: 8, width: 1164, height: 804 });
  feature.disable(ctx);
  expect(app.position).toEqual({ left: 100, top: 50, width: 400, height: 300 });
  expect(other.position).toEqual({ left: 30, top: 40, width: 200, height: 200 });
  expect(app.element.classList.contains("tgm-maximized")).toBe(false);
});

test("a window restored at turn-off still fits a screen that got smaller while it was maximized", async () => {
  const apps = await withOpenApps();
  const app = makeApp({ left: 700, top: 50, width: 400, height: 300 });
  apps.push(app);
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  vp = { w: 820, h: 1180 }; // rotated
  feature.disable(ctx);
  expect(app.position).toEqual({ left: 412, top: 50, width: 400, height: 300 });
});

test("one window that can't be moved doesn't stop the others being restored", async () => {
  const apps = await withOpenApps();
  const a = makeApp({ left: 100, top: 50, width: 400, height: 300 });
  const b = makeApp({ left: 120, top: 60, width: 300, height: 200 });
  apps.push(a, b);
  render(a); render(b);
  a.element.querySelector(".tgm-maximize").click(); await flush();
  b.element.querySelector(".tgm-maximize").click(); await flush();
  const set = fake.setAppPosition;
  fake.setAppPosition = (app, pos) => { if (app === a) throw new Error("closing"); set(app, pos); };
  feature.disable(ctx);
  expect(b.position).toEqual({ left: 120, top: 60, width: 300, height: 200 });
  expect(ctx.log.entries().filter(e => e.level === "error" && e.source === "windows").map(e => e.message))
    .toEqual([expect.stringContaining("couldn't restore a maximized window: closing")]);
});

test("a maximize that's waiting for a minimized window to restore does nothing if the feature turns off meanwhile", async () => {
  const apps = await withOpenApps();
  const app = makeApp({ left: 100, top: 50, width: 400, height: 300 });
  app.minimized = true;
  apps.push(app);
  let release;
  fake.restoreApp = () => new Promise(r => { release = () => { app.minimized = false; r(); }; });
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  feature.disable(ctx);
  release(); await flush();
  expect(app.position).toEqual({ left: 100, top: 50, width: 400, height: 300 });
  expect(app.element.classList.contains("tgm-maximized")).toBe(false);
});

test("a window closed while maximized and opened again is still shown as maximized, and turn-off restores it", async () => {
  const apps = await withOpenApps();
  const app = makeApp({ left: 100, top: 50, width: 400, height: 300 });
  apps.push(app);
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  // closed with its ✕ and opened again: Foundry builds a fresh frame and keeps the full-size position
  apps.length = 0;
  app.element.remove();
  app.element = makeApp().element;
  apps.push(app);
  render(app);
  expect(app.element.classList.contains("tgm-maximized")).toBe(true);
  expect(app.element.querySelector(".tgm-maximize i").className).toContain("fa-down-left-and-up-right-to-center");
  feature.disable(ctx);
  expect(app.position).toEqual({ left: 100, top: 50, width: 400, height: 300 });
});

// Foundry 14.371 ApplicationV2#maximize (un-minimize) re-applies the width/height recorded by minimize(), so a
// position set while minimized is undone when the window opens up again (read in its foundry.mjs, 2026-12-24).
test("a window maximized and then minimized is opened up and restored at turn-off, not left to reopen full size", async () => {
  const apps = await withOpenApps();
  const app = makeApp({ left: 100, top: 50, width: 400, height: 300 });
  apps.push(app);
  render(app);
  app.element.querySelector(".tgm-maximize").click(); await flush();
  const atMinimize = { width: app.position.width, height: app.position.height };
  app.minimized = true;
  fake.restoreApp = async a => { a.minimized = false; a.position = { ...a.position, ...atMinimize }; };
  fake.minimizeApp = async a => { a.minimized = true; };
  feature.disable(ctx);
  await flush(); await flush();
  expect(app.position).toEqual({ left: 100, top: 50, width: 400, height: 300 });
  expect(app.minimized).toBe(true); // left minimized, as the user had it
});
