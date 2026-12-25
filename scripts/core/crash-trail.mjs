/**
 * A few readings from the last moments of a session (map zoom, Safari's page zoom, screen), kept on this device.
 * When iOS Safari runs out of memory it reloads the page and nothing runs at the end, so the next load sees that
 * the session didn't end normally and reports its last readings in the status panel. Client-only (localStorage);
 * nothing is sent anywhere or stored in the world.
 */
export const TRAIL_KEY = "touch-gm.trail";

/**
 * @param {{storage?: Storage|null, env?: () => object, now?: () => number,
 *   setTimer?: (fn: () => void, ms: number) => unknown, minGapMs?: number, max?: number}} [options]
 */
export function createCrashTrail({
  storage = null, env = () => ({}), now = Date.now, setTimer = (fn, ms) => setTimeout(fn, ms), minGapMs = 250, max = 20
} = {}) {
  let record = null;
  let lastWrite = -Infinity;
  let trailing = false;
  const save = () => {
    lastWrite = now();
    try { storage?.setItem(TRAIL_KEY, JSON.stringify(record)); } catch { /* private browsing or full: skip */ }
  };
  const trail = {
    /**
     * Starts this session's record. Returns the readings of the last session that ended unexpectedly, else null.
     * A session that ended unexpectedly before any reading (Safari's reload crashing too) passes on the report it
     * carried, so a crash loop doesn't lose the evidence; a session that ends normally clears it.
     */
    begin() {
      let prev;
      try { prev = JSON.parse(storage?.getItem(TRAIL_KEY) ?? "null"); } catch { prev = null; }
      let report = null;
      if (prev?.open) {
        report = Array.isArray(prev.crumbs) && prev.crumbs.length ? { started: prev.started, crumbs: prev.crumbs } : (prev.carried ?? null);
      }
      record = { started: now(), open: true, crumbs: [], carried: report };
      save();
      lastWrite = -Infinity; // the first reading is written at once
      return report;
    },
    /** Adds a reading. Written at once, or (within minGapMs of the last write) shortly after. */
    crumb(data) {
      if (!record) return;
      record.crumbs.push({ t: now() - record.started, ...env(), ...data });
      if (record.crumbs.length > max) record.crumbs.splice(0, record.crumbs.length - max);
      if (now() - lastWrite >= minGapMs) { save(); return; }
      if (trailing) return;
      trailing = true;
      setTimer(() => { trailing = false; if (record) save(); }, minGapMs);
    },
    /** The page is closing or going into the background normally. */
    close() { if (record) { record.open = false; save(); } },
    /** Back in the foreground. */
    reopen() { if (record) { record.open = true; save(); } },
    /** Follow the page's lifecycle and Safari's page zoom. Returns an unsubscribe function. */
    watch(win, doc) {
      const onVisibility = () => (doc.visibilityState === "hidden" ? trail.close() : trail.reopen());
      const onHide = () => trail.close();
      const onPageZoom = () => trail.crumb({ kind: "page-zoom" });
      doc?.addEventListener?.("visibilitychange", onVisibility);
      win?.addEventListener?.("pagehide", onHide);
      win?.visualViewport?.addEventListener?.("resize", onPageZoom);
      return () => {
        doc?.removeEventListener?.("visibilitychange", onVisibility);
        win?.removeEventListener?.("pagehide", onHide);
        win?.visualViewport?.removeEventListener?.("resize", onPageZoom);
      };
    }
  };
  return trail;
}

const x = (n, digits = 2) => (Number.isFinite(n) ? `${n.toFixed(digits).replace(/\.?0+$/, "") || "0"}×` : "?");

/** One line, in words, about the last reading of a session that ended unexpectedly. */
export function describeTrail(prev) {
  const last = prev?.crumbs?.at(-1) ?? {};
  const parts = [
    `during a ${last.kind ?? "?"}`,
    `map zoom ${Number.isFinite(last.scale) ? `${last.scale.toFixed(2)}×` : "?"}`,
    `Foundry's limit ${x(last.max)}`,
    `Safari page zoom ${x(last.pageZoom, 1)}`,
    `screen ${last.w ?? "?"}×${last.h ?? "?"}${Number.isFinite(last.dpr) ? ` @${last.dpr}x` : ""}`
  ];
  return `The last session on this device ended unexpectedly (Safari probably reloaded the page). Last reading: ${parts.join(", ")}.`;
}
