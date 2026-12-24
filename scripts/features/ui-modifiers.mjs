/**
 * The on-screen Shift / Ctrl / Alt apply to taps on sheets, chat cards and dialogs,
 * the way a hardware keyboard would:
 *  - the click itself carries shiftKey/ctrlKey/altKey (dnd5e keeps the click event and
 *    reads its flags even after a usage dialog; Item5e/target pills read event.shiftKey);
 *  - Foundry's held-key list is re-synced on every touch and before the click (Foundry
 *    drops all held keys when a text field gets focus);
 *  - "once" keys turn off right after the click has been handled.
 */
import { isSynthetic } from "../input/synth.mjs";
import { createCleanup } from "../core/cleanup.mjs";

const IGNORED = ".tgm-bar, #board";
const FLAGS = [["shift", "shiftKey"], ["ctrl", "ctrlKey"], ["alt", "altKey"]];

export function createUiModifiersFeature({ setTimer = (fn, ms) => setTimeout(fn, ms) } = {}) {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up
  return {
    id: "ui-modifiers",
    label: "TOUCHGM.Feature.ui-modifiers",
    requires: ctx => (ctx.input?.modifiers ? true : "the on-screen modifier state is missing"),

    enable(ctx) {
      const undo = cleanup.add;
      const { adapter, registry } = ctx;
      const guard = fn => registry.guard("ui-modifiers", fn);
      const modifiers = ctx.input.modifiers;
      const sync = () => adapter.setModifierKeys(modifiers.active());
      const ignored = target => target instanceof Element && !!target.closest(IGNORED);

      const onDown = guard(e => { if (!isSynthetic(e)) sync(); });
      const onClick = guard(e => {
        if (isSynthetic(e) || ignored(e.target)) return;
        const active = modifiers.active();
        if (!FLAGS.some(([flag]) => active[flag])) return;
        sync();
        for (const [flag, prop] of FLAGS) {
          if (active[flag] && !e[prop]) Object.defineProperty(e, prop, { value: true, configurable: true });
        }
        setTimer(guard(() => modifiers.consume()), 0);
      });

      window.addEventListener("pointerdown", onDown, { capture: true, passive: true });
      undo(() => window.removeEventListener("pointerdown", onDown, { capture: true, passive: true }));
      window.addEventListener("click", onClick, { capture: true });
      undo(() => window.removeEventListener("click", onClick, { capture: true }));
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "ui-modifiers", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
