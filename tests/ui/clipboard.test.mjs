// @vitest-environment jsdom
import { copyWithFallback } from "../../scripts/ui/clipboard.mjs";

test("uses the primary copier when it works", async () => {
  const primary = vi.fn(async () => {});
  await expect(copyWithFallback("hi", { primary })).resolves.toBe(true);
  expect(primary).toHaveBeenCalledWith("hi");
});

test("falls back to a selected textarea + execCommand when the clipboard API is blocked (plain HTTP)", async () => {
  document.execCommand = vi.fn(() => true);
  await expect(copyWithFallback("hi", { primary: async () => { throw new Error("NotAllowedError"); } })).resolves.toBe(true);
  expect(document.execCommand).toHaveBeenCalledWith("copy");
  expect(document.querySelector("textarea")).toBe(null);
});

test("reports failure when nothing can copy", async () => {
  document.execCommand = vi.fn(() => false);
  await expect(copyWithFallback("hi", { primary: async () => { throw new Error("no"); } })).resolves.toBe(false);
});
