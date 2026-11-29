/**
 * Token Action HUD Core on touch: TAH already drags by touch (touchstart on its drag
 * button); we stop the page from scrolling during that drag and size its buttons.
 * CSS only: .tgm-f-tah.
 */
export const TAH_ID = "token-action-hud-core";

export function createTahFeature() {
  return {
    id: "tah",
    label: "TOUCHGM.Feature.tah",
    requires: ctx => (ctx.adapter.moduleActive(TAH_ID) ? true : "Token Action HUD Core is not active"),
    enable() {},
    disable() {}
  };
}
