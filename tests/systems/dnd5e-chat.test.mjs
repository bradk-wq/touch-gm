import { createDnd5eChatFeature } from "../../scripts/systems/dnd5e/chat.mjs";
import { createCombatChatFeature } from "../../scripts/features/combat-chat.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

test("dnd5e chat feature only on dnd5e", () => {
  const f = createDnd5eChatFeature();
  expect(f.id).toBe("dnd5e-chat");
  expect(f.requires({ adapter: createFakeAdapter() })).toBe(true);
  expect(typeof f.requires({ adapter: createFakeAdapter({ systemId: () => "pf2e" }) })).toBe("string");
});

test("combat-chat is CSS-only and always available", () => {
  const f = createCombatChatFeature();
  expect(f.id).toBe("combat-chat");
  expect(f.requires()).toBe(true);
});
