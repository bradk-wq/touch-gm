// @vitest-environment jsdom
import { createLog, captureWindowErrors } from "../../scripts/core/log.mjs";

test("ring buffer keeps last max entries", () => {
  const l = createLog({ max: 2 });
  l.add("info", "a", "1"); l.add("info", "a", "2"); l.add("info", "a", "3");
  expect(l.entries().map(e => e.message)).toEqual(["2", "3"]);
});

test("toText includes level, source and message", () => {
  const l = createLog({ now: () => 0 });
  l.add("error", "canvas-touch", "boom", "stack");
  expect(l.toText()).toMatch(/error.*canvas-touch.*boom/);
});

test("clear empties the log", () => {
  const l = createLog();
  l.add("info", "a", "1"); l.clear();
  expect(l.entries()).toEqual([]);
});

test("captureWindowErrors only keeps our errors", () => {
  const l = createLog();
  const off = captureWindowErrors(l, window);
  window.dispatchEvent(new ErrorEvent("error", { message: "ours", filename: "https://x/modules/touch-gm/scripts/a.mjs" }));
  window.dispatchEvent(new ErrorEvent("error", { message: "theirs", filename: "https://x/modules/other/a.js" }));
  off();
  window.dispatchEvent(new ErrorEvent("error", { message: "after off", filename: "https://x/modules/touch-gm/a.mjs" }));
  expect(l.entries().map(e => e.message)).toEqual(["ours"]);
});

test("captureWindowErrors keeps our unhandled rejections", () => {
  const l = createLog();
  const off = captureWindowErrors(l, window);
  const reason = new Error("nope"); reason.stack = "Error: nope\n at https://x/modules/touch-gm/scripts/b.mjs:1:1";
  const ev = new Event("unhandledrejection"); ev.reason = reason;
  window.dispatchEvent(ev);
  off();
  expect(l.entries().map(e => e.message)).toEqual(["nope"]);
});
