import { findConflicts, KNOWN_TOUCH_MODULES } from "../../scripts/core/conflicts.mjs";

test("findConflicts lists only known modules", () => {
  expect(findConflicts(["dice-so-nice", "touch-vtt", "mobile-improvements", "touch-gm"])).toEqual([
    { id: "mobile-improvements", name: "Mobile Improvements" },
    { id: "touch-vtt", name: "Touch VTT" }
  ]);
  expect(findConflicts([])).toEqual([]);
});

test("the known list doesn't include Touch GM itself", () => {
  expect(KNOWN_TOUCH_MODULES["touch-gm"]).toBeUndefined();
});
