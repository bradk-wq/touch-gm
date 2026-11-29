/**
 * In-memory diagnostics log (ring buffer). The user usually can't open the iPad's
 * console, so problems are shown in the Touch GM status panel instead.
 * @typedef {{time: number, level: "info"|"warn"|"error", source: string, message: string, detail?: string}} Entry
 */

/** @param {{max?: number, now?: () => number}} [options] */
export function createLog({ max = 200, now = Date.now } = {}) {
  /** @type {Entry[]} */
  let items = [];
  return {
    add(level, source, message, detail) {
      items.push({ time: now(), level, source, message: String(message), detail });
      if (items.length > max) items = items.slice(items.length - max);
    },
    entries: () => items.slice(),
    clear() { items = []; },
    toText() {
      return items.map(e => {
        const line = `${new Date(e.time).toISOString()} ${e.level} [${e.source}] ${e.message}`;
        return e.detail ? `${line}\n${e.detail}` : line;
      }).join("\n");
    }
  };
}

/**
 * Log window errors and unhandled rejections that come from this module's files.
 * @returns {() => void} unsubscribe
 */
export function captureWindowErrors(log, win = window, marker = "/modules/touch-gm/") {
  const onError = event => {
    const where = `${event.filename ?? ""}\n${event.error?.stack ?? ""}`;
    if (where.includes(marker)) log.add("error", "window", event.message || event.error?.message || "Error", event.error?.stack);
  };
  const onRejection = event => {
    const reason = event.reason;
    const stack = reason?.stack ?? "";
    if (stack.includes(marker)) log.add("error", "window", reason?.message ?? String(reason), stack);
  };
  win.addEventListener("error", onError);
  win.addEventListener("unhandledrejection", onRejection);
  return () => {
    win.removeEventListener("error", onError);
    win.removeEventListener("unhandledrejection", onRejection);
  };
}
