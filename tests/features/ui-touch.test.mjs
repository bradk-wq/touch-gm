// @vitest-environment jsdom
import { createUiTouchFeature } from "../../scripts/features/ui-touch.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, ctx, feature, menus, clicks;
const onMenu = e => menus.push(e);
const $ = id => document.getElementById(id);
function ptr(type, target, x = 50, y = 60, { pointerType = "touch", id = 1 } = {}) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, pointerType, clientX: x, clientY: y }));
}
const longPress = (target, opts) => { ptr("pointerdown", target, 50, 60, opts); clock.advance(500); ptr("pointerup", target, 50, 60, opts); };

beforeEach(async () => {
  document.body.innerHTML = '<canvas id="board"></canvas><nav id="sidebar"><ol><li class="directory-item" id="entry">Goblin</li></ol></nav>' +
    '<input id="chat"><div class="tgm-bar"><button id="barbtn">B</button></div>';
  clock = createFakeClock();
  menus = []; clicks = 0;
  document.addEventListener("contextmenu", onMenu);
  $("entry").addEventListener("click", () => { clicks++; });
  ctx = createTestCtx({ adapter: createFakeAdapter(), settings: { longPressMs: 500 } });
  feature = createUiTouchFeature({ now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
});
afterEach(() => { feature.disable(ctx); document.removeEventListener("contextmenu", onMenu); });

test("long-press on a sidebar entry opens its context menu", () => {
  ptr("pointerdown", $("entry")); clock.advance(500);
  expect(menus).toHaveLength(1);
  expect([menus[0].target.id, menus[0].clientX, menus[0].clientY, menus[0].button]).toEqual(["entry", 50, 60, 2]);
});

test("sends pointerdown(2) and contextmenu at the long-press, pointerup(2) when the finger lifts", () => {
  const order = [];
  for (const type of ["pointerdown", "contextmenu", "pointerup"]) $("entry").addEventListener(type, e => { if (e.button === 2) order.push(`${type}:${e.pointerType ?? "mouse"}`); });
  ptr("pointerdown", $("entry")); clock.advance(500);
  expect(order).toEqual(["pointerdown:mouse", "contextmenu:mouse"]);
  clock.advance(800);
  ptr("pointerup", $("entry"));
  expect(order).toEqual(["pointerdown:mouse", "contextmenu:mouse", "pointerup:mouse"]);
});

test("pointercancel after a long-press still releases the right button", () => {
  let ups = 0;
  $("entry").addEventListener("pointerup", e => { if (e.button === 2) ups++; });
  ptr("pointerdown", $("entry")); clock.advance(500); ptr("pointercancel", $("entry"));
  expect(ups).toBe(1);
});

test("a target-pill-like element that listens for pointerup button 2 opens", () => {
  const pill = document.createElement("target-pill");
  pill.id = "pill";
  document.body.appendChild(pill);
  let opened = 0;
  pill.addEventListener("pointerup", e => { if (e.button === 2) opened++; });
  longPress(pill);
  expect(opened).toBe(1);
});

test("the progress ring shows while holding and goes away", () => {
  ptr("pointerdown", $("entry"));
  expect(document.querySelector(".tgm-press-ring")).not.toBe(null);
  clock.advance(500);
  expect(document.querySelector(".tgm-press-ring")).toBe(null);
});

test("a tap does nothing special", () => {
  ptr("pointerdown", $("entry")); clock.advance(100); ptr("pointerup", $("entry"));
  clock.advance(500);
  expect(menus).toEqual([]);
});

test("moving before the long-press cancels it", () => {
  ptr("pointerdown", $("entry"), 50, 60); ptr("pointermove", $("entry"), 61, 60); clock.advance(600);
  expect(menus).toEqual([]);
});

test("pointercancel (scroll took over) cancels it", () => {
  ptr("pointerdown", $("entry")); ptr("pointercancel", $("entry")); clock.advance(600);
  expect(menus).toEqual([]);
});

test("a second finger cancels it", () => {
  ptr("pointerdown", $("entry")); ptr("pointerdown", $("entry"), 90, 90, { id: 2 }); clock.advance(600);
  expect(menus).toEqual([]);
});

test("the click after a long-press is swallowed, the next one isn't", () => {
  longPress($("entry"));
  $("entry").click();
  expect(clicks).toBe(0);
  $("entry").click();
  expect(clicks).toBe(1);
});

test("hold 1.5 s, then release: the click is still swallowed", () => {
  ptr("pointerdown", $("entry")); clock.advance(1500); ptr("pointerup", $("entry"));
  $("entry").click();
  expect(clicks).toBe(0);
});

test("long-press with no click, then a new tap within 600 ms is delivered", () => {
  longPress($("entry"));
  clock.advance(100);
  ptr("pointerdown", $("entry")); ptr("pointerup", $("entry"));
  $("entry").click();
  expect(clicks).toBe(1);
});

test("a native drag cancels the pending long-press", () => {
  ptr("pointerdown", $("entry"));
  $("entry").dispatchEvent(new Event("dragstart", { bubbles: true }));
  clock.advance(600);
  expect(menus).toEqual([]);
});

test("the click swallower expires", () => {
  longPress($("entry"));
  clock.advance(700);
  $("entry").click();
  expect(clicks).toBe(1);
});

test("ignores the map, text fields and the bar", () => {
  for (const id of ["board", "chat", "barbtn"]) { ptr("pointerdown", $(id)); clock.advance(500); ptr("pointerup", $(id)); }
  expect(menus).toEqual([]);
});

test("Pencil long-press works too; mouse is ignored", () => {
  longPress($("entry"), { pointerType: "pen" });
  ptr("pointerdown", $("entry"), 50, 60, { pointerType: "mouse" }); clock.advance(500);
  expect(menus).toHaveLength(1);
});

test("never stops a touch from reaching Foundry", () => {
  const seen = vi.fn();
  $("entry").addEventListener("pointerdown", seen);
  ptr("pointerdown", $("entry"));
  expect(seen).toHaveBeenCalled();
});

test("with the drag helper on, a draggable item's menu waits for the release", () => {
  ctx.input.dragHelper = true;
  $("entry").setAttribute("draggable", "true");
  ptr("pointerdown", $("entry")); clock.advance(800);
  expect(menus).toEqual([]);
  ptr("pointerup", $("entry"));
  expect(menus).toHaveLength(1);
  $("entry").click();
  expect(clicks).toBe(0);
});

test("with the drag helper on, moving after the hold starts a drag instead of a menu", () => {
  ctx.input.dragHelper = true;
  $("entry").setAttribute("draggable", "true");
  ptr("pointerdown", $("entry"), 50, 60); clock.advance(800); ptr("pointermove", $("entry"), 90, 60); ptr("pointerup", $("entry"), 90, 60);
  expect(menus).toEqual([]);
});

test("disable stops listening", () => {
  feature.disable(ctx);
  ptr("pointerdown", $("entry")); clock.advance(500);
  expect(menus).toEqual([]);
});
