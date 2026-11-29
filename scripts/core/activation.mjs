/**
 * Decide whether Touch GM runs on this device.
 * Auto = a multi-touch device whose input includes a coarse pointer (iPadOS reports
 * itself as a Mac, so user-agent sniffing is unreliable).
 * @param {{mode: string, maxTouchPoints: number, anyCoarse: boolean}} info
 */
export function shouldActivate({ mode, maxTouchPoints, anyCoarse }) {
  if (mode === "on") return true;
  if (mode === "off") return false;
  return maxTouchPoints > 1 && anyCoarse;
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
