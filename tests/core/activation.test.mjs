import { shouldActivate, isNewerVersion, needsVersionReminder } from "../../scripts/core/activation.mjs";

test.each([
  ["on", 0, false, true], ["off", 5, true, false], ["auto", 5, true, true],
  ["auto", 5, false, false], ["auto", 0, true, false], ["auto", 1, true, false]
])("shouldActivate(%s, %i, %s) = %s", (mode, maxTouchPoints, anyCoarse, want) => {
  expect(shouldActivate({ mode, maxTouchPoints, anyCoarse })).toBe(want);
});

test("unknown mode behaves like auto", () => {
  expect(shouldActivate({ mode: "weird", maxTouchPoints: 5, anyCoarse: true })).toBe(true);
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
