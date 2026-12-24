import { viewForGesture, clampedView } from "../../scripts/input/view-math.mjs";

const base = { startView: { x: 0, y: 0, scale: 1 }, startWorld: { x: 100, y: 100 }, screenCenter: { x: 500, y: 400 } };

test("pan keeps the touched world point under the finger", () => {
  expect(viewForGesture({ ...base, mid: { x: 600, y: 500 }, scaleRatio: 1 })).toEqual({ x: 0, y: 0, scale: 1 });
});

test("pinch x2 halves the offset", () => {
  expect(viewForGesture({ ...base, mid: { x: 600, y: 500 }, scaleRatio: 2 })).toEqual({ x: 50, y: 50, scale: 2 });
});

test("dragging the finger right moves the view centre left", () => {
  const v = viewForGesture({ ...base, mid: { x: 700, y: 500 }, scaleRatio: 1 });
  expect(v.x).toBe(-100);
});

test("scale multiplies the starting scale", () => {
  expect(viewForGesture({ ...base, startView: { x: 0, y: 0, scale: 0.5 }, mid: { x: 600, y: 500 }, scaleRatio: 3 }).scale).toBe(1.5);
});

test("a gesture Foundry clamped at its zoom limit is re-aimed for the scale it really used", () => {
  const requested = viewForGesture({ ...base, mid: { x: 600, y: 500 }, scaleRatio: 5 });
  const fix = clampedView({ requested, actualScale: 3, startWorld: base.startWorld, screenCenter: base.screenCenter, mid: { x: 600, y: 500 } });
  expect(fix.scale).toBe(3);
  // the touched world point sits under the fingers at the real scale
  expect(base.screenCenter.x + (base.startWorld.x - fix.x) * fix.scale).toBeCloseTo(600);
  expect(base.screenCenter.y + (base.startWorld.y - fix.y) * fix.scale).toBeCloseTo(500);
});

test("Foundry's two-decimal rounding of the scale isn't treated as a clamp", () => {
  const requested = viewForGesture({ ...base, mid: { x: 600, y: 500 }, scaleRatio: 1.234 });
  expect(clampedView({ requested, actualScale: 1.23, startWorld: base.startWorld, screenCenter: base.screenCenter, mid: { x: 600, y: 500 } })).toBe(null);
  expect(clampedView({ requested, actualScale: undefined, startWorld: base.startWorld, screenCenter: base.screenCenter, mid: { x: 600, y: 500 } })).toBe(null);
});
