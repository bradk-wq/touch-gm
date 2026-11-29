/**
 * Other modules that also take over touch input. Running one alongside Touch GM means
 * two modules fighting over the same events, so we warn (ids from their package URLs).
 */
export const KNOWN_TOUCH_MODULES = {
  "touch-vtt": "Touch VTT",
  "mobile-improvements": "Mobile Improvements",
  "swipe-vtt": "Swipe VTT",
  "ve-mobile": "VE Mobile",
  "beavers-mobile": "Beaver's Mobile",
  "ipadviewportfix": "iPad Viewport Fix",
  "gaming-table": "Gaming Table"
};

/** @returns {Array<{id: string, name: string}>} sorted by id */
export function findConflicts(activeIds) {
  return [...new Set(activeIds)].filter(id => id in KNOWN_TOUCH_MODULES).sort().map(id => ({ id, name: KNOWN_TOUCH_MODULES[id] }));
}
