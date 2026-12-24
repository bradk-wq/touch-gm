/**
 * Apple Pencil on the map acts exactly like a desktop mouse: each pen event on #board
 * is replayed 1:1 as a synthetic mouse event carrying the on-screen and hardware
 * Shift/Ctrl/Alt. Pencil hover (on iPads that support it) becomes mouse hover. No
 * gesture logic: a held Pencil press reaches Foundry as a held left press, so core ping
 * still works. Pen activity is recorded in ctx.input.pen for palm rejection.
 */
import { createSynth, isSynthetic } from "../input/synth.mjs";
import { combineModifiers } from "../input/modifiers.mjs";
import { createCleanup } from "../core/cleanup.mjs";

const HOVER = new Set(["pointerover", "pointerout", "pointerenter", "pointerleave"]);

export function createPencilFeature({ now = () => performance.now() } = {}) {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up
  return {
    id: "pencil",
    label: "TOUCHGM.Feature.pencil",
    requires(ctx) {
      if (!ctx.hub) return "the pointer hub was not installed at module load";
      return ctx.adapter.boardElement() ? true : "the map canvas (#board) was not found";
    },

    enable(ctx) {
      const undo = cleanup.add;
      const { adapter, input, registry } = ctx;
      const board = adapter.boardElement();
      const barMods = () => input.modifiers?.active() ?? { shift: false, ctrl: false, alt: false };
      const synth = createSynth({
        target: board,
        getModifiers: () => combineModifiers(barMods(), adapter.heldModifiers()),
        beforeEmit: () => adapter.setModifierKeys(barMods())
      });
      const tracked = new Map(); // pointerId → last {x, y}
      const markPen = down => { if (input.pen) { input.pen.down = down; input.pen.lastAt = now(); } };

      /** @returns {boolean} true = consumed */
      const onPointer = registry.guard("pencil", e => {
        if (isSynthetic(e) || e.pointerType !== "pen") return false;
        const onBoard = e.target === board;
        if (HOVER.has(e.type)) return onBoard || tracked.has(e.pointerId);
        if (e.type === "pointerdown") {
          if (!onBoard || !adapter.canvasReady()) return false;
          tracked.set(e.pointerId, { x: e.clientX, y: e.clientY });
        } else if (!tracked.has(e.pointerId)) {
          const hover = e.type === "pointermove" && e.buttons === 0 && onBoard && adapter.canvasReady();
          if (!hover) return false;
        }
        const { clientX: x, clientY: y } = e;
        if (tracked.has(e.pointerId)) tracked.set(e.pointerId, { x, y });
        switch (e.type) {
          case "pointerdown": markPen(true); synth.down(x, y, e.button); break;
          case "pointermove": if (input.pen) input.pen.lastAt = now(); synth.move(x, y); break;
          case "pointerup": tracked.delete(e.pointerId); markPen(false); synth.up(x, y, e.button); input.modifiers?.consume(); break;
          case "pointercancel": tracked.delete(e.pointerId); markPen(false); synth.up(x, y, 0); input.modifiers?.consume(); break;
        }
        return true;
      });

      undo(ctx.hub.setHandler("pen", onPointer));
      undo(() => { for (const { x, y } of tracked.values()) synth.up(x, y, 0); tracked.clear(); markPen(false); });
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "pencil", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
