import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ["tests/setup/pointer-event.mjs"],
    include: ["tests/**/*.test.mjs"]
  }
});
