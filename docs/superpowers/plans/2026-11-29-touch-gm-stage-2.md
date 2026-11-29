# Touch GM — Stage 2 (Windows & sheets) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (user chose inline execution). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Foundry windows, the sidebar and dnd5e sheets work by touch on an iPad: windows fit the screen and can be maximized, every control is big enough to tap, a long-press anywhere outside the map opens the right-click menu, and (optionally) things can be dragged between sidebar, sheets and map.

**Architecture:** Five new features on the Stage 0–1 foundations (registry, adapter-only Foundry access, `ctx`, client settings). Windows are handled through Foundry's render hooks and `setPosition`; UI long-press observes pointer events passively on `window` (it never fights native taps or scrolling) and dispatches a synthetic `contextmenu`; the drag-and-drop helper uses Touch Events (non-passive) so it can take over a touch once a hold-then-move is detected; sizing is CSS scoped under each feature's body class.

**Tech Stack:** Plain JS ES modules, plain CSS, Vitest + jsdom, ESLint. Foundry v14 API docs; dnd5e 6.1.2 source (`less/v2/*.less`, `templates/actors`).

**Spec:** `docs/superpowers/specs/2026-11-29-touch-gm-design.md` (Stage 2 bullet). Stage 0–1 record: `docs/superpowers/plans/2026-11-29-touch-gm-stage-0-1-record.md`.

## Global Constraints

