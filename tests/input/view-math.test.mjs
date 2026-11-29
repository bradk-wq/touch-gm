import { viewForGesture } from "../../scripts/input/view-math.mjs";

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
