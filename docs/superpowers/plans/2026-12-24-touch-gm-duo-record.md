# iPhone Duo (v0.8.0) build record: rulings, review fixes, deferred items

Plan: `/root/.claude/plans/can-we-build-a-quirky-gem.md` (iPhone Duo section, approved 2026-12-24).
Device facts (Safari 27.1 widths: 382 closed, 669/951 open, 385 split) come from web sources after the model's
training data — medium confidence; the user tests on their own Duo.

## Rulings
- Layout classes (`body.tgm-layout-phone|compact|tablet`, `scripts/core/layout.mjs`) are kept as hooks and shown in
  the status report, but no longer size anything: the review showed width-based rules caught iPads held upright.
- Sheet docking is decided by the map left visible (a 420–480 px side panel whenever ≥ 240 px of map remains,
  else full width beside the bar), not by a width breakpoint. Cost if wrong: on some odd width the sheet may be
  full-width when a side panel would fit, or the reverse.
- Bar buttons shrink to 40 px only on short screens (`@media (max-height: 700px)`); every iPad upright keeps 44 px.
- In full-width mode the sheet and the chat/combat sidebar take turns (Chat/Combat close the docked sheet; Sheet
  tucks the sidebar away). Closing (not minimizing) was chosen for simplicity. Cost: the sheet re-renders when it
  comes back (scroll position/tab may reset).
- On iPhones the drag-and-drop helper defaults on (iPhone native web drag-and-drop is uncertain on iOS 27); when on,
  native drag is disabled for draggable items, so the two never compete. Detection uses `navigator.platform ===
  "iPhone"`; "Request Desktop Website" reports "MacIntel" and safely gets the iPad default.
- A player's Sheet button falls back to `game.user.character` when nothing is selected.

## Fixed in the final review
- iPads upright (744/820/834 px) were treated as compact (40 px buttons, full-width sheet) — map-aware docking and a
  height-based button rule — tests "an iPad upright (%i px) keeps a 420 px side panel…", "on short screens… iPads
  upright keep 44 px" RED→GREEN.
- The bar didn't return to its edge after a fold cycle (mid-screen bar, squeezed sheet) — resize re-docks a docked
  bar — test "folding and unfolding the Duo puts a docked bar back on its edge" RED→GREEN.
- A full-width sheet hid the sidebar (chat/roll results, combat) — take-turns behaviour — tests "in full-width mode,
  Chat hides the docked sheet and Sheet tucks the sidebar away", "with a side panel there's room for both…"
  RED→GREEN.
- (re-graded: introduced by this change) Re-dock fought a maximized/minimized sheet — skipped for those — test
  "a maximized or minimized sheet isn't re-docked on resize" RED→GREEN.
- (re-graded: introduced by this change) A fold during a sheet swap was ignored — re-dock no longer waits for the
  swap — test "a fold during a sheet swap still re-docks the sheet on screen" (holds the swap open) RED→GREEN.
- Copy: the iPhone drag-and-drop rationale was softened; the "select a token" notice no longer tells the GM to ask
  the GM; checklist gained "bar returns to its edge", "iPad upright unchanged", "sheet/sidebar take turns", and
  "hold 1 s then drag → exactly one token".

## Deferred minors
- dnd5e sheet CSS `min-width` vs narrow dock widths (310–589 px) — AppV2 may widen and shift the sheet over the bar;
  needs the dnd5e source or the device.
- A wrapped two-column bar on very short screens may report a one-column rect in WebKit; needs the device.
- An assigned character the player doesn't own: the render error is logged and the button stays lit (VERIFY).
- The fold re-dock tests use a stubbed bar size; a real-layout check is on the device checklist.

## 0.8.1 — Foundry's small-window warning (user report, screenshot from the Duo, 669×749)
- Report: Foundry's "requires a usable window dimensions of 1024px by 768px" notice pops up constantly on the Duo
  (seen on the setup screen). Working assumption, unverified without the v14 source: Foundry re-checks on every
  window resize, and iPhone Safari resizes constantly (toolbar, folding, rotating).
- Ruling: new feature `small-screen` (on by default, switchable) drops that notice while Touch GM runs, logging it
  once. It can't help on the setup/login screens (modules don't load there); in a world it may still show once
  before Touch GM starts at `ready`. Cost if wrong: a GM on a small screen doesn't get Foundry's size warning in a
  world — acceptable, the README explains the screen sizes.
- The notice is recognised from Foundry's own translation strings (`ERROR.*` keys about resolution/dimensions, or
  with `{width}`/`{height}`; templates with under 20 literal characters skipped), as formatted text or as its key
  (Notifications may take a key plus `format`). Renamed strings → nothing hidden (fails safe).
- `adapter.filterNotifications` wraps `Notifications#notify` once (class prototype, else the live instance), so
  the filter runs exactly once per notice; a throwing filter never hides a notice; undo restores the original.
  VERIFY v14: the class path and that info/warn/error go through `notify`.
- Tests written first (RED → GREEN): 6 feature tests, 4 adapter tests. No separate reviewer for this small change.

## 0.8.2 — sidebar tabs didn't scroll (user report, screenshot: tabs column runs off the bottom)
- Cause: Foundry's tab column isn't a scroll container; with labelled tabs, module tabs and 44 px targets it's
  taller than the screen. Nothing in Touch GM blocked the swipe (pointer hub / drag-drop only cancel their own gestures).
- Fix (ui-sizing CSS): `#sidebar-tabs#sidebar-tabs` gets `max-height: calc(100dvh - 24px)`, `overflow-y: auto`,
  `touch-action: pan-y`, hidden scrollbar; its menu doesn't shrink. Doubled id to outrank Foundry rules like
  `#sidebar #sidebar-tabs`. VERIFY on the v14 DOM (if the inner menu is the clipped box instead, this won't help).
- Checked: style test RED→GREEN; Chromium on an assumed DOM (951×600, 14 tabs, a competing overflow:hidden): the
  column scrolls 230 px and the last tab ends on screen. No separate reviewer (CSS only).
