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
  const listener = event => {
    if (isSynthetic(event)) return;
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
    destroy() {
      handlers.clear();
      for (const type of TYPES) win.removeEventListener(type, listener, OPTIONS);
    }
  };
}
