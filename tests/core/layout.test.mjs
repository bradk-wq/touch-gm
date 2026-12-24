// @vitest-environment jsdom
import { layoutFor, watchLayout } from "../../scripts/core/layout.mjs";

test.each([
  [382, 812, "phone"],    // iPhone Duo closed (outer) screen
  [385, 700, "phone"],    // iPhone Duo split view
  [669, 902, "compact"],  // iPhone Duo open, portrait
  [951, 640, "compact"],  // iPhone Duo open, landscape
  [1023, 700, "compact"],
  [1024, 768, "tablet"],
  [1180, 820, "tablet"]   // iPad Air landscape
])("layoutFor(%i×%i) = %s", (w, h, want) => {
  expect(layoutFor({ w, h })).toBe(want);
});

test("watchLayout sets the body class and follows resizes (folding the Duo)", () => {
  let size = { w: 382, h: 812 };
  const off = watchLayout({ body: document.body, win: window, viewport: () => size });
  expect(document.body.classList.contains("tgm-layout-phone")).toBe(true);
  size = { w: 951, h: 640 };
  window.dispatchEvent(new Event("resize"));
  expect(document.body.classList.contains("tgm-layout-compact")).toBe(true);
  expect(document.body.classList.contains("tgm-layout-phone")).toBe(false);
  off();
  expect([...document.body.classList].some(c => c.startsWith("tgm-layout-"))).toBe(false);
  size = { w: 1180, h: 820 };
  window.dispatchEvent(new Event("resize"));
  expect(document.body.classList.contains("tgm-layout-tablet")).toBe(false);
});
