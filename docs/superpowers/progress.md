# Touch GM — loop progress (single source of truth for each loop iteration)

Design (binding): `docs/superpowers/specs/2026-11-29-touch-gm-design.md`
User decisions on process (2026-11-29): run every remaining stage without stopping for check-ins;
inline ("native") execution; merge each finished stage into `main` locally; one fresh final review
per stage (most capable model) with one TDD fix pass. Plans don't need user review before execution.

## Definition of done
- Stages 2–5 built per the design, each merged into `main` with `npm test` + `npm run lint` green and a
  fresh whole-stage review whose Critical/Important findings were fixed test-first.
- Stage 6 publish prep done as far as possible without the user (README, docs, settings reference,
  release workflow, compatibility notes). Actually publishing/listing is left to the user.
- `docs/ipad-checklist.md` covers every feature.
- Then: stop the loop and send the user one summary (rulings, deferred minors, what's unverified).

## Per-stage recipe
1. No plan yet → research what the stage needs (Foundry v14 API docs at foundryvtt.com/api/v14, dnd5e
   source on GitHub), then superpowers:writing-plans → `docs/superpowers/plans/2026-11-29-touch-gm-stage-<N>.md`
   (keep the Stage 0–1 conventions: adapter-only Foundry access, ctx injection, feature registry, hub).
2. `git checkout -b feat/stage-<N>` from `main`; execute with superpowers:executing-plans (ledger in
   `.superpowers/sdd/…`; rulings recorded there).
3. Final review (fresh agent, opus) → re-grade → one TDD fix pass → `…-stage-<N>-record.md` → merge to
   `main` (fast-forward/merge, tests green on main) → delete branch → update this file.

## Stages
- [x] Stage 0 — Foundations (merged; record: `plans/2026-11-29-touch-gm-stage-0-1-record.md`)
- [x] Stage 1 — Map & tokens (merged; same record)
- [x] Stage 2 — Windows & sheets (merged; record: `plans/2026-11-29-touch-gm-stage-2-record.md`)
- [x] Stage 3 — Combat & rolling (merged; record: `plans/2026-11-29-touch-gm-stage-3-record.md`)
- [x] Stage 4 — Scene setup tools (merged; record: `plans/2026-11-29-touch-gm-stage-4-record.md`)
- [x] Stage 5 — Tablet layout (merged; record: `plans/2026-11-29-touch-gm-stage-5-record.md`)
- [x] Stage 6 — Publish prep (merged; record: `plans/2026-11-29-touch-gm-stage-6-record.md`; includes the whole-project review)

## Current step
Ralph loop running (docs/superpowers/backlog.md). Released from the user's Mac: v0.8.5, v0.8.6, v0.8.12 (pinch at zoom limits, steadier drag, cleanup on failed enable, damage-roll tooltips, sheet message, live settings), v0.8.15 (includes 0.8.13 wrapped bar sized to its buttons, 0.8.14 turn-off restores maximized windows, 0.8.15 file picker and palettes sized on v14). Also released: v0.8.16 (GM pause button). Also released: v0.8.17 (crash report for Safari reloading the page; user reported a crash when zooming in on the Duo). Also released: v0.8.18 (drag helper off by default on iPhone: Safari's own drag works on the Duo). Also released: v0.8.19 (preset re-applied after safe mode). Nothing unreleased. Loop stopped: only B20 (Duo crash, needs crash-trail readings) is open. The user is testing 0.8.12 on the Duo; still unanswered: does the v14 sidebar tab list scroll? Open backlog items left: none doable without the device or Foundry source.

## Waiting on the user (don't block on these; build around them)
- ~~GitHub repo~~ created: bradk-wq/touch-gm (private until the user makes it public); release v0.7.0 to be published by the user.
- Name of the private repo with Foundry v14 `client`/`common` source (to check everything marked VERIFY).
- On-device results from `docs/ipad-checklist.md` (nothing has run in Foundry or on an iPad yet).
If the user replies with any of these, handle it first in the next iteration.

## Never do in the loop
Push, publish, create remote repos, or change anything outside `/home/user/touch-gm` without the user
asking. Don't delete user work. Don't weaken tests to make them pass.

