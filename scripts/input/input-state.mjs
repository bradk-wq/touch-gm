/**
 * Shared input state for features: the sticky modifiers and an "armed" one-shot
 * action (e.g. "ping": the next map tap pings instead of clicking).
 */
export function createInputState({ modifiers }) {
  let armed = null;
  const listeners = new Set();
  return {
    modifiers,
    get armed() { return armed; },
    set armed(value) {
      if (value === armed) return;
      armed = value;
      for (const fn of listeners) fn(armed);
    },
    onArmedChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
}
