import { readFileSync } from "node:fs";

const css = readFileSync("styles/touch-gm.css", "utf8");

test("text fields inside no-select areas stay selectable (typing in the token HUD)", () => {
  expect(css).toMatch(/:is\(#board, #controls, #hud[^)]*\)\s+:is\(input, textarea, \[contenteditable\]\)\s*\{[^}]*user-select:\s*text/);
});
