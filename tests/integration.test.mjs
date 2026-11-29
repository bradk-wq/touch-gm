// @vitest-environment jsdom
// Wires the real pointer hub and features in main.mjs order (per-feature tests bypass the hub).
import { createPointerHub } from "../scripts/input/pointer-hub.mjs";
import { createCanvasTouchFeature } from "../scripts/features/canvas-touch.mjs";
import { createPencilFeature } from "../scripts/features/pencil.mjs";
import { createModifierBarFeature } from "../scripts/features/modifier-bar.mjs";
import { createModifiers } from "../scripts/input/modifiers.mjs";
import { createTestCtx } from "./helpers/make-ctx.mjs";
import { createFakeAdapter } from "./helpers/fake-adapter.mjs";

let ctx, hub, features;
const bar = () => document.querySelector(".tgm-bar");
const touchBoard = (type, pointerType = "touch") => document.getElementById("board").dispatchEvent(
  new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 5, pointerType, clientX: 50, clientY: 50, buttons: type === "pointerdown" ? 1 : 0 }));

beforeEach(async () => {
  document.body.innerHTML = '<canvas id="board"></canvas>';
  ctx = createTestCtx({ adapter: createFakeAdapter() });
  ctx.hub?.destroy();
  hub = ctx.hub = createPointerHub(window);
  ctx.input.modifiers = createModifiers();
  features = [createCanvasTouchFeature({ raf: fn => fn() }), createPencilFeature(), createModifierBarFeature({ isTrusted: () => true })];
  for (const f of features) ctx.registry.register(f);
  await ctx.registry.enableAll(ctx);
});
afterEach(() => { for (const f of features) f.disable(ctx); hub.destroy(); });

const hideWithKeyboard = () => document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA", bubbles: true }));

test("a hidden bar comes back when you touch the map", () => {
  hideWithKeyboard();
  expect(bar().hidden).toBe(true);
  touchBoard("pointerdown"); touchBoard("pointerup");
  expect(bar().hidden).toBe(false);
});

test("a hidden bar comes back when the Pencil touches the map", () => {
  hideWithKeyboard();
  touchBoard("pointerdown", "pen"); touchBoard("pointerup", "pen");
  expect(bar().hidden).toBe(false);
});

test("if the bar fails, its modifier keys are turned off", () => {
  ctx.input.modifiers.tap("shift"); ctx.input.modifiers.tap("shift"); // locked (fake clock not needed: two taps at once)
  expect(ctx.input.modifiers.active().shift).toBe(true);
  features[2].disable(ctx);
  expect(ctx.input.modifiers.active().shift).toBe(false);
});
