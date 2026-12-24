// @vitest-environment jsdom
import { createModifierBarFeature, clampToViewport } from "../../scripts/features/modifier-bar.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, fake, ctx, feature, tool;
const bar = () => document.querySelector(".tgm-bar");
const btn = name => document.querySelector(`.tgm-bar [data-tgm="${name}"]`);
const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const click = async name => { btn(name).click(); await flush(); };

async function setup({ settings = {}, overrides = {} } = {}) {
  document.body.innerHTML = '<canvas id="board"></canvas><input id="chat">';
  clock = createFakeClock();
  tool = "select";
  fake = createFakeAdapter({ activeToolName: () => tool, activateTool: async (control, t) => { tool = t; }, ...overrides });
  ctx = createTestCtx({ adapter: fake, settings: { modifierBar: "auto", barSide: "right", ...settings } });
  ctx.input.modifiers = createModifiers({ now: clock.now });
  feature = createModifierBarFeature({ isTrusted: () => true });
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
}
afterEach(() => feature?.disable(ctx));

test("Shift tap → once, double tap → locked classes", async () => {
  await setup();
  await click("shift");
  expect(btn("shift").classList.contains("is-once")).toBe(true);
  clock.advance(100);
  await click("shift");
  expect(btn("shift").classList.contains("is-locked")).toBe(true);
});

test("modifier classes follow changes made elsewhere", async () => {
  await setup();
  ctx.input.modifiers.tap("alt");
  expect(btn("alt").classList.contains("is-once")).toBe(true);
  ctx.input.modifiers.consume();
  expect(btn("alt").classList.contains("is-once")).toBe(false);
});

test("target toggles core target tool and back to select", async () => {
  await setup();
  await click("target");
  await click("target");
  expect(fake.calls.filter(c => c[0] === "activateTool")).toEqual([["activateTool", "tokens", "target"], ["activateTool", "tokens", "select"]]);
});

test("measure toggles the ruler tool and shows it active", async () => {
  await setup();
  await click("measure");
  expect(fake.calls).toContainEqual(["activateTool", "tokens", "ruler"]);
  expect(btn("measure").classList.contains("is-active")).toBe(true);
});

test("tool buttons refresh when scene controls re-render", async () => {
  await setup();
  tool = "target";
  fake.fireHook("renderSceneControls");
  expect(btn("target").classList.contains("is-active")).toBe(true);
});

test("target hidden when tool missing", async () => {
  await setup({ overrides: { toolNames: () => ["select", "ruler"] } });
  expect(btn("target").hidden).toBe(true);
  expect(btn("measure").hidden).toBe(false);
});

test("undo sends Ctrl+Z", async () => {
  await setup();
  await click("undo");
  expect(fake.calls).toContainEqual(["pressKey", "KeyZ", { ctrl: true }]);
});

test("escape sends Escape", async () => {
  await setup();
  await click("escape");
  expect(fake.calls).toContainEqual(["pressKey", "Escape"]);
});

test("delete asks first and does nothing on cancel", async () => {
  await setup();
  fake.confirm = async () => false;
  await click("delete");
  expect(fake.calls.some(c => c[0] === "pressKey")).toBe(false);
});

test("delete presses Delete after confirming", async () => {
  await setup();
  await click("delete");
  expect(fake.calls).toContainEqual(["pressKey", "Delete"]);
});

test("ping arms and second tap disarms", async () => {
  await setup();
  await click("ping");
  expect(ctx.input.armed).toBe("ping");
  expect(btn("ping").classList.contains("is-active")).toBe(true);
  await click("ping");
  expect(ctx.input.armed).toBe(null);
});

test("ping button clears when the ping is used on the map", async () => {
  await setup();
  await click("ping");
  ctx.input.armed = null;
  expect(btn("ping").classList.contains("is-active")).toBe(false);
});

test("clampToViewport keeps the bar on screen after rotation", () => {
  expect(clampToViewport({ x: 1300, y: 900 }, { w: 200, h: 60 }, { w: 1180, h: 820 })).toEqual({ x: 980, y: 760 });
  expect(clampToViewport({ x: -20, y: -5 }, { w: 200, h: 60 }, { w: 1180, h: 820 })).toEqual({ x: 0, y: 0 });
});

