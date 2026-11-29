# Stage 0–1 build record: rulings, review fixes, deferred items

Decisions made during implementation of `2026-11-29-touch-gm-stage-0-1.md`, kept for Stage 2 planning.

## Rulings
- Setup: Ruling: no git worktree; work in place on branch feat/stage-0-1 off docs commit a806582 — repo is brand new, nothing on main to protect — cost if wrong: none (branch isolates work).
- T4 → T11 — Ruling: probe names are `<owner>.<member>`, e.g. `canvas.pan`, `canvas.ping`, `canvas.canvasCoordinatesFromClient`, `MouseInteractionManager.DOUBLE_CLICK_TIME_MS`; T11 checks those exact names — cost if wrong: feature wrongly "unavailable", caught by tests 
- T4 → T11/T14 — Ruling: fake adapter adds test-only `fireHook(name, ...args)`; real adapter unchanged — cost: none 
- T9 → T13 — Ruling: createModifiers also returns `subscribe(fn) -> unsubscribe` — cost: tiny API addition 
- T10 → T12 — Ruling: synth tracks pressed state; move sends buttons 1 while a down is open, else 0 — cost: none 
- T3/T5 → T6/T13 — Ruling: settings.mjs gains `createModuleSettings(adapter)` mapping key → adapter get/setSetting("touch-gm.<key>"), added in T5 — cost: none 
- T5 → T6..T14 — Ruling: add `tests/helpers/make-ctx.mjs` `createTestCtx(overrides)` in T5 — cost: none 
- Task 3: Ruling: feature toggles use key `feature-<id>` not `feature.<id>` — Foundry settings forms expand dotted names into nested objects — cost if wrong: none (keys are internal).
- Task 4: Ruling: sceneInfo also returns scene `id` (Task 6 warns once per scene id) — plan's shape lacked it — cost if wrong: none.
- Task 4: Ruling: sceneInfo reads `scene.background.src` then `scene.initialLevel.background.src` (v14 Scene Levels) and `canvas.dimensions.sceneWidth/Height` — marked VERIFY in adapter — cost if wrong: heavy-scene warning misses video backgrounds until fixed against source.
- Task 4: Ruling: pressKey does not pass `force` — Foundry should keep ignoring keys while a text field has focus — cost if wrong: bar Undo/Delete/Esc ignored in some focus states (on-device check).
- Task 5: Ruling: added scripts/core/bootstrap.mjs (createBootstrap) so main.mjs is only hook wiring and ctx/activation/version/welcome logic is unit-tested — not in plan's file list — cost if wrong: none.
- Task 5: Ruling: renderStatusHTML takes optional `t`; createStatusAppClass(ctx, extras) takes `extras.preset` {applied, apply, revert} so Task 6 plugs preset buttons in without status-app importing features — cost: none.
- Task 5: Ruling: registry localizes the feature label in the failure notice (labels are i18n keys) — found while wiring; test changed first (RED→GREEN) — cost: none.
- Task 5: Ruling: added tests/main.test.mjs smoke test (written after main.mjs; mutation-checked: removing registerMenu makes it fail) — cost: none.
- Task 6: Ruling: first-run preset doesn't auto-reload; the notice asks the user to reload. Status-panel Apply/Revert (user-initiated) do reload — a surprise reload on first launch would be jarring — cost if wrong: preset not in effect until the user reloads once.
- Task 6: Ruling: "video" reason = video background OR ≥3 video sources (LIMITS.MAX_VIDEOS) — plan said "video background or videoCount >= 3" — cost: none.
- Task 7: Ruling: the Stage 0 on-device gate (Step 6) needs the user's GitHub repo + a published release (an outward-facing step to ask about); continue with Tasks 8–14 now and run the Stage 0 and Stage 1 device checks together — cost if wrong: a Stage 0 device problem is found later, after Stage 1 code exists (features are independent, so rework is local).
- Task 7: Ruling: release workflow uses `gh release upload` (preinstalled on GitHub runners) instead of a third-party upload action — fewer supply-chain dependencies — cost: none.
- Task 8: Ruling: after a snapped double-tap the snap memory clears, so a third quick tap isn't snapped (avoids Foundry reading a triple tap as two double-clicks) — cost: none.
- Task 8: Ruling: a 2nd finger during an UNLOCKED left drag (box-select/draw) ends it as cancelled, then pinch — controller still sends mouse-up, so a box-select completes — cost if wrong: a half-drawn wall/shape may be committed when the user adds a finger (on-device check).
- Task 9: Ruling: added createModifiers().subscribe (pre-flight row) and clear() turns locked keys off too — cost: none.
- Task 10: Ruling: DRAW_LAYERS drops "templates" — the v14 API layer list has no TemplateLayer (WallsLayer, LightingLayer, SoundsLayer, TilesLayer, DrawingsLayer, RegionLayer, NotesLayer, TokenLayer) — layer `options.name` strings still to verify in source — cost if wrong: a layer pans instead of drawing until the name is fixed.
- Task 10: Ruling: synthetic pointermove uses button -1 (per Pointer Events spec) and no `view` (jsdom rejects it; browsers don't need it) — cost: none.
- Task 11: Ruling: ctx.input.modifiers is created in bootstrap (tested) instead of main.mjs — keeps main as hook wiring only — cost: none.
- Task 11: Ruling: feature takes injectable {now, setTimer, clearTimer, raf} for tests; requires() treats only probe entries explicitly `ok:false` as missing — cost: none (real adapter lists every name).
- Task 11: Ruling: test "downKeys resynced after external clear" asserts the first setModifierKeys call, not calls[0] — the plan's assertion over-specified call order (canvasReady/doorControlPoints run first) — cost: none.
- Task 12: Ruling: re-emitted pen moves carry button -1 (per Task 10 synth ruling), so the plan test tuples expecting 0 for moves were written with -1 — cost: none.
- Task 13: Ruling: added scripts/input/input-state.mjs (createInputState: `armed` accessor + onArmedChange) so the Ping button clears when canvas-touch uses the ping — plan had a plain `armed` field the bar couldn't observe — cost: none.
- Task 13: Ruling: auto-hide ignores keydown inside text fields (the iPad on-screen keyboard also sends trusted keydowns) — cost if wrong: bar stays visible while typing on a hardware keyboard in a text field.
- Task 13: Ruling: feature takes injectable `isTrusted` for tests (jsdom events are untrusted) — cost: none.
- Task 13: Ruling: bar z-index 99 (above map/sidebar, below Foundry windows/dialogs) — verify on device — cost: bar may cover or be covered by some UI.
- Task 14: Ruling: the Stage 1 on-device gate (Step 6) and the v0.2.0 release wait for the user's GitHub repo (outward-facing step); module.json bumped to 0.2.0 locally; the checklist has a "Before moving on" section for the combined Stage 0+1 device run — cost: none.
- Final: Ruling: Foundry internals marked VERIFY (DoorControl origin, scene levels background, layer names, .col.left, Token#rotate signature, ui.controls.tool, canvas.currentMouseManager, game.clipboard) — stand until checked against the user's v14 source — cost if wrong: that piece misbehaves; the status panel's Foundry checks + self-disabling features surface it.
- Final: Ruling: whether v14 calls setPointerCapture/hasPointerCapture for pointerId 1 during synthetic events — grep the source first; errors inside Foundry's own listeners don't reach our guard — cost if wrong: taps/drags fail on device until the adapter compensates.
- Final: Ruling: perf preset values and heavy-scene thresholds stand (spec leaves them to the builder; adjustable) — cost: tuning after device tests.
- Final: Ruling: release workflow untested end to end — needs the user's GitHub repo (outward-facing) — cost: first release may need a workflow fix.
- Final: Ruling: HUD rotate buttons rotate only the HUD's token, not every selected token — the spec asks for "a rotation control"; revisit in Stage 2 if the user wants group rotation — cost: low.
- Final: Ruling: trackpad and a finger at the same instant share synthetic pointer id 1 — rare; stands — cost: a stray click in that rare case.

## Fixed in the final review
- Final: fixed C1 real touch/pen events reached PIXI (its window-capture listener predates ours) — new pointer hub installed at module load; touch/pen hover events swallowed; synthetic press from rest starts with a hover move — tests "PIXI listening on window capture before enable never sees real touch events", "...real pen events", pointer-hub suite, "a press from rest is preceded by a hover move", "touch hover events on the map are swallowed" RED→GREEN, suite 217/217
- Final: fixed I1 hardware modifier keys wiped — adapter only removes codes it added; synthetic events OR bar + hardware keys — "setModifierKeys leaves real modifier keys alone", "heldModifiers reports hardware keys…", "hardware Shift is carried on synthetic events", "hardware Alt is carried on pen events" RED→GREEN, suite 217/217
- Final: fixed I2 auto-activation on touchscreen laptops — auto = maxTouchPoints>1 && (primary pointer coarse || platform MacIntel), matching the spec — activation table cases RED→GREEN, suite 217/217
- Final: fixed I3 interrupted drags committed — cancelled left drags use Foundry's MouseInteractionManager#cancel via canvas.currentMouseManager, mouse-up only as fallback (overturns Task 8 ruling) — "pointercancel ends synthetic drag by cancelling it…", "a second finger cancels an unlocked wall drag…", "falls back to mouse-up…" RED→GREEN, suite 217/217
- Final: fixed I4 Pencil/finger conflict — touches while the Pencil is down or <300 ms after are swallowed as palm — "touches are ignored while the Pencil is down", "palm touches right after the Pencil lifts are ignored", "pencil marks pen activity…" RED→GREEN, suite 217/217
- Final: fixed I5 Copy report silent failure on plain HTTP — game.clipboard.copyPlainText via adapter, execCommand fallback, then a selectable textarea + warning — clipboard suite, "copyText uses Foundry's clipboard helper" RED→GREEN, suite 217/217
- Final: fixed I6 user-select:none on #hud could block typing — inputs/textareas/contenteditable re-enabled — "text fields inside no-select areas stay selectable" RED→GREEN, suite 217/217
- Final: fixed I7 disable mid-drag left the mouse held — canvas-touch cancels, Pencil releases on disable — "disable mid-drag cancels the drag", "disable mid-stroke releases the mouse" RED→GREEN, suite 217/217
- Final: fixed M1(→Important) door snap stole taps on tokens in doorways — snap only when no placeable under the tap — "tap on a token near a door selects the token, not the door" RED→GREEN, suite 217/217
- Final: fixed M8(→Important) safe mode kept the perf preset — inactive device undoes an applied preset and says so — bootstrap "an inactive device runs onInactive…", perf "safe mode / inactive device: an applied preset is undone…" RED→GREEN, suite 217/217

## Deferred minors
- M2 longPressMs/barSide apply only after reload but don't say so; ring reads longPressMs live.
- M3 a pending one-finger pan frame can apply to the next pinch's start view (one-frame jump).
- M4 pinching past Foundry's zoom limit slides the map (x/y computed for the unclamped scale).
- M5 the long-press timer path isn't wrapped in registry.guard.
- M6 default bar position (right, centred, z-index 99) may cover the v14 sidebar tabs — check on device.
- M7 Alt tooltip mentions "roll with advantage", which needs Stage 3's dnd5e click wiring.
- M9 cleanup lists are assigned at the end of enable, so a mid-enable failure can leave e.g. the bar element.
- M10 bar/ring/status CSS isn't scoped under .tgm-f-<id>.
