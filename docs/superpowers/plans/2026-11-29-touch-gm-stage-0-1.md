# Touch GM — Stage 0 (Foundations) + Stage 1 (Map & tokens) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Foundry v14 module that, on an iPad, turns finger/Pencil input on the map into what Foundry already understands (tap, drag, pan, pinch, long-press = right-click, on-screen Shift/Ctrl/Alt), with self-disabling features, a diagnostics panel, an iPad performance preset, and GitHub-release installs.

**Architecture:** Features are independent objects run by a registry that self-checks, isolates errors, and turns a broken feature off instead of breaking Foundry. Only `scripts/main.mjs`, `scripts/core/foundry-adapter.mjs` and `scripts/ui/status-app.mjs` may touch Foundry globals (enforced by ESLint); everything else receives a `ctx` object. Map input is intercepted in the capture phase on `window` for `pointerType` `touch`/`pen` on `#board` only, recognised by a pure gesture state machine, and re-emitted as synthetic `pointerType: "mouse"` events or `canvas.pan` calls — so Foundry's own handlers do the real work.

**Tech Stack:** Plain JavaScript ES modules + JSDoc (no bundler), plain CSS, Vitest + jsdom, ESLint (flat config), GitHub Actions + `gh` CLI for releases.

**Spec:** `docs/superpowers/specs/2026-11-29-touch-gm-design.md`

## Global Constraints

- Module id `touch-gm`, title `Touch GM` (working name). `module.json` compatibility: `minimum: "14"`, `verified: "14.370"`.
- Every setting `scope: "client"`. Never write document flags or world settings.
- All CSS selectors start with `body.touch-gm` and, for feature CSS, `body.touch-gm.tgm-f-<featureId>`. Desktop clients (module not active) see no change.
- Only `scripts/main.mjs`, `scripts/core/foundry-adapter.mjs`, `scripts/ui/status-app.mjs` may reference `game`, `canvas`, `ui`, `foundry`, `CONFIG`, `CONST`, `Hooks`, `libWrapper`.
- No libWrapper dependency until a task needs a wrapper (none in Stage 0–1).
- No code copied from Touch VTT (GPL-3.0) or Swipe VTT (CC-BY-NC-4.0). MIT license for this module.
- All user-facing strings in `lang/en.json` under `TOUCHGM.*`.
- Long-press default **500 ms**; movement slop **10 px**; double-tap snap **30 px / 400 ms**; modifier double-tap lock window **300 ms**; door tap snap radius **24 px**.
- Do not commit the user's Foundry source into this repo (it will live in a separate private location).

## Review Focus

1. **Typing must never break:** touches on inputs, textareas, chat, sheets and any element that is not `#board` pass through untouched. → test in Task 11 (`ignores touches outside #board`).
2. **No stuck drags or keys:** `pointercancel` (iOS system gesture, app switch) mid-drag ends the synthetic drag; Foundry clearing `downKeys` on blur doesn't desync the bar. → tests in Task 11 (`pointercancel ends synthetic drag`, `downKeys resynced after external clear`) and Task 10 (`beforeEmit runs before every dispatch`).
3. **Palms / third finger:** extra pointers during a two-finger gesture are ignored, view doesn't jump. → test in Task 8 (`ignores third pointer`).
4. **Scene switching / canvas not ready:** touches while `canvasReady()` is false do nothing and throw nothing; recogniser resets on `canvasTearDown`. → test in Task 11 (`ignores input while canvas not ready`).
5. **A failing feature gives the map back:** when the canvas-touch handler throws, its listeners are removed so touches reach Foundry natively again. → test in Task 11 (`failure removes listeners`).

---

## File Structure

```
module.json, package.json, eslint.config.js, vitest.config.js, LICENSE, README.md
lang/en.json
styles/touch-gm.css                     all module CSS, scoped per feature class
scripts/main.mjs                        Foundry hooks → settings, activation, ctx, registry
scripts/core/log.mjs                    ring-buffer diagnostics log + window error capture
scripts/core/feature-registry.mjs       feature lifecycle, self-checks, error isolation
scripts/core/activation.mjs             shouldActivate, isNewerVersion, needsVersionReminder
scripts/core/settings.mjs               MODULE_ID, SETTINGS defs, registerSettings
scripts/core/foundry-adapter.mjs        THE ONLY file using Foundry internals/APIs
scripts/ui/status-app.mjs               ApplicationV2 status/diagnostics panel
scripts/input/gestures.mjs              pure gesture state machine
scripts/input/view-math.mjs             pure pan/pinch view math
scripts/input/modifiers.mjs             pure Shift/Ctrl/Alt sticky state
scripts/input/synth.mjs                 synthetic mouse PointerEvent emitter
scripts/input/router.mjs                decideDragMode, snapToTargets
scripts/features/{browser,perf,canvas-touch,pencil,modifier-bar,token-hud}.mjs
tools/prepare-release.mjs               rewrites module.json for a release
.github/workflows/release.yml
docs/ipad-checklist.md                  on-device checks, one section per feature
tests/** (mirrors scripts/), tests/setup/pointer-event.mjs, tests/helpers/fake-adapter.mjs
```

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `module.json`, `eslint.config.js`, `vitest.config.js`, `LICENSE` (MIT), `README.md`, `lang/en.json`, `styles/touch-gm.css` (empty header comment), `scripts/main.mjs` (empty `export {}`), `tests/setup/pointer-event.mjs`, `tests/module-manifest.test.mjs`

**Interfaces:**
- Produces: `npm test` (= `vitest run`), `npm run lint` (= `eslint .`). Vitest `setupFiles: ["tests/setup/pointer-event.mjs"]`, which defines `globalThis.PointerEvent` (subclass of `MouseEvent` carrying `pointerId`, `pointerType`, `isPrimary`, `width`, `height`, `pressure`) only when missing.

- [ ] **Step 1: Write the failing test** `tests/module-manifest.test.mjs`

```js
import { readFileSync, existsSync } from "node:fs";
const m = JSON.parse(readFileSync("module.json", "utf8"));
test("manifest identity and compatibility", () => {
  expect(m.id).toBe("touch-gm");
  expect(m.compatibility).toMatchObject({ minimum: "14", verified: "14.370" });
});
test("every referenced file exists", () => {
  for (const p of [...m.esmodules, ...m.styles, ...m.languages.map(l => l.path)]) expect(existsSync(p)).toBe(true);
});
test("no libWrapper dependency yet", () => {
  expect(JSON.stringify(m.relationships ?? {})).not.toContain("lib-wrapper");
});
```

