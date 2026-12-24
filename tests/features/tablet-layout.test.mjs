// @vitest-environment jsdom
import { createTabletLayoutFeature } from "../../scripts/features/tablet-layout.mjs";
import { createModifierBarFeature } from "../../scripts/features/modifier-bar.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

let fake, ctx, bar, layout, selected, vp, assigned, tokenCount;
const flush = () => new Promise(r => setTimeout(r, 0));
const btn = id => document.querySelector(`.tgm-bar [data-tgm-panel="${id}"]`);
const tap = async id => { btn(id).click(); await flush(); await flush(); };
const active = id => btn(id).classList.contains("is-active");
function makeSheet(name) {
  const element = document.createElement("div");
  document.body.appendChild(element);
  return { name, rendered: false, position: { left: 300, top: 100, width: 600, height: 700 }, element };
}

beforeEach(async () => {
  document.body.innerHTML = "";
  selected = null;
  vp = { w: 1180, h: 820 };
  assigned = null;
  tokenCount = null;
  fake = createFakeAdapter({ controlledActor: () => selected, controlledTokenCount: () => tokenCount ?? (selected ? 1 : 0), viewport: () => vp, assignedCharacter: () => assigned });
  ctx = createTestCtx({ adapter: fake });
  ctx.input.modifiers = createModifiers();
  bar = createModifierBarFeature();
  layout = createTabletLayoutFeature();
  ctx.registry.register(bar);
  ctx.registry.register(layout);
  await ctx.registry.enableAll(ctx);
});
afterEach(() => { layout.disable(ctx); bar.disable(ctx); });

test("chat opens the chat tab, a second tap tucks the sidebar away", async () => {
  Object.assign(fake.sidebar, { expanded: false, tab: "combat" });
  await tap("chat");
  expect(fake.sidebar).toEqual({ expanded: true, tab: "chat" });
  expect(active("chat")).toBe(true);
  await tap("chat");
  expect(fake.sidebar.expanded).toBe(false);
  expect(active("chat")).toBe(false);
});

test("combat switches tabs when the sidebar is open on chat", async () => {
  Object.assign(fake.sidebar, { expanded: true, tab: "chat" });
  await tap("combat");
  expect(fake.sidebar).toEqual({ expanded: true, tab: "combat" });
  expect([active("combat"), active("chat")]).toEqual([true, false]);
});

test("button state follows Foundry's own collapse and tab changes", async () => {
  Object.assign(fake.sidebar, { expanded: true, tab: "chat" });
  fake.fireHook("changeSidebarTab");
  expect(active("chat")).toBe(true);
  fake.sidebar.expanded = false;
  fake.fireHook("collapseSidebar");
  expect(active("chat")).toBe(false);
});

test("sheet docks the selected token's sheet on the left", async () => {
  const sheet = makeSheet("a");
  selected = { sheet };
  await tap("sheet");
  expect(sheet.rendered).toBe(true);
  expect(fake.calls.filter(c => c[0] === "setAppPosition").at(-1)[2]).toEqual({ left: 8, top: 8, width: 480, height: 804 });
  expect(sheet.element.classList.contains("tgm-docked")).toBe(true);
  expect(active("sheet")).toBe(true);
  await tap("sheet");
  expect(sheet.rendered).toBe(false);
  expect(active("sheet")).toBe(false);
});

test("sheet without a selection explains itself", async () => {
  await tap("sheet");
  expect(ctx.notices).toContainEqual(["info", "TOUCHGM.Panels.SelectToken"]);
  expect(active("sheet")).toBe(false);
});

test("closing the docked sheet with its ✕ resets the button", async () => {
  const sheet = makeSheet("a");
  selected = { sheet };
  await tap("sheet");
  sheet.rendered = false;
  fake.fireHook("closeApplicationV2", sheet);
  expect(active("sheet")).toBe(false);
  await tap("sheet");
  expect(sheet.rendered).toBe(true);
});

