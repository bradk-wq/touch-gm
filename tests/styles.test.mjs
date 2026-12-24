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

const section = name => { const i = css.indexOf(`Feature: ${name}`); return i === -1 ? "" : css.slice(i, css.indexOf("/* ---- Feature:", i + 10) === -1 ? undefined : css.indexOf("/* ---- Feature:", i + 10)); };

test("combat/chat rules exist", () => {
  const rules = section("combat-chat");
  expect(rules).toContain("#combat");
  expect(rules).toMatch(/#token-hud .attribute input[^{]*\{[^}]*font-size:\s*16px/);
});

test("dnd5e chat rules cover card buttons, damage tray and target pills", () => {
  const rules = section("dnd5e-chat");
  for (const part of [".card-buttons", "damage-application", ".apply-button", "target-pill"]) expect(rules).toContain(part);
});

test("TAH drag handle has touch-action none", () => {
  expect(section("tah")).toMatch(/\[data-part="dragHudButton"\][^{]*\{[^}]*touch-action:\s*none/);
});

test("damage tray sizing targets the multiplier buttons without forcing widths", () => {
  const rules = section("dnd5e-chat");
  expect(rules).toContain(".multiplier-button");
  expect(rules).not.toMatch(/damage-application[^{]*\bbutton\)?\s*\{[^}]*min-width/);
});

test("scene-tools rules cover tool palettes, file picker and scene navigation", () => {
  const rules = section("scene-tools");
  for (const part of ["#scene-controls", "placeables-palette", "filepicker", "file-picker", "navigation"]) expect(rules).toContain(part);
});

test("a bar taller than the screen wraps into another column", () => {
  expect(css).toMatch(/body\.touch-gm \.tgm-bar \{[^}]*max-height:\s*calc\(100dvh - 16px\)[^}]*flex-wrap:\s*wrap/);
});

test("on compact and phone layouts the bar's buttons shrink to 40 px with 4 px gaps", () => {
  const rule = css.match(/body\.touch-gm:is\(\.tgm-layout-compact, \.tgm-layout-phone\) \.tgm-bar button \{[^}]*\}/)?.[0] ?? "";
  expect(rule).toMatch(/min-width:\s*40px/);
  expect(rule).toMatch(/min-height:\s*40px/);
  expect(css).toMatch(/body\.touch-gm:is\(\.tgm-layout-compact, \.tgm-layout-phone\) :is\(\.tgm-bar, \.tgm-bar \.tgm-bar-panels\) \{[^}]*gap:\s*4px/);
});
