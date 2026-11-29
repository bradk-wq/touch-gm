/** Touch-sized dnd5e chat cards, damage tray and target pills. CSS only: .tgm-f-dnd5e-chat. */
export function createDnd5eChatFeature() {
  return {
    id: "dnd5e-chat",
    label: "TOUCHGM.Feature.dnd5e-chat",
    requires: ctx => (ctx.adapter.systemId() === "dnd5e" ? true : "only for the D&D 5e (dnd5e) system"),
    enable() {},
    disable() {}
  };
}
