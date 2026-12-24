import { viewForGesture, clampedView, clampScale } from "../../scripts/input/view-math.mjs";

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

test("the scale Foundry used is a clamp only if it really differs (float noise and unknown aren't)", () => {
  const requested = viewForGesture({ ...base, mid: { x: 600, y: 500 }, scaleRatio: 1.234 });
  const at = actualScale => clampedView({ requested, actualScale, startWorld: base.startWorld, screenCenter: base.screenCenter, mid: { x: 600, y: 500 } });
  expect(at(requested.scale)).toBe(null);
  expect(at(requested.scale * (1 + 1e-12))).toBe(null);
  expect(at(undefined)).toBe(null);
});

test("a small clamp at a big map's zoom-out limit still counts (relative, not a fixed 0.01)", () => {
  const requested = viewForGesture({ ...base, startView: { x: 0, y: 0, scale: 0.1 }, mid: { x: 600, y: 500 }, scaleRatio: 0.875 });
  const fix = clampedView({ requested, actualScale: 0.08, startWorld: base.startWorld, screenCenter: base.screenCenter, mid: { x: 600, y: 500 } });
  expect(fix?.scale).toBe(0.08);
});

test("clampScale keeps a scale inside Foundry's limits, and leaves it alone when they're unknown", () => {
  expect(clampScale(5, { min: 0.25, max: 3 })).toBe(3);
  expect(clampScale(0.1, { min: 0.25, max: 3 })).toBe(0.25);
  expect(clampScale(1.5, { min: 0.25, max: 3 })).toBe(1.5);
  expect(clampScale(5, null)).toBe(5);
  expect(clampScale(5, { min: NaN, max: undefined })).toBe(5);
});
