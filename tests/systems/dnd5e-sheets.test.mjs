import { createDnd5eSheetsFeature } from "../../scripts/systems/dnd5e/sheets.mjs";
import { createUiSizingFeature } from "../../scripts/features/ui-sizing.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

test("dnd5e sheets feature only runs on dnd5e", () => {
  const f = createDnd5eSheetsFeature();
  expect(f.id).toBe("dnd5e-sheets");
  expect(f.requires({ adapter: createFakeAdapter() })).toBe(true);
  expect(typeof f.requires({ adapter: createFakeAdapter({ systemId: () => "pf2e" }) })).toBe("string");
});

test("ui-sizing is a CSS-only feature that's always available", () => {
  const f = createUiSizingFeature();
  expect(f.id).toBe("ui-sizing");
  expect(f.requires()).toBe(true);
  expect(() => { f.enable(); f.disable(); }).not.toThrow();
});
