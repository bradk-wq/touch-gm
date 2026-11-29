/** Touch-sized D&D 5e (dnd5e 6.x) sheets. CSS only: see .tgm-f-dnd5e-sheets. */
export function createDnd5eSheetsFeature() {
  return {
    id: "dnd5e-sheets",
    label: "TOUCHGM.Feature.dnd5e-sheets",
    requires: ctx => (ctx.adapter.systemId() === "dnd5e" ? true : "only for the D&D 5e (dnd5e) system"),
    enable() {},
    disable() {}
  };
}