- All Stage 0–1 constraints still hold (client-scope settings only; Foundry globals only in main/adapter/status-app; CSS under `body.touch-gm` + `.tgm-f-<id>`; no GPL/NC code; strings in `lang/en.json`).
- New feature ids: `windows`, `ui-touch`, `drag-drop`, `ui-sizing`, `dnd5e-sheets`. `drag-drop` defaults **off** (iPadOS Safari reportedly supports native HTML5 drag-and-drop; the helper is for when it doesn't). All others default on.
- Window margin **8 px**; touch target minimum **44 px** (Apple HIG); UI long-press **500 ms** (the `longPressMs` setting); movement slop **10 px**; drag hold **350 ms**.
- Never intercept touches on text fields (`input, textarea, select, [contenteditable]`), on `#board` (canvas-touch owns it), or on `.tgm-bar`.
- Foundry symbols used here that are not confirmed by the v14 docs are marked `VERIFY` in code: the `renderApplicationV2` / `renderApplication` hook names, `foundry.applications.instances`, `ui.windows`, `.window-header [data-action="close"]`, core UI selectors in CSS.

## Review Focus

1. **Scrolling must stay native:** a quick swipe on the sidebar, a sheet or a journal scrolls; no long-press or drag fires. → tests in Task 3 (`moving before the long-press cancels it`) and Task 4 (`a quick swipe never starts a drag`).
2. **No double action after a long-press:** releasing after a long-press must not also "click" (e.g. open the actor sheet). → test in Task 3 (`the click after a long-press is swallowed, the next one isn't`).
3. **Windows after rotation:** turning the iPad never leaves a window header off-screen. → test in Task 2 (`viewport resize re-fits open windows`).
4. **Minimized or maximized windows:** maximizing a minimized window restores it first; restoring returns the exact previous size. → test in Task 2 (`maximize restores a minimized window first`, `restore returns the previous position`).
5. **Drops that aren't accepted:** dropping on something that didn't accept the drag does nothing (no stray `drop`), and the ghost image always disappears. → test in Task 4 (`no drop when the target didn't accept`, `ghost removed on cancel`).

---

## File Structure

```
scripts/features/windows.mjs        fit to viewport, maximize toggle, re-fit on resize
scripts/features/ui-touch.mjs       long-press → contextmenu outside the map
scripts/features/drag-drop.mjs      optional touch → HTML5 drag-and-drop helper
scripts/features/ui-sizing.mjs      CSS-only feature (core UI touch targets)
scripts/systems/dnd5e/sheets.mjs    CSS-only feature, dnd5e only
scripts/core/foundry-adapter.mjs    + window helpers (Task 1)
scripts/core/settings.mjs           + FEATURE_DEFAULTS, new ids
styles/touch-gm.css, lang/en.json, docs/ipad-checklist.md
tests/features/{windows,ui-touch,drag-drop}.test.mjs, tests/systems/dnd5e-sheets.test.mjs, tests/styles.test.mjs
```

---

### Task 1: Settings for new features + adapter window helpers

**Files:** Modify `scripts/core/settings.mjs`, `scripts/core/foundry-adapter.mjs`, `tests/helpers/fake-adapter.mjs`, `lang/en.json`; Test `tests/core/settings.test.mjs`, `tests/core/foundry-adapter.test.mjs`.

**Interfaces — Produces:**
- `FEATURE_IDS` += `"windows","ui-touch","drag-drop","ui-sizing","dnd5e-sheets"`; `FEATURE_DEFAULTS = { "drag-drop": false }` (others true); the `feature-<id>` setting default = `FEATURE_DEFAULTS[id] ?? true`. Bootstrap's `isOn` uses the same default.
- Adapter (normalizes ApplicationV1 + V2):
  - `openApps() -> object[]` — `foundry.applications.instances.values()` (VERIFY) plus `Object.values(ui.windows)`.
  - `appElement(app) -> HTMLElement|null` — `app.element` (V2) or `app.element?.[0]` (V1 jQuery).
  - `appPosition(app) -> {left, top, width, height}` — numbers from `app.position`; `width/height` fall back to the element's `offsetWidth/offsetHeight` when `"auto"`.
  - `setAppPosition(app, pos)` — `app.setPosition(pos)`.
  - `isMinimized(app) -> boolean` — `app.minimized` (V2 getter) or `app._minimized` (V1).
  - `restoreApp(app) -> Promise` — `app.maximize()` (AppV2/V1 both name "restore from minimized" `maximize`).
  - `viewport() -> {w, h}` — `innerWidth/innerHeight`.
- Fake adapter mirrors all six with defaults (`openApps: []`, `appPosition: app => app.position`, `viewport: {w:1180,h:820}`, …).

- [ ] **Step 1: failing tests** — settings: `drag-drop toggle defaults off, the rest on`; adapter: `appElement unwraps jQuery for V1 apps`, `appPosition falls back to element size for "auto"`, `openApps lists V2 instances and V1 windows`, `isMinimized reads V2 and V1 flags`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** `npx vitest run tests/core` → PASS.
- [ ] **Step 5: Commit** — `feat: settings and adapter helpers for stage 2`

### Task 2: Windows feature

**Files:** Create `scripts/features/windows.mjs`; Modify `scripts/main.mjs`, `styles/touch-gm.css`, `lang/en.json`, `docs/ipad-checklist.md`; Test `tests/features/windows.test.mjs`.

**Interfaces — Produces:**
- `fitPosition({left, top, width, height}, {w, h}, margin = 8) -> null | Partial<{left, top, width, height}>` — `null` when already inside; otherwise width ≤ `w - 2*margin`, height ≤ `h - 2*margin`, left/top clamped so the whole window is inside the margins. Only changed keys are returned.
- `createWindowsFeature() -> Feature` (`id: "windows"`):
  - Hooks `renderApplicationV2` and `renderApplication` (VERIFY names): on an app's first render (WeakSet of seen apps) → `fitPosition` → `setAppPosition` if needed; on every render → ensure one `button.header-control.tgm-maximize` exists in the header, inserted before the close button (or appended to the header).
  - Maximize toggle: not maximized → remember `appPosition` in a WeakMap, `await restoreApp(app)` if minimized, then `setAppPosition(app, { left: 8, top: 8, width: w - 16, height: h - 16 })`, add `.tgm-maximized` to the element; maximized → `setAppPosition(app, saved)`, remove class.
  - `window` `resize` (also covers rotation) → for every `openApps()` that is not maximized, apply `fitPosition`; maximized ones get re-maximized to the new viewport.
  - CSS (`.tgm-f-windows`): header buttons and `.window-header` min-height 44 px; `.window-header, .window-resize-handle { touch-action: none }` (lets Foundry's pointer-driven drag/resize work by touch); resize handle ≥ 32 px; `.window-content { overscroll-behavior: contain }`.

- [ ] **Step 1: failing tests**

```js
test.each([
  [{ left: 10, top: 10, width: 400, height: 300 }, { w: 1180, h: 820 }, null],
  [{ left: 900, top: 10, width: 400, height: 300 }, { w: 1180, h: 820 }, { left: 772 }],
  [{ left: 10, top: 10, width: 1400, height: 1000 }, { w: 1180, h: 820 }, { left: 8, top: 8, width: 1164, height: 804 }],
  [{ left: -50, top: -20, width: 400, height: 300 }, { w: 1180, h: 820 }, { left: 8, top: 8 }]
])("fitPosition %#", (pos, vp, want) => expect(fitPosition(pos, vp)).toEqual(want));
test("first render fits an oversized window", …);           // setAppPosition called once with the fit
test("re-render doesn't move a window the user placed", …);   // second render: no setAppPosition
test("adds one maximize button before close", …);           // twice-rendered → 1 button, previousSibling of close
test("maximize fills the screen and restore returns the previous position", …);
test("maximize restores a minimized window first", …);      // restoreApp called before setAppPosition
test("viewport resize re-fits open windows", …);            // openApps [app at left 900] + viewport 1024 → setAppPosition({left: 616})
test("disable removes maximize buttons and stops listening", …);
```

- [ ] **Step 2–4:** FAIL → implement → `npx vitest run tests/features/windows.test.mjs` PASS.
- [ ] **Step 5: Commit** — `feat: windows fit the iPad screen and can be maximized`

### Task 3: UI long-press → right-click menu

**Files:** Create `scripts/features/ui-touch.mjs`; Modify `scripts/main.mjs`, `styles/touch-gm.css`, `lang/en.json`, `docs/ipad-checklist.md`; Test `tests/features/ui-touch.test.mjs`.

**Interfaces — Produces:** `createUiTouchFeature({ now, setTimer, clearTimer } = {}) -> Feature` (`id: "ui-touch"`):
- Passive `window` listeners (capture) for `pointerdown/move/up/cancel` with `pointerType` `touch` or `pen`; ignored when the target is inside `#board`, `.tgm-bar`, or is/inside a text field (Global Constraints).
- One tracked pointer at a time. On down: show `.tgm-press-ring`, start a timer of `settings.get("longPressMs", 500)`. Moving > 10 px, `pointercancel`, a second pointer, or `pointerup` before the timer → cancel (ring removed, nothing dispatched).
- Timer fires → dispatch on the down target `new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true, button: 2, buttons: 2, clientX, clientY })` (plus active modifier flags), remove ring, and arm a one-shot capture `click` swallower (`preventDefault` + `stopImmediatePropagation`) that expires after 600 ms.
- CSS (`.tgm-f-ui-touch`): `-webkit-touch-callout: none` on `#interface` and `.application` (not text fields), so iOS's own long-press callout doesn't cover Foundry's menu.

- [ ] **Step 1: failing tests**

```js
test("long-press on a sidebar entry opens its context menu", …);   // contextmenu at the entry with clientX/Y, button 2
test("a tap does nothing special", …);                             // no contextmenu
test("moving before the long-press cancels it", …);                // move 11 px → no contextmenu
test("pointercancel (scroll took over) cancels it", …);
test("the click after a long-press is swallowed, the next one isn't", …);
test("ignores the map, text fields and the bar", …);
test("Pencil long-press works too; mouse is ignored", …);
test("disable stops listening", …);
```

- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** — `feat: long-press opens right-click menus outside the map`

### Task 4: Touch drag-and-drop helper (off by default)

**Files:** Create `scripts/features/drag-drop.mjs`; Modify `scripts/main.mjs`, `styles/touch-gm.css`, `lang/en.json`, `docs/ipad-checklist.md`; Test `tests/features/drag-drop.test.mjs`.

**Interfaces — Produces:**
- `createDataTransfer() -> DataTransfer-like` — `new DataTransfer()` when available, else `{ data: Map, setData(t, v), getData(t) -> string, clearData(), types (getter), dropEffect: "move", effectAllowed: "all", setDragImage() {} }`.
- `dragEvent(type, { dataTransfer, clientX, clientY }) -> Event` — `new DragEvent(type, init)` when `DragEvent` exists and keeps the `dataTransfer`; otherwise a `MouseEvent` with `dataTransfer` defined via `Object.defineProperty`. `bubbles: true, cancelable: true`.
- `createDragDropFeature({ now, setTimer, clearTimer } = {}) -> Feature` (`id: "drag-drop"`):
  - `touchstart` (single touch) on an element matching/inside `[draggable="true"]` (not a text field, not `#board`) → pending; timer 350 ms.
  - `touchmove` before the timer by > 10 px → abandon (native scroll). After the timer, the first move > 10 px → start: `dragstart` on the source; if not `defaultPrevented`, show a ghost (`.tgm-drag-ghost`, clone of the source, `position: fixed`, `pointer-events: none`) and from then on `preventDefault()` every `touchmove` (non-passive listener).
  - During the drag: target = `document.elementFromPoint(x, y)` (ghost is `pointer-events: none`); on target change dispatch `dragleave` (old) + `dragenter` (new); every move dispatch `dragover` on the target and remember whether it was `defaultPrevented` ("accepted").
  - `touchend` → if accepted, `drop` on the target; always `dragend` on the source; remove ghost. `touchcancel` → `dragend` only, remove ghost.
  - The same `DataTransfer` object is used for every event of one drag.
  - CSS (`.tgm-f-drag-drop`): `[draggable="true"] { -webkit-user-drag: none; }` (so Safari's native drag doesn't fight the helper); `.tgm-drag-ghost { opacity: .75; z-index: 10001 }`.

- [ ] **Step 1: failing tests**

```js
test("hold then move starts a drag with data the source set", …);     // dragstart handler setData("text/plain", "x") → drop handler getData === "x"
test("a quick swipe never starts a drag", …);                        // move at 100 ms → no dragstart, touchmove not prevented
test("dragenter/dragover follow the finger", …);                     // elementFromPoint stub switches target → dragleave/dragenter order
test("no drop when the target didn't accept", …);                    // dragover not prevented → no drop, dragend fired
test("drop on #board reaches the canvas drop handler", …);           // board's dragover prevents → drop with clientX/Y
test("ghost removed on drop and on cancel", …);
test("createDataTransfer round-trips data without the browser class", …);
```

- [ ] **Step 2–4:** FAIL → implement → PASS. (jsdom has no `elementFromPoint` layout — stub `document.elementFromPoint` in tests.)
- [ ] **Step 5: Commit** — `feat: optional touch drag-and-drop helper`

### Task 5: Touch-sized core UI + dnd5e sheets (CSS features)

**Files:** Create `scripts/features/ui-sizing.mjs`, `scripts/systems/dnd5e/sheets.mjs`; Modify `scripts/main.mjs`, `styles/touch-gm.css`, `lang/en.json`, `docs/ipad-checklist.md`; Test `tests/systems/dnd5e-sheets.test.mjs`, `tests/styles.test.mjs`.

**Interfaces — Produces:**
- `createUiSizingFeature() -> Feature` (`id: "ui-sizing"`, CSS only: `requires: () => true`, empty enable/disable).
- `createDnd5eSheetsFeature() -> Feature` (`id: "dnd5e-sheets"`): `requires(ctx)` → `true` when `ctx.adapter.systemId() === "dnd5e"`, else `"only for the dnd5e system"`. CSS only.
- CSS `.tgm-f-ui-sizing` (VERIFY selectors on v14 DOM): sidebar tab buttons, scene control/tool buttons, chat control buttons, hotbar slots, directory entry rows, directory header buttons → min 44 px; context menu items (`#context-menu li`, VERIFY) min-height 44 px.
- CSS `.tgm-f-dnd5e-sheets .dnd5e2.sheet` (from dnd5e 6.1.2 `less/v2`): `.item-controls .item-control`, `[data-context-menu]`, `.config-button`, `.sheet-header-buttons button`, `.sheet-tabs` items, `slide-toggle` → min 40–44 px with larger font; `.item-controls` width grows to fit.

- [ ] **Step 1: failing tests** — `dnd5e sheets feature only runs on dnd5e`; styles: `ui-sizing rules exist for sidebar tabs, scene controls and context menu items`, `dnd5e rules cover item controls and context-menu buttons`.
- [ ] **Step 2–4:** FAIL → implement → `npm test && npm run lint` PASS.
- [ ] **Step 5: Commit** — `feat: touch-sized Foundry UI and dnd5e sheets`
- [ ] **Step 6:** bump `module.json` version to `0.3.0`; checklist "Windows & sheets" complete.
