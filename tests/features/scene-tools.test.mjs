import { createSceneToolsFeature } from "../../scripts/features/scene-tools.mjs";

test("scene-tools is CSS-only and always available", () => {
  const f = createSceneToolsFeature();
  expect(f.id).toBe("scene-tools");
  expect(f.requires()).toBe(true);
  expect(() => { f.enable(); f.disable(); }).not.toThrow();
});
