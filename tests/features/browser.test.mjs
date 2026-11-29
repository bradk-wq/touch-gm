// @vitest-environment jsdom
import { createBrowserFeature } from "../../scripts/features/browser.mjs";
import { createTestCtx } from "../helpers/make-ctx.mjs";

const meta = () => document.querySelector('meta[name="viewport"]');
beforeEach(() => { document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1">'; });

test("browser enable adds maximum-scale and disable restores", () => {
  const f = createBrowserFeature(); const ctx = createTestCtx();
  f.enable(ctx);
  expect(meta().content).toContain("maximum-scale=1");
  f.disable(ctx);
  expect(meta().content).toBe("width=device-width, initial-scale=1");
});

test("an existing maximum-scale is replaced, not duplicated", () => {
  meta().content = "width=device-width, maximum-scale=5";
  const f = createBrowserFeature(); f.enable(createTestCtx());
  expect(meta().content.match(/maximum-scale/g)).toHaveLength(1);
  expect(meta().content).toContain("maximum-scale=1");
});

test("browser requires a viewport meta", () => {
  document.head.innerHTML = "";
  expect(typeof createBrowserFeature().requires(createTestCtx())).toBe("string");
});
