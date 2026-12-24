// @vitest-environment jsdom
import { createDragDropFeature, createDataTransfer, dragEvent, holdMs } from "../../scripts/features/drag-drop.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, ctx, feature, log, under;
const $ = id => document.getElementById(id);
// `others`: touches still on the screen besides this one (iOS lists every finger in `touches`).
function touchEvt(type, target, x, y, identifier = 1, { others = [], changed } = {}) {
  const e = new Event(type, { bubbles: true, cancelable: true });
  const touch = { identifier, clientX: x, clientY: y, target };
  const ended = type === "touchend" || type === "touchcancel";
  Object.defineProperty(e, "changedTouches", { value: changed ?? [touch] });
  Object.defineProperty(e, "touches", { value: ended ? others : [...others, touch] });
  target.dispatchEvent(e);
  return e;
}
const record = (id, types) => { for (const type of types) $(id).addEventListener(type, e => log.push([type, id, e])); };

beforeEach(async () => {
  document.body.innerHTML = '<ol id="sidebar"><li id="actor" draggable="true"><span id="name">Goblin</span></li><li id="plain">x</li></ol>' +
    '<div id="sheet"></div><div id="other"></div><canvas id="board"></canvas>';
  clock = createFakeClock(); log = [];
  under = { el: $("sheet") };
  document.elementFromPoint = () => under.el;
  $("actor").addEventListener("dragstart", e => e.dataTransfer.setData("text/plain", '{"type":"Actor","uuid":"Actor.1"}'));
  $("sheet").addEventListener("dragover", e => e.preventDefault());
  $("board").addEventListener("dragover", e => e.preventDefault());
  record("actor", ["dragstart", "dragend"]);
  record("sheet", ["dragenter", "dragover", "dragleave", "drop"]);
  record("other", ["dragenter", "dragover", "dragleave", "drop"]);
  record("board", ["drop"]);
  ctx = createTestCtx({ adapter: createFakeAdapter() });
  feature = createDragDropFeature({ setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
});
afterEach(() => feature.disable(ctx));

const dragFrom = (source, x = 10, y = 10) => { touchEvt("touchstart", source, x, y); clock.advance(350); };
const types = () => log.map(([type, id]) => `${type}:${id}`);

test("hold then move starts a drag with data the source set", () => {
  dragFrom($("name"));
  const move = touchEvt("touchmove", $("name"), 40, 10);
  expect(move.defaultPrevented).toBe(true);
  touchEvt("touchend", $("name"), 40, 10);
  const drop = log.find(([type]) => type === "drop");
  expect(drop[1]).toBe("sheet");
  expect(drop[2].dataTransfer.getData("text/plain")).toContain("Actor.1");
  expect(types().at(-1)).toBe("dragend:actor");
});

test("a quick swipe never starts a drag", () => {
  touchEvt("touchstart", $("name"), 10, 10);
  clock.advance(100);
  const move = touchEvt("touchmove", $("name"), 10, 60);
  clock.advance(400);
  touchEvt("touchmove", $("name"), 10, 90);
  expect(move.defaultPrevented).toBe(false);
  expect(types()).toEqual([]);
});

test("dragenter/dragover follow the finger", () => {
  dragFrom($("name"));
  touchEvt("touchmove", $("name"), 40, 10);
  under.el = $("other");
  touchEvt("touchmove", $("name"), 80, 10);
  expect(types()).toEqual(["dragstart:actor", "dragenter:sheet", "dragover:sheet", "dragleave:sheet", "dragenter:other", "dragover:other"]);
});

test("no drop when the target didn't accept", () => {
  dragFrom($("name"));
  under.el = $("other");
  touchEvt("touchmove", $("name"), 40, 10);
  touchEvt("touchend", $("name"), 40, 10);
  expect(types()).not.toContain("drop:other");
  expect(types().at(-1)).toBe("dragend:actor");
});

test("drop on #board reaches the canvas drop handler", () => {
  dragFrom($("name"));
  under.el = $("board");
  touchEvt("touchmove", $("name"), 300, 200);
  touchEvt("touchend", $("name"), 300, 200);
  const drop = log.find(([type, id]) => type === "drop" && id === "board");
  expect([drop[2].clientX, drop[2].clientY]).toEqual([300, 200]);
});

test("ghost removed on drop and on cancel", () => {
  dragFrom($("name"));
  touchEvt("touchmove", $("name"), 40, 10);
  expect(document.querySelector(".tgm-drag-ghost")).not.toBe(null);
  touchEvt("touchend", $("name"), 40, 10);
  expect(document.querySelector(".tgm-drag-ghost")).toBe(null);
  dragFrom($("name"));
  touchEvt("touchmove", $("name"), 40, 10);
  touchEvt("touchcancel", $("name"), 40, 10);
  expect(document.querySelector(".tgm-drag-ghost")).toBe(null);
  expect(types().filter(t => t === "drop:sheet")).toHaveLength(1);
});

test("a source that cancels dragstart doesn't drag", () => {
  $("actor").addEventListener("dragstart", e => e.preventDefault());
  dragFrom($("name"));
  const move = touchEvt("touchmove", $("name"), 40, 10);
  expect(move.defaultPrevented).toBe(false);
  expect(document.querySelector(".tgm-drag-ghost")).toBe(null);
});

test("a long-press menu cancels a pending drag", () => {
  dragFrom($("name"));
  $("name").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  touchEvt("touchmove", $("name"), 40, 10);
  expect(types()).toEqual([]);
});

test("elements that aren't draggable are left alone", () => {
  dragFrom($("plain"));
  touchEvt("touchmove", $("plain"), 40, 10);
  expect(types()).toEqual([]);
});

test("createDataTransfer round-trips data without the browser class", () => {
  const dt = createDataTransfer({ useNative: false });
  dt.setData("text/plain", "hello");
  expect(dt.getData("text/plain")).toBe("hello");
  expect(dt.types).toEqual(["text/plain"]);
  expect(dt.getData("text/html")).toBe("");
});

test("dragEvent carries the data transfer", () => {
  const dt = createDataTransfer({ useNative: false });
  expect(dragEvent("drop", { dataTransfer: dt, clientX: 1, clientY: 2 }).dataTransfer).toBe(dt);
});

const finger1 = (x, y) => ({ identifier: 1, clientX: x, clientY: y, target: $("name") });

test("another finger landing, moving or lifting doesn't steer or drop the drag", () => {
  dragFrom($("name"));
  touchEvt("touchmove", $("name"), 40, 10);
  const ghost = document.querySelector(".tgm-drag-ghost");
  const at = [ghost.style.left, ghost.style.top];
  under.el = $("other");
  touchEvt("touchstart", $("other"), 300, 300, 2, { others: [finger1(40, 10)] });
  const second = touchEvt("touchmove", $("other"), 320, 300, 2, { others: [finger1(40, 10)] });
  expect(second.defaultPrevented).toBe(true); // no page scroll/zoom (and touchcancel) mid-drag
  expect([ghost.style.left, ghost.style.top]).toEqual(at);
  expect(types()).not.toContain("dragenter:other");
  touchEvt("touchend", $("other"), 320, 300, 2, { others: [finger1(40, 10)] });
  expect(types()).not.toContain("dragend:actor");
  under.el = $("sheet");
  touchEvt("touchend", $("name"), 40, 10);
  expect(types()).toContain("drop:sheet");
  expect(types().at(-1)).toBe("dragend:actor");
});

test("a drag whose lift never arrived ends at the next touch, and a new drag can start", () => {
  dragFrom($("name"));
  touchEvt("touchmove", $("name"), 40, 10);
  // e.g. the sheet re-rendered mid-drag and finger 1's touchend went to a removed element
  touchEvt("touchstart", $("name"), 10, 10, 2);
  expect(types()).toContain("dragend:actor");
  expect(types()).not.toContain("drop:sheet");
  expect(document.querySelectorAll(".tgm-drag-ghost")).toHaveLength(0);
  log.length = 0;
  clock.advance(350);
  touchEvt("touchmove", $("name"), 40, 10, 2);
  expect(types()).toContain("dragstart:actor");
});

test("one touchcancel for every finger ends the drag without a drop", () => {
  dragFrom($("name"));
  touchEvt("touchmove", $("name"), 40, 10);
  touchEvt("touchstart", $("other"), 300, 300, 2, { others: [finger1(40, 10)] });
  touchEvt("touchcancel", $("name"), 40, 10, 1, { changed: [finger1(40, 10), { identifier: 2, clientX: 300, clientY: 300, target: $("other") }] });
  expect(types()).not.toContain("drop:sheet");
  expect(types().at(-1)).toBe("dragend:actor");
});

test("a touchend that lists no touches still ends the drag", () => {
  dragFrom($("name"));
  touchEvt("touchmove", $("name"), 40, 10);
  touchEvt("touchend", $("name"), 40, 10, 1, { changed: [] });
  expect(types().at(-1)).toBe("dragend:actor");
  expect(document.querySelector(".tgm-drag-ghost")).toBe(null);
});

test("a long-press setting shorter than the hold still lets you drag once the press ring completes", async () => {
  feature.disable(ctx);
  ctx = createTestCtx({ adapter: createFakeAdapter(), settings: { longPressMs: 300 } });
  feature = createDragDropFeature({ setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
  touchEvt("touchstart", $("name"), 10, 10);
  clock.advance(300);
  touchEvt("touchmove", $("name"), 40, 10);
  expect(types()).toContain("dragstart:actor");
});

test.each([[500, 350], [1200, 350], [400, 350], [350, 300], [300, 250], [50, 150], [undefined, 350], ["x", 350]])("holdMs(%s) = %s", (longPress, want) => {
  expect(holdMs(longPress)).toBe(want);
});