test("first show docks to barSide when no saved position", async () => {
  await setup({ settings: { barSide: "left" } });
  expect(bar().style.left).toBe("8px");
});

test("a saved position is restored", async () => {
  await setup({ settings: { barPosition: { x: 40, y: 50 } } });
  expect([bar().style.left, bar().style.top]).toEqual(["40px", "50px"]);
});

test("auto mode hides on hardware key and returns on touch", async () => {
  await setup();
  document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA", bubbles: true }));
  expect(bar().hidden).toBe(true);
  window.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true }));
  expect(bar().hidden).toBe(false);
});

test("ctx.bar.visibility() reports shown, or hidden for a hardware keyboard", async () => {
  await setup();
  expect(ctx.bar.visibility()).toBe("shown");
  document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA", bubbles: true }));
  expect(ctx.bar.visibility()).toBe("keyboard");
  window.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true }));
  expect(ctx.bar.visibility()).toBe("shown");
});

test("when a hardware keyboard hides the bar, a locked Shift is released (it would be stuck out of sight)", async () => {
  await setup();
  await click("shift"); await click("shift");               // double tap → locked
  expect(ctx.input.modifiers.state("shift")).toBe("locked");
  document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA", bubbles: true }));
  expect(bar().hidden).toBe(true);
  expect(ctx.input.modifiers.state("shift")).toBe("off");
  expect(btn("shift").classList.contains("is-locked")).toBe(false);
});

test("typing in a text field keeps a locked key (the bar stays up)", async () => {
  await setup();
  await click("alt"); await click("alt");
  document.getElementById("chat").dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA", bubbles: true }));
  expect(ctx.input.modifiers.state("alt")).toBe("locked");
});

test("typing in a text field doesn't hide the bar", async () => {
  await setup();
  document.getElementById("chat").dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA", bubbles: true }));
  expect(bar().hidden).toBe(false);
});

test("always mode never hides", async () => {
  await setup({ settings: { modifierBar: "always" } });
  document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA", bubbles: true }));
  expect(bar().hidden).toBe(false);
});

test("never mode makes the feature unavailable", () => {
  const c = createTestCtx({ adapter: createFakeAdapter(), settings: { modifierBar: "never" } });
  expect(typeof createModifierBarFeature().requires(c)).toBe("string");
});

test("collapse hides the buttons but keeps the bar", async () => {
  await setup();
  await click("collapse");
  expect(bar().classList.contains("is-collapsed")).toBe(true);
});

test("disable removes the bar", async () => {
  await setup();
  feature.disable(ctx);
  expect(document.querySelector(".tgm-bar")).toBe(null);
});

test("addButton adds a panel button that calls onClick", async () => {
  await setup();
  const onClick = vi.fn();
  const b = ctx.bar.addButton({ id: "chat", html: "<i></i>", label: "Chat", onClick });
  expect(bar().querySelector('.tgm-bar-panels [data-tgm-panel="chat"]')).toBe(b.element);
  b.element.click(); await flush();
  expect(onClick).toHaveBeenCalled();
});

test("setActive toggles the active class", async () => {
  await setup();
  const b = ctx.bar.addButton({ id: "combat", html: "", label: "Combat", onClick: () => {} });
  b.setActive(true);
  expect(b.element.classList.contains("is-active")).toBe(true);
  b.setActive(false);
  expect(b.element.classList.contains("is-active")).toBe(false);
});

test("remove takes the button away", async () => {
  await setup();
  const b = ctx.bar.addButton({ id: "sheet", html: "", label: "Sheet", onClick: () => {} });
  b.remove();
  expect(bar().querySelector('[data-tgm-panel="sheet"]')).toBe(null);
});

test("a failing panel action is contained", async () => {
  await setup();
  const b = ctx.bar.addButton({ id: "x", html: "", label: "X", onClick: () => { throw new Error("boom"); } });
  expect(() => b.element.click()).not.toThrow();
});

