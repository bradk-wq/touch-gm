import { decideDragMode, snapToTargets, nearestTarget, DRAW_LAYERS } from "../../scripts/input/router.mjs";

test.each([
  ["walls", "select", "pan", false, "left"], ["tokens", "ruler", "pan", false, "left"], ["tokens", "target", "pan", false, "left"],
  ["tokens", "select", "pan", true, "left"], ["tokens", "select", "pan", false, "pan"], ["tokens", "select", "select", false, "left"],
  ["notes", "select", "pan", false, "pan"], ["regions", "select", "pan", false, "left"], [null, null, "pan", false, "pan"]
])("decideDragMode(%s,%s,%s,%s) = %s", (layer, tool, fingerDrag, onPlaceable, want) => {
  expect(decideDragMode({ layer, tool, fingerDrag, onPlaceable })).toBe(want);
});

test("draw layers match Foundry v14 (no templates layer)", () => {
  expect([...DRAW_LAYERS].sort()).toEqual(["drawings", "lighting", "regions", "sounds", "tiles", "walls"]);
});

test("snapToTargets picks nearest within radius", () => {
  expect(snapToTargets({ x: 0, y: 0 }, [{ x: 30, y: 0 }, { x: 10, y: 10 }])).toEqual({ x: 10, y: 10 });
  expect(snapToTargets({ x: 0, y: 0 }, [{ x: 30, y: 0 }])).toEqual({ x: 0, y: 0 });
  expect(snapToTargets({ x: 0, y: 0 }, [])).toEqual({ x: 0, y: 0 });
});

test("nearestTarget reports a hit even exactly on the target, and null outside the radius", () => {
  expect(nearestTarget({ x: 5, y: 5 }, [{ x: 5, y: 5 }], 10)).toEqual({ x: 5, y: 5 });
  expect(nearestTarget({ x: 0, y: 0 }, [{ x: 30, y: 0 }], 10)).toBe(null);
});
