# Stage 2 build record: rulings, review fixes, deferred items

## Rulings
- Setup: Ruling: no worktree; branch feat/stage-2 in place (single-user repo, loop works one stage at a time) — cost: none.
- T1 → T4/T5 — Ruling: bootstrap reads FEATURE_DEFAULTS too, so a never-set toggle matches its registered default — cost: none 
- Task 1: Ruling: bootstrap isOn is now `=== true` with featureDefault(id) as the fallback (was `!== false` with true) so default-off features stay off — cost: none.
- Task 2: Ruling: disable removes every maximize button the feature created (tracked Set) rather than walking openApps — works even for apps Foundry no longer lists — cost: none.
- Task 3: Ruling: the long-press consumes on-screen modifiers (like a right-click on the map) and a second finger cancels the press — cost: none.
- Task 4: Ruling: a long-press context menu (ui-touch's synthetic contextmenu) cancels a pending/armed drag, so a held entry opens its menu instead of also starting a drag — cost: none.
- Task 4: Ruling: a source that cancels `dragstart` (preventDefault) doesn't drag, matching HTML5 semantics — cost: none.
- Task 5: Ruling: core-UI selectors (#sidebar-tabs, #scene-controls, #chat-controls, #hotbar/#action-bar, .directory-item, #context-menu, #players) are v13-era guesses marked VERIFY; dnd5e selectors come from dnd5e 6.1.2 less/v2 — cost if wrong: some controls stay small until the selectors are fixed on device.
- Final: Ruling: `npm test` now runs with NODE_OPTIONS=--expose-gc so the memory test runs in CI; the test skips itself where gc isn't exposed — cost: none.
- Final: Ruling: declined-to-judge items stand — no "Place on map" fallback (plan left it out; revisit if native/helper drag both fail on device); target pills are Stage 3; VERIFY items wait for the Foundry source; hold-pause-scroll starts a drag only with the helper on (by design); maximize on fixed dialogs is harmless; Split View shrink not handled; HUD setPosition on resize depends on BasePlaceableHUD (VERIFY) — cost: small, all on the device checklist.

## Fixed in the final review
- Final: fixed I1 click swallow timed from the menu — now armed on the long-pressing finger's pointerup (400 ms) and cleared by any new pointerdown — "hold 1.5 s, then release: the click is still swallowed", "long-press with no click, then a new tap within 600 ms is delivered" RED→GREEN, suite 269/269
- Final: fixed I2 maximize buttons kept closed windows alive — no strong collection; disable queries the live DOM — "closed windows aren't kept alive by the feature" (WeakRef + --expose-gc) RED→GREEN, suite 269/269
- Final: fixed I3 long-press vs iOS drag/selection — a native dragstart cancels the pending press; menu rows get user-select:none (text fields excluded); checklist lines added — "a native drag cancels the pending long-press", "menu rows don't start iOS text selection during a long-press" RED→GREEN, suite 269/269

## Deferred minors
- M1 maximize toggle gaps (restore while minimized, restore after rotation unfitted, "auto" height lost).
- M2 appPosition turns null left/top into 0 (new windows may jump to 8,8 if unplaced at render — VERIFY).
- M3 fit/maximize state keyed by app not element (reused sheets not re-fitted; saved survives close).
- M4 resize loop: one throwing app disables the feature; minimized windows fitted by old size.
- M5 AppV1: .window-resizable-handle not covered; inserted <button> may stretch in V1 headers.
- M6 drag helper follows any finger (track touch identifier).
- M7 small moves while armed aren't prevented (iOS may start scrolling).
- M8 drag ghost clones the whole subtree, unstyled outside the sidebar.
- M9 longPressMs below 350 makes the drag helper unreachable.
- M10 a ≥500 ms press on any button opens a menu and swallows the click (long-press=right-click trade-off).
- M11 CSS to check on device (folder li min-height, context-menu flex on groups, hotbar 52 px overflow, dnd5e item-controls width).
