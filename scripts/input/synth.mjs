/**
 * Emits synthetic mouse-type PointerEvents on the map canvas, so Foundry's own
 * handlers treat finger and Pencil input exactly like a desktop mouse.
 */
const synthetic = new WeakSet();

/** True for events this module dispatched (the capture listeners let them through). */
export const isSynthetic = event => synthetic.has(event);

export function createSynth({ target, getModifiers, beforeEmit = () => {} }) {
  let pressed = 0; // buttons bitmask currently held

  function emit(type, x, y, button, buttons) {
    beforeEmit();
    const { shift = false, ctrl = false, alt = false } = getModifiers() ?? {};
    const event = new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true,
      pointerId: 1, pointerType: "mouse", isPrimary: true, width: 1, height: 1,
      pressure: buttons ? 0.5 : 0,
      clientX: x, clientY: y, screenX: x, screenY: y,
      button, buttons, shiftKey: shift, ctrlKey: ctrl, altKey: alt
    });
    synthetic.add(event);
    target.dispatchEvent(event);
    return event;
  }

  const bit = button => (button === 2 ? 2 : button === 1 ? 4 : 1);
  return {
    // From rest, hover first: Foundry only arms click handlers after the pointer is over an object.
    down(x, y, button = 0) {
      if (pressed === 0) emit("pointermove", x, y, -1, 0);
      pressed |= bit(button);
      return emit("pointerdown", x, y, button, pressed);
    },
    move(x, y) { return emit("pointermove", x, y, -1, pressed); },
    up(x, y, button = 0) { pressed &= ~bit(button); return emit("pointerup", x, y, button, pressed); },
    rightClick(x, y) { this.down(x, y, 2); this.up(x, y, 2); },
    /** Forget held buttons without dispatching (after Foundry cancelled the drag). */
    reset() { pressed = 0; },
    get pressed() { return pressed !== 0; }
  };
}
