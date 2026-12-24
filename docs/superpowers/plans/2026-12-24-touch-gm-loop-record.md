# Ralph loop record (from 2026-12-24): rulings, fixes, deferred items

Backlog: `docs/superpowers/backlog.md`. One item per iteration; releases batched for the end of the loop.

## B2 — status says whether Touch GM is active, and where the bar is (0.8.3)
- Prompted by the user's in-world screenshot showing no Touch GM bar: from here we can't tell "inactive" from
  "bar auto-hidden by a hardware keyboard" (a keyboard screenshot shortcut would hide it).
- `ctx.activation = {active, mode, maxTouchPoints, primaryCoarse, platform}` (bootstrap); `ctx.bar.visibility()` →
  "shown" | "keyboard". The window shows a localized line at the top; the report (English, for support) adds
  `Touch GM: …` and `On-screen bar: …`.
- Tests first (5 RED → GREEN). No separate reviewer: report-only change, no behaviour change.

## B3 — release sticky keys when a hardware keyboard hides the bar (0.8.4)
- `onKey` now acts only on the shown → hidden transition and calls `ctx.input.modifiers.clear()` (which also
  removes our codes from `game.keyboard.downKeys` and un-highlights the buttons). Typing in a text field doesn't
  hide the bar, so locked keys survive it. Tests: "when a hardware keyboard hides the bar, a locked Shift is
  released…" RED → GREEN; "typing in a text field keeps a locked key". No separate reviewer (3-line change).
