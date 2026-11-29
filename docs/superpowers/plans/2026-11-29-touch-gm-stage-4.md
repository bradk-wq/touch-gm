# Touch GM — Stage 4 (Scene setup tools) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline). Steps use `- [ ]`.

**Goal:** Scene prep by touch: grabbing small canvas targets (light/sound icons, shape resize handles, tile/drawing frame handles) works with a finger, and the scene-prep UI (tool palettes, Placeables Palette, file picker, scene navigation) is touch-sized.

**Already covered by Stage 1 (no work here):** finger-draw per layer (`DRAW_LAYERS`), wall chaining with the bar's Ctrl (synthetic events carry `ctrlKey` and Foundry's held keys), snap off with Shift, polygon tools via taps and snapped double-taps, cancel with the bar's Esc.

**Architecture:** No PIXI patching. Like doors in Stage 1, the canvas-touch feature snaps the finger to the nearest small target before it emits the synthetic mouse event: taps (not on a placeable) snap to door controls **and control icons**; a one-finger left-drag start snaps to **resize/shape handles** (then the drag is locked like a placeable drag). Positions come from the adapter using PIXI global bounds. v14 API facts: `AmbientLight/AmbientSound` have `controlIcon: ControlIcon` and `controls: …ShapeControls`; `ShapeControls#handles` is a `Container<ShapeControlsHandle>`; `Tile`/`Drawing` have a `frame` container with resize handle(s) (VERIFY exact child names).

**Spec:** Stage 4 bullet of the design. Constraints as before. New feature id `scene-tools` (CSS only, default on).

## Review Focus
1. **Snapping must never steal a deliberate action:** a drag that starts on a token/tile body (not near a handle) still moves it; taps on placeables never snap. → Task 1 tests.
2. **Missing or hidden targets:** placeables without icons/controls, hidden or non-controlled ones, and a null canvas produce no snap points and no errors. → Task 1 adapter tests.

---

### Task 1: Snap to control icons and shape handles
**Files:** Modify `scripts/core/foundry-adapter.mjs` (+ `controlIconPoints()`, `handlePoints()`), `tests/helpers/fake-adapter.mjs` (both default `[]`), `scripts/features/canvas-touch.mjs`, `docs/ipad-checklist.md`; Test `tests/core/foundry-adapter.test.mjs`, `tests/features/canvas-touch.test.mjs`.
- Adapter (client coords = centre of `displayObject.getBounds()` + `#board`'s `getBoundingClientRect()` offset):
  - `controlIconPoints() -> {x,y}[]` — every `canvas.activeLayer.placeables` with `visible` and a `controlIcon?.visible !== false`.
  - `handlePoints() -> {x,y}[]` — for `canvas.activeLayer.controlled`: children of `p.controls?.handles` plus `p.frame?.handle` (VERIFY), visible ones only.
- canvas-touch: `tap` (not on a placeable) snaps to `[...doorControlPoints(), ...controlIconPoints()]`; `drag-start` in left mode first snaps `(x0, y0)` to `handlePoints()` (24 px); a snapped start counts as on-placeable (lockDrag).
- [ ] Tests (RED first): adapter `controlIconPoints lists visible icons in client coordinates`, `handlePoints covers shape-control handles and frame handles of controlled placeables only`, `snap point helpers return [] without a canvas`; canvas-touch `tap near a light icon snaps to it`, `drag starting near a resize handle starts on the handle`, `drag starting on a placeable body away from handles isn't snapped`.
- [ ] Implement → `npm test` PASS. Commit `feat: fingers grab light/sound icons and resize handles`.

### Task 2: Touch-sized scene-prep UI
**Files:** Create `scripts/features/scene-tools.mjs` (CSS-only feature); Modify `scripts/core/settings.mjs` (id), `scripts/main.mjs`, `styles/touch-gm.css`, `lang/en.json`, `docs/ipad-checklist.md`, `module.json` (0.5.0); Test `tests/features/scene-tools.test.mjs`, `tests/styles.test.mjs`.
- CSS `.tgm-f-scene-tools` (all VERIFY on v14 DOM): scene control tool buttons and sub-palettes ≥ 44 px; Placeables Palette entries (`:is(#placeables-palette, .placeables-palette)`) ≥ 44 px; file picker (`:is(.filepicker, .file-picker)`) directory/file rows ≥ 44 px, its buttons ≥ 44 px, inputs 16 px; scene navigation (`:is(#navigation, #scene-navigation)`) scene tabs ≥ 40 px.
- Checklist "Scene prep" section: walls (draw, chain with locked Ctrl, door toggle), lights (place, drag icon, resize radius handle), sounds, tiles (place via file picker, move, resize via handle), drawings, regions, scene navigation, file picker browsing/upload.
- [ ] Tests (RED first): `scene-tools is CSS-only and always available`; styles `scene-tools rules cover tool palettes, file picker and scene navigation`.
- [ ] Implement → `npm test && npm run lint` PASS. Commit `feat: touch-sized scene-prep tools and file picker`.
