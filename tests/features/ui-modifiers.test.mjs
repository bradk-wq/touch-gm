// @vitest-environment jsdom
import { createUiModifiersFeature } from "../../scripts/features/ui-modifiers.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, fake, ctx, feature, m, seen, heldAtClick;
const $ = id => document.getElementById(id);
const down = (target, pointerType = "touch") => target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType, pointerId: 3 }));
const flags = e => ({ shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey });

beforeEach(async () => {
  document.body.innerHTML = '<canvas id="board"></canvas><div class="tgm-bar"><button id="barbtn">Alt</button></div><section class="sheet"><button id="roll">Attack</button></section>';
  clock = createFakeClock();
  seen = []; heldAtClick = [];
  const held = new Set();
  fake = createFakeAdapter({ setModifierKeys: a => { held.clear(); for (const [k, v] of Object.entries(a)) if (v) held.add(k); } });
  ctx = createTestCtx({ adapter: fake });
  m = ctx.input.modifiers = createModifiers({ now: clock.now, onChange: a => fake.setModifierKeys(a) });
  $("roll").addEventListener("click", e => { seen.push(flags(e)); heldAtClick.push([...held].sort()); });
  feature = createUiModifiersFeature({ setTimer: clock.setTimer });
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
});
afterEach(() => feature.disable(ctx));

const roll = () => { down($("roll")); $("roll").click(); clock.advance(0); };

test("the click carries the bar's modifiers as event flags", () => {
  m.tap("alt");
  roll();
  expect(seen[0]).toEqual({ shift: false, ctrl: false, alt: true });
});

test("once modifiers clear right after the click", () => {
  m.tap("alt");
  roll();
  expect(m.state("alt")).toBe("off");
  roll();
  expect(seen[1].alt).toBe(false);
});

test("locked modifiers stay", () => {
  m.tap("ctrl"); clock.advance(100); m.tap("ctrl");
  roll(); roll();
  expect(seen.map(s => s.ctrl)).toEqual([true, true]);
  expect(m.state("ctrl")).toBe("locked");
});

test("Foundry's held keys are restored before the click (focus cleared them)", () => {
  m.tap("alt"); clock.advance(100); m.tap("alt");   // locked
  fake.setModifierKeys({});                          // Foundry released all keys on focus
  roll();
  expect(heldAtClick[0]).toEqual(["alt"]);
});

test("lock Alt, roll, unlock, tap Ctrl, roll: the second roll gets Ctrl", () => {
  m.tap("alt"); clock.advance(100); m.tap("alt");
  roll();
  clock.advance(1000); m.tap("alt");                 // unlock
  m.tap("ctrl");
  roll();
  expect(seen[1]).toEqual({ shift: false, ctrl: true, alt: false });
});

test("Shift used elsewhere, then Alt, then roll: the roll gets Alt", () => {
  m.tap("shift");
  m.consume();                                        // e.g. used on the token HUD
  m.tap("alt");
  roll();
  expect(seen[0]).toEqual({ shift: false, ctrl: false, alt: true });
});

test("hardware modifiers on the click are kept", () => {
  $("roll").dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
  expect(seen[0].shift).toBe(true);
});

test("taps on the bar and the map are left alone", () => {
  m.tap("alt");
  $("barbtn").click(); $("board").click(); clock.advance(0);
  expect(m.state("alt")).toBe("once");
});

test("disable stops listening", () => {
  feature.disable(ctx);
  m.tap("alt"); roll();
  expect(seen[0].alt).toBe(false);
  expect(m.state("alt")).toBe("once");
});
