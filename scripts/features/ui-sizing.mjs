/** Touch-sized Foundry controls (sidebar, scene controls, chat, hotbar, context menus). CSS only: see .tgm-f-ui-sizing. */
export function createUiSizingFeature() {
  return {
    id: "ui-sizing",
    label: "TOUCHGM.Feature.ui-sizing",
    requires: () => true,
    enable() {},
    disable() {}
  };
}
