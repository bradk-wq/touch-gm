/**
 * Decide whether Touch GM runs on this device.
 * Auto = a multi-touch device whose PRIMARY pointer is coarse (a tablet), so touchscreen
 * laptops stay untouched. iPadOS reports itself as "MacIntel" (with touch points, unlike a
 * real Mac) and its primary pointer turns fine when a Magic Keyboard trackpad is attached.
 * @param {{mode: string, maxTouchPoints: number, primaryCoarse: boolean, platform: string}} info
 */
export function shouldActivate({ mode, maxTouchPoints, primaryCoarse, platform }) {
  if (mode === "on") return true;
  if (mode === "off") return false;
  return maxTouchPoints > 1 && (primaryCoarse || platform === "MacIntel");
}

/** True when dotted version `a` is newer than `b` (numeric, segment by segment). */
export function isNewerVersion(a, b) {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0, y = pb[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/** Remind once per Foundry version newer than the one this module was checked against. */
export function needsVersionReminder({ current, verified, lastAck }) {
  return isNewerVersion(current, verified) && current !== lastAck;
}
