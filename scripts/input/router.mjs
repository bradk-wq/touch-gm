/**
 * Routing rules for a one-finger drag. "pan" moves the map; "left" is a normal
 * left-button drag (move a token, box-select, draw a wall, measure).
 * Foundry v14 has no templates layer (verified against the v14 API layer list).
 */
export const DRAW_LAYERS = new Set(["walls", "lighting", "sounds", "tiles", "drawings", "regions"]);

/** @returns {"pan"|"left"} */
export function decideDragMode({ layer, tool, fingerDrag, onPlaceable }) {
  if (DRAW_LAYERS.has(layer)) return "left";
  if (layer === "tokens" && tool && tool !== "select") return "left";
  if (onPlaceable) return "left";
  return fingerDrag === "select" ? "left" : "pan";
}

/** The nearest target within `radius` px of `point`, or null. */
export function nearestTarget(point, targets, radius = 24) {
  let best = null, bestDist = Infinity;
  for (const t of targets) {
    const d = Math.hypot(t.x - point.x, t.y - point.y);
    if (d <= radius && d < bestDist) { best = t; bestDist = d; }
  }
  return best ? { x: best.x, y: best.y } : null;
}

/** Nearest target within `radius` px of `point`, else `point` (for small icons like doors). */
export function snapToTargets(point, targets, radius = 24) {
  return nearestTarget(point, targets, radius) ?? point;
}
