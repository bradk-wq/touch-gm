# Touch GM — Stage 6 (Publish prep, no publishing) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline). Steps use `- [ ]`.

**Goal:** Make the module ready for the user to publish: it warns about other touch modules that would fight it, its manifest carries the links Foundry's package listing uses, and the docs explain install, every setting, safe mode, troubleshooting and releasing. Nothing is pushed or published (that needs the user's GitHub repo).

**Spec:** Stage 6 bullet ("README + screenshots, GitHub Actions release (zip + manifest), compatibility pass with popular modules, package listing"). Screenshots need a running Foundry → left to the user (placeholders listed in the README). The release workflow exists since Stage 0.

## Review Focus
1. **Conflict warnings are accurate and quiet:** only active modules count; the warning shows once per set of conflicting modules, not every load. → Task 1 tests.

---

### Task 1: Warn about other touch modules
**Files:** Create `scripts/core/conflicts.mjs`; Modify `scripts/core/foundry-adapter.mjs` (+ `activeModuleIds() -> string[]` = ids of `game.modules` with `active`), `tests/helpers/fake-adapter.mjs` (`activeModuleIds: () => []`), `scripts/core/settings.mjs` (hidden `conflictAck` String, default `""`), `scripts/core/bootstrap.mjs`, `scripts/ui/status-app.mjs`, `lang/en.json`; Test `tests/core/conflicts.test.mjs`, `tests/core/bootstrap.test.mjs`, `tests/ui/status-app.test.mjs`.
- `KNOWN_TOUCH_MODULES = { "touch-vtt": "Touch VTT", "mobile-improvements": "Mobile Improvements", "swipe-vtt": "Swipe VTT", "ve-mobile": "VE Mobile", "beavers-mobile": "Beaver's Mobile", "ipadviewportfix": "iPad Viewport Fix", "gaming-table": "Gaming Table" }` (ids from their foundryvtt.com package URLs).
- `findConflicts(activeIds) -> Array<{ id, name }>` (sorted by id).
- Bootstrap `start()` (active devices): conflicts → `notify.warn(t("TOUCHGM.Notify.Conflicts", { names }))` only when `conflictAck` ≠ the sorted id list joined by `,`; then store it. Status report/panel list them.
- [ ] Tests (RED first): `findConflicts lists only known modules`, `warns once per set of conflicting modules`, `a new conflicting module warns again`, `no warning without conflicts`, `status report lists conflicting modules`.
- [ ] Implement → PASS. Commit `feat: warn when another touch module is active`.

### Task 2: Release metadata + docs
**Files:** Modify `tools/prepare-release.mjs` (+ `bugs`, `readme`, `license`, `changelog` URLs), `tests/tools/prepare-release.test.mjs`, `module.json` (0.7.0), `README.md`; Create `CHANGELOG.md`, `docs/RELEASING.md`, `docs/package-listing.md`.
- `releaseManifest` adds `bugs = ${base}/issues`, `readme = ${base}#readme`, `license = ${base}/blob/main/LICENSE`, `changelog = ${base}/blob/main/CHANGELOG.md`.
- README: what it does (per area), requirements (Foundry v14, iPadOS Safari or home-screen app; dnd5e and Token Action HUD optional), install (manifest URL), first run (welcome, preset, Add to Home Screen), gestures cheat-sheet, the bar, panels, every setting (from `settings.mjs`/`lang/en.json`), safe mode, troubleshooting (status panel → Copy report), compatibility (other touch modules, TAH, dnd5e), known limits (not yet tested on a device; VERIFY items), screenshots to add, credits/licence (no third-party code included).
- `docs/RELEASING.md`: bump version, update `compatibility.verified` after testing a new Foundry version, run `npm test && npm run lint`, run `docs/ipad-checklist.md`, tag + GitHub release, check the manifest URL installs.
- `docs/package-listing.md`: title, short and long description, tags/categories, links — a draft for the user to paste into foundryvtt.com.
- [ ] Tests (RED first): `release manifest adds bugs/readme/license/changelog links`.
- [ ] Implement → `npm test && npm run lint` PASS. Commit `docs: user guide, changelog, release checklist, listing draft`.

### Task 3: Whole-project review
- [ ] Fresh reviewer (opus) over `main` since the first commit, focusing on cross-feature interactions (hub/canvas-touch/pencil/ui-touch/ui-modifiers/drag-drop/bar/tablet-layout), safe mode and desktop isolation, and release readiness. One TDD fix pass for Critical/Important; record; then stop the loop with a summary.