- [ ] **Step 2: Run to verify it fails** — `npx vitest run tests/module-manifest.test.mjs` → FAIL (module.json missing).
- [ ] **Step 3: Create the files.** `package.json`: `"type": "module"`, `"private": true`, devDependencies `vitest`, `jsdom`, `eslint`, `@eslint/js`, `globals` (latest stable). `module.json`: `id`, `title`, `description`, `version: "0.1.0"`, `compatibility`, `esmodules: ["scripts/main.mjs"]`, `styles: ["styles/touch-gm.css"]`, `languages: [{lang:"en", name:"English", path:"lang/en.json"}]`, `authors: [{name: "Touch GM authors"}]` (user can rename). ESLint: browser globals; `no-restricted-globals` for `game, canvas, ui, foundry, CONFIG, CONST, Hooks, libWrapper` in `scripts/**` with an override that allows them in the three permitted files.
- [ ] **Step 4: Run** `npm install && npm test && npm run lint` → all PASS, 0 lint errors.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "chore: scaffold touch-gm module"`

---

### Task 2: Diagnostics log + feature registry

**Files:**
- Create: `scripts/core/log.mjs`, `scripts/core/feature-registry.mjs`
- Test: `tests/core/log.test.mjs`, `tests/core/feature-registry.test.mjs`

**Interfaces:**
- Produces:
  - `createLog({ max = 200, now = Date.now } = {}) -> { add(level: "info"|"warn"|"error", source: string, message: string, detail?: string): void, entries(): Entry[], toText(): string, clear(): void }` where `Entry = { time: number, level, source, message, detail }`.
  - `captureWindowErrors(log, win = window, marker = "/modules/touch-gm/") -> () => void` — logs `error`/`unhandledrejection` events whose stack/filename contains `marker`; returns an unsubscribe.
  - `createRegistry({ log, notify: (msg: string) => void, t: (key: string, data?: object) => string, isOn: (id: string) => boolean }) -> Registry`
  - `Registry = { register(feature: Feature): void, enableAll(ctx): Promise<void>, disableAll(ctx): void, guard(id: string, fn: Function): Function, status(): Array<{ id, label, state: "off"|"unavailable"|"enabled"|"failed", reason?: string }> }`
  - `Feature = { id: string, label: string, requires(ctx): true | string, enable(ctx): void | Promise<void>, disable(ctx): void }` — a string from `requires` is the human reason it's unavailable.
  - On enable: `document.body.classList.add("tgm-f-" + id)`; on disable/fail: remove it (registry owns this, features don't).

- [ ] **Step 1: Write failing tests**

```js
// log
test("ring buffer keeps last max entries", () => { const l = createLog({ max: 2 }); l.add("info","a","1"); l.add("info","a","2"); l.add("info","a","3"); expect(l.entries().map(e => e.message)).toEqual(["2","3"]); });
test("toText includes level, source and message", () => { const l = createLog({ now: () => 0 }); l.add("error","canvas-touch","boom","stack"); expect(l.toText()).toMatch(/error.*canvas-touch.*boom/); });
test("captureWindowErrors only keeps our errors", () => { /* dispatch ErrorEvent with filename .../modules/touch-gm/x.mjs and one with other path → 1 entry */ });
// registry
test("off feature is never enabled", async () => { /* isOn → false; enable spy not called; status state "off" */ });
test("requires string marks unavailable with reason", async () => { /* requires → "no canvas" → state "unavailable", reason "no canvas" */ });
test("enable throwing marks failed, notifies once, removes body class", async () => { /* notify called 1x; state "failed"; body lacks tgm-f-x */ });
test("guard isolates runtime errors and disables the feature", async () => { /* guarded fn throws → disable called, state "failed", log has error entry, returns undefined */ });
test("a failed feature does not stop the others", async () => { /* features a (throws) and b → b enabled */ });
test("enabled feature gets body class", async () => { /* body has tgm-f-b */ });
```

- [ ] **Step 2: Run** `npx vitest run tests/core` → FAIL (modules missing).
- [ ] **Step 3: Implement** both files. Failure path: log `error` with `err.stack`, call `feature.disable(ctx)` inside its own try/catch, set state `failed`, call `notify(t("TOUCHGM.Notify.FeatureFailed", { label }))` once per feature.
- [ ] **Step 4: Run** `npx vitest run tests/core` → PASS.
- [ ] **Step 5: Commit** — `git commit -am "feat: diagnostics log and self-checking feature registry"` (add new files first).

---

### Task 3: Activation, version guard, settings

**Files:**
- Create: `scripts/core/activation.mjs`, `scripts/core/settings.mjs`
- Modify: `lang/en.json` (setting names/hints)
- Test: `tests/core/activation.test.mjs`, `tests/core/settings.test.mjs`

**Interfaces:**
- Produces:
  - `shouldActivate({ mode: "auto"|"on"|"off", maxTouchPoints: number, anyCoarse: boolean }) -> boolean` — auto = `maxTouchPoints > 1 && anyCoarse` (`matchMedia("(any-pointer: coarse)")`).
  - `isNewerVersion(a: string, b: string) -> boolean` — numeric dot-segment compare.
  - `needsVersionReminder({ current, verified, lastAck }) -> boolean` — true when `current` newer than `verified` and `current !== lastAck`.
  - `MODULE_ID = "touch-gm"`; `FEATURE_IDS = ["browser","perf","canvas-touch","pencil","modifier-bar","token-hud"]`.
  - `SETTINGS` keys: `enabled` (String auto/on/off, default `"auto"`, requiresReload), `fingerDrag` (String `"pan"|"select"`, default `"pan"`), `longPressMs` (Number 300–1200 step 50, default 500), `modifierBar` (String auto/always/never, default `"auto"`), `barSide` (String left/right, default `"right"`), `feature.<id>` (Boolean, default true, requiresReload) for each `FEATURE_IDS`; hidden (`config: false`): `barPosition` (Object, default `null`), `presetBackup` (Object, default `null`), `presetApplied` (Boolean, default false), `lastVersionAck` (String, default `""`), `welcomed` (Boolean, default false).
  - `registerSettings(api: { register(ns, key, data), registerMenu?(ns, key, data) }) -> void` — every entry gets `scope: "client"`.

- [ ] **Step 1: Write failing tests**

```js
test.each([
  ["on", 0, false, true], ["off", 5, true, false], ["auto", 5, true, true],
  ["auto", 5, false, false], ["auto", 0, true, false], ["auto", 1, true, false],
])("shouldActivate(%s, %i, %s) = %s", (mode, maxTouchPoints, anyCoarse, want) => expect(shouldActivate({ mode, maxTouchPoints, anyCoarse })).toBe(want));
test("isNewerVersion", () => { expect(isNewerVersion("14.371","14.370")).toBe(true); expect(isNewerVersion("14.370","14.370")).toBe(false); expect(isNewerVersion("15","14.370")).toBe(true); expect(isNewerVersion("14.99","14.370")).toBe(false); });
test("reminder only once per new version", () => { expect(needsVersionReminder({ current:"14.371", verified:"14.370", lastAck:"" })).toBe(true); expect(needsVersionReminder({ current:"14.371", verified:"14.370", lastAck:"14.371" })).toBe(false); });
test("every setting is client scope", () => { const calls = []; registerSettings({ register: (...a) => calls.push(a) }); expect(calls.length).toBeGreaterThan(10); for (const [, , d] of calls) expect(d.scope).toBe("client"); });
test("a toggle per feature", () => { /* keys include feature.canvas-touch … feature.token-hud */ });
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `npx vitest run tests/core` → PASS.
- [ ] **Step 5: Commit** — `feat: activation rules, version guard, client settings`

