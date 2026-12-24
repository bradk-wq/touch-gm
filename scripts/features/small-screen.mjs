/**
 * Small screens (iPhone Duo, about 669–951 px wide): Foundry warns when the window is under 1024×768
 * and, as far as we can tell, warns again whenever the window changes size. On iPhone Safari that is
 * constant (the toolbar shrinks and grows as you scroll; folding; rotating). While Touch GM runs, those
 * warnings are dropped and one line goes to Touch GM's log instead. Foundry may still show it once while
 * the world loads, before Touch GM starts; on the setup and login screens modules don't run at all.
 * The warning is recognised from Foundry's own translation strings, so if they are renamed nothing is
 * hidden (fails safe).
 */
const PLACEHOLDER = /\{[^}]+\}/g;
const MIN_LITERAL = 20; // a template that is mostly placeholders could match anything: skip it

function* flatten(obj, prefix = "") {
  for (const [key, value] of Object.entries(obj ?? {})) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") yield* flatten(value, path);
    else if (typeof value === "string") yield [path, value];
  }
}
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * @param {object} translations  game.i18n.translations
 * @returns {(message: unknown) => boolean}  true for Foundry's small-window warning (formatted, or its key)
 */
export function lowResolutionMatcher(translations) {
  const templates = [];
  for (const [key, text] of flatten(translations)) {
    if (!key.startsWith("ERROR.")) continue;
    const name = key.slice("ERROR.".length);
    const aboutSize = /resolution|dimension/i.test(name) || (text.includes("{width}") && text.includes("{height}"));
    if (!aboutSize || text.replace(PLACEHOLDER, "").trim().length < MIN_LITERAL) continue;
    const pattern = text.trim().split(PLACEHOLDER).map(escape).join("[\\s\\S]*?");
    templates.push({ key, re: new RegExp(`^${pattern}`) });
  }
  return message => typeof message === "string" && templates.some(t => message === t.key || t.re.test(message.trim()));
}

export function createSmallScreenFeature() {
  let off = null;
  return {
    id: "small-screen",
    label: "TOUCHGM.Feature.small-screen",
    enable(ctx) {
      const isLowRes = lowResolutionMatcher(ctx.adapter.translations());
      let logged = false;
      off = ctx.adapter.filterNotifications(message => {
        if (!isLowRes(message)) return true;
        if (!logged) {
          logged = true;
          ctx.log.add("info", "small-screen", "Hid Foundry's small-window warning (it repeats on every resize on this device)", String(message));
        }
        return false;
      });
    },
    disable() {
      off?.();
      off = null;
    }
  };
}
