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

## B11 — sidebar tabs still didn't scroll on the Duo (0.8.5; user report)
- Device (Foundry's support details): iPhone Duo open, sideways, viewport 867×585, Safari 27.3, Foundry 14.371,
  dnd5e 6.1.1. Server serves Touch GM 0.8.2 with the 0.8.2 rule (checked from the user's Mac).
- Evidence: the user's server serves Foundry's foundry2.css publicly. v14: `#ui-right { pointer-events: none;
  transform: scale(var(--ui-scale)); height: calc(100% / var(--ui-scale)); z-index: var(--z-index-app) /*30*/ }`,
  `#sidebar { height: 100%; display: flex; align-items: start }`, `#sidebar-tabs { flex: none; padding: 16px 16px
  16px 0 }`, `#sidebar-tabs > menu { gap: 8px; pointer-events: all }`.
- Cause (two): 0.8.2 made the nav (pointer-events: none) the scroller — iOS WebKit may not scroll it (Chromium
  does); and capped it at `100dvh - 24px` in pre-scale px, so with --ui-scale > 1 the bottom stays off screen.
- Fix: the menu is the scroller (`overflow-y: auto; min-height: 0; touch-action: pan-y`), the nav is a flex column
  with `max-height: 100%` of #sidebar (Foundry already divides by --ui-scale), children don't shrink.
- Checked in Chromium with v14's real rules at 867×585 and dispatched touch swipes: 0.8.2 fails at scale 1.25
  (last tab at 661 px > 585); the new rule reaches the last tab at scale 1 and 1.25. WebKit not available here.
- Also from foundry2.css: --z-index-app 30, --z-index-ui 60, --z-index-window 100; the bar (fixed, body child,
  z 99) is above #ui-right, so a missing bar isn't Foundry covering it — asked the user for the status window.

## B1 — API audit against the v14 docs (0.8.6)
- A fresh agent checked every adapter call, hook name and VERIFY marker against https://foundryvtt.com/api/v14/
  (docs footer: 14.371) plus the release notes; findings with URLs in the loop transcript.
- DIFFERS, fixed test-first: `i18n.format` → `localize(key, data)` (release 14.353; checked in the user's served
  foundry.mjs: `format` survives only as an alias of `localize`, so this wasn't breaking 14.371); `scene.background`
  → Level backgrounds (`canvas.level`, `scene.initialLevel`, every `scene.levels` background/foreground for videos);
  doors → `DoorControl#center` + `isVisible`.
- Also found: `foundry.applications.instances` holds every rendered AppV2 (sidebar, scene controls, HUDs) → new
  `adapter.isWindow` (hasFrame, options.window.positioned); openApps filters, windows' render handler skips.
- Registry: a throwing failure notice could abort enableAll and leave every later feature off; now logged instead.
- Settled VERIFY markers: Notifications path/notify, shape handles, Levels, open windows, render/close hooks.
  Still open: token HUD `.col.left` (markup undocumented), CSS selectors (device), iOS 27 drag-and-drop.
- Tests: 6 RED → GREEN. No separate reviewer: each fix is small and follows a documented API; the audit itself
  was the independent read.

## Release workflow race (seen publishing v0.8.6)
- Publishing from the user's Mac creates the release and pushes its tag, so `release: published` and
  `push: tags` both fire; both ran `gh release upload --clobber` at once and the tag-push run failed with
  HTTP 422 "ReleaseAsset.name already exists". The release itself was complete (assets, manifest 0.8.6, zip checked).
- Fix: `concurrency: group: release-<tag>, cancel-in-progress: false` so the runs queue. Test
  tests/tools/release-workflow.test.mjs (RED without the change, GREEN with it).

## B4 — pinch at the zoom limit; pan frames leaking between gestures (0.8.7)
- Evidence: Foundry 14.371's served foundry.mjs (read on the user's Mac, copy deleted, not committed):
  `Canvas#pan` → `_constrainView` fills missing values from the stage, clamps scale to
  `canvas.dimensions.scale.min/max` (no rounding), clamps the pivot to ±0.4×window/scale, sets stage
  pivot/scale synchronously, then `canvasPan`.
- Fix: `adapter.zoomLimits()` (dimensions.scale) → `clampScale` before computing x/y, so the touched point
  stays under the fingers at either limit with one pan; fallback when the limits are unknown: read the scale
  back and re-aim (exact relative check). At a limit the pinch re-bases (startView/startDist) so pinching back
  responds at once (no dead zone).
- Frames: each pending frame carries its gesture and is dropped if that gesture is gone (teardown, disable);
  drag-start/two-start flush the previous gesture's frame first (no jump when a pan becomes a pinch);
  drag-end applies the lift point (not when cancelled) and flushes (a pan's last frame was being dropped).
- Review (fresh opus): Important — my first version used a fixed 0.01 tolerance on the belief that Foundry
  rounds to two decimals; 14.371 doesn't, and at a big map's zoom-out limit the clamp is smaller than 0.01
  (≈22 px slide). Fixed test-first as above. Minor fixed: orphaned frame after canvasTearDown (regression) and
  disable(); flush moved to the top of drag-start; double pan at the limit; test that the lift point is used.
- Tests: view-math (clamp, relative check, clampScale), canvas-touch (live Foundry-like view: max and min
  limits with and without known limits, no dead zone, pending-frame jolt, lift point, teardown, disable, one pan
  per frame), adapter zoomLimits. 418 pass.
- Device evidence (user's Duo screenshot, 2026-12-24): Touch GM's bar shows beside v14's sidebar tabs without
  covering them or the collapse toggle; whether the tab list scrolls is still to be confirmed.

## B5 — drag helper: finger identity and the hold (0.8.8)
- The helper read changedTouches[0], so any finger steered or dropped a drag. Now the starting touch's
  identifier is kept; moves and ends that don't carry it are ignored (an end with no touch list counts as ours).
- The hold was a fixed 350 ms; with longPressMs 300 the press ring finished first and moving then cancelled the
  drag. Now holdMs = clamp(longPressMs − 50, 150, 350), read at touchstart (50 ms lead removes the tie with
  ui-touch's ring timer, which starts on pointerdown).
- Review (fresh opus): Important — a regression: with identity tracking, a drag whose touchend was lost (its
  element re-rendered away mid-drag) stayed stuck until reload, because the next finger has a new identifier.
  Fixed: a touchstart whose `touches` no longer holds our finger ends the old drag (no drop) and starts afresh.
  Minor fixed: second-finger touchmoves are preventDefault'ed mid-drag again (iOS would scroll/zoom and send
  touchcancel); endsOurs for empty lists; 50 ms lead; tests now send iOS-shaped `touches` lists (both fingers),
  a single touchcancel for all fingers, a lift with no touch list, and the lost-lift recovery.
- Considered, not done: also listening on the touch's own target (a removed element still gets its events);
  the touchstart recovery covers the stuck state without per-drag listeners.

## B6 — incremental cleanup on a failed enable (0.8.9)
- Before: each of eight features (modifier-bar, tablet-layout, canvas-touch, pencil, windows, ui-touch,
  ui-modifiers, drag-drop) assigned its cleanup list at the end of enable(); a throw part-way through (e.g.
  `adapter.toolNames` or a hook registration on an unexpected Foundry) left a dead bar, panel buttons, a hub
  touch handler or hooks behind, although the registry marked the feature failed and called disable().
- Now: `scripts/core/cleanup.mjs` createCleanup() — add(step) right after each thing is set up, run(onError)
  undoes newest first, once, past failing steps; one instance per feature, reused across enable/disable.
  Registration order was chosen so the old teardown order still holds where it mattered (canvas-touch: a left
  drag finishes while the hub handler is still there; pencil: strokes released before the handler goes; ui-touch:
  listeners off, press cancelled, right-click released; drag-drop: listeners off before the drag is finished).
- Review (fresh opus): no Critical/Important. Minor fixed: tests strengthened (real sticky modifiers; hub
  watchers, subscriptions and hooks tracked; a locked key ends "off"; tablet-layout's hooks; all eight features
  on/off twice with window/document listener balance; teardown in afterEach) and each checked by deleting the
  undo line it guards (each deletion fails two tests). Also: undo errors now go to the Touch GM log
  (disable(ctx) → cleanup.run(onError)); the bar disarms a waiting ping when it goes.
- Left as backlog (existed before): B12 tablet-layout swap in flight at disable; B13 windows feature doesn't
  restore maximized windows' positions on disable.

## B9 — roll-key tooltips for damage rolls (0.8.10)
- Evidence: dnd5e release-6.1.1 on raw.githubusercontent.com — module/settings.mjs registers
  skipDialogNormal (Shift), skipDialogAdvantage (Alt), skipDialogDisadvantage (Ctrl/Meta);
  module/dice/damage-roll.mjs maps them to `default` (no dialog), `critical` and `normal`.
- Changed Bar.alt / Bar.ctrl, README, package listing; added a checklist line. Test: tests/roll-keys-copy.test.mjs.
  No separate reviewer (wording only, checked against the source).

## B8 — sheet button with an actorless token (0.8.11)
- New `adapter.controlledTokenCount()` (canvas.tokens.controlled.length). Sheet button: a selected actor first;
  the player's own character only when nothing is selected; a selection with no actor → new Panels.NoActor.
- Added the missing tests: no actor (and not the player's own character), actor with no sheet → NoSheet,
  several selected → the first with an actor (adapter's controlledActor already skips actorless tokens).
  No separate reviewer: a two-line decision change with direct tests.

## B10 — settings that needed a silent reload (0.8.12)
- `LIVE_SETTINGS = [fingerDrag, longPressMs, barSide]` in settings.mjs get an onChange that emits through
  onSettingChange / ctx.settings.onChange; every other visible setting has requiresReload (test: the visible
  settings without requiresReload are exactly LIVE_SETTINGS, and only those have onChange).
- longPressMs: the gesture recognizer takes a getter, read at each press (ui-touch and drag-drop already read it
  per press). barSide: the setting's onChange forgets barPosition (works with the bar off too); the bar's own
  listener re-docks at once. New `ctx.bar.onMove(fn)` (fired from replace() and grip-up): tablet-layout re-docks
  the sheet, windows re-fits maximized windows.
- Review (fresh opus): Important — a live side change put the bar on top of a docked sheet / maximized window;
  fixed with onMove (tests for both, each checked by removing its subscription). Minor fixed: the structural test
  couldn't fail (now an explicit list); the "stops listening" check proved nothing (settings listeners now tracked
  in the on/off-twice test); dragged position forgotten even with the bar off; a stored barPosition that isn't
  {x, y} numbers is ignored.

## B14 + B7 — wrapped bar spills over the sidebar tabs (0.8.13)
- Evidence: the user's iPhone Duo screenshot (Safari, iOS 18.7 UA, viewport 867×585) showed the bar wrapped, the
  collapse button outside the bar over Foundry's Chat tab. Chromium (867×585, real CSS) sizes the wrapped bar
  correctly, so this is WebKit's column-wrap flex sizing; the reviewer also found that in any browser a fixed box
  placed with `left` can't grow past the screen's right edge, so a bar docked at the right edge can clip too.
- Fix: `fitWidth()` clears the inline width, measures the children's real right edge (+ padding/border), and sets
  an explicit width only if that's wider than the box (a no-op where the browser already sizes it). It runs before
  every placement: start, replace() (panel buttons, resize, side change), collapse, and re-showing the bar after a
  keyboard hide. CSS: `box-sizing: border-box` (so the measured width includes padding — side effect: max-height
  now includes padding, so the bar wraps ~12 px sooner and really keeps 8 px from the edges) and `direction: ltr`
  (a wrapped column always goes right, where it's measured, even on RTL pages).
- Chosen over: a vertical-lr writing-mode wrap (fragile, odd text), making the bar scroll (hides buttons), or
  shrinking buttons (below the 44 px touch target). Measuring works whatever the browser does.
- B7: `.is-collapsed .tgm-bar-panels { display: none }` hides the panel box (its divider border) not just buttons.
- Review (fresh opus, Chromium harness incl. a faked Safari): no Critical/Important. Minor fixed: comment corrected
  (Chromium edge case), tests added for re-show (checked by removing the line), un-wrap, added panel button;
  `direction: ltr`. Noted: the WebKit behaviour itself is still to be confirmed on the Duo.

## B12 + B13 — turn-off left windows/sheets in a Touch GM state (0.8.14)
- B13: `saved` is a WeakMap (closed windows can be freed), so turn-off walks adapter.openApps() and puts each
  saved window back, fitted to the screen as it is now (`{...before, ...fitPosition(before, viewport)}`), each in
  its own try (one failure logged, the rest still restored). A maximize waiting on restoreApp() checks a per-enable
  `live` flag and does nothing after turn-off.
- A window closed while maximized reopens with a fresh frame and Foundry's kept full-size position: onRender sees
  `saved.has(app)` without the class and marks it maximized again (class, icon, maximizedRect), so its button
  and turn-off both restore it. Chosen over restoring at close time, which depends on whether a closed AppV2
  accepts setPosition (unknown without Foundry source).
- B12: tablet-layout gets a per-enable `live` flag; openDocked returns false after turn-off (the sheet stays open
  where Foundry put it, same as a docked sheet at turn-off), and apply() stops if turn-off lands just after it
  docked (else `docked.app` threw). Two other `live` checks were redundant (turn-off clears `wanted`) and removed.
- Review (fresh opus): no Important. Fixed: the post-openDocked crash (test times turn-off from setAppPosition via
  queueMicrotask), the log assertion that always passed, the reopened-maximized window. Deferred to Blocked:
  setPosition on a minimized maximized window at turn-off ([source]); only-windows-off with a moved bar ([minor]).

## B15–B17 — VERIFY selectors checked against Foundry 14.371 (0.8.15)
- Source: the user's server's served /css/foundry2.css and /scripts/foundry.mjs, downloaded to /tmp on the Mac,
  grepped, deleted. Templates (.hbs) return 404 over HTTP, so evidence is CSS selectors and DEFAULT_OPTIONS.
- Confirmed names: #token-hud .col.left/.right, .placeable-hud .control-icon, .status-effects .effect-control,
  .attribute input; .application .window-header button.header-control, .window-app .header-button,
  .window-resize-handle; #sidebar-tabs, #scene-controls (> menu, buttons), #chat-controls (.chat-sidebar),
  #roll-privacy (in foundry.mjs), #hotbar #action-bar .slot, #context-menu li.context-item, #players(-active)
  .player, .directory-item; combat tab id "combat" (static tabName), .combatant, .token-initiative input;
  .chat-message .message-header .message-metadata; #scene-navigation .scene-navigation-menu .scene.
- Wrong: the file picker (`id: "file-picker"`, tag form, no classes; `.file-picker` = opener button) → rules now
  use `#file-picker`, height only on `ul.directory > li` (the images/thumbs views share the list; their layout
  rules weren't readable). Palettes are `.application.placeable-palette` with position.scale .8 → `:is(button,
  summary)` get `min-height: calc(44px / 0.8)` (transform doesn't change layout px). Fields 44 px (path bar row).
- ApplicationV2#maximize (un-minimize) does setPosition({width: priorBoundingWidth, height: priorBoundingHeight})
  recorded at minimize → at turn-off a maximized+minimized window is un-minimized, put back, minimized again
  (which records the restored size). Fire-and-forget; errors logged. disable() only runs on the error path
  (feature toggles need a reload), so the 1 s transition can't race a re-enable.
- Tests: styles tests now build v14-shaped markup and check Touch GM's rules match it (`el.matches`), incl. that
  the opener button, palette swatches/checkboxes and image tiles' layout aren't touched; 13 pinning cases for the
  other confirmed names (passed at once — they lock confirmed names, not a bug).
- Review (fresh opus): no Critical/confirmed Important. Fixed: rows' display:flex (possible images-view breakage),
  palette [data-action] too broad, path-bar field height, re-minimize after restore, stale comment. Not done:
  the hard-coded 0.8 (Foundry's DEFAULT_OPTIONS value).

## dnd5e and Token Action HUD names checked (no code change)
- dnd5e release-6.1.1 (shallow sparse clone of templates, less, module/applications/components; deleted after):
  item-controls, item-control, data-toggle-description, config-button, sheet-header-buttons, sheet-tabs (less),
  rollable, slide-toggle, card-buttons, apply-button and multiplier-button (built in module JS), target-pill,
  dnd5e2, data-context-menu, item-list all present.
- Token Action HUD Core main (2.1.0, compatibility minimum 13.351, verified 14.368): `data-part="dragHudButton"`
  in templates/hud.hbs; `.tah-action-button` in templates/action.hbs; its own CSS has
  `#token-action-hud .tah-action-button …`, so Touch GM's `#token-action-hud …` rules follow its structure. The
  user's installed TAH version isn't known.

## B18 — GM pause button (0.8.16)
- Trigger: the user couldn't find how to unpause on the iPhone Duo (no keyboard → no Space bar). Touch GM itself
  never touched pausing (checked: no Space/pause handling, nothing covering the pause banner).
- API from foundryvtt.com/api/v14 (the Mac was offline, so not checked in source): Game#paused,
  Game#togglePause(pause, {broadcast, userId}) fires hook pauseGame(paused, options). Adapter: isGM, isPaused,
  setPaused (throws if togglePause is missing, so the panel's error log records it rather than a silent no-op).
- New feature `game-pause` (own setting, default on; requires the bar and a GM): a panel button via
  ctx.bar.addButton, registered after tablet-layout so it follows chat/combat/sheet. Label + icon say what a
  tap does (pause / resume); lit (`is-active`) while paused; no aria-pressed (VoiceOver would repeat "paused").
  Updates from the tap (reads isPaused after the call, so a refused toggle stays unlit) and from pauseGame.
- Review (fresh opus): no Critical/Important. Fixed all Minor: aria-pressed, tap-path tests (refused; no hook),
  turn-off test asserts no updates, missing togglePause throws, checklist note (Space hides the bar in Auto).

## B19 — Crash report for Safari reloading the page (0.8.17)
- Trigger: the user reported "Site crashes when I try and zoom in to a map": Safari reloads with an error, on the
  iPhone Duo, once zoomed in a lot. That is a WebKit content-process crash (on iOS usually memory); JavaScript
  can't catch it, and Touch GM's log is in memory, so it was lost with the page.
- Checked in Foundry 14.371 (copy read on the Mac, deleted): max zoom with no CONFIG.Canvas.maxZoom is
  max(min(innerWidth/grid.sizeX, innerHeight/grid.sizeY) / (3 × source size / grid size), minScale), so about
  1.95× on the Duo's 867×585 viewport with 100 px squares. Nothing found that allocates by zoom (grep for
  resolution tied to stage scale: only shader uniforms). PreciseText uses a fixed resolution 2. No touch-action
  in foundry2.css or foundry.mjs (PIXI's own canvas setting is in the vendor bundle; not checked).
- So no root cause yet; per systematic debugging, gather evidence first. New `scripts/core/crash-trail.mjs`:
  a small record in localStorage (key touch-gm.trail): open flag + last 20 readings (map zoom, Foundry's max,
  visualViewport.scale, innerWidth/innerHeight, devicePixelRatio, renderer resolution, scene size). Written at
  most every 250 ms with a trailing write. Closed on pagehide and when hidden, reopened when shown, so manual
  reloads, closing the tab and app switching (iOS may kill a background tab) aren't reported. A session that
  ends unexpectedly with no readings passes on the report it carried (Safari's reload crashing too).
- Readings come from canvas-touch's applyFrame (pinch and pan, after Foundry applied the view) and Safari page
  zoom (visualViewport resize). Bootstrap begins the record at start() (active devices only), logs a warn entry
  `crash-trail` with a sentence + the last 5 readings as detail, and shows one notification.
- Known limit: two Foundry tabs on one device share the record, so the second tab can report the first as
  "ended unexpectedly". Rare on a touch device; the message says "may".
- Next (B20, needs the device): the user reproduces once with Touch GM on, sends the status panel, and once with
  Touch GM Off (safe mode) to see whether Foundry alone crashes.

## B21 — Drag-and-drop helper off by default on iPhone (0.8.18)
- Trigger: after upgrading, the user couldn't drag actors onto the map on the iPhone Duo. With the helper turned
  off, it worked (user's answers, 2026-12-25). So iPhone Safari (iOS 18.7, per the earlier support report) drags
  natively, and the helper's synthetic drag did not complete there. Why the synthetic drag failed is not known (not
  investigated: no device here; possibly WebKit's handling of a script-made DataTransfer — unverified).
- With the helper on, touch-gm.css sets `-webkit-user-drag: none` on draggable items, so Safari's own drag can't
  start; that is why turning it off fixed dragging.
- Change: IPHONE_DEFAULTS is now empty (the mechanism stays). Only the default changes; Foundry keeps a stored
  choice, so the user's own Off stays and anyone who switched it on keeps it.
- The user also had no black-screen crash since turning the helper off ("no crash so far"). Too little to say the
  helper caused it; B20 stays open and the crash report (0.8.17) will show if it comes back.

## B22 — Performance preset re-applied after safe mode (0.8.19)
- Loop restarted at the user's request ("continue improvement loop development") with no open item doable here, so
  looked for new ones around the open Duo crash (B20, likely Safari memory).
- Found: the preset (core.performanceMode MED, maxFPS 30, pixelRatioResolutionScaling false) is applied once per
  device (presetOffered). Safe mode (Touch GM Off) reverts it via undoPresetWhenInactive but left presetOffered
  true, so switching back on never re-applied it. The user had been asked to try Off for the crash, so the Duo may
  now draw at devicePixelRatio (about 3×, so roughly 9× the pixels of resolution 1). The crash-trail readings
  include the renderer resolution, which would show it.
- Fix: undoPresetWhenInactive also sets presetOffered false. A user Revert leaves presetApplied false, so safe mode
  returns early and the Revert sticks (test). Notice text says the preset comes back when Touch GM is on again.
- Small change (one line + text); no separate review.

