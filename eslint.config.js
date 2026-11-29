import js from "@eslint/js";
import globals from "globals";

const FOUNDRY_GLOBALS = ["game", "canvas", "ui", "foundry", "CONFIG", "CONST", "Hooks", "libWrapper"];
// Design rule 1: only these files may touch Foundry globals.
const FOUNDRY_ALLOWED = ["scripts/main.mjs", "scripts/core/foundry-adapter.mjs", "scripts/ui/status-app.mjs"];

export default [
  { ignores: ["node_modules/**", ".superpowers/**"] },
  js.configs.recommended,
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.browser } }
  },
  {
    files: ["scripts/**/*.mjs"],
    ignores: FOUNDRY_ALLOWED,
    rules: {
      "no-restricted-globals": ["error", ...FOUNDRY_GLOBALS.map(name => ({
        name, message: "Use ctx.adapter — only main, foundry-adapter and status-app may use Foundry globals."
      }))]
    }
  },
  {
    files: FOUNDRY_ALLOWED,
    languageOptions: { globals: Object.fromEntries(FOUNDRY_GLOBALS.map(n => [n, "readonly"])) }
  },
  {
    files: ["tests/**/*.mjs", "tools/**/*.mjs", "*.config.js"],
    languageOptions: { globals: { ...globals.node, ...globals.vitest } }
  }
];
