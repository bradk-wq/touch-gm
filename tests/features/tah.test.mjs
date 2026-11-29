import { createTahFeature } from "../../scripts/features/tah.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

test("tah feature only when Token Action HUD is active", () => {
  const f = createTahFeature();
  expect(f.id).toBe("tah");
  const active = createFakeAdapter({ moduleActive: id => id === "token-action-hud-core" });
  expect(f.requires({ adapter: active })).toBe(true);
  expect(typeof f.requires({ adapter: createFakeAdapter({ moduleActive: () => false }) })).toBe("string");
});
