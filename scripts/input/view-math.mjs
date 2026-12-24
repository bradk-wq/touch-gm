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

/** Foundry rounds the scale to two decimals; a bigger difference than this means it clamped (zoom limit). */
export const SCALE_TOLERANCE = 0.01;

/**
 * After canvas.pan: if Foundry clamped the requested scale at its zoom limit, the x/y computed for the
 * unclamped scale would slide the map. Returns the view for the scale Foundry really used, keeping
 * `startWorld` under the fingers — or null when the scale wasn't clamped (only rounded, or unknown).
 */
export function clampedView({ requested, actualScale, startWorld, screenCenter, mid }) {
  if (!Number.isFinite(actualScale) || actualScale <= 0) return null;
  if (Math.abs(actualScale - requested.scale) <= SCALE_TOLERANCE) return null;
  return viewForGesture({ startView: { scale: actualScale }, startWorld, screenCenter, mid, scaleRatio: 1 });
}
