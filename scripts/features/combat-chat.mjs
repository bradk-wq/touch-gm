/** Touch-sized combat tracker, chat controls, roll privacy and token HUD inputs. CSS only: .tgm-f-combat-chat. */
export function createCombatChatFeature() {
  return { id: "combat-chat", label: "TOUCHGM.Feature.combat-chat", requires: () => true, enable() {}, disable() {} };
}
