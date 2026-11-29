/** Touch-sized scene-prep UI: tool palettes, Placeables Palette, file picker, scene navigation. CSS only: .tgm-f-scene-tools. */
export function createSceneToolsFeature() {
  return { id: "scene-tools", label: "TOUCHGM.Feature.scene-tools", requires: () => true, enable() {}, disable() {} };
}
