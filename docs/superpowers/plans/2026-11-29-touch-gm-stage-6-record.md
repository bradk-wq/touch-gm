# Stage 6 build record (incl. whole-project review): rulings, fixes, deferred items

## Rulings
- Ruling: screenshots for the README/listing need a running Foundry on the iPad — left to the user, listed in the README — cost: listing without images until then.
- Task 2: Ruling: the release zip now includes CHANGELOG.md (the manifest links to it) — cost: none.
- Final: Ruling: checklist gaps (conflict warning, trackpad/hardware Shift, single-feature off, typing then Esc/Undo, collapse, maximize + bar, palm-first Pencil, bar returns on map tap, revert sticks), the misplaced "Before moving on" section, and RELEASING's pre-release warning were completed as part of the definition of done (docs), not as review fixes — cost: none.
- Final: Ruling: declined-to-judge items stand (all need a device or the v14 source: native drag timing, focus after map taps, click after map long-press on the new HUD, Pencil ping jitter, scope of core performance settings, hub-before-PIXI order, shared pointer id, settings visibility, idle hub cost, no libWrapper, release.yml interpolation) — cost: listed for the device run.

## Fixed in the final review
- Final: fixed I1 hidden bar ignored map/Pencil touches — the hub now lets observers see every real pointerdown before a feature consumes it; the bar subscribes through it — integration tests "a hidden bar comes back when you touch the map / when the Pencil touches the map" (real hub + canvas-touch + pencil + bar) RED→GREEN, suite 349/349
- Final: fixed I2 preset Revert re-applied on next load; Apply undone on inactive devices — automatic application happens once per device (hidden presetOffered flag); the status panel explains instead of offering Apply where Touch GM is off — "Revert sticks: the next load doesn't re-apply the preset", "the first load on a device still applies the preset", "on a device where Touch GM is off, the preset section explains…" RED→GREEN, suite 349/349
- Final: fixed I3 maximized window covered the bar — maximize leaves the bar's column free (ctx.bar.rect) — "maximize leaves the bar's column free" RED→GREEN, suite 349/349
- Final: fixed I4 drag helper's 150 ms window — with the helper on, a draggable item's long-press menu fires on release (move after the hold = drag) — "with the drag helper on, a draggable item's menu waits for the release", "…moving after the hold starts a drag instead of a menu" RED→GREEN, suite 349/349
- Final: fixed (re-graded) a failing bar left modifier keys on — bar cleanup clears all modifiers — "if the bar fails, its modifier keys are turned off" RED→GREEN, suite 349/349

## Deferred minors
- a palm that lands before the Pencil isn't ignored (only touches starting during/just after Pencil use); checklist line added.
- the 13-button bar may cover the v14 sidebar tab strip when docked right-centre (device check; M6).
- module.json authors / LICENSE copyright are placeholders ("Touch GM authors").
- status report doesn't state whether Touch GM is active or the mode setting.