test("ctx.bar is cleared on disable", async () => {
  await setup();
  feature.disable(ctx);
  expect(ctx.bar).toBe(null);
});

test("adding panel buttons re-places the bar so it stays on screen", async () => {
  await setup();
  Object.defineProperty(bar(), "offsetHeight", { configurable: true, get: () => 500 + bar().querySelectorAll("[data-tgm-panel]").length * 50 });
  for (const id of ["a", "b", "c"]) ctx.bar.addButton({ id, label: id, onClick: () => {} });
  const top = parseFloat(bar().style.top);
  expect(top + bar().offsetHeight).toBeLessThanOrEqual(window.innerHeight);
  expect(top).toBe((window.innerHeight - 650) / 2);
});

test("ctx.bar.rect reports where the bar is", async () => {
  await setup();
  bar().getBoundingClientRect = () => ({ left: 8, right: 68, top: 100, bottom: 600, width: 60, height: 500 });
  expect(ctx.bar.rect()).toMatchObject({ left: 8, right: 68 });
});

test("folding and unfolding the Duo puts a docked bar back on its edge", async () => {
  const setViewport = (w, h) => { Object.defineProperty(window, "innerWidth", { configurable: true, value: w }); Object.defineProperty(window, "innerHeight", { configurable: true, value: h }); };
  setViewport(669, 902);
  await setup({ settings: { barSide: "right" } });
  Object.defineProperty(bar(), "offsetWidth", { configurable: true, get: () => 56 });
  Object.defineProperty(bar(), "offsetHeight", { configurable: true, get: () => 611 });
  window.dispatchEvent(new Event("resize"));
  expect(parseFloat(bar().style.left)).toBe(605);
  setViewport(382, 812); window.dispatchEvent(new Event("resize"));
  expect(parseFloat(bar().style.left)).toBe(318);
  setViewport(669, 902); window.dispatchEvent(new Event("resize"));
  expect(parseFloat(bar().style.left)).toBe(605);
  setViewport(1024, 768);
});

test("turning the bar off also disarms a ping waiting for its tap", async () => {
  await setup();
  ctx.input.armed = "ping";
  feature.disable(ctx);
  expect(ctx.input.armed).toBe(null);
});

test("an undo step that fails while turning the bar off is logged", async () => {
  await setup();
  ctx.input.modifiers = { clear: () => { throw new Error("clear broke"); }, state: () => "off", subscribe: () => () => {} };
  feature.disable(ctx);
  expect(ctx.log.entries().some(e => e.source === "modifier-bar" && /clear broke/.test(e.message))).toBe(true);
});

test("changing the bar's side in settings moves the bar at once, even one you had dragged", async () => {
  const { emitSettingChange } = await import("../../scripts/core/settings.mjs");
  await setup({ settings: { barSide: "right", barPosition: { x: 40, y: 50 } } });
  expect(bar().style.left).toBe("40px");
  await ctx.settings.set("barSide", "left");
  emitSettingChange("barSide", "left");
  expect(bar().style.left).toBe("8px");
});

test("when the bar moves, features that keep clear of it hear about it (and stop hearing once it's off)", async () => {
  const { emitSettingChange } = await import("../../scripts/core/settings.mjs");
  await setup({ settings: { barSide: "right" } });
  const moved = vi.fn();
  const off = ctx.bar.onMove(moved);
  await ctx.settings.set("barSide", "left");
  emitSettingChange("barSide", "left");
  expect(moved).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event("resize"));
  expect(moved).toHaveBeenCalledTimes(2);
  off();
  window.dispatchEvent(new Event("resize"));
  expect(moved).toHaveBeenCalledTimes(2);
});

test.each([[{}], [{ x: "a", y: 3 }], [{ x: 1 }]])("a stored bar position that isn't a pair of numbers (%j) is ignored", async saved => {
  await setup({ settings: { barSide: "left", barPosition: saved } });
  expect(bar().style.left).toBe("8px");
});

