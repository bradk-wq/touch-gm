/**
 * The on-screen Shift / Ctrl / Alt apply to taps on sheets, chat cards and dialogs.
 * The bar already mirrors its keys into Foundry's held-key list, which is what dnd5e
 * reads for advantage (Alt), disadvantage (Ctrl) and skip-dialog (Shift). A "once" key
 * must survive until dnd5e has read it (rolls are async), so it's cleared at the start
 * of the user's NEXT touch after a UI click, not right after the click.
 */
import { isSynthetic } from "../input/synth.mjs";

const IGNORED = ".tgm-bar, #board";

export function createUiModifiersFeature() {
  let cleanup = [];
  return {
    id: "ui-modifiers",
    label: "TOUCHGM.Feature.ui-modifiers",
    requires: ctx => (ctx.input?.modifiers ? true : "the on-screen modifier state is missing"),

    enable(ctx) {
      const guard = fn => ctx.registry.guard("ui-modifiers", fn);
      const modifiers = ctx.input.modifiers;
      const anyActive = () => Object.values(modifiers.active()).some(Boolean);
      const inIgnored = target => target instanceof Element && !!target.closest(IGNORED);
      let pending = false;

      const onClick = guard(e => {
        if (isSynthetic(e) || inIgnored(e.target)) return;
        if (anyActive()) pending = true;
      });
      const onDown = guard(e => {
        if (!pending || isSynthetic(e) || inIgnored(e.target)) return;
        pending = false;
        modifiers.consume();
      });

      window.addEventListener("click", onClick, { capture: true });
      window.addEventListener("pointerdown", onDown, { capture: true, passive: true });
      cleanup = [
        () => window.removeEventListener("click", onClick, { capture: true }),
        () => window.removeEventListener("pointerdown", onDown, { capture: true, passive: true })
      ];
    },

    disable() {
      const steps = cleanup;
      cleanup = [];
      for (const step of steps) { try { step(); } catch { /* keep cleaning up */ } }
    }
  };
}
