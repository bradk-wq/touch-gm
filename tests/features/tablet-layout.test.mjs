// @vitest-environment jsdom
import { createTabletLayoutFeature } from "../../scripts/features/tablet-layout.mjs";
import { createModifierBarFeature } from "../../scripts/features/modifier-bar.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

let fake, ctx, bar, layout, selected;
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
  fake = createFakeAdapter({ controlledActor: () => selected });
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