test("the panel follows a new selection", async () => {
  const one = makeSheet("one"), two = makeSheet("two");
  const actorTwo = { sheet: two };
  selected = { sheet: one };
  await tap("sheet");
  fake.fireHook("controlToken", { actor: actorTwo }, true);
  await flush(); await flush();
  expect([one.rendered, two.rendered]).toEqual([false, true]);
  expect(two.element.classList.contains("tgm-docked")).toBe(true);
});

test("deselecting leaves the sheet", async () => {
  const one = makeSheet("one");
  const actor = { sheet: one };
  selected = actor;
  await tap("sheet");
  fake.fireHook("controlToken", { actor }, false);
  await flush();
  expect(one.rendered).toBe(true);
});

test("with the bar on the left, the sheet docks beside it, not over it", async () => {
  ctx.bar.rect = () => ({ left: 8, right: 68, top: 100, bottom: 700, width: 60, height: 600 });
  const sheet = makeSheet("a");
  selected = { sheet };
  await tap("sheet");
  expect(fake.calls.filter(c => c[0] === "setAppPosition").at(-1)[2]).toMatchObject({ left: 76, top: 8 });
});

test("quick B then C selection ends on C", async () => {
  const a = makeSheet("a"), b = makeSheet("b"), c = makeSheet("c");
  selected = { sheet: a };
  await tap("sheet");
  fake.fireHook("controlToken", { actor: { sheet: b } }, true);
  fake.fireHook("controlToken", { actor: { sheet: c } }, true);
  for (let i = 0; i < 6; i++) await flush();
  expect([a.rendered, b.rendered, c.rendered]).toEqual([false, false, true]);
  expect(active("sheet")).toBe(true);
});

test("the new sheet opens before the old one closes", async () => {
  const one = makeSheet("one"), two = makeSheet("two");
  selected = { sheet: one };
  await tap("sheet");
  fake.calls.length = 0;
  fake.fireHook("controlToken", { actor: { sheet: two } }, true);
  for (let i = 0; i < 4; i++) await flush();
  const order = fake.calls.filter(c => c[0] === "renderApp" || c[0] === "closeApp").map(c => `${c[0]}:${c[1].name}`);
  expect(order).toEqual(["renderApp:two", "closeApp:one"]);
});

test("a second Sheet tap while it's opening closes it", async () => {
  const sheet = makeSheet("a");
  selected = { sheet };
  btn("sheet").click(); btn("sheet").click();
  for (let i = 0; i < 6; i++) await flush();
  expect(sheet.rendered).toBe(false);
  expect(active("sheet")).toBe(false);
});

const lastDock = () => fake.calls.filter(c => c[0] === "setAppPosition").at(-1)?.[2];

test("on the Duo's open screen the docked sheet takes the full width beside the bar", async () => {
  vp = { w: 669, h: 902 };
  ctx.bar.rect = () => ({ left: 601, right: 661, top: 100, bottom: 700, width: 60, height: 600 });
  selected = { sheet: makeSheet("a") };
  await tap("sheet");
  expect(lastDock()).toEqual({ left: 8, top: 8, width: 585, height: 886 });
});

test("on a narrow screen with no measurable bar the sheet uses the full width", async () => {
  vp = { w: 669, h: 902 };
  selected = { sheet: makeSheet("a") };
  await tap("sheet");
  expect(lastDock()).toEqual({ left: 8, top: 8, width: 653, height: 886 });
});

test("unfolding the Duo re-docks an open sheet to the new screen", async () => {
  vp = { w: 382, h: 812 };
  selected = { sheet: makeSheet("a") };
  await tap("sheet");
  expect(lastDock().width).toBe(366);
  vp = { w: 951, h: 640 };
  window.dispatchEvent(new Event("resize"));
  expect(lastDock()).toEqual({ left: 8, top: 8, width: 427, height: 624 });
});

test.each([744, 820, 834])("an iPad upright (%i px) keeps a 420 px side panel, not a full-width sheet", async w => {
  vp = { w, h: 1100 };
  selected = { sheet: makeSheet("a") };
  await tap("sheet");
  expect(lastDock()).toMatchObject({ left: 8, width: 420 });
});

