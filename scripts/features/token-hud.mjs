/**
 * Token HUD for touch: larger buttons (CSS under .tgm-f-token-hud) and two rotate
 * buttons, since rotating a token normally needs Shift + mouse wheel.
 * 45° per tap, 15° with the on-screen Shift.
 */
export function createTokenHudFeature() {
  let off = null;
  return {
    id: "token-hud",
    label: "TOUCHGM.Feature.token-hud",
    requires: () => true,

    enable(ctx) {
      const { adapter, input, registry, t } = ctx;
      off = adapter.onHook("renderTokenHUD", registry.guard("token-hud", (hud, html) => {
        const root = html instanceof HTMLElement ? html : html?.[0];
        if (!root || root.querySelector(".tgm-rotate")) return;
        // The left column: #token-hud .col.left in Foundry 14.371's foundry2.css.
        const column = root.querySelector(".col.left") ?? root;
        for (const sign of [-1, 1]) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "control-icon tgm-rotate";
          button.dataset.tgmRotate = String(sign);
          const label = t(sign < 0 ? "TOUCHGM.Hud.RotateLeft" : "TOUCHGM.Hud.RotateRight");
          button.setAttribute("aria-label", label);
          button.title = label;
          button.innerHTML = `<i class="fa-solid ${sign < 0 ? "fa-rotate-left" : "fa-rotate-right"}"></i>`;
          button.addEventListener("click", registry.guard("token-hud", event => {
            event.preventDefault();
            const step = input.modifiers?.active().shift ? 15 : 45;
            const result = adapter.rotateToken(hud.object, sign * step);
            input.modifiers?.consume();
            result?.catch?.(err => ctx.log.add("error", "token-hud", err?.message ?? String(err), err?.stack));
          }));
          column.appendChild(button);
        }
      }));
    },

    disable() {
      off?.();
      off = null;
    }
  };
}
