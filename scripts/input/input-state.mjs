/**
 * Shared input state for features: the sticky modifiers and an "armed" one-shot
 * action (e.g. "ping": the next map tap pings instead of clicking).
 */
export function createInputState({ modifiers }) {
  let armed = null;
  const listeners = new Set();
  return {
    modifiers,
    /** Apple Pencil activity, for palm rejection: {down, lastAt (ms, performance.now)} */
    pen: { down: false, lastAt: -Infinity },
    get armed() { return armed; },
    set armed(value) {
      if (value === armed) return;
      armed = value;
      for (const fn of listeners) fn(armed);
    },
    onArmedChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
}
