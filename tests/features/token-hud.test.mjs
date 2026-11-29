// @vitest-environment jsdom
import { createTokenHudFeature } from "../../scripts/features/token-hud.mjs";
import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

let fake, ctx, feature, html, token, hud;
const makeHtml = () => { const el = document.createElement("div"); el.innerHTML = '<div class="col left"></div><div class="col middle"></div><div class="col right"></div>'; return el; };
const fireRender = (h, el) => fake.fireHook("renderTokenHUD", h, el);
const clickRotate = sign => html.querySelector(`.tgm-rotate[data-tgm-rotate="${sign}"]`).click();

beforeEach(async () => {
  fake = createFakeAdapter();
  ctx = createTestCtx({ adapter: fake });
  ctx.input.modifiers = createModifiers();
  token = { document: { rotation: 0 } };
  hud = { object: token };
  html = makeHtml();
  feature = createTokenHudFeature();
  ctx.registry.register(feature);
  await ctx.registry.enableAll(ctx);
});

test("adds two rotate buttons once per render", () => {
  fireRender(hud, html); fireRender(hud, html);
  expect(html.querySelectorAll(".tgm-rotate").length).toBe(2);
  expect(html.querySelector(".col.left .tgm-rotate")).not.toBe(null);
});

test("falls back to the HUD root when there is no left column", () => {
  const bare = document.createElement("div");
  fireRender(hud, bare);
  expect(bare.querySelectorAll(".tgm-rotate").length).toBe(2);
});

test("rotate uses 45° or 15° with Shift", () => {
  fireRender(hud, html);
  clickRotate(-1);
  ctx.input.modifiers.tap("shift");
  clickRotate(1);
  expect(fake.calls.filter(c => c[0] === "rotateToken").map(c => [c[1], c[2]])).toEqual([[token, -45], [token, 15]]);
  expect(ctx.input.modifiers.state("shift")).toBe("off");
});

test("disable stops adding buttons", () => {
  feature.disable(ctx);
  const fresh = makeHtml();
  fireRender(hud, fresh);
  expect(fresh.querySelector(".tgm-rotate")).toBe(null);
});
