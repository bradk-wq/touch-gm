/**
 * Pause / resume button on the bar, for the GM. On a phone or tablet without a keyboard there's no Space bar
 * to pause with. Foundry v14 API (docs): Game#paused, Game#togglePause(pause, {broadcast}), hook pauseGame.
 */
import { createCleanup } from "../core/cleanup.mjs";

export function createGamePauseFeature() {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up
  return {
    id: "game-pause",
    label: "TOUCHGM.Feature.game-pause",
    requires: ctx => {
      if (!ctx.bar) return "needs the on-screen bar (Settings → On-screen Shift/Ctrl/Alt bar)";
      if (!ctx.adapter.isGM()) return "only the GM can pause the game";
      return true;
    },

    enable(ctx) {
      const undo = cleanup.add;
      const { adapter, registry, t } = ctx;
      // The button says what a tap will do: pause, or resume while paused (and is lit while paused). No
      // aria-pressed: with the changing label, VoiceOver would say "paused" twice.
      const show = paused => {
        const label = t(paused ? "TOUCHGM.Pause.Resume" : "TOUCHGM.Pause.Pause");
        button.element.classList.toggle("is-active", paused);
        button.element.title = label;
        button.element.setAttribute("aria-label", label);
        const icon = button.element.querySelector("i");
        if (icon) icon.className = `fa-solid ${paused ? "fa-play" : "fa-pause"}`;
      };
      const button = ctx.bar.addButton({
        id: "pause", label: t("TOUCHGM.Pause.Pause"), html: '<i class="fa-solid fa-pause"></i>',
        onClick: () => { adapter.setPaused(!adapter.isPaused()); show(adapter.isPaused()); }
      });
      undo(() => button.remove());
      // Pausing done elsewhere (Space bar, another GM) shows here too.
      undo(adapter.onHook("pauseGame", registry.guard("game-pause", paused => show(!!paused))));
      show(adapter.isPaused());
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "game-pause", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