test("in full-width mode, Chat hides the docked sheet and Sheet tucks the sidebar away", async () => {
  vp = { w: 669, h: 902 };
  Object.assign(fake.sidebar, { expanded: false, tab: "chat" });
  const sheet = makeSheet("a");
  selected = { sheet };
  await tap("sheet");
  await tap("chat");
  expect(sheet.rendered).toBe(false);
  expect(fake.sidebar).toEqual({ expanded: true, tab: "chat" });
  expect(active("sheet")).toBe(false);
  await tap("sheet");
  expect(sheet.rendered).toBe(true);
  expect(fake.sidebar.expanded).toBe(false);
});

test("with a side panel there's room for both: Chat leaves the sheet open", async () => {
  const sheet = makeSheet("a");
  selected = { sheet };
  await tap("sheet");
  Object.assign(fake.sidebar, { expanded: false });
  await tap("chat");
  expect(sheet.rendered).toBe(true);
});

test("a maximized or minimized sheet isn't re-docked on resize", async () => {
  const sheet = makeSheet("a");
  selected = { sheet };
  await tap("sheet");
  sheet.element.classList.add("tgm-maximized");
  const before = fake.calls.filter(c => c[0] === "setAppPosition").length;
  window.dispatchEvent(new Event("resize"));
  sheet.element.classList.remove("tgm-maximized"); sheet.minimized = true;
  window.dispatchEvent(new Event("resize"));
  expect(fake.calls.filter(c => c[0] === "setAppPosition").length).toBe(before);
});

test("a fold during a sheet swap still re-docks the sheet on screen", async () => {
  const one = makeSheet("one"), two = makeSheet("two");
  selected = { sheet: one };
  await tap("sheet");
  let release;
  fake.renderApp = async app => { if (app === two) await new Promise(r => { release = r; }); app.rendered = true; };
  fake.fireHook("controlToken", { actor: { sheet: two } }, true);
  await flush();                                   // the swap is now waiting on the new sheet
  vp = { w: 382, h: 812 };
  window.dispatchEvent(new Event("resize"));
  expect(lastDock()).toMatchObject({ left: 8, width: 366 });
  release(); await flush(); await flush();
});

test("a closed sheet isn't re-docked on resize", async () => {
  selected = { sheet: makeSheet("a") };
  await tap("sheet"); await tap("sheet");
  const before = fake.calls.filter(c => c[0] === "setAppPosition").length;
  window.dispatchEvent(new Event("resize"));
  expect(fake.calls.filter(c => c[0] === "setAppPosition").length).toBe(before);
});

test("with nothing selected, a player's sheet button opens their own character", async () => {
  const mine = makeSheet("mine");
  assigned = { sheet: mine };
  await tap("sheet");
  expect(mine.rendered).toBe(true);
  expect(ctx.notices.some(n => n[1] === "TOUCHGM.Panels.SelectToken")).toBe(false);
});

test("a selected token still wins over the assigned character", async () => {
  const mine = makeSheet("mine"), token = makeSheet("token");
  assigned = { sheet: mine };
  selected = { sheet: token };
  await tap("sheet");
  expect([token.rendered, mine.rendered]).toEqual([true, false]);
});

test("unavailable without the bar", () => {
  const c = createTestCtx({ adapter: createFakeAdapter() });
  c.bar = null;
  expect(typeof createTabletLayoutFeature().requires(c)).toBe("string");
});

test("disable removes the buttons and hooks", async () => {
  layout.disable(ctx);
  expect(btn("chat")).toBe(null);
  expect(() => fake.fireHook("collapseSidebar")).not.toThrow();
});

test("a selected token with no actor says so, and doesn't open the player's own character instead", async () => {
  tokenCount = 1;
  assigned = { sheet: makeSheet("mine") };
  await tap("sheet");
  expect(ctx.notices).toContainEqual(["info", "TOUCHGM.Panels.NoActor"]);
  expect(ctx.notices).not.toContainEqual(["info", "TOUCHGM.Panels.SelectToken"]);
  expect(assigned.sheet.rendered).toBe(false);
  expect(active("sheet")).toBe(false);
});

test("an actor with no sheet says so and leaves the button off", async () => {
  selected = { sheet: null };
  await tap("sheet");
  expect(ctx.notices).toContainEqual(["info", "TOUCHGM.Panels.NoSheet"]);
  expect(active("sheet")).toBe(false);
});

