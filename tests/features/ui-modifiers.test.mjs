// @vitest-environment jsdom
import { createUiModifiersFeature } from "../../scripts/features/ui-modifiers.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createSynth } from "../../scripts/input/synth.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, ctx, feature, m;
const $ = id => document.getElementById(id);
const down = (target, pointerType = "touch") => target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType, pointerId: 3 }));

beforeEach(async () => {
  document.body.innerHTML = '<canvas id="board"></canvas><div class="tgm-bar"><button id="barbtn">Alt</button></div><section class="sheet"><button id="roll">Attack</button></section>';
  clock = createFakeClock();
  ctx = createTestCtx({ adapter: createFakeAdapter() });
  m = ctx.input.modifiers = createModifiers({ now: clock.now });
  feature = createUiModifiersFeature();
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
});
afterEach(() => feature.disable(ctx));

test("once modifiers survive the click and clear on the next touch", () => {
  m.tap("alt");
  $("roll").click();
  expect(m.state("alt")).toBe("once");
  down(document.body);
  expect(m.state("alt")).toBe("off");
});

test("locked modifiers stay", () => {
  m.tap("ctrl"); clock.advance(100); m.tap("ctrl");
  $("roll").click(); down(document.body);
  expect(m.state("ctrl")).toBe("locked");
});

test("taps on the bar don't consume", () => {
  m.tap("alt");
  down($("barbtn")); $("barbtn").click(); down($("barbtn"));
  expect(m.state("alt")).toBe("once");
});

test("map taps are left to canvas-touch", () => {
  m.tap("shift");
  $("board").click(); down(document.body);
  expect(m.state("shift")).toBe("once");
});

test("synthetic pointerdowns don't consume", () => {
  m.tap("alt");
  $("roll").click();
  createSynth({ target: $("roll"), getModifiers: () => ({}) }).down(1, 1, 2);
  expect(m.state("alt")).toBe("once");
});

test("a click with no modifier active arms nothing", () => {
  $("roll").click();
  m.tap("alt");
  down(document.body);
  expect(m.state("alt")).toBe("once");
});

test("disable stops listening", () => {
  feature.disable(ctx);
  m.tap("alt"); $("roll").click(); down(document.body);
  expect(m.state("alt")).toBe("once");
});