// iPhone Safari (user's screenshot, 2026-12-24) doesn't widen a column-wrap flex box for its second column:
// the bar stays one column wide and the wrapped buttons float outside it, over Foundry's sidebar tabs.
function webkitWrap(options = {}) {
  const state = { wrapped: options.wrapped ?? true };
  const el = bar();
  el.style.padding = "6px";
  const x = () => parseFloat(el.style.left) || 0;
  Object.defineProperty(el, "offsetWidth", { configurable: true, get: () => parseFloat(el.style.width) || 56 });
  Object.defineProperty(el, "offsetHeight", { configurable: true, get: () => 560 });
  const none = { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }; // hidden: nothing laid out
  el.getBoundingClientRect = () => (el.hidden ? none : { left: x(), right: x() + el.offsetWidth, top: 8, bottom: 568, width: el.offsetWidth, height: 560 });
  const kids = [...el.children];
  kids.forEach((kid, i) => {
    const last = i === kids.length - 1;
    // the last button wraps into column 2, unless the bar is collapsed (then it fits in one column)
    const col = () => (state.wrapped && last && !el.classList.contains("is-collapsed") ? 1 : 0);
    kid.getBoundingClientRect = () => (el.hidden ? none
      : { left: x() + 6 + col() * 50, right: x() + 50 + col() * 50, top: 0, bottom: 44, width: 44, height: 44 });
  });
  return state;
}

test("a bar that wraps into a second column is widened to cover it and docked fully on screen", async () => {
  await setup({ settings: { barSide: "right" } });
  webkitWrap();
  window.dispatchEvent(new Event("resize"));
  expect(bar().style.width).toBe("106px");
  expect(parseFloat(bar().style.left)).toBe(window.innerWidth - 106 - 8);
});

test("a bar that fits in one column keeps its natural width", async () => {
  await setup({ settings: { barSide: "right" } });
  webkitWrap({ wrapped: false });
  window.dispatchEvent(new Event("resize"));
  expect(bar().style.width).toBe("");
  expect(parseFloat(bar().style.left)).toBe(window.innerWidth - 56 - 8);
});

test("collapsing a wrapped bar shrinks it back to one column and keeps it docked", async () => {
  await setup({ settings: { barSide: "right" } });
  webkitWrap();
  window.dispatchEvent(new Event("resize"));
  await click("collapse");
  expect(bar().style.width).toBe("");
  expect(parseFloat(bar().style.left)).toBe(window.innerWidth - 56 - 8);
  await click("collapse");
  expect(bar().style.width).toBe("106px");
});

test("a bar that stops wrapping (rotated, unfolded, buttons removed) goes back to its natural width", async () => {
  await setup({ settings: { barSide: "right" } });
  const layout = webkitWrap();
  window.dispatchEvent(new Event("resize"));
  expect(bar().style.width).toBe("106px");
  layout.wrapped = false;
  window.dispatchEvent(new Event("resize"));
  expect(bar().style.width).toBe("");
  expect(parseFloat(bar().style.left)).toBe(window.innerWidth - 56 - 8);
});

test("a panel button added to a bar at the screen's edge widens it if it wraps", async () => {
  await setup({ settings: { barSide: "right" } });
  webkitWrap();
  ctx.bar.addButton({ id: "extra", label: "Extra" });
  expect(bar().style.width).toBe("106px");
});

test("a bar resized while hidden for a keyboard is fitted and docked again when it comes back", async () => {
  await setup({ settings: { barSide: "right" } });
  webkitWrap();
  const moved = vi.fn();
  ctx.bar.onMove(moved);
  document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA", bubbles: true }));
  expect(bar().hidden).toBe(true);
  window.dispatchEvent(new Event("resize")); // nothing to measure while hidden
  expect(bar().style.width).toBe("");
  moved.mockClear();
  window.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true }));
  expect(bar().hidden).toBe(false);
  expect(bar().style.width).toBe("106px");
  expect(parseFloat(bar().style.left)).toBe(window.innerWidth - 106 - 8);
  expect(moved).toHaveBeenCalledTimes(1);
});
