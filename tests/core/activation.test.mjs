import { shouldActivate, isNewerVersion, needsVersionReminder } from "../../scripts/core/activation.mjs";

test.each([
  ["on", 0, false, "Win32", true], ["off", 5, true, "iPad", false], ["auto", 5, true, "Linux armv8l", true],
  ["auto", 0, true, "Win32", false], ["auto", 1, true, "Win32", false],
  ["auto", 10, false, "Win32", false],   // touchscreen laptop: primary pointer is a mouse/trackpad
  ["auto", 5, false, "MacIntel", true],  // iPad with Magic Keyboard trackpad reports a fine pointer
  ["auto", 0, false, "MacIntel", false], // a real Mac has no touch points
  ["auto", 5, true, "iPhone", true]      // iPhone Duo (open or closed)
])("shouldActivate(%s, %i, %s, %s) = %s", (mode, maxTouchPoints, primaryCoarse, platform, want) => {
  expect(shouldActivate({ mode, maxTouchPoints, primaryCoarse, platform })).toBe(want);
});

test("unknown mode behaves like auto", () => {
  expect(shouldActivate({ mode: "weird", maxTouchPoints: 5, primaryCoarse: true, platform: "iPad" })).toBe(true);
});

test("isNewerVersion", () => {
  expect(isNewerVersion("14.371", "14.370")).toBe(true);
  expect(isNewerVersion("14.370", "14.370")).toBe(false);
  expect(isNewerVersion("15", "14.370")).toBe(true);
  expect(isNewerVersion("14.99", "14.370")).toBe(false);
  expect(isNewerVersion("14.370.1", "14.370")).toBe(true);
});

test("reminder only once per new version", () => {
  expect(needsVersionReminder({ current: "14.371", verified: "14.370", lastAck: "" })).toBe(true);
  expect(needsVersionReminder({ current: "14.371", verified: "14.370", lastAck: "14.371" })).toBe(false);
  expect(needsVersionReminder({ current: "14.370", verified: "14.370", lastAck: "" })).toBe(false);
});