test("with several tokens selected, the sheet is the first one that has an actor", async () => {
  tokenCount = 3;
  const sheet = makeSheet("first");
  selected = { sheet }; // adapter.controlledActor already skips tokens without one
  await tap("sheet");
  expect(sheet.rendered).toBe(true);
  expect(active("sheet")).toBe(true);
});

test("when the bar changes side, the docked sheet moves out of its way", async () => {
  const { emitSettingChange } = await import("../../scripts/core/settings.mjs");
  ctx.bar.rect = () => ({ left: 1112, right: 1172, top: 100, bottom: 700, width: 60, height: 600 });
  const sheet = makeSheet("a");
  selected = { sheet };
  await tap("sheet");
  expect(fake.calls.filter(c => c[0] === "setAppPosition").at(-1)[2]).toMatchObject({ left: 8 });
  ctx.bar.rect = () => ({ left: 8, right: 68, top: 100, bottom: 700, width: 60, height: 600 });
  emitSettingChange("barSide", "left");
  expect(fake.calls.filter(c => c[0] === "setAppPosition").at(-1)[2]).toMatchObject({ left: 76 });
});

// B12: a swap still opening a sheet when the feature turns off used to dock that sheet afterwards.
function slowRender() {
  const pending = [];
  fake.renderApp = app => new Promise(r => pending.push(() => { app.rendered = true; r(); }));
  return () => { for (const done of pending.splice(0)) done(); };
}

test("turning tablet layout off while a sheet is still opening leaves it undocked", async () => {
  const finish = slowRender();
  const sheet = makeSheet("a");
  selected = { sheet };
  btn("sheet").click();
  await flush();
  layout.disable(ctx);
  const before = fake.calls.filter(c => c[0] === "setAppPosition").length;
  finish(); await flush(); await flush();
  expect(fake.calls.filter(c => c[0] === "setAppPosition").length).toBe(before);
  expect(sheet.element.classList.contains("tgm-docked")).toBe(false);
  expect(ctx.log.entries().filter(e => e.level === "error")).toEqual([]);
});

test("turning tablet layout off mid-swap doesn't dock the new sheet or close the old one", async () => {
  const a = makeSheet("a"), b = makeSheet("b");
  selected = { sheet: a };
  await tap("sheet");
  expect(a.element.classList.contains("tgm-docked")).toBe(true);
  const finish = slowRender();
  fake.fireHook("controlToken", { actor: { sheet: b } }, true);
  await flush();
  layout.disable(ctx);
  finish(); await flush(); await flush();
  expect(b.element.classList.contains("tgm-docked")).toBe(false);
  expect(a.rendered).toBe(true);
  expect(ctx.log.entries().filter(e => e.level === "error")).toEqual([]);
});

test("after tablet layout is turned back on, a swap left over from before doesn't touch the new state", async () => {
  const finish = slowRender();
  const a = makeSheet("a");
  selected = { sheet: a };
  btn("sheet").click();
  await flush();
  layout.disable(ctx);
  fake.renderApp = async app => { app.rendered = true; };
  await layout.enable(ctx);
  const b = makeSheet("b");
  selected = { sheet: b };
  await tap("sheet");
  finish(); await flush(); await flush();
  expect(a.element.classList.contains("tgm-docked")).toBe(false);
  expect(b.element.classList.contains("tgm-docked")).toBe(true);
});

test("turning off just as the new sheet finishes docking (before the old one closes) doesn't throw", async () => {
  const a = makeSheet("a"), b = makeSheet("b");
  selected = { sheet: a };
  await tap("sheet");
  const set = fake.setAppPosition;
  // queued while b is being docked: runs after openDocked returns, before the swap goes on to close a
  fake.setAppPosition = (app, pos) => { set(app, pos); if (app === b) queueMicrotask(() => layout.disable(ctx)); };
  fake.fireHook("controlToken", { actor: { sheet: b } }, true);
  await flush(); await flush();
  expect(ctx.log.entries().filter(e => e.level === "error").map(e => e.message)).toEqual([]);
  expect(a.rendered).toBe(true);
});
