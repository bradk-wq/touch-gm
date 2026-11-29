# Touch GM — run Foundry VTT as GM from an iPad (design + build plan)

> Working name "Touch GM" (id `touch-gm`) is my placeholder — check the Foundry package list for clashes before publishing.
> **[user]** = the user decided it in conversation. **[my call]** = my proposal, open to correction.

## Context
The user GMs Foundry VTT and wants to run the whole game — prep and live play — **from an iPad only**.
Today every part is painful on iPad: map & tokens, windows & sheets, combat & rolling, scene setup tools.
Foundry core has almost no touch support on v14 (long-press→right-click, hover alternatives and sidebar
touch drag-drop are open requests; an official "Mobile Support" epic #14891 opened Oct 2026, 0/7 done).
Existing modules don't cover it: Touch VTT (GPL-3.0) is stalled on v14 and untested on iPad; Swipe VTT is
CC-BY-NC and player/drawer-focused; VE Mobile (MIT, v14) replaces the UI and is "best effort" on iPad;
Mobile Improvements (MIT) is v13 and depends on Touch VTT.
Intended outcome: **the best iPad GM experience that doesn't break** when Foundry or dnd5e update.

## Goals
- Every GM task in Foundry doable on iPad **[user]**: map/tokens, windows/sheets, combat/rolling, scene setup.
- Works with **fingers, Apple Pencil, and Magic Keyboard/trackpad** **[user]**.
- **dnd5e**-tuned **[user]**; system-agnostic core still loads for other systems, dnd5e pieces only when `game.system.id === "dnd5e"` **[my call]**.
- Best experience **and** robustness **[user: "best experience without it breaking"]**.
- Built for the user's game first, clean enough to **publish later** **[user]**.

## Non-goals
- Phone layouts; player-specific features (players on touch benefit incidentally).
- Tuning for systems other than dnd5e.
- A native app or companion app; offline play.
- Foundry < v14.

## Anti-goals (failure even if it "works")
- A Foundry/dnd5e update breaks the game or a session, instead of just disabling one feature.
- Anything written to world data (flags, world settings) — turning the module off must leave everything as it was.
- Any behaviour change for desktop clients.
- iPad tab crashes from memory on normal scenes.
- Copying GPL (Touch VTT) or CC-BY-NC (Swipe VTT) code. Learn from ideas only; MIT code (VE Mobile, Mobile Improvements) may be borrowed **with credit**.

## Constraints
- **Foundry v14** (stable 14.370, Nov 2 2026 — verify). `module.json`: minimum `14`, verified `14.370`. dnd5e 6.x (v14-only; 6.1.2 needs ≥14.367).
- **iPadOS Safari/WebKit** (all iPad browsers are WebKit outside the EU). Foundry officially lists Safari as unsupported → some risk can't be designed away.
- iOS Safari facts: long-press does **not** fire `contextmenu` (must time it ourselves); trackpad right-click does; `user-scalable=no` is ignored (use `touch-action`); edge-swipe-back can't be disabled by API; canvas/WebGL memory caps can kill the tab.
- **Foundry can't run in this container** (license). Automated tests here; on-device checks by the user.
- **Network:** foundryvtt.com (API docs, release notes) and foundryvtt.wiki are blocked in this environment; GitHub is reachable (dnd5e source, libWrapper). Foundry core source is not on GitHub.
- Dependency: **libWrapper** (required; v14-verified 1.13.5.1) for every patch of Foundry internals **[my call]**.
- **Target device: iPad Air (M-series)** **[user]** — I believe ~8 GB RAM (verify for their model). Performance defaults tuned for that, adjustable. Pencil hover = best-effort (depends on Air model + Pencil).
- **World runs Token Action HUD** **[user]**; no Midi-QOL. TAH must keep working and be touch-sized; our long-press/HUD changes must not fight it.
- **Foundry v14 client source:** the user will share it from their licensed install **[user]** (method TBD: private GitHub repo or connected computer). The adapter is written against the real source, not guesses.

## Approaches
- **A. Touch layer on Foundry's normal UI — CHOSEN [user].** Translate touch/Pencil into what Foundry already understands, add an on-screen modifier bar, size UI for touch, fit windows, tune dnd5e, iPad performance preset. Keeps every core tool and other modules working; each piece can retire when core adds its own. Risk: depends on some Foundry internals → mitigated by the robustness rules below.
- **B. Separate tablet UI (VE Mobile style).** Best live-play feel, but every GM tool (walls, lights, tiles, levels, regions) must be rebuilt and other modules' UI disappears — fights "everything on iPad" and "doesn't break". Rejected. A B-style *layout* is added later on top of A, using Foundry's own windows **[user]**.
- **C. Fork Touch VTT and port to v14.** Fastest start, but forces GPL on publish, inherits stalled v14 work and no iPad testing. Rejected.

## Design

### Robustness rules (apply to every feature) **[my call, from user's "without it breaking"]**
1. **One adapter file** (`scripts/core/foundry-adapter.mjs`) holds every reference to Foundry internals (class paths, private methods, libWrapper registrations). Everything else uses public APIs: hooks, `CONFIG`, settings, keybindings, DOM events.
2. **Feature registry with self-checks.** Each feature = `{id, requires(), enable(), disable()}`. `requires()` verifies what it relies on exists (e.g. method present, hook fired). On failure or any thrown error during enable/runtime handler: feature disables itself, one `ui.notifications.warn` per session, details in console. Foundry keeps working.
3. **Safe mode:** client setting `Enable: Auto / On / Off`. Off = module does nothing on that device.
4. **Client-scope only.** All settings `scope: "client"`. No document flags, no world settings.
5. **Desktop untouched:** everything gated on activation; all CSS scoped under `body.touch-gm`.
6. **Version guard:** on load, if `game.release.version` > verified version, show a one-time reminder ("not yet checked against this Foundry version; use safe mode if something misbehaves").
7. **Memory guard:** iPad performance preset + heavy-scene warning (Stage 0).

### Activation **[my call]**
Auto = on when `navigator.maxTouchPoints > 1` and primary pointer is coarse (iPadOS reports as Mac, so UA sniffing is unreliable). Adds `body.touch-gm`. Hardware keyboard/trackpad keep working natively alongside.

### Input model **[user approved]**
- **Fingers navigate, Pencil acts like a mouse.**
  - Pencil (`pointerType: "pen"`): passed through as normal left-button mouse input → precise select, drag, box-select, wall drawing, ruler. Pencil hover (supported iPads) passes through as hover.
  - Finger, token layer: tap = select; double-tap = open sheet; drag on token = move; drag on empty = **pan**; pinch = zoom; two-finger drag = pan; **long-press = right-click** (token HUD / context menu) with a visible progress ring.
  - Finger, drawing-type layers (walls, lights, sounds, templates, tiles, drawings, regions): one-finger drag on empty = **draw/box-select** (left-drag), two fingers pan/zoom.
  - Core uses left long-press for **ping** — conflicts with long-press=right-click. Ping moves to Pencil long-press and a bar button (verify core ping trigger in v14 source).
- **Modifier bar** (floating, draggable, collapsible, left/right-hand setting): sticky **Shift / Ctrl / Alt** (tap = next action, double-tap = lock), plus quick actions: Target mode, Ping, Measure, Snap off, Undo, Delete selected, Escape. Virtual modifiers must be seen both via `event.shiftKey`-style flags and `game.keyboard` modifier checks (adapter). Covers dnd5e advantage/disadvantage/skip-dialog and multi-select. Auto-hides when a hardware key is pressed (setting).
- **UI outside the canvas:** finger long-press dispatches a synthetic `contextmenu` at the target (opens sidebar/directory menus via core `ContextMenu`), plus pointer `button: 2` where components listen for that (dnd5e target pills).
- **Drag-and-drop** (sidebar → canvas/sheets, items between sheets): touch→HTML5 DragEvent shim (candidate: `mobile-drag-drop` polyfill, MIT — verify license/fit), fallback "Place on map" action on long-press menu.

### Stages (each ends with an on-device checklist the user runs)
- **Stage 0 — Foundations:** repo, `module.json`, entry, feature registry + self-checks, safe mode, activation, settings, version guard, i18n file. **In-app diagnostics log** (feature status + captured errors, "Copy" button) since the user likely can't see the iPad console **[my call, from builder check]**. **GitHub release workflow + manifest-URL install from Stage 0** so install works on any host (self-hosted, Forge, Molten) **[my call]**. iPad browser setup: `touch-action`, callout/selection suppression on canvas & controls (not text inputs), `100dvh` layout, input font ≥16px (stops focus-zoom), home-screen web-app guidance. **Performance preset** (applied on first iPad launch with notice + revert: core performance mode, max FPS cap, other heavy client settings — builder picks exact values) and **heavy-scene warning**.
- **Stage 1 — Map & tokens:** gesture recognizer (pure module), canvas routing per input model, long-press→right-click, pinch/pan, Pencil passthrough, modifier bar, target/ping/measure modes, token rotation control on Token HUD, larger door/HUD hit targets.
- **Stage 2 — Windows & sheets:** windows open inside the viewport, large header/close/minimize, maximize button, larger resize handle, touch-draggable headers; ≥44pt hit targets for controls, sidebar tabs, HUD; synthetic contextmenu for UI; drag-drop shim; dnd5e sheet sizing.
- **Stage 3 — Combat & rolling:** combat tracker touch sizing (next turn, initiative, HP edit), dnd5e chat-card buttons and damage tray sizing, apply-to-selected/targeted reachable by touch, roll-mode access, modifier bar wired to dnd5e roll keys. **Token Action HUD** touch sizing + touch-draggable panel (checked from Stage 1 on, since it appears on token select).
- **Stage 4 — Scene setup tools:** scene controls & v14 Placeables Palette sizing, finger-draw behaviour per layer, wall chaining by touch (Ctrl via bar), light/sound/tile handles enlarged, snap toggle, touch-friendly file picker.
- **Stage 5 — Tablet layout [user: after touch basics]:** slide-out panels for combat tracker, chat, and selected token's sheet, opened by on-screen tabs (not edge swipes — Safari owns the left edge). Must use Foundry's own apps/sidebar tabs, not rebuilt copies.
- **Stage 6 — Publish prep (later):** README + screenshots, GitHub Actions release (zip + manifest), compatibility pass with popular modules, package listing.

### Settings (all client-scope)
Enable (Auto/On/Off) · finger drag on token layer (pan/select) · long-press duration (default 500 ms) · modifier bar (auto/always/never, side) · performance preset (apply/revert) · per-feature on/off.

## Tech & delivery **[my call]**
- Plain JavaScript ES modules + JSDoc, **no bundler** (what ships is what's tested; Foundry v14 loads ESM directly). Plain CSS with `@layer`. Vitest + jsdom for tests, ESLint.
- License: MIT. Credit any borrowed MIT code in README.
- Project folder: `/home/user/touch-gm` (git repo). Push to a GitHub repo the user creates; install on their Foundry via manifest URL from GitHub releases.
- Layout: `module.json`, `scripts/main.mjs`, `scripts/core/{feature-registry,foundry-adapter,activation,settings}.mjs`, `scripts/input/{gestures,modifiers,router}.mjs`, `scripts/features/<stage>/*.mjs`, `scripts/systems/dnd5e/*.mjs`, `styles/*.css`, `lang/en.json`, `tests/`, `docs/ipad-checklist.md`.

## Left to the builder
Gesture thresholds; exact CSS; heavy-scene heuristic; performance preset values; which internals to wrap (after reading v14 API docs/source); file layout beyond the adapter/feature split.

## Verification
- `npx vitest run`: gesture recognizer (tap/double/long/drag/pinch/two-finger), modifier state machine, router per layer & pointerType, feature registry (self-check failure → disabled + single notice, runtime error isolation), activation detection, version guard.
- `npx eslint .`
- Per stage: user runs `docs/ipad-checklist.md` on their iPad against their Foundry v14 + dnd5e world (and confirms a desktop client sees no change, and safe mode restores stock behaviour).
- Optional later: Playwright WebKit touch emulation against the user's server.

## Next steps after approval
1. Save this design to `/home/user/touch-gm/docs/superpowers/specs/2026-11-29-touch-gm-design.md` and init the repo.
2. Get the Foundry v14 client source from the user (private GitHub repo attached with `add_repo`, or their computer via Remote Control). Keep it out of the module repo.
3. Propose adding `foundryvtt.com` + `foundryvtt.wiki` to the environment's allowed hosts (research was blocked), so the builder can read v14 API docs and release notes.
4. Invoke `superpowers:writing-plans` for a task-level plan of Stage 0 + Stage 1, then build with TDD.
5. User creates an empty GitHub repo for the module (needed from Stage 0 for manifest-URL installs); we attach and push.
