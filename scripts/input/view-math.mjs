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
