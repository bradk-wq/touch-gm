/**
 * Sticky on-screen modifier keys. Tap = on for the next action ("once");
 * a second tap within lockMs = locked until tapped again; consume() clears "once" keys.
 */
const KEYS = ["shift", "ctrl", "alt"];

/** OR two {shift, ctrl, alt} sets (e.g. on-screen bar + hardware keyboard). */
export const combineModifiers = (a = {}, b = {}) => ({ shift: !!(a.shift || b.shift), ctrl: !!(a.ctrl || b.ctrl), alt: !!(a.alt || b.alt) });

export function createModifiers({ lockMs = 300, now = () => performance.now(), onChange = () => {} } = {}) {
  const state = { shift: "off", ctrl: "off", alt: "off" };
  const lastTap = { shift: -Infinity, ctrl: -Infinity, alt: -Infinity };
  const listeners = new Set();

  const active = () => Object.fromEntries(KEYS.map(k => [k, state[k] !== "off"]));
  const changed = () => { const a = active(); onChange(a); for (const fn of listeners) fn(a); };

  return {
    tap(key) {
      const t = now();
      if (state[key] === "off") state[key] = "once";
      else if (state[key] === "once") state[key] = t - lastTap[key] <= lockMs ? "locked" : "off";
      else state[key] = "off";
      lastTap[key] = t;
      changed();
    },
    consume() {
      let any = false;
      for (const k of KEYS) if (state[k] === "once") { state[k] = "off"; any = true; }
      if (any) changed();
    },
    clear() {
      for (const k of KEYS) state[k] = "off";
      changed();
    },
    active,
    state: key => state[key],
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
}
