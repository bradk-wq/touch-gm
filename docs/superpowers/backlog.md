# Touch GM backlog (Ralph loop, started 2026-12-24)

One item per iteration, highest value first. Each: test-first, `npm test` + `npm run lint`, a fresh reviewer for
non-trivial changes, record in `plans/2026-12-24-touch-gm-loop-record.md`, patch bump + CHANGELOG, merge, push.
Releases are batched for the end of the loop (publishing needs the user's approval on their Mac).
Status: `[ ]` open · `[x]` done (version) · `[device]` needs the user's iPad/Duo · `[source]` needs Foundry's source.

## Open — doable here
- [x] B11 (0.8.5) **Sidebar tabs still don't scroll on the Duo** (user report, Foundry 14.371, 867×585, Safari 27.3):
      0.8.2 made the pointer-events:none nav the scroller and capped it at 100dvh, ignoring --ui-scale.
- [x] B1 (0.8.6) **API audit against the official v14 API docs** (foundryvtt.com/api/v14, reachable): check every Foundry
      API the adapter uses (classes, methods, hooks, settings, properties); fix mismatches test-first; settle the
      VERIFY markers the docs can answer, recording the evidence. Highest risk reduction.
- [x] B2 (0.8.3) **Status report says whether Touch GM is active and why**: mode setting, touch points, coarse pointer,
      platform, the bar's state (shown / auto-hidden by a hardware keyboard / never). User's last screenshot showed
      no bar, and we can't tell why from here. (Stage 6 deferred.)
- [x] B3 (0.8.4) **A locked Shift/Ctrl/Alt stays active while the bar is auto-hidden** by a hardware keyboard: release
      sticky modifiers when the bar hides. (Stage 3 deferred.)
- [x] B4 (0.8.7) **Pinch past Foundry's zoom limit slides the map**; a pending one-finger pan frame can jump the next pinch.
      Fix in the view math with tests. (Stage 0-1 M3, M4.)
- [x] B5 (0.8.8) **Drag-and-drop helper follows any finger**: track the touch identifier; clamp the hold so a short
      long-press setting can't make the helper unreachable. (Stage 2 M6, M9.) Matters more now it's on for iPhones.
- [x] B6 (0.8.9) **A feature that fails part-way through enable can leave its elements behind** (cleanup assigned at the
      end of enable). Make cleanup incremental. (Stage 0-1 M9.)
- [x] B7 (0.8.13) **Collapsed bar still shows the panel buttons' divider**. (Stage 5 deferred.)
- [x] B8 (0.8.11) **Sheet button with a token that has no actor** says "select a token first"; give a clear message; add
      the missing tests for several-selected / no sheet. (Stage 5 deferred.)
- [x] B9 (0.8.10) **Bar tooltips describe d20 rolls only** (on damage rolls Alt = critical, Ctrl = normal). Copy fix.
      (Stage 3 deferred.)
- [x] B10 (0.8.12) **longPressMs/barSide changes need a reload but the settings don't say so**. (Stage 0-1 M2.)
- [x] B12 (0.8.14) **A docked-sheet swap still in progress when tablet-layout turns off can dock a sheet afterwards**
      (apply() awaits openDocked; the reset step has already run). Found in the B6 review; existed before.
- [x] B13 (0.8.14) **Turning the windows feature off leaves maximized windows at full size** (only the class is removed;
      the saved position isn't restored). Found in the B6 review; existed before.
- [x] B18 (0.8.16) **No way to pause or resume on a device with no keyboard** (user, 2026-12-25: couldn't find
      unpause on the Duo). GM-only pause button on the bar.
- [x] B19 (0.8.17) **Diagnostics: Safari reloads Foundry when zooming in a lot on the Duo** (user, 2026-12-25: "Reloads
      with an error", iPhone Duo, after zooming in a lot; no trackpad to compare). Cause not known yet: Touch GM
      can't see a WebKit process crash, so it now records the last readings and reports them on the next load.
- [x] B21 (0.8.18) **Dragging actors onto the map didn't work on the Duo with the helper on** (user, 2026-12-25: turned
      the helper off and dragging worked). The helper now defaults off on iPhone too.
- [x] B22 (0.8.19) **Safe mode loses the performance preset for good**: Off reverts it (undoPresetWhenInactive) but
      presetOffered stayed true, so turning Touch GM back on never re-applied it. Found while looking at the Duo
      crash (the user was asked to try Off). Safe mode now clears presetOffered; a user Revert still sticks.
- [ ] B20 [device] **Find and fix the zoom crash on the Duo** from the crash-trail readings (and a run with Touch GM
      Off, to tell whether Touch GM is involved at all).
- [x] B15 (0.8.15) **File-picker touch sizing matched nothing on v14**: the window is `#file-picker` (no class);
      `.file-picker` is only the opener button (Foundry 14.371 foundry2.css / FilePicker DEFAULT_OPTIONS).
- [x] B16 (0.8.15) **Placeable-palette sizing matched nothing on v14**: v14's palettes are
      `.application.placeable-palette` (scale 0.8), not `#placeables-palette`.
- [x] B17 (0.8.15) **A maximized-then-minimized window reopens full size after turn-off**: v14's un-minimize
      re-applies the size recorded at minimize (ApplicationV2#maximize, 14.371).
- [x] B14 (0.8.13) **A wrapped bar isn't widened in iPhone Safari**: the wrapped collapse button sat over
      Foundry's Chat tab (user's Duo screenshot, 2026-12-24). Measure the buttons and size the bar to them.

## Blocked
- [device] How the CSS looks (names were checked against Foundry 14.371 on 2026-12-24); dnd5e sheet
  min-width vs narrow docks; wrapped bar rect in WebKit (0.8.13 measures it; confirm on the Duo); bar vs v14 sidebar tabs overlap (Stage 0-1 M6, Stage 6);
  docked sheet covering the left scene controls; iPhone native drag-and-drop on iOS 27; fold re-dock with a real bar.
- [source] Foundry internals the public API docs don't describe (e.g. when the small-window warning fires);
  whether a closed AppV2 accepts setPosition (14.371's #applyPosition writes to #element.style unguarded, so
  probably not): a window closed while maximized and not reopened before turn-off reopens full size. Also the
  properties of `#file-picker ul.images li` and the palettes' own markup (templates aren't served over HTTP).
- [user] module.json authors / LICENSE copyright placeholders (needs the user's choice of name; publish-later item).

## Deferred (low value; doable without the device)
- Turning only the windows feature off with a docked sheet maximized puts it back at the old dock rect, which
  can sit under a bar that moved meanwhile, until the next resize or bar move (B13 review). Rare: needs the
  windows setting turned off alone while a docked sheet is maximized; fixing it needs tablet-layout to watch
  another feature's state.
