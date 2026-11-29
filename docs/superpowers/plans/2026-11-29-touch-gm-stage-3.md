# Touch GM — Stage 3 (Combat & rolling) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline, per the user). Steps use `- [ ]`.

**Goal:** Run combat and dice from the iPad: the on-screen Shift/Ctrl/Alt give dnd5e advantage / disadvantage / skip-dialog on sheet and chat-card rolls; dnd5e target pills and other right-button widgets open from a long-press; the combat tracker, chat, roll privacy, dnd5e chat cards, the damage tray and Token Action HUD are touch-sized.

**Architecture:** Research (dnd5e 6.1.2, TAH 2.1.0 source):
- dnd5e `areKeysPressed(event, action)` returns true when `game.keyboard.downKeys` holds the bound key (`skipDialogNormal` = Shift, `skipDialogAdvantage` = Alt, `skipDialogDisadvantage` = Ctrl/OS). The bar already mirrors its keys into `downKeys` (Stage 1 adapter), so rolls work once "once" modifiers survive until the click has been handled. Stage 3 makes them last until the *next* touch.
- `<target-pill>` opens its menu on `pointerdown`/`pointerup` with `button === 2` and ignores `contextmenu`. So the UI long-press now sends the full right-click sequence: `pointerdown(2)` → `contextmenu` → `pointerup(2)`, which is what a real mouse sends.
- Token Action HUD Core already drags by touch (`touchstart` on `[data-part="dragHudButton"]`); it needs `touch-action: none` there plus sizing.

**Tech Stack / Spec / Constraints:** as Stage 2. Spec: Stage 3 bullet of `docs/superpowers/specs/2026-11-29-touch-gm-design.md`. New feature ids: `ui-modifiers`, `combat-chat`, `dnd5e-chat`, `tah` (all default on). CSS selectors not taken from dnd5e/TAH source are `VERIFY`.

## Review Focus
1. **A modifier must not leak into a later, unrelated action**, and must not vanish before dnd5e reads it. → Task 2 tests (`once modifiers survive the click and clear on the next touch`, `locked modifiers stay`).
2. **The right-click sequence must not double-fire** on elements that handle both `pointerup(2)` and `contextmenu`, and must not click. → Task 1 tests (`sends pointerdown(2), contextmenu, pointerup(2) in order`, `the click after a long-press is still swallowed`).
3. **Optional modules absent** (no TAH, not dnd5e): their features are unavailable, nothing throws. → Task 3 tests.

---

### Task 1: Long-press sends a full right-click
**Files:** Modify `scripts/features/ui-touch.mjs`; Test `tests/features/ui-touch.test.mjs`.
- Produces: on long-press, dispatch on the target, in order: synthetic `PointerEvent("pointerdown", {button: 2, buttons: 2, pointerType: "mouse", pointerId: 1, bubbles, cancelable, clientX/Y, modifiers})`, the existing `contextmenu`, then `PointerEvent("pointerup", {button: 2, buttons: 0, …})`. Use `createSynth({ target })` so the events are marked synthetic (hub and canvas-touch ignore them) — `down` from rest emits a hover `pointermove` first, which is fine.
- [ ] Tests (RED first): `sends pointerdown(2), contextmenu, pointerup(2) in order`; `a target-pill-like element that listens for pointerup button 2 opens`; existing click-swallow tests still pass.
- [ ] Implement → `npx vitest run tests/features/ui-touch.test.mjs` → PASS. Commit `feat: long-press sends a full right-click outside the map`.

### Task 2: On-screen modifiers apply to taps on sheets and chat cards
**Files:** Create `scripts/features/ui-modifiers.mjs`; Modify `scripts/main.mjs`, `lang/en.json`, `docs/ipad-checklist.md`; Test `tests/features/ui-modifiers.test.mjs`.
- Produces: `createUiModifiersFeature() -> Feature` (`id: "ui-modifiers"`): window capture `click` listener → if the click is not inside `.tgm-bar` or `#board` and any modifier is active, mark `pending = true`. Window capture `pointerdown` (any pointerType) not inside `.tgm-bar` → if `pending`, `ctx.input.modifiers.consume()` and `pending = false` (before the new action proceeds). Locked keys are untouched by `consume()`.
- [ ] Tests (RED first): `once modifiers survive the click and clear on the next touch`; `locked modifiers stay`; `taps on the bar don't consume`; `map taps are left to canvas-touch`; `disable stops listening`.
- [ ] Implement, register in `main.mjs`, checklist "Rolling with the bar" (Alt → tap an attack → rolls with advantage, no dialog; Ctrl → disadvantage; Shift → normal roll, no dialog) → PASS. Commit `feat: on-screen Shift/Ctrl/Alt work for sheet and chat rolls`.

### Task 3: Touch-sized combat, chat, dnd5e cards and Token Action HUD
**Files:** Create `scripts/features/combat-chat.mjs`, `scripts/systems/dnd5e/chat.mjs`, `scripts/features/tah.mjs`; Modify `scripts/core/foundry-adapter.mjs` (+ `moduleActive(id) -> boolean` = `!!game.modules.get(id)?.active`), `tests/helpers/fake-adapter.mjs` (`moduleActive: () => true`), `scripts/main.mjs`, `styles/touch-gm.css`, `lang/en.json`, `docs/ipad-checklist.md`, `module.json` (0.4.0); Test `tests/systems/dnd5e-chat.test.mjs`, `tests/features/tah.test.mjs`, `tests/styles.test.mjs`, `tests/core/foundry-adapter.test.mjs`.
- Produces (CSS-only features):
  - `combat-chat` (core): combat tracker buttons/controls, combatant rows, initiative inputs (font ≥ 16 px), chat message controls, roll privacy buttons → ≥ 44 px (VERIFY selectors). Token HUD attribute inputs (`#token-hud .attribute input`) ≥ 36 px tall, 16 px font (no focus-zoom).
  - `dnd5e-chat` (dnd5e only): `.chat-card .card-buttons button`, `damage-application .apply-button`, `.damage-multipliers button`, `target-pill` → ≥ 40–44 px.
  - `tah` (requires `moduleActive("token-action-hud-core")`): `#token-action-hud .tah-action-button` ≥ 44 px; `[data-part="dragHudButton"] { touch-action: none }`.
- [ ] Tests (RED first): `moduleActive reads game.modules`; `dnd5e chat feature only on dnd5e`; `tah feature only when Token Action HUD is active`; styles: `combat/chat rules exist`, `dnd5e chat rules cover card buttons, damage tray and target pills`, `TAH drag handle has touch-action none`.
- [ ] Implement → `npm test && npm run lint` PASS. Commit `feat: touch-sized combat, chat, dnd5e cards and Token Action HUD`.
