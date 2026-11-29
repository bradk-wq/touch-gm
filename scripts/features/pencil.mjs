/**
 * Apple Pencil on the map acts exactly like a desktop mouse: each pen event on #board
 * is replayed 1:1 as a synthetic mouse event carrying the on-screen Shift/Ctrl/Alt.
 * Pencil hover (on iPads that support it) becomes mouse hover. No gesture logic: a
 * held Pencil press reaches Foundry as a held left press, so core ping still works.
 */
import { createSynth, isSynthetic } from "../input/synth.mjs";

const EVENTS = ["pointerdown", "pointermove", "pointerup", "pointercancel"];

export function createPencilFeature() {
  let cleanup = [];
  return {
    id: "pencil",
    label: "TOUCHGM.Feature.pencil",
    requires: ctx => (ctx.adapter.boardElement() ? true : "the map canvas (#board) was not found"),

    enable(ctx) {
      const { adapter, input, registry } = ctx;
      const board = adapter.boardElement();
      const activeMods = () => input.modifiers?.active() ?? { shift: false, ctrl: false, alt: false };
      const synth = createSynth({ target: board, getModifiers: activeMods, beforeEmit: () => adapter.setModifierKeys(activeMods()) });
      const tracked = new Set();

      const onPointer = registry.guard("pencil", e => {
        if (isSynthetic(e) || e.pointerType !== "pen") return;
        const onBoard = e.target === board;
        if (e.type === "pointerdown") {
          if (!onBoard || !adapter.canvasReady()) return;
          tracked.add(e.pointerId);
        } else if (!tracked.has(e.pointerId)) {
          const hover = e.type === "pointermove" && e.buttons === 0 && onBoard && adapter.canvasReady();
          if (!hover) return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        const { clientX: x, clientY: y } = e;
        switch (e.type) {
          case "pointerdown": synth.down(x, y, e.button); break;
          case "pointermove": synth.move(x, y); break;
          case "pointerup": tracked.delete(e.pointerId); synth.up(x, y, e.button); input.modifiers?.consume(); break;
          case "pointercancel": tracked.delete(e.pointerId); synth.up(x, y, 0); input.modifiers?.consume(); break;
        }
      });

      const options = { capture: true, passive: false };
      for (const type of EVENTS) window.addEventListener(type, onPointer, options);
      cleanup = [() => { for (const type of EVENTS) window.removeEventListener(type, onPointer, options); }];
    },

    disable() {
      const steps = cleanup;
      cleanup = [];
      for (const step of steps) { try { step(); } catch { /* keep cleaning up */ } }
    }
  };
}
