/**
 * iPad browser setup: stop Safari's zoom-on-focus and (via CSS under .tgm-f-browser)
 * text selection, callouts and page scrolling on the map and toolbars.
 */
const SELECTOR = 'meta[name="viewport"]';

export function createBrowserFeature() {
  let original = null;
  return {
    id: "browser",
    label: "TOUCHGM.Feature.browser",
    requires: () => (document.querySelector(SELECTOR) ? true : "no viewport meta tag on the page"),
    enable() {
      const meta = document.querySelector(SELECTOR);
      original = meta.content;
      const parts = original.split(",").map(s => s.trim()).filter(s => s && !s.startsWith("maximum-scale"));
      meta.content = [...parts, "maximum-scale=1"].join(", ");
    },
    disable() {
      const meta = document.querySelector(SELECTOR);
      if (meta && original !== null) meta.content = original;
      original = null;
    }
  };
}
