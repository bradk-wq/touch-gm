/**
 * One set of window capture-phase pointer listeners, installed when the module loads,
 * BEFORE Foundry creates the canvas. PIXI also listens on window (capture) and listeners
 * on the same target and phase run in registration order — so only a listener installed
 * first can keep real touch/pen events away from Foundry. Features plug a handler in per
 * pointerType; a handler returns true to consume the event (stop + preventDefault).
 */
import { isSynthetic } from "./synth.mjs";

const TYPES = ["pointerdown", "pointermove", "pointerup", "pointercancel", "pointerover", "pointerout", "pointerenter", "pointerleave"];
const OPTIONS = { capture: true, passive: false };

export function createPointerHub(win = window, { onError = () => {} } = {}) {
  const handlers = new Map();
  const downObservers = new Set();
  const listener = event => {
    if (isSynthetic(event)) return;
    if (event.type === "pointerdown") {
      for (const fn of downObservers) { try { fn(event); } catch (err) { onError(err); } }
    }
    const handler = handlers.get(event.pointerType);
    if (!handler) return;
    let consumed = false;
    try { consumed = handler(event) === true; }
    catch (err) { onError(err); }
    if (consumed) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  for (const type of TYPES) win.addEventListener(type, listener, OPTIONS);
  return {
    setHandler(pointerType, handler) {
      handlers.set(pointerType, handler);
      return () => { if (handlers.get(pointerType) === handler) handlers.delete(pointerType); };
    },
    /** Be told about every real pointerdown, even ones a feature then consumes (e.g. map taps). */
    onPointerDown(fn) {
      downObservers.add(fn);
      return () => downObservers.delete(fn);
    },
    destroy() {
      handlers.clear();
      downObservers.clear();
      for (const type of TYPES) win.removeEventListener(type, listener, OPTIONS);
    }
  };
}