---

### Task 4: Foundry adapter + fake adapter

**Files:**
- Create: `scripts/core/foundry-adapter.mjs`, `tests/helpers/fake-adapter.mjs`
- Test: `tests/core/foundry-adapter.test.mjs` (fake globals object passed in)

**Interfaces:**
- Produces: `createFoundryAdapter(g = globalThis) -> Adapter`. Every method is a thin call; `probe()` reports what exists. Implementation sources (from v14 API docs; re-verify against the user's v14 source when available, list mismatches in the PR):

| Method | Calls |
|---|---|
| `versionInfo() -> {current, verified}` | `game.release.version`, `game.modules.get("touch-gm").compatibility.verified` |
| `systemId() -> string` | `game.system.id` |
| `notify(level, message)` | `ui.notifications[level](message)` |
| `localize(key, data?) -> string` | `game.i18n.format` / `localize` |
| `onHook(name, fn) -> off()` | `Hooks.on` / `Hooks.off(name, id)` |
| `whenCanvasReady(fn) -> off()` | call `fn()` now if `canvas.ready`, and on every `canvasReady` |
| `canvasReady() -> boolean` | `!!canvas?.ready` |
| `boardElement() -> HTMLElement\|null` | `document.getElementById("board")` |
| `clientToCanvas(p)`, `canvasToClient(p)` | `canvas.canvasCoordinatesFromClient`, `canvas.clientCoordinatesFromCanvas` |
| `getView() -> {x,y,scale}` | `canvas.stage.pivot.x/y`, `canvas.stage.scale.x` |
| `screenCenter() -> {x,y}` | `innerWidth/2`, `innerHeight/2` |
| `pan({x,y,scale})` | `canvas.pan` |
| `ping(canvasPoint)` | `canvas.ping` |
| `activeLayerName()`, `activeToolName()` | `canvas.activeLayer.options.name`, `ui.controls.tool?.name` |
| `activateTool(control, tool)`, `toolNames(control) -> string[]` | `ui.controls.activate({control, tool})`, `Object.keys(ui.controls.controls[control].tools)` |
| `placeableAt(canvasPoint) -> boolean` | any `canvas.activeLayer.placeables` with `visible && bounds.contains(x,y)` |
| `doorControlPoints() -> {x,y}[]` (client coords) | centres of `canvas.controls.doors.children` via `canvasToClient` |
| `setModifierKeys({shift,ctrl,alt})` | add/remove `KeyboardManager.MODIFIER_CODES[MODIFIER_KEYS.X][0]` in `game.keyboard.downKeys` |
| `pressKey(code, {shift,ctrl,alt}?)` | `KeyboardManager.emulateKeypress(false, code, …)` then `(true, code, …)` |
| `confirm({title, content}) -> Promise<boolean>` | `foundry.applications.api.DialogV2.confirm` |
| `setDoubleClickTime(ms) -> previousMs` | `MouseInteractionManager.DOUBLE_CLICK_TIME_MS` |
| `rotateToken(token, delta)` | `token.rotate(token.document.rotation + delta)` |
| `sceneInfo() -> {width, height, backgroundSrc, tileSrcs: string[], videoCount} \| null` | `canvas.scene`, `canvas.dimensions` |
| `hasSetting(k)`, `getSetting(k)`, `setSetting(k, v)` | `game.settings.settings.has(k)`, `game.settings.get/set(ns, key)` (k = `"ns.key"`) |
| `perfModeValue(name) -> number` | `CONST.CANVAS_PERFORMANCE_MODES[name]` |
| `reload()` | `foundry.utils.debouncedReload()` |
| `probe() -> Array<{name: string, ok: boolean}>` | one entry per row above that depends on a Foundry symbol |

  - `KeyboardManager` = `foundry.helpers.interaction.KeyboardManager`; `MouseInteractionManager` = `foundry.canvas.interaction.MouseInteractionManager`.
  - `createFakeAdapter(overrides = {}) -> Adapter & { calls: Array<[method, ...args]> }` — same method names, sensible defaults (`canvasReady: true`, identity coordinate transforms, `getView: {x:0,y:0,scale:1}`, `screenCenter: {x:500,y:400}`, `activeLayerName: "tokens"`, `activeToolName: "select"`, `placeableAt: false`, `probe: []`), records every call.

- [ ] **Step 1: Write failing tests** — with a fake `g` (plain objects for `game`, `canvas`, `ui`, `foundry`, `Hooks`, `document`):

```js
test("setModifierKeys adds and removes codes", () => { a.setModifierKeys({ shift: true }); expect(g.game.keyboard.downKeys.has("ShiftLeft")).toBe(true); a.setModifierKeys({}); expect(g.game.keyboard.downKeys.has("ShiftLeft")).toBe(false); });
test("pressKey emulates down then up", () => { a.pressKey("Escape"); expect(emulate.mock.calls.map(c => c[0])).toEqual([false, true]); });
test("whenCanvasReady fires immediately when ready and on hook", () => { /* fn called 1x now, again after Hooks canvasReady */ });
test("setDoubleClickTime returns previous and sets", () => { expect(a.setDoubleClickTime(400)).toBe(250); expect(MIM.DOUBLE_CLICK_TIME_MS).toBe(400); });
test("probe marks missing symbols", () => { delete g.canvas.ping; expect(a.probe().find(p => p.name === "canvas.ping").ok).toBe(false); });
test("methods don't throw when canvas is null", () => { g.canvas = null; expect(a.canvasReady()).toBe(false); expect(a.placeableAt({x:0,y:0})).toBe(false); expect(a.sceneInfo()).toBe(null); });
test("fake adapter has every real adapter method", () => { expect(Object.keys(createFakeAdapter()).sort()).toEqual(expect.arrayContaining(Object.keys(a))); });
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** both files. **Step 4: Run** `npx vitest run tests/core && npm run lint` → PASS, 0 errors (lint proves no other file used globals).
- [ ] **Step 5: Commit** — `feat: foundry adapter (single home for Foundry API use)`

---

### Task 5: Main wiring, browser setup, status panel

**Files:**
- Create: `scripts/features/browser.mjs`, `scripts/ui/status-app.mjs`
- Modify: `scripts/main.mjs`, `styles/touch-gm.css`, `lang/en.json`
- Create: `docs/ipad-checklist.md` (sections "Install", "Safe mode", "Browser setup", "Status panel")
- Test: `tests/features/browser.test.mjs`, `tests/ui/status-app.test.mjs`

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
  - `ctx = { moduleId, adapter, settings: { get(key), set(key, value) }, log, notify: { info(msg), warn(msg) }, t(key, data?), registry, input }` built in `main.mjs`; `input` is filled by Task 9 (`{ modifiers, armed: null | "ping" }`) — create it here as `{ modifiers: null, armed: null }`.
  - `main.mjs`: on `init` → `registerSettings(game.settings)`, compute `shouldActivate` with `navigator.maxTouchPoints` and `matchMedia("(any-pointer: coarse)")`, if active add `body.touch-gm`, create adapter/log/registry/ctx, `captureWindowErrors`, register features (import list), `game.settings.registerMenu("touch-gm","status",{ type: StatusApp, restricted: false, icon: "fa-solid fa-tablet-screen-button" })` always (so safe mode can be undone). On `ready` (if active) → `registry.enableAll(ctx)`, version reminder (`needsVersionReminder` → `notify.warn` + set `lastVersionAck`), first-run welcome (`welcomed`) mentioning Settings → Touch GM and Add to Home Screen.
  - `createBrowserFeature() -> Feature` (`id: "browser"`): enable rewrites `<meta name="viewport">` content to add `maximum-scale=1` (stops focus-zoom; keep original to restore on disable). CSS under `.tgm-f-browser`: `#board { touch-action: none }`; `user-select:none; -webkit-touch-callout:none` on `#board, #controls, #hud, #navigation, #players, #hotbar, .window-header`; `body { height: 100dvh }`.
  - `renderStatusHTML({ status, probe, entries, preset }) -> string` (HTML-escapes all text), `statusReport({ status, probe, entries, versionInfo, userAgent }) -> string` (plain text for Copy), and `createStatusAppClass(ctx) -> class extends ApplicationV2` (`id: "touch-gm-status"`, overrides `_renderHTML` / `_replaceHTML`; buttons: Copy report → `navigator.clipboard.writeText`, Clear log). Task 6 adds the preset buttons.
  - Browser note: the spec suggested input font ≥ 16 px to stop focus-zoom; `maximum-scale=1` does the same without resizing sheet text. If focus-zoom still happens on the device, add the 16 px rule under `.tgm-f-browser`.

- [ ] **Step 1: Write failing tests**

```js
test("browser enable adds maximum-scale and disable restores", () => { /* meta content "width=device-width, initial-scale=1" → includes "maximum-scale=1" → restored exactly */ });
test("browser requires a viewport meta", () => { /* no meta → requires returns string */ });
test("status HTML escapes log text", () => { expect(renderStatusHTML({ status: [], probe: [], entries: [{ level:"error", source:"x", message:"<img onerror=1>", time:0 }] })).not.toContain("<img"); });
test("status HTML lists each feature state", () => { /* "canvas-touch" + "failed" present */ });
test("report includes versions, user agent, failed probes", () => { /* contains "14.370", UA, "canvas.ping: missing" */ });
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `npm test && npm run lint` → PASS.
- [ ] **Step 5: Commit** — `feat: module wiring, browser setup, status panel`

---

### Task 6: Performance preset + heavy-scene warning

**Files:**
- Create: `scripts/features/perf.mjs`
- Modify: `styles/touch-gm.css` (`.tgm-f-perf *{ backdrop-filter:none!important; -webkit-backdrop-filter:none!important }`), `scripts/ui/status-app.mjs` (Apply preset / Revert preset buttons + `renderStatusHTML` gains a preset section listing applied/skipped keys), `lang/en.json`, `docs/ipad-checklist.md` ("Performance")
- Test: `tests/features/perf.test.mjs`

**Interfaces:**
- Consumes: `ctx.adapter.{hasSetting,getSetting,setSetting,perfModeValue,sceneInfo,whenCanvasReady,reload}`, `ctx.settings`.
- Produces:
  - `PRESET = { "core.performanceMode": "MED", "core.maxFPS": 30, "core.pixelRatioResolutionScaling": false }` (string values resolved via `perfModeValue`).
  - `applyPreset(ctx) -> { applied: string[], skipped: string[] }` — skips keys where `hasSetting` is false; saves previous values to `presetBackup` (only if not already saved); sets `presetApplied`; asks to reload.
  - `revertPreset(ctx) -> void` — restores `presetBackup`, clears it, `presetApplied=false`.
  - `estimateSceneLoad(info) -> { heavy: boolean, reasons: string[] }` with thresholds `MAX_SIDE = 8192`, `MAX_PIXELS = 50_000_000`, `MAX_TILES = 150`, video background or `videoCount >= 3`. Reason keys: `"size"`, `"pixels"`, `"video"`, `"tiles"`.
  - `createPerfFeature() -> Feature` (`id: "perf"`): enable → `applyPreset` once if `!presetApplied` (+ info notice how to revert); `whenCanvasReady` → warn once per scene id per session if heavy.

- [ ] **Step 1: Write failing tests**

```js
test("applyPreset skips unknown keys and backs up old values", () => { /* hasSetting false for pixelRatio… → skipped; backup has old maxFPS 60 */ });
test("applyPreset twice keeps the original backup", () => { /* second call doesn't overwrite backup with preset values */ });
test("revertPreset restores and clears backup", () => { applyPreset(ctx); revertPreset(ctx); expect(store["core.maxFPS"]).toBe(60); expect(store["touch-gm.presetBackup"]).toBe(null); expect(store["touch-gm.presetApplied"]).toBe(false); });
test.each([
  [{ width: 9000, height: 4000, videoCount: 0, tileSrcs: [] }, ["size"]],
  [{ width: 8000, height: 7000, videoCount: 0, tileSrcs: [] }, ["pixels"]],
  [{ width: 4000, height: 4000, backgroundSrc: "a.webm", videoCount: 1, tileSrcs: [] }, ["video"]],
  [{ width: 4000, height: 4000, videoCount: 0, tileSrcs: Array(151).fill("t.webp") }, ["tiles"]],
  [{ width: 4000, height: 4000, videoCount: 0, tileSrcs: [] }, []],
])("estimateSceneLoad %#", (info, reasons) => expect(estimateSceneLoad(info).reasons).toEqual(reasons));
test("warns once per scene", () => { /* two canvasReady for same scene → 1 warn */ });
```

- [ ] **Step 2–4:** run → FAIL, implement, run `npx vitest run tests/features/perf.test.mjs` → PASS.
- [ ] **Step 5: Commit** — `feat: iPad performance preset and heavy-scene warning`

---

### Task 7: Release tooling (Stage 0 deliverable: installable on any host)

**Files:**
- Create: `tools/prepare-release.mjs`, `.github/workflows/release.yml`
- Modify: `README.md` (install via manifest URL `https://github.com/<owner>/<repo>/releases/latest/download/module.json`), `docs/ipad-checklist.md` ("Install")
- Test: `tests/tools/prepare-release.test.mjs`

**Interfaces:**
- Produces: `releaseManifest(manifest, { version, repo, tag }) -> manifest` (pure) setting `version`, `url = https://github.com/${repo}`, `manifest = https://github.com/${repo}/releases/latest/download/module.json`, `download = https://github.com/${repo}/releases/download/${tag}/module.zip`. CLI: `node tools/prepare-release.mjs <tag> <owner/repo>` rewrites `module.json` in place (`version` = tag without leading `v`).
- Workflow on `release: published`: checkout → setup-node → `npm ci && npm test` → `node tools/prepare-release.mjs "$TAG" "$GITHUB_REPOSITORY"` → `zip -r module.zip module.json scripts styles lang LICENSE README.md` → `gh release upload "$TAG" module.json module.zip --clobber` (`GH_TOKEN: ${{ github.token }}`, `permissions: contents: write`).

- [ ] **Step 1: Write failing tests**

```js
test("release manifest urls", () => { const m = releaseManifest({ id: "touch-gm", version: "0.0.0" }, { version: "0.1.0", repo: "me/touch-gm", tag: "v0.1.0" }); expect(m.download).toBe("https://github.com/me/touch-gm/releases/download/v0.1.0/module.zip"); expect(m.manifest).toBe("https://github.com/me/touch-gm/releases/latest/download/module.json"); expect(m.version).toBe("0.1.0"); });
test("does not mutate input", () => { const input = { id: "touch-gm", version: "0.0.0" }; releaseManifest(input, { version: "0.1.0", repo: "me/touch-gm", tag: "v0.1.0" }); expect(input.version).toBe("0.0.0"); });
```

- [ ] **Step 2–4:** FAIL → implement → `npm test` PASS; `npx --yes yaml-lint .github/workflows/release.yml` (or `node -e` YAML parse) → no errors.
- [ ] **Step 5: Commit** — `build: GitHub release workflow for manifest installs`
- [ ] **Step 6: Stage 0 on-device gate** — after the user creates the GitHub repo and we push + publish `v0.1.0`, user installs via manifest URL and runs checklist sections Install / Safe mode / Browser setup / Status panel / Performance. Record results before starting Task 8.

---

### Task 8: Gesture recogniser (pure)

**Files:**
- Create: `scripts/input/gestures.mjs`
- Test: `tests/input/gestures.test.mjs` (fake clock)

**Interfaces:**
- Produces: `createGestureRecognizer({ longPressMs = 500, slopPx = 10, tapSnap = { px: 30, ms: 400 }, onGesture, now = performance.now.bind(performance), setTimer = setTimeout, clearTimer = clearTimeout }) -> { down(p), move(p), up(p), cancel(p), reset(), lockDrag() }` where `p = { id: number, x: number, y: number }`.
- Emits via `onGesture(g)`:
  - `{ type: "press-start", x, y }` / `{ type: "press-cancel" }` (for the ring)
  - `{ type: "tap", x, y }` — if within `tapSnap.px` and `tapSnap.ms` of the previous tap, x/y are the previous tap's (so Foundry's 5 px double-click rule is met)
  - `{ type: "long-press", x, y }`
  - `{ type: "drag-start", x0, y0, x, y }`, `{ type: "drag-move", x, y }`, `{ type: "drag-end", x, y, cancelled: boolean }`
  - `{ type: "two-start", mid: {x,y}, dist }`, `{ type: "two-move", mid, dist }`, `{ type: "two-end" }`
