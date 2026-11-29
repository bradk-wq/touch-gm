# Stage 5 build record: rulings, review fixes, deferred items

## Rulings
- T1 → T3 — Ruling: main.mjs registers tablet-layout last — cost: none 
- Task 1: Ruling: panel button errors are caught and logged locally instead of going through registry.guard("modifier-bar") — a broken panel action must not switch off the whole bar — cost: none.
- Task 3: Ruling: the docked sheet notices a manual close via the close hooks (closeApplicationV2/closeApplication, VERIFY) plus a rendered check on every refresh; the plan only named the rendered check — cost: none.
- Final: Ruling: panel buttons now set aria-pressed (part of the setActive change made for I1's extension-point edit; Minor 9) — cost: none.
- Final: Ruling: declined-to-judge items stand — v14 changeTab/expand behaviour (code works either way), close-hook timing (next tap recovers), dock surviving re-render (expected), dnd5e sheet min-width vs 480 px (device check), box-select may pick another first token, Stage 2 maximize memory on rotate, panel buttons hidden with a collapsed/auto-hidden bar (intended) — cost: small, on the checklist.

## Fixed in the final review
- Final: fixed I1 bar pushed off-screen by panel buttons — the bar re-places itself (docked centre unless the user dragged it) whenever panel buttons are added/removed, and wraps into a second column when taller than the screen — "adding panel buttons re-places the bar so it stays on screen", "a bar taller than the screen wraps into another column" RED→GREEN, suite 332/332
- Final: fixed I2 docked sheet covered a left-side bar — the dock starts right of the bar when the bar sits on the left (ctx.bar.rect) — "with the bar on the left, the sheet docks beside it, not over it", "ctx.bar.rect reports where the bar is" RED→GREEN, suite 332/332
- Final: fixed I3 dropped selections / taps during a swap — swaps are queued and the latest request wins; the new sheet opens before the old one closes; button state reflects intent (panelOn) — "quick B then C selection ends on C", "the new sheet opens before the old one closes", "a second Sheet tap while it's opening closes it" RED→GREEN, suite 332/332

## Deferred minors
- a selected token without an actor gets "select a token first" instead of a no-actor message; no feature tests for several-selected / NoSheet.
- AppV1 sheets: render(true) returns before the element exists, so setPosition can throw (logged) and the sheet floats; pass the position in the render call.
- rotating doesn't re-dock the sheet to full height (windows only shrinks it to fit).
- a collapsed bar still shows the panel group's divider (.tgm-bar.is-collapsed .tgm-bar-panels { display: none }).
- the docked sheet covers the left scene controls / players list (could dock right of #scene-controls).
- the "failing panel action is contained" test doesn't assert the log entry or the async rejection path.
