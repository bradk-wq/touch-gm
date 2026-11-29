import { readFileSync } from "node:fs";

const css = readFileSync("styles/touch-gm.css", "utf8");

test("text fields inside no-select areas stay selectable (typing in the token HUD)", () => {
  expect(css).toMatch(/:is\(#board, #controls, #hud[^)]*\)\s+:is\(input, textarea, \[contenteditable\]\)\s*\{[^}]*user-select:\s*text/);
});

const block = selectorPart => {
  const i = css.indexOf(selectorPart);
  return i === -1 ? "" : css.slice(i, css.indexOf("}", i));
};

test("menu rows don't start iOS text selection during a long-press", () => {
  expect(css).toMatch(/\.tgm-f-ui-touch :is\([^)]*\.directory-item[^)]*\)\s*\{[^}]*user-select:\s*none/);
});

test("ui-sizing rules exist for sidebar tabs, scene controls and context menu items", () => {
  for (const part of ["#sidebar-tabs", "#scene-controls", "#context-menu"]) {
    expect(css).toContain(part);
  }
  expect(block(".tgm-f-ui-sizing")).toMatch(/min-height:\s*44px/);
});

test("dnd5e rules cover item controls and context-menu buttons", () => {
  const rules = css.slice(css.indexOf("Feature: dnd5e-sheets"));
  expect(rules).toContain(".tgm-f-dnd5e-sheets .dnd5e2.sheet");
  expect(rules).toContain(".item-control");
  expect(rules).toContain("[data-context-menu]");
});
