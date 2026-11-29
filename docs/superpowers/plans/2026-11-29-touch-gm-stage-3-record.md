# Stage 3 build record: rulings, review fixes, deferred items

## Rulings
- Task 1: Ruling: the synthetic right-click events are marked synthetic (createSynth), so Task 2 must ignore synthetic pointerdowns when deciding to consume modifiers — cost: none.
- Task 1: Ruling: found while finishing Task 1 — the synthetic pointerup(2) (pointerId 1) cleared the swallow state meant for the finger; move/end handlers now ignore synthetic and non-touch/pen events (caught by the existing "hold 1.5 s" test) — cost: none. Task-done now runs `npm test` (gc test included).
- Task 2: Ruling: bar tooltips now name the dnd5e roll effects (fixes Stage 0–1 deferred minor M7, now true) — cost: none. Synthetic pointerdowns never consume (per Task 1 ruling).
- Task 3: Ruling: token HUD attribute-input sizing lives in combat-chat (HP editing is a combat task) rather than token-hud — cost: none. Core combat/chat selectors are VERIFY; dnd5e and TAH selectors come from their source — cost: some controls stay small until fixed on device.
- Final: Ruling: removed a test ("synthetic clicks are left alone") written during the fix pass — the module never creates synthetic clicks, so it tested nothing — cost: none.
- Final: Ruling: declined-to-judge items stand — "tap = next action" counts any UI tap (spec semantics); multi-touch UI long-press during a canvas drag shares pointer id 1 (rare); chat-log text selection on long-press predates Stage 3; chat textarea focus-zoom not handled (uncertain on iPad); TAH's own double toggle is TAH's; VERIFY selectors — cost: small, on the checklist.

## Fixed in the final review
- Final: fixed C1 stale pending flag cleared a freshly chosen modifier — redesigned: no pending flag; the click carries the flags and "once" keys clear right after it (setTimeout 0) — "lock Alt, roll, unlock, tap Ctrl, roll: the second roll gets Ctrl", "Shift used elsewhere, then Alt, then roll: the roll gets Alt", "once modifiers clear right after the click" RED→GREEN, suite 289/289
- Final: fixed I2 bar modifiers not on the event — the real click gets own shiftKey/ctrlKey/altKey properties (dnd5e reads config.event after usage dialogs; Item5e/target pills read event.shiftKey); hardware flags kept — "the click carries the bar's modifiers as event flags", "hardware modifiers on the click are kept" RED→GREEN, suite 289/289
- Final: fixed I3 Foundry clearing downKeys on focus — every real pointerdown and each modified click re-syncs the bar's keys — "Foundry's held keys are restored before the click (focus cleared them)" RED→GREEN, suite 289/289
- Final: fixed I4 target-pill popover light-dismiss — pointerup(2) is now sent when the long-pressing finger lifts (or cancels), not with the contextmenu — "sends pointerdown(2) and contextmenu at the long-press, pointerup(2) when the finger lifts" RED→GREEN, suite 289/289
- Final: fixed (re-graded) damage tray overflow — heights only on .apply-button/.multiplier-button, no forced widths — "damage tray sizing targets the multiplier buttons without forcing widths" RED→GREEN, suite 289/289

## Deferred minors
- combat tracker catch-all [data-action] at 44 px may squeeze combatant names; redundant initiative selector; 16 px initiative inputs may clip.
- long-press sends no mousedown/mouseup/auxclick — AppV2 actions bound to button 2 via auxclick (if any in v14) won't fire; verify on device.
- test "map taps are left to canvas-touch" (old version) — replaced; no test asserts downKeys timing with real Foundry.
- bar tooltips describe d20 rolls only (on damage rolls Alt = critical, Ctrl = normal/skip).
- when the bar auto-hides for a hardware keyboard, a locked key stays active out of sight.
