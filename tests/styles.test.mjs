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

test("on short screens (Duo sideways) the bar's buttons shrink to 40 px; iPads upright keep 44 px", () => {
  expect(css).toMatch(/@media \(max-height: 700px\) \{\s*body\.touch-gm \.tgm-bar button \{[^}]*min-width:\s*40px[^}]*min-height:\s*40px/);
  expect(css).not.toMatch(/tgm-layout-compact[^{]*\.tgm-bar button/);
});

test("the sidebar's tab list scrolls by finger when taller than the screen (v14: only the menu takes touches; UI is scaled)", () => {
  const rule = sel => css.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " \\{([^}]*)\\}"))?.[1] ?? "";
  const nav = rule("body.touch-gm.tgm-f-ui-sizing #sidebar-tabs#sidebar-tabs");
  expect(nav).toMatch(/max-height:\s*100%/);                 // of #sidebar, which Foundry already divides by --ui-scale
  expect(nav).toMatch(/box-sizing:\s*border-box/);
  expect(nav).toMatch(/display:\s*flex/);
  expect(nav).not.toMatch(/overflow-y:\s*auto/);             // the nav ignores touches (pointer-events: none): it can't be the scroller
  expect(nav).not.toMatch(/100dvh/);
  const menu = rule("body.touch-gm.tgm-f-ui-sizing #sidebar-tabs#sidebar-tabs > menu");
  expect(menu).toMatch(/overflow-y:\s*auto/);
  expect(menu).toMatch(/min-height:\s*0/);
  expect(menu).toMatch(/touch-action:\s*pan-y/);
  expect(menu).toMatch(/overscroll-behavior:\s*contain/);
  expect(rule("body.touch-gm.tgm-f-ui-sizing #sidebar-tabs#sidebar-tabs > menu > *")).toMatch(/flex-shrink:\s*0/);
});

test("a collapsed bar hides the panel buttons' divider too, not just the buttons", () => {
  expect(css).toMatch(/\.tgm-bar\.is-collapsed \.tgm-bar-panels\s*\{[^}]*display:\s*none/);
});

test("the bar's width includes its padding, so a measured width covers a wrapped column exactly", () => {
  expect(block("body.touch-gm .tgm-bar {")).toMatch(/box-sizing:\s*border-box/);
});

test("the bar lays out left to right even on a right-to-left page, so a wrapped column stays measurable on screen", () => {
  expect(block("body.touch-gm .tgm-bar {")).toMatch(/direction:\s*ltr/);
});