- State machine (the part tests don't fully determine):

| State | Event | → |
|---|---|---|
| idle | down | pending (emit press-start, start long-press timer) |
| pending | move > slop | dragging (press-cancel, drag-start) |
| pending | up | idle (press-cancel, tap) |
| pending | timer | longpressed (long-press) — later moves/up do nothing |
| pending/panning-drag | 2nd down | two (press-cancel; if dragging: drag-end cancelled:true; two-start) |
| dragging | up / cancel | idle (drag-end, cancelled = event was cancel) |
| two | move | two-move; any 3rd+ pointer ignored |
| two | one finger up | two-end → **ignore remaining finger until it lifts** (no jump into drag) |

  A `dragging` gesture started on a placeable must NOT convert to `two`: the controller calls `lockDrag()`, and while locked extra pointers are ignored until the drag ends.

- [ ] **Step 1: Write failing tests**

```js
test("quick up is a tap", () => { r.down(P(1,100,100)); r.up(P(1,102,101)); expect(types()).toEqual(["press-start","press-cancel","tap"]); });
test("hold 500ms is long-press", () => { r.down(P(1,5,5)); clock.advance(500); expect(last()).toEqual({ type:"long-press", x:5, y:5 }); });
test("moving >10px before 500ms starts a drag and no long-press", () => { r.down(P(1,0,0)); r.move(P(1,11,0)); clock.advance(600); expect(types()).not.toContain("long-press"); expect(types()).toContain("drag-start"); });
test("second tap within 30px/400ms snaps to first", () => { tap(100,100); clock.advance(200); tap(120,110); expect(lastTap()).toMatchObject({ x:100, y:100 }); });
test("second tap after 400ms is not snapped", () => { tap(100,100); clock.advance(401); tap(120,110); expect(lastTap()).toMatchObject({ x:120, y:110 }); });
test("two fingers emit two-start with midpoint and distance", () => { r.down(P(1,0,0)); r.down(P(2,100,0)); expect(last()).toEqual({ type:"two-start", mid:{x:50,y:0}, dist:100 }); });
test("ignores third pointer", () => { /* two-start then down(P(3,…)) and move(P(3,…)) → no new events */ });
test("lifting one of two fingers ends and ignores the other", () => { /* two-end; moving finger 1 emits nothing; up emits nothing */ });
test("cancel during drag ends it as cancelled", () => { /* drag-end cancelled:true */ });
test("lockDrag ignores extra fingers during a placeable drag", () => { r.down(P(1,0,0)); r.move(P(1,20,0)); r.lockDrag(); r.down(P(2,100,0)); expect(types()).not.toContain("two-start"); r.up(P(1,30,0)); expect(last()).toMatchObject({ type:"drag-end", cancelled:false }); });
test("reset clears timers and state", () => { /* down, reset, advance 600 → no long-press */ });
```

- [ ] **Step 2–4:** FAIL → implement → `npx vitest run tests/input/gestures.test.mjs` PASS.
- [ ] **Step 5: Commit** — `feat: pure gesture recogniser`

---

### Task 9: View math + modifier state

**Files:**
- Create: `scripts/input/view-math.mjs`, `scripts/input/modifiers.mjs`
- Test: `tests/input/view-math.test.mjs`, `tests/input/modifiers.test.mjs`

**Interfaces:**
- Produces:
  - `viewForGesture({ startView: {x,y,scale}, startWorld: {x,y}, screenCenter: {x,y}, mid: {x,y}, scaleRatio: number }) -> {x,y,scale}` — `scale = startView.scale * scaleRatio`; centre keeps `startWorld` under `mid`: `x = startWorld.x - (mid.x - screenCenter.x) / scale` (same for y). One-finger pan = `scaleRatio: 1`. Always computed from gesture start (no accumulation).
  - `createModifiers({ lockMs = 300, now, onChange: (active) => void }) -> { tap(key: "shift"|"ctrl"|"alt"): void, consume(): void, active(): {shift,ctrl,alt}, state(key): "off"|"once"|"locked", clear(): void }` — tap: off→once; once→off; a second tap within `lockMs` of the first → locked; tap on locked → off. `consume()`: every `once` → off (locked stays). `onChange` fires on every change.

- [ ] **Step 1: Write failing tests**

```js
test("pan keeps the touched world point under the finger", () => { const v = viewForGesture({ startView:{x:0,y:0,scale:1}, startWorld:{x:100,y:100}, screenCenter:{x:500,y:400}, mid:{x:600,y:500}, scaleRatio:1 }); expect(v).toEqual({ x:0, y:0, scale:1 }); });
test("pinch x2 halves the offset", () => { const v = viewForGesture({ startView:{x:0,y:0,scale:1}, startWorld:{x:100,y:100}, screenCenter:{x:500,y:400}, mid:{x:600,y:500}, scaleRatio:2 }); expect(v).toEqual({ x:50, y:50, scale:2 }); });
test("tap once, consume clears", () => { m.tap("shift"); expect(m.state("shift")).toBe("once"); m.consume(); expect(m.state("shift")).toBe("off"); });
test("double tap locks and survives consume", () => { m.tap("ctrl"); clock.advance(200); m.tap("ctrl"); m.consume(); expect(m.state("ctrl")).toBe("locked"); });
test("slow second tap turns off instead of locking", () => { m.tap("alt"); clock.advance(400); m.tap("alt"); expect(m.state("alt")).toBe("off"); });
test("onChange reports active flags", () => { m.tap("shift"); expect(onChange).toHaveBeenLastCalledWith({ shift:true, ctrl:false, alt:false }); });
```

- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** — `feat: pan/pinch view math and sticky modifier state`

---

### Task 10: Synthetic events + router

**Files:**
- Create: `scripts/input/synth.mjs`, `scripts/input/router.mjs`
- Test: `tests/input/synth.test.mjs` (jsdom), `tests/input/router.test.mjs`

**Interfaces:**
- Produces:
  - `isSynthetic(event) -> boolean` (module-level `WeakSet`).
  - `createSynth({ target: HTMLElement, getModifiers: () => {shift,ctrl,alt}, beforeEmit?: () => void }) -> { down(x, y, button = 0), move(x, y), up(x, y, button = 0), rightClick(x, y) }` — dispatches `PointerEvent`s (`pointerType: "mouse"`, `pointerId: 1`, `isPrimary: true`, `bubbles: true`, `cancelable: true`, `clientX/Y`, `button`, `buttons` (1 left / 2 right / 0 on up), `shiftKey/ctrlKey/altKey` from `getModifiers()`), calls `beforeEmit()` first (used to resync `downKeys`), registers each event in the WeakSet. `rightClick` = down+up with `button: 2`.
  - `DRAW_LAYERS = new Set(["walls","lighting","sounds","templates","tiles","drawings","regions"])`.
  - `decideDragMode({ layer, tool, fingerDrag: "pan"|"select", onPlaceable: boolean }) -> "pan" | "left"`:
    - layer in `DRAW_LAYERS` → `"left"`
    - layer `"tokens"` and tool not `"select"` (target, ruler, …) → `"left"`
    - otherwise: `onPlaceable` → `"left"`; else `fingerDrag === "select"` → `"left"`; else `"pan"`.
  - `snapToTargets(point, targets: {x,y}[], radius = 24) -> {x,y}` — nearest target within radius, else `point`.

- [ ] **Step 1: Write failing tests**

```js
test("down emits a mouse pointerdown with modifiers and is marked synthetic", () => { /* listener on target sees pointerType "mouse", button 0, buttons 1, shiftKey true; isSynthetic(e) true */ });
test("rightClick emits button 2 down and up", () => { s.rightClick(5,5); expect(seen.map(e => [e.type, e.button, e.buttons])).toEqual([["pointerdown",2,2],["pointerup",2,0]]); });
test("beforeEmit runs before every dispatch", () => { s.down(1,1); s.up(1,1); expect(order).toEqual(["before","pointerdown","before","pointerup"]); });
test.each([
  ["walls","select","pan",false,"left"], ["tokens","ruler","pan",false,"left"], ["tokens","target","pan",false,"left"],
  ["tokens","select","pan",true,"left"], ["tokens","select","pan",false,"pan"], ["tokens","select","select",false,"left"],
  ["notes","select","pan",false,"pan"],
])("decideDragMode(%s,%s,%s,%s) = %s", (layer, tool, fingerDrag, onPlaceable, want) => expect(decideDragMode({ layer, tool, fingerDrag, onPlaceable })).toBe(want));
test("snapToTargets picks nearest within radius", () => { expect(snapToTargets({x:0,y:0}, [{x:30,y:0},{x:10,y:10}])).toEqual({x:10,y:10}); expect(snapToTargets({x:0,y:0}, [{x:30,y:0}])).toEqual({x:0,y:0}); });
```

- [ ] **Step 2–4:** FAIL → implement → PASS. Layer/tool names: confirm against the v14 source (`CONFIG.Canvas.layers`, token control tools) and fix `DRAW_LAYERS` / test table if v14 renamed any.
- [ ] **Step 5: Commit** — `feat: synthetic mouse events and drag routing rules`

---

### Task 11: Canvas touch feature

**Files:**
- Create: `scripts/features/canvas-touch.mjs`
- Modify: `scripts/main.mjs` (create `ctx.input.modifiers` with `createModifiers({ onChange: (a) => ctx.adapter.setModifierKeys(a) })`; register feature), `styles/touch-gm.css` (`.tgm-press-ring` animated with `--tgm-press-ms`), `docs/ipad-checklist.md` ("Map & tokens")
- Test: `tests/features/canvas-touch.test.mjs` (jsdom, fake adapter, fake timers)

**Interfaces:**
- Consumes: Tasks 2, 4, 8, 9, 10; `ctx.input.modifiers`, `ctx.input.armed`, settings `fingerDrag`, `longPressMs`.
- Produces: `createCanvasTouchFeature() -> Feature` (`id: "canvas-touch"`). `requires`: `adapter.boardElement()` exists and probe entries `canvas.pan`, `canvasCoordinatesFromClient`, `MouseInteractionManager.DOUBLE_CLICK_TIME_MS` are ok. `enable`:
  - `window.addEventListener(type, handler, { capture: true, passive: false })` for `pointerdown/pointermove/pointerup/pointercancel`. Handler acts only when `!isSynthetic(e) && e.pointerType === "touch"` and (for `pointerdown`) `e.target === board`; tracked pointer ids continue to be handled after they leave the board. Acted-on events get `preventDefault()` + `stopImmediatePropagation()`. All handlers wrapped in `ctx.registry.guard("canvas-touch", …)`.
  - While `!adapter.canvasReady()` → ignore (don't stop) events. `onHook("canvasTearDown", recogniser.reset)`.
  - `adapter.setDoubleClickTime(400)` (restore previous on disable).
  - Gesture → action:
    - `tap`: if `input.armed === "ping"` → `adapter.ping(clientToCanvas(p))`, `armed = null`; else snap to `doorControlPoints()` (24 px) → `synth.down` + `synth.up`; then `modifiers.consume()`.
    - `long-press` → `synth.rightClick`; `modifiers.consume()`.
    - `drag-start` → mode = `decideDragMode({ layer, tool, fingerDrag, onPlaceable: adapter.placeableAt(clientToCanvas({x0,y0})) })`. `"left"` → `synth.down(x0,y0)`, `synth.move(x,y)`, `recogniser.lockDrag()` if on a placeable. `"pan"` → remember `startView = getView()`, `startWorld = clientToCanvas({x0,y0})`.
    - `drag-move` → left: `synth.move`; pan: `adapter.pan(viewForGesture({... mid: {x,y}, scaleRatio: 1}))` (throttled with `requestAnimationFrame`).
    - `drag-end` → left: `synth.up(x,y)` (also when `cancelled`); then `modifiers.consume()`.
    - `two-start/move` → `adapter.pan(viewForGesture({ startView, startWorld: clientToCanvas(startMid), mid, scaleRatio: dist / startDist }))` (rAF-throttled).
    - `press-start/press-cancel` → show/remove `.tgm-press-ring` at x,y.
  - `synth` created with `target: board`, `getModifiers: () => input.modifiers.active()`, `beforeEmit: () => adapter.setModifierKeys(input.modifiers.active())`.
  - `disable`: remove listeners, restore double-click time, remove ring, reset recogniser.

- [ ] **Step 1: Write failing tests** (a `document` capture-phase spy stands in for PIXI)

```js
test("finger tap becomes a mouse down+up at the same point", () => { touch("pointerdown",1,100,100); touch("pointerup",1,100,100); expect(pixiSeen()).toEqual([["pointerdown","mouse",100,100,0],["pointerup","mouse",100,100,0]]); });
test("real touch events never reach Foundry", () => { /* pixi spy sees no pointerType "touch" */ });
test("ignores touches outside #board", () => { /* pointerdown on an <input> → not prevented, reaches document as touch */ });
test("drag on empty token layer pans", () => { /* down 100,100 → move 150,100 → adapter.calls has ["pan", …] and no synthetic pointerdown */ });
test("drag on a placeable is a left drag", () => { /* fake placeableAt true → synthetic down at 100,100, move, up */ });
test("long-press is a right click", () => { /* advance 500 → pointerdown button 2 + pointerup */ });
test("tap while ping armed pings and disarms", () => { ctx.input.armed = "ping"; tapAt(50,60); expect(fake.calls).toContainEqual(["ping",{x:50,y:60}]); expect(ctx.input.armed).toBe(null); expect(pixiSeen()).toEqual([]); });
test("downKeys resynced after external clear", () => { ctx.input.modifiers.tap("shift"); fake.calls.length = 0; tapAt(1,1); expect(fake.calls[0]).toEqual(["setModifierKeys",{ shift:true, ctrl:false, alt:false }]); });
test("tap near a door snaps to it", () => { /* doorControlPoints [{x:110,y:100}] → synthetic down at 110,100 */ });
test("pinch zooms around the midpoint", () => { /* last pan call scale ≈ 2 when distance doubles */ });
test("pointercancel ends synthetic drag", () => { /* left drag then pointercancel → synthetic pointerup */ });
test("ignores input while canvas not ready", () => { /* canvasReady false → nothing prevented, no calls, no throw */ });
test("failure removes listeners", async () => { /* make adapter.pan throw → feature state failed → next touch reaches document as touch */ });
test("Shift once applies to the next tap only", () => { /* modifiers.tap("shift"); tap → shiftKey true; next tap → false */ });
test("disable restores double-click time", () => { feature.disable(ctx); expect(fake.calls).toContainEqual(["setDoubleClickTime",250]); });
```

- [ ] **Step 2–4:** FAIL → implement → `npx vitest run tests/features/canvas-touch.test.mjs && npm run lint` PASS.
- [ ] **Step 5: Commit** — `feat: finger gestures on the map`

---

### Task 12: Pencil feature

**Files:**
- Create: `scripts/features/pencil.mjs`
- Modify: `scripts/main.mjs` (register), `docs/ipad-checklist.md` ("Apple Pencil")
- Test: `tests/features/pencil.test.mjs`

**Interfaces:**
- Consumes: `isSynthetic`, `createSynth`, `ctx.input.modifiers`.
- Produces: `createPencilFeature() -> Feature` (`id: "pencil"`): capture-phase listeners for `pointerdown/move/up/cancel` with `pointerType === "pen"` on `#board` (down) / tracked id (rest), plus untracked `pointermove` with `buttons === 0` over `#board` (hover). Each is stopped and re-emitted 1:1 via `synth` (`down`/`move`/`up`, same coordinates and button); `pointercancel` → `synth.up`. `modifiers.consume()` after `up`. No gesture recognition (Pencil long-press reaches Foundry as a held left press → core ping).

- [ ] **Step 1: Write failing tests**

```js
test("pen down/move/up are re-emitted as mouse with same coords", () => { pen("pointerdown",7,10,20); pen("pointermove",7,15,25); pen("pointerup",7,15,25); expect(pixiSeen()).toEqual([["pointerdown","mouse",10,20,0],["pointermove","mouse",15,25,0],["pointerup","mouse",15,25,0]]); });
test("pen hover (buttons 0) is re-emitted as mouse move", () => { pen("pointermove",7,30,30,{ buttons:0 }); expect(pixiSeen()).toEqual([["pointermove","mouse",30,30,0]]); });
test("pen events carry active virtual modifiers", () => { ctx.input.modifiers.tap("alt"); pen("pointerdown",7,1,1); expect(pixiEvents()[0].altKey).toBe(true); });
test("pen cancel ends with a mouse up", () => { pen("pointerdown",7,1,1); pen("pointercancel",7,1,1); expect(pixiSeen().at(-1)[0]).toBe("pointerup"); });
test("pen outside #board passes through untouched", () => { pen("pointerdown",7,1,1,{ target: input }); expect(pixiEvents()[0].pointerType).toBe("pen"); });
```

- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** — `feat: Apple Pencil acts as a precise mouse`

---

### Task 13: Modifier bar

**Files:**
- Create: `scripts/features/modifier-bar.mjs`
- Modify: `scripts/main.mjs` (register), `styles/touch-gm.css` (`.tgm-bar`, buttons ≥ 44×44 px, states `.is-once`, `.is-locked`, `.is-active`), `lang/en.json`, `docs/ipad-checklist.md` ("Modifier bar")
- Test: `tests/features/modifier-bar.test.mjs` (jsdom, fake adapter)

**Interfaces:**
- Consumes: `ctx.input.modifiers`, `ctx.input.armed`, adapter `activateTool`, `activeToolName`, `toolNames`, `pressKey`, `confirm`, `onHook`; settings `modifierBar`, `barSide`, `barPosition`.
- Produces: `createModifierBarFeature() -> Feature` (`id: "modifier-bar"`) rendering `<div class="tgm-bar" role="toolbar">` with buttons (`data-tgm` values): `shift`, `ctrl`, `alt` (→ `modifiers.tap(key)`), `target` (toggle `activateTool("tokens","target")` ↔ `"select"`; hidden if `toolNames("tokens")` lacks `"target"`), `measure` (same with `"ruler"`), `ping` (`input.armed = "ping"` toggle), `undo` (`pressKey("KeyZ", { ctrl: true })`), `delete` (`await confirm(...)` → `pressKey("Delete")`), `escape` (`pressKey("Escape")`), `collapse`, and a drag grip.
  - Button state classes follow `modifiers.onChange`, `input.armed`, and `onHook("renderSceneControls")` for target/measure.
  - No separate "Snap off" button: in core, Shift disables snapping while dragging, so the Shift button's tooltip says "Multi-select / no snapping" (verify in v14 source; add a button only if that's not true).
  - With no saved `barPosition`, the bar docks 8 px from the `barSide` edge, vertically centred. Grip drag moves the bar; position saved to `barPosition` on release; `clampToViewport(pos, size, viewport) -> pos` (exported, pure) applied on load and `resize`.
  - `modifierBar: "never"` → `requires` returns a reason; `"auto"` → hide on a trusted hardware `keydown`, show again on next `pointerdown` with `pointerType` `touch`/`pen`.
  - Bar's own pointer events must not reach `#board` (it is a sibling DOM element; verify it is not a child of `#board`).

- [ ] **Step 1: Write failing tests**

```js
test("Shift tap → once, double tap → locked classes", () => { click("shift"); expect(btn("shift").classList.contains("is-once")).toBe(true); clock.advance(100); click("shift"); expect(btn("shift").classList.contains("is-locked")).toBe(true); });
test("target toggles core target tool and back to select", () => { /* calls activateTool("tokens","target") then ("tokens","select") */ });
test("target hidden when tool missing", () => { /* toolNames("tokens") → ["select","ruler"] */ expect(btn("target").hidden).toBe(true); });
test("undo sends Ctrl+Z", () => { click("undo"); expect(fake.calls).toContainEqual(["pressKey","KeyZ",{ ctrl:true }]); });
test("delete asks first and does nothing on cancel", async () => { fake.confirm = async () => false; await click("delete"); expect(fake.calls.some(c => c[0] === "pressKey")).toBe(false); });
test("ping arms and second tap disarms", () => { click("ping"); expect(ctx.input.armed).toBe("ping"); click("ping"); expect(ctx.input.armed).toBe(null); });
test("clampToViewport keeps the bar on screen after rotation", () => { expect(clampToViewport({x:1300,y:900},{w:200,h:60},{w:1180,h:820})).toEqual({x:980,y:760}); });
test("auto mode hides on hardware key and returns on touch", () => { trustedKeydown("KeyA"); expect(bar().hidden).toBe(true); touchDown(); expect(bar().hidden).toBe(false); });
test("first show docks to barSide when no saved position", () => { /* barSide "left" → bar.style.left === "8px", vertically centred */ });
test("disable removes the bar", () => { feature.disable(ctx); expect(document.querySelector(".tgm-bar")).toBe(null); });
```

- [ ] **Step 2–4:** FAIL → implement → PASS. Confirm the token tool names (`select`, `target`, `ruler`) and that `pressKey("KeyZ",{ctrl:true})` triggers core undo in the v14 source; adjust if not.
- [ ] **Step 5: Commit** — `feat: on-screen modifier and quick-action bar`

---

### Task 14: Token HUD for touch

**Files:**
- Create: `scripts/features/token-hud.mjs`
- Modify: `scripts/main.mjs` (register), `styles/touch-gm.css` (`.tgm-f-token-hud #token-hud .control-icon` ≥ 44 px; status-effect palette icons ≥ 36 px), `docs/ipad-checklist.md` ("Token HUD", plus "Token Action HUD still appears on select and its buttons work")
- Test: `tests/features/token-hud.test.mjs`

**Interfaces:**
- Consumes: adapter `onHook`, `rotateToken`; `ctx.input.modifiers`.
- Produces: `createTokenHudFeature() -> Feature` (`id: "token-hud"`): on `renderTokenHUD(hud, html)` inserts two buttons `button.control-icon.tgm-rotate[data-tgm-rotate="-1"|"1"]` (into the HUD's left column if found by the selector verified in v14 source, else appended to `html`). Click → `rotateToken(hud.object, sign * (modifiers.active().shift ? 15 : 45))`, then `modifiers.consume()`. Re-render must not duplicate buttons.

- [ ] **Step 1: Write failing tests**

```js
test("adds two rotate buttons once per render", () => { fireRender(hud, html); fireRender(hud, html); expect(html.querySelectorAll(".tgm-rotate").length).toBe(2); });
test("rotate uses 45° or 15° with Shift", () => { clickRotate(-1); ctx.input.modifiers.tap("shift"); clickRotate(1); expect(fake.calls.filter(c => c[0] === "rotateToken").map(c => c[2])).toEqual([-45, 15]); });
test("disable stops adding buttons", () => { feature.disable(ctx); fireRender(hud, freshHtml); expect(freshHtml.querySelector(".tgm-rotate")).toBe(null); });
```

- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** — `feat: touch-sized token HUD with rotate buttons`
- [ ] **Step 6: Stage 1 gate** — `npm test && npm run lint` all PASS; bump to `v0.2.0` release; user runs checklist sections Map & tokens / Apple Pencil / Modifier bar / Token HUD on the iPad, plus "desktop client unchanged" and "Settings → Touch GM → Enable: Off restores stock behaviour". Fix anything found before Stage 2 planning.
