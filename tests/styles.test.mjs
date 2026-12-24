// @vitest-environment jsdom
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

// Markup shapes from Foundry 14.371 (its served foundry2.css selectors and foundry.mjs DEFAULT_OPTIONS, read
// 2026-12-24): the file picker is <form id="file-picker" class="application"> (".file-picker" is only the small
// button that opens one); placeable palettes are <form class="application placeable-palette faded-ui"> drawn at
// position.scale 0.8.
const rulesOf = name => {
  const text = section(name);
  const rules = text.slice(text.indexOf("*/") + 2) // section() starts inside the "---- Feature: …" heading comment
    .replace(/\/\*[\s\S]*?\*\//g, "");
  return [...rules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .map(([, selector, body]) => ({ selector: selector.trim(), body }))
    .filter(r => !r.selector.startsWith("@"));
};
function v14(html) {
  document.body.className = "touch-gm tgm-f-scene-tools tgm-f-token-hud tgm-f-windows tgm-f-ui-sizing tgm-f-combat-chat";
  document.body.innerHTML = html;
}
const matching = (name, el) => rulesOf(name).filter(r => {
  try { return el.matches(r.selector); } catch (err) { throw new Error(`bad selector ${JSON.stringify(r.selector)}: ${err.message}`, { cause: err }); }
});

test("scene-tools sizes the v14 file picker's rows, buttons and fields", () => {
  v14(`<form id="file-picker" class="application"><section class="window-content standard-form">
    <ul class="directory"><li class="dir" id="d">maps</li><li class="file" id="f">a.webp</li></ul>
    <button type="button" id="b">Select</button><input type="text" id="i"></section></form>`);
  for (const id of ["d", "f", "b"]) expect([id, matching("scene-tools", document.getElementById(id)).some(r => /min-height:\s*44px/.test(r.body))]).toEqual([id, true]);
  const field = matching("scene-tools", document.getElementById("i"));
  expect(field.some(r => /font-size:\s*16px/.test(r.body))).toBe(true);
  expect(field.some(r => /min-height:\s*44px/.test(r.body))).toBe(true); // level with the buttons beside it
});

test("scene-tools only sets a height on file-picker rows, so the images and thumbnails views keep Foundry's layout", () => {
  v14(`<form id="file-picker" class="application"><ul class="directory images"><li class="file" id="f"><img><span class="filename">a</span></li></ul></form>`);
  const rules = matching("scene-tools", document.getElementById("f"));
  expect(rules.length).toBeGreaterThan(0);
  expect(rules.filter(r => /(^|;|\s)(display|align-items|flex)/.test(r.body))).toEqual([]);
});

test("scene-tools leaves the small button that opens a file picker alone", () => {
  v14(`<div class="application"><button type="button" class="file-picker" id="opener"></button></div>`);
  expect(matching("scene-tools", document.getElementById("opener"))).toEqual([]);
});

test("scene-tools sizes v14 placeable palettes, allowing for Foundry drawing them at 80%", () => {
  v14(`<form id="ambient-light-palette" class="application placeable-palette faded-ui">
    <section class="window-content standard-form"><details><summary id="s">Light</summary></details>
    <footer class="form-footer"><button type="submit" id="b">Place</button></footer></section></form>`);
  for (const id of ["s", "b"]) {
    const rules = matching("scene-tools", document.getElementById(id));
    expect([id, rules.some(r => /min-height:\s*calc\(44px \/ 0\.8\)/.test(r.body))]).toEqual([id, true]);
  }
});

test("scene-tools doesn't stretch other palette parts that carry an action (swatches, checkboxes)", () => {
  v14(`<form class="application placeable-palette"><div class="swatch" data-action="pick" id="w"></div>
    <input type="checkbox" data-action="toggle" id="c"></form>`);
  for (const id of ["w", "c"]) expect([id, matching("scene-tools", document.getElementById(id))]).toEqual([id, []]);
});

test("scene-tools sizes v14 scene controls and scene navigation", () => {
  v14(`<nav id="scene-controls"><menu id="scene-controls-tools"><li><button type="button" id="t" data-tool="select"></button></li></menu></nav>
    <nav id="scene-navigation"><menu class="scene-navigation-menu"><li class="scene" id="n">Map</li></menu></nav>`);
  expect(matching("scene-tools", document.getElementById("t")).length).toBeGreaterThan(0);
  expect(matching("scene-tools", document.getElementById("n")).length).toBeGreaterThan(0);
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

// The names below are all in Foundry 14.371's foundry2.css (#token-hud .col.left, .placeable-hud .control-icon,
// .status-effects .effect-control, .application .window-header button.header-control, #hotbar #action-bar .slot,
// #context-menu li.context-item, .combat-sidebar .combat-tracker .combatant, .chat-sidebar #chat-controls, …).
test.each([
  ["token-hud", `<div id="token-hud" class="placeable-hud"><div class="col left"><button class="control-icon" id="x"></button></div></div>`],
  ["token-hud", `<div id="token-hud"><div class="status-effects"><img class="effect-control" id="x"></div></div>`],
  ["windows", `<div class="application"><header class="window-header"><button type="button" class="header-control icon" id="x"></button></header></div>`],
  ["windows", `<div class="app window-app"><header class="window-header"><a class="header-button" id="x"></a></header></div>`],
  ["windows", `<div class="application"><div class="window-resize-handle" id="x"></div></div>`],
  ["ui-sizing", `<nav id="sidebar-tabs"><menu><li><button type="button" id="x"></button></li></menu></nav>`],
  ["ui-sizing", `<div id="hotbar"><ol id="action-bar"><li class="slot" id="x"></li></ol></div>`],
  ["ui-sizing", `<div id="context-menu"><ol class="context-items"><li class="context-item" id="x"></li></ol></div>`],
  ["ui-sizing", `<aside id="players"><ol id="players-active"><li class="player" id="x"></li></ol></aside>`],
  ["combat-chat", `<section id="combat" class="tab sidebar-tab combat-sidebar"><ol class="combat-tracker"><li class="combatant" id="x"></li></ol></section>`],
  ["combat-chat", `<section id="combat"><li class="combatant"><div class="token-initiative"><input id="x"></div></li></section>`],
  ["combat-chat", `<div class="chat-sidebar"><div id="chat-controls"><div class="control-buttons"><button type="button" id="x"></button></div></div></div>`],
  ["combat-chat", `<li class="chat-message"><header class="message-header"><span class="message-metadata"><a id="x"></a></span></header></li>`]
])("%s rules reach v14 markup %#", (name, html) => {
  v14(html);
  expect(matching(name, document.getElementById("x")).length).toBeGreaterThan(0);
});
