import { lowResolutionMatcher, createSmallScreenFeature } from "../../scripts/features/small-screen.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";

// Shaped like Foundry's lang/en.json (the exact v14 key names are unverified).
const TRANSLATIONS = {
  ERROR: {
    LowResolution: "Foundry Virtual Tabletop requires a usable window dimensions of {minWidth}px by {minHeight}px or greater. The current dimensions of this window are {width}px by {height}px.",
    LowResolutionZoom: "You currently have a zoom factor applied either at the operating system or browser level.",
    TokenNotFound: "Token {id} not found."
  },
  SETTINGS: { Resolution: "Canvas resolution" }
};
const SEEN = "Foundry Virtual Tabletop requires a usable window dimensions of 1024px by 768px or greater. The current dimensions of this window are 669px by 749px. You currently have a zoom factor applied either at the operating system or browser level, which is reducing the effective size of your window.";

test("recognises Foundry's small-window warning, formatted or as its key", () => {
  const isLowRes = lowResolutionMatcher(TRANSLATIONS);
  expect(isLowRes(SEEN)).toBe(true);
  expect(isLowRes("ERROR.LowResolution")).toBe(true);
  expect(isLowRes("You currently have a zoom factor applied either at the operating system or browser level.")).toBe(true);
});

test("leaves every other notice alone", () => {
  const isLowRes = lowResolutionMatcher(TRANSLATIONS);
  expect(isLowRes("Token abc not found.")).toBe(false);
  expect(isLowRes("Canvas resolution")).toBe(false);
  expect(isLowRes("Saved.")).toBe(false);
  expect(isLowRes(undefined)).toBe(false);
});

test("if Foundry renamed the warning, nothing is hidden", () => {
  const isLowRes = lowResolutionMatcher({ ERROR: { Other: "Something else." } });
  expect(isLowRes(SEEN)).toBe(false);
  expect(lowResolutionMatcher(undefined)(SEEN)).toBe(false);
});

function setup() {
  let filter = null;
  const undo = vi.fn();
  const adapter = createFakeAdapter({
    translations: () => TRANSLATIONS,
    filterNotifications: fn => { filter = fn; return undo; }
  });
  const ctx = createTestCtx({ adapter });
  const f = createSmallScreenFeature();
  f.enable(ctx);
  return { f, ctx, undo, filter: (...a) => filter(...a) };
}

test("repeats of the small-window warning are dropped; other notices still show", () => {
  const { filter } = setup();
  expect(filter(SEEN, "error")).toBe(false);
  expect(filter(SEEN.replace("749", "812"), "error")).toBe(false);
  expect(filter("Saved.", "info")).toBe(true);
  expect(filter("Token abc not found.", "error")).toBe(true);
});

test("Touch GM's log notes the hidden warning once, not on every resize", () => {
  const { filter, ctx } = setup();
  filter(SEEN, "error"); filter(SEEN, "error"); filter(SEEN, "error");
  expect(ctx.log.entries().filter(e => e.source === "small-screen")).toHaveLength(1);
});

test("turning it off puts Foundry's notices back as they were", () => {
  const { f, ctx, undo } = setup();
  f.disable(ctx);
  expect(undo).toHaveBeenCalledTimes(1);
});