## Iteration log
- 2026-11-29: Stages 0–1 merged to `main` (217 tests). Loop started.
- 2026-11-29: Stage 2 researched (v14 AppV2/ContextMenu/DragDrop docs, dnd5e 6.1.2 less) and planned.
- 2026-11-29: Stage 2 Tasks 1–5 done (windows, long-press menus, drag-drop helper, sizing); 264 tests.
- 2026-11-29: Stage 2 reviewed (3 Important fixed test-first, 11 minors deferred) and merged to `main`; 269 tests.
- 2026-11-29: Stage 3 researched (dnd5e areKeysPressed reads downKeys; target-pill needs pointerup button 2; TAH drags by touch already) and planned.
- 2026-11-29: Stage 3 Tasks 1–3 done (full right-click on long-press, bar modifiers for dnd5e rolls, combat/chat/TAH sizing); 285 tests.
- 2026-11-29: Stage 3 reviewed (1 Critical + 4 Important fixed test-first, 5 minors deferred) and merged; 289 tests.
- 2026-11-29: Stage 4 researched (v14 ShapeControls#handles, controlIcon) and planned.
- 2026-11-29: Stage 4 Tasks 1–2 done (icon/handle snapping, scene-prep sizing); 297 tests.
- 2026-11-29: Stage 4 reviewed (4 Important fixed test-first, 4 minors deferred) and merged; 306 tests.
- 2026-11-29: Stage 5 researched (v14 Sidebar expand/collapse/changeTab, collapseSidebar/changeSidebarTab hooks) and planned.
- 2026-11-29: Stage 5 Tasks 1–3 done (bar extension point, sidebar/sheet adapter helpers, tablet layout panels); 325 tests.
- 2026-11-29: Stage 5 reviewed (3 Important fixed test-first, 6 minors deferred) and merged; 332 tests.
- 2026-11-29: Stage 6 Tasks 1–2 done (touch-module conflict warning, release links, README/user guide, changelog, releasing guide, listing draft); 340 tests; whole-project review started.
- 2026-11-29: Whole-project review (5 Important fixed test-first, 4 minors deferred); Stage 6 merged; 349 tests. Loop stopped.
- 2026-11-30: Repo bradk-wq/touch-gm created (private; session can't create public repos) and main pushed; release workflow now also runs on v* tag pushes. Repo visibility, releases and tag pushes are blocked for this session → user steps.
- 2026-12-24: iPhone Duo support (layout classes, map-aware sheet docking, take-turns sidebar, bar re-docks on fold, players' own sheet, iPhone drag-drop default); reviewed (5 Important fixed test-first); 378 tests; v0.8.0 on main. Release creation still blocked for this session.
- 2026-12-24: v0.8.0 published (assets module.json + module.zip, both workflow runs green, manifest verified).
- 2026-12-24: v0.8.1 — small-screen feature (user report: Foundry's 1024×768 warning repeating on the Duo); 388 tests; released and verified.
- 2026-12-24: v0.8.2 — sidebar tabs scroll (user report); 389 tests; released and verified.
- 2026-12-24: v0.8.5 and v0.8.6 released; release workflow race fixed (concurrency group).
- 2026-12-24: Loop: B4 (0.8.7), B5 (0.8.8), B6 (0.8.9), B9 (0.8.10), B8 (0.8.11), B10 (0.8.12) merged; v0.8.12 released from the user's Mac at their request; B14 + B7 (0.8.13) merged; 472 tests.
- 2026-12-24: B12 + B13 (0.8.14) merged; 481 tests. No open backlog item left that can be done without the device or Foundry source.
- 2026-12-24: Loop restarted by the user; VERIFY selectors checked against the server's Foundry 14.371 files (via the Mac, copies deleted): B15–B17 (0.8.15) merged; 500 tests.
- 2026-12-24: v0.8.15 released from the user's Mac at their request ("Publish"); manifest and zip verified.
- 2026-12-25: User couldn't find unpause on the Duo (no Space bar); B18 GM pause button (0.8.16) merged at their request; 513 tests.
- 2026-12-25: v0.8.16 released from the user's Mac at their request ("Publish"); manifest and zip verified.
- 2026-12-25: v0.8.17 released from the user's Mac at their request ("Publish"); manifest and zip verified.
- 2026-12-25: v0.8.18 released from the user's Mac at their request ("Publish"); manifest and zip verified. The user asked to continue the improvement loop.
- 2026-12-25: v0.8.19 released from the user's Mac at their request ("Publish"); manifest and zip verified.
