import { createGestureRecognizer } from "../../scripts/input/gestures.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, events, r;
const P = (id, x, y) => ({ id, x, y });
const types = () => events.map(e => e.type);
const last = () => events.at(-1);
const lastTap = () => events.filter(e => e.type === "tap").at(-1);
const tap = (x, y, id = 1) => { r.down(P(id, x, y)); r.up(P(id, x, y)); };

beforeEach(() => {
  clock = createFakeClock(); events = [];
  r = createGestureRecognizer({ onGesture: e => events.push(e), now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
});

test("quick up is a tap", () => {
  r.down(P(1, 100, 100)); r.up(P(1, 102, 101));
  expect(types()).toEqual(["press-start", "press-cancel", "tap"]);
  expect(last()).toEqual({ type: "tap", x: 102, y: 101 });
});

test("hold 500ms is long-press", () => {
  r.down(P(1, 5, 5)); clock.advance(500);
  expect(last()).toEqual({ type: "long-press", x: 5, y: 5 });
  r.up(P(1, 5, 5));
  expect(types()).not.toContain("tap");
});

test("long-press time is configurable", () => {
  r = createGestureRecognizer({ longPressMs: 800, onGesture: e => events.push(e), now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer });
  r.down(P(1, 5, 5)); clock.advance(500);
  expect(types()).not.toContain("long-press");
  clock.advance(300);
  expect(types()).toContain("long-press");
});

test("moving >10px before 500ms starts a drag and no long-press", () => {
  r.down(P(1, 0, 0)); r.move(P(1, 11, 0)); clock.advance(600);
  expect(types()).not.toContain("long-press");
  expect(events.find(e => e.type === "drag-start")).toEqual({ type: "drag-start", x0: 0, y0: 0, x: 11, y: 0 });
});

test("small jitter stays a tap", () => {
  r.down(P(1, 0, 0)); r.move(P(1, 6, 6)); r.up(P(1, 6, 6));
  expect(types()).toEqual(["press-start", "press-cancel", "tap"]);
});

test("drag moves and ends", () => {
  r.down(P(1, 0, 0)); r.move(P(1, 20, 0)); r.move(P(1, 30, 5)); r.up(P(1, 30, 5));
  expect(events.slice(-2)).toEqual([{ type: "drag-move", x: 30, y: 5 }, { type: "drag-end", x: 30, y: 5, cancelled: false }]);
});

test("second tap within 30px/400ms snaps to first", () => {
  tap(100, 100); clock.advance(200); tap(120, 110);
  expect(lastTap()).toMatchObject({ x: 100, y: 100 });
});

test("second tap after 400ms is not snapped", () => {
  tap(100, 100); clock.advance(401); tap(120, 110);
  expect(lastTap()).toMatchObject({ x: 120, y: 110 });
});

test("a third quick tap is not snapped again", () => {
  tap(100, 100); clock.advance(100); tap(110, 100); clock.advance(100); tap(115, 100);
  expect(lastTap()).toMatchObject({ x: 115, y: 100 });
});

test("two fingers emit two-start with midpoint and distance", () => {
  r.down(P(1, 0, 0)); r.down(P(2, 100, 0));
  expect(last()).toEqual({ type: "two-start", mid: { x: 50, y: 0 }, dist: 100 });
  r.move(P(2, 200, 0));
  expect(last()).toEqual({ type: "two-move", mid: { x: 100, y: 0 }, dist: 200 });
});

test("second finger during an unlocked drag cancels it and starts two", () => {
  r.down(P(1, 0, 0)); r.move(P(1, 20, 0)); r.down(P(2, 100, 0));
  expect(types().slice(-2)).toEqual(["drag-end", "two-start"]);
  expect(events.find(e => e.type === "drag-end").cancelled).toBe(true);
});

test("ignores third pointer", () => {
  r.down(P(1, 0, 0)); r.down(P(2, 100, 0));
  const n = events.length;
  r.down(P(3, 50, 50)); r.move(P(3, 60, 60)); r.up(P(3, 60, 60));
  expect(events.length).toBe(n);
});

test("lifting one of two fingers ends and ignores the other", () => {
  r.down(P(1, 0, 0)); r.down(P(2, 100, 0)); r.up(P(1, 0, 0));
  expect(last()).toEqual({ type: "two-end" });
  const n = events.length;
  r.move(P(2, 300, 0)); r.up(P(2, 300, 0));
  expect(events.length).toBe(n);
  r.down(P(3, 5, 5));
  expect(last()).toEqual({ type: "press-start", x: 5, y: 5 });
});

test("cancel during drag ends it as cancelled", () => {
  r.down(P(1, 0, 0)); r.move(P(1, 20, 0)); r.cancel(P(1, 20, 0));
  expect(last()).toEqual({ type: "drag-end", x: 20, y: 0, cancelled: true });
});

test("cancel while pending is not a tap", () => {
  r.down(P(1, 0, 0)); r.cancel(P(1, 0, 0));
  expect(types()).toEqual(["press-start", "press-cancel"]);
  clock.advance(600);
  expect(types()).not.toContain("long-press");
});

test("lockDrag ignores extra fingers during a placeable drag", () => {
  r.down(P(1, 0, 0)); r.move(P(1, 20, 0)); r.lockDrag(); r.down(P(2, 100, 0));
  expect(types()).not.toContain("two-start");
  r.up(P(1, 30, 0));
  expect(last()).toMatchObject({ type: "drag-end", cancelled: false });
});

test("reset clears timers and state", () => {
  r.down(P(1, 0, 0)); r.reset(); clock.advance(600);
  expect(types()).not.toContain("long-press");
  r.up(P(1, 0, 0));
  expect(types()).not.toContain("tap");
});
