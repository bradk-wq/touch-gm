# Touch GM — Stage 5 (Tablet layout) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline). Steps use `- [ ]`.

**Goal:** One-tap slide-out panels for live play: **Chat** and **Combat** open Foundry's own sidebar on that tab (tap again to tuck it away and get the whole map back); **Sheet** docks the selected token's actor sheet along the left edge and follows the selection.

**Architecture:** Panels are Foundry's own apps — the sidebar (`ui.sidebar.expand/collapse/changeTab`, v14 API) and the actor's own sheet (`actor.sheet`) positioned with `setPosition` — never rebuilt copies (spec). The on-screen tabs live in the modifier bar (already touch-sized, draggable, and kept clear of Foundry's UI), through a small extension point the bar exposes as `ctx.bar`. No edge swipes (Safari owns the left edge). Sidebar state is refreshed from the v14 hooks `collapseSidebar` and `changeSidebarTab`; selection from `controlToken`.

**Spec:** Stage 5 bullet. Constraints as before. New feature id `tablet-layout` (default on; requires the bar — unavailable with a reason when the bar is set to Never).

## Review Focus
1. **The user closes or moves things themselves:** closing the docked sheet with its ✕, collapsing the sidebar with Foundry's own button, or switching tabs there keeps the panel buttons' state right, and the next tap does the expected thing. → Task 3 tests.
2. **Nothing selected / several selected / token without an actor:** Sheet explains itself instead of failing; with several selected it uses the first. → Task 3 tests.
3. **Selection changes while the sheet panel is open:** the panel switches to the new token's sheet; deselecting everything leaves the current sheet open. → Task 3 tests.

---

### Task 1: Bar extension point
**Files:** Modify `scripts/features/modifier-bar.mjs`, `styles/touch-gm.css`; Test `tests/features/modifier-bar.test.mjs`.
- Produces: while enabled, `ctx.bar = { addButton({ id, html, label, onClick }) -> { element, setActive(boolean), remove() } }`; buttons go in a `.tgm-bar-panels` group at the top of the bar (after the grip), carry `data-tgm-panel="<id>"`, are ≥ 44 px, and toggle `.is-active`. `onClick` runs through `registry.guard("modifier-bar", …)` (async results logged). On disable `ctx.bar` is set to `null` and the buttons go with the bar.
- [ ] Tests (RED first): `addButton adds a panel button that calls onClick`, `setActive toggles the active class`, `remove takes the button away`, `ctx.bar is cleared on disable`.
- [ ] Implement → PASS. Commit `feat: modifier bar extension point for panel buttons`.

### Task 2: Adapter helpers for the sidebar and sheets
**Files:** Modify `scripts/core/foundry-adapter.mjs`, `tests/helpers/fake-adapter.mjs`; Test `tests/core/foundry-adapter.test.mjs`.
- Produces:
  - `sidebarState() -> { expanded: boolean, tab: string|null }` — `ui.sidebar.expanded`, `ui.sidebar.tabGroups?.primary ?? ui.sidebar.activeTab`.
  - `showSidebarTab(tab)` — `ui.sidebar.changeTab(tab, "primary")` then `ui.sidebar.expand()`.
  - `collapseSidebar()` — `ui.sidebar.collapse()`.
  - `controlledActor() -> Actor|null` — first of `canvas.tokens.controlled` with an `actor`.
  - `sheetOf(actor) -> app|null` — `actor.sheet`.
  - `renderApp(app) -> Promise` — `app.render(true)`; `closeApp(app) -> Promise` — `app.close()`; `isRendered(app) -> boolean` — `!!app?.rendered`.
- Fake: `sidebarState` from a mutable `{ expanded: true, tab: "chat" }`, `showSidebarTab`/`collapseSidebar` mutate it; `controlledActor: () => null`; `sheetOf: a => a?.sheet ?? null`; `renderApp: async app => { app.rendered = true; }`; `closeApp: async app => { app.rendered = false; }`; `isRendered: app => !!app?.rendered`.
- [ ] Tests (RED first): `sidebar helpers drive ui.sidebar`, `controlledActor skips tokens without an actor`, `render/close/isRendered wrap the app`, `sidebar helpers are safe without ui.sidebar`.
- [ ] Implement → PASS. Commit `feat: adapter helpers for the sidebar and sheets`.

### Task 3: Tablet layout feature
**Files:** Create `scripts/features/tablet-layout.mjs`; Modify `scripts/core/settings.mjs`, `scripts/main.mjs`, `styles/touch-gm.css`, `lang/en.json`, `docs/ipad-checklist.md`, `module.json` (0.6.0); Test `tests/features/tablet-layout.test.mjs`.
- Produces `createTabletLayoutFeature() -> Feature` (`id: "tablet-layout"`); `requires(ctx)` → `true` if `ctx.bar`, else `"needs the on-screen bar (Settings → On-screen Shift/Ctrl/Alt bar)"`. Must be registered after the modifier bar.
- Buttons (via `ctx.bar.addButton`): `chat` (`fa-comments`), `combat` (`fa-swords`), `sheet` (`fa-id-card`).
- Chat / Combat: if `sidebarState()` is expanded on that tab → `collapseSidebar()`; else `showSidebarTab(tab)`. Active = expanded && tab matches. Refresh on `collapseSidebar` and `changeSidebarTab` hooks and after each tap.
- Sheet: if a docked sheet is open (`isRendered`) → `closeApp` it, clear state. Else `controlledActor()`; none → `notify.info(t("TOUCHGM.Panels.SelectToken"))`; otherwise `renderApp(sheet)`, then `setAppPosition(sheet, { left: 8, top: 8, width: min(480, floor(w * 0.45)), height: h - 16 })` and add `.tgm-docked` to its element. Active = a docked sheet is rendered (checked on every refresh, so closing it with its ✕ is noticed).
- Follow selection: on `controlToken(token, controlled)` with `controlled === true`, while a docked sheet is rendered and `token.actor` differs → close the old one, open and dock the new one. Deselect (`controlled === false`) leaves it.
- CSS: `.tgm-docked` gets a shadow; `.tgm-bar-panels` separated from the modifier buttons.
- [ ] Tests (RED first): `chat opens the chat tab, a second tap tucks the sidebar away`, `combat switches tabs when the sidebar is open on chat`, `button state follows Foundry's own collapse and tab changes`, `sheet docks the selected token's sheet on the left`, `sheet without a selection explains itself`, `closing the docked sheet with its ✕ resets the button`, `the panel follows a new selection`, `deselecting leaves the sheet`, `unavailable without the bar`, `disable removes the buttons and hooks`.
- [ ] Implement → `npm test && npm run lint` PASS. Commit `feat: tablet layout — slide-out chat, combat and sheet panels`.
