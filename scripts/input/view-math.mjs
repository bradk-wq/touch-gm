/**
 * Canvas view for a pan/pinch gesture, always computed from the gesture's start (no
 * drift from accumulating deltas). Keeps `startWorld` (the canvas point that was under
 * the fingers when the gesture began) under the current finger midpoint.
 * View = {x, y} canvas point at the screen centre, plus `scale`.
 */
export function viewForGesture({ startView, startWorld, screenCenter, mid, scaleRatio }) {
  const scale = startView.scale * scaleRatio;
  return {
    x: startWorld.x - (mid.x - screenCenter.x) / scale,
    y: startWorld.y - (mid.y - screenCenter.y) / scale,
    scale
  };
}

/** Relative difference below which two scales are the same (float noise). Foundry 14.371 doesn't round. */
export const SCALE_TOLERANCE = 1e-6;

/** The scale Foundry's pan would use: clamped to the scene's {min, max}; unchanged if the limits are unknown. */
export function clampScale(scale, limits) {
  const min = Number.isFinite(limits?.min) ? limits.min : -Infinity;
  const max = Number.isFinite(limits?.max) ? limits.max : Infinity;
  return Math.min(max, Math.max(min, scale));
}

/**
 * After canvas.pan: if Foundry clamped the requested scale at its zoom limit, the x/y computed for the
 * unclamped scale would slide the map. Returns the view for the scale Foundry really used, keeping
 * `startWorld` under the fingers — or null when the scale wasn't clamped (only rounded, or unknown).
 */
export function clampedView({ requested, actualScale, startWorld, screenCenter, mid }) {
  if (!Number.isFinite(actualScale) || actualScale <= 0) return null;
  if (Math.abs(actualScale / requested.scale - 1) <= SCALE_TOLERANCE) return null;
  return viewForGesture({ startView: { scale: actualScale }, startWorld, screenCenter, mid, scaleRatio: 1 });
}
