// @vitest-environment jsdom
import { createFoundryAdapter } from "../../scripts/core/foundry-adapter.mjs";
import { createFakeAdapter } from "../helpers/fake-adapter.mjs";

function fakeGlobals() {
  const hooks = {}; let nextId = 0;
  const Hooks = {
    on: (n, fn) => { (hooks[n] ??= new Map()).set(++nextId, fn); return nextId; },
    off: (n, id) => hooks[n]?.delete(id),
    call: (n, ...a) => hooks[n]?.forEach(fn => fn(...a))
  };
  const emulate = vi.fn();
  const KeyboardManager = {
    MODIFIER_KEYS: { SHIFT: "Shift", CONTROL: "Control", ALT: "Alt" },
    MODIFIER_CODES: { Shift: ["ShiftLeft", "ShiftRight"], Control: ["ControlLeft", "ControlRight"], Alt: ["AltLeft", "AltRight"] },
    emulateKeypress: emulate
  };
  const MIM = { DOUBLE_CLICK_TIME_MS: 250, prototype: { cancel() {} } };
  const settingsMap = new Map([["core.maxFPS", {}]]);
  const store = { "core.maxFPS": 60 };
  const token = { document: { rotation: 90 }, rotate: vi.fn() };
  const g = {
    Hooks,
    document,
    innerWidth: 1000, innerHeight: 800,
    game: {
      release: { version: "14.370" },
      modules: new Map([["touch-gm", { compatibility: { verified: "14.370" } }]]),
      system: { id: "dnd5e" },
      user: { isGM: true },
      paused: false,
      togglePause: vi.fn(function (pause) { this.paused = pause; return pause; }),
      keyboard: { downKeys: new Set() },
      clipboard: { copyPlainText: async () => {} },
      i18n: { localize: k => `L:${k}`, format: (k, d) => `F:${k}:${JSON.stringify(d)}` },
      settings: {
        settings: settingsMap,
        get: (ns, key) => store[`${ns}.${key}`],
        set: async (ns, key, v) => { store[`${ns}.${key}`] = v; }
      }
    },
    ui: {
      notifications: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
      controls: { tool: { name: "select" }, controls: { tokens: { tools: { select: {}, target: {}, ruler: {} } } }, activate: vi.fn(async () => {}) }
    },
    canvas: {
      ready: true,
      stage: { pivot: { x: 10, y: 20 }, scale: { x: 2 } },
      pan: vi.fn(), ping: vi.fn(),
      canvasCoordinatesFromClient: p => ({ x: p.x * 2, y: p.y * 2 }),
      clientCoordinatesFromCanvas: p => ({ x: p.x / 2, y: p.y / 2 }),
      activeLayer: { options: { name: "tokens" }, placeables: [{ visible: true, bounds: { contains: (x, y) => x < 5 && y < 5 } }] },
      controls: { doors: { children: [{ x: 100, y: 100, width: 40, height: 40 }] } },
      scene: { id: "s1", background: { src: "bg.webm" }, tiles: [{ texture: { src: "a.webp" } }, { texture: { src: "b.mp4" } }] },
      dimensions: { sceneWidth: 4000, sceneHeight: 3000 }
    },
    CONST: { CANVAS_PERFORMANCE_MODES: { LOW: 0, MED: 1, HIGH: 2, MAX: 3 } },
    foundry: {
      helpers: { interaction: { KeyboardManager } },
      canvas: { interaction: { MouseInteractionManager: MIM } },
      applications: { api: { DialogV2: { confirm: vi.fn(async () => true) } } },
      utils: { debouncedReload: vi.fn() }
    }
  };
  document.body.innerHTML = '<canvas id="board"></canvas>';
  return { g, emulate, MIM, store, token, Hooks };
}

let env, a;
beforeEach(() => { env = fakeGlobals(); a = createFoundryAdapter(env.g); });

test("setModifierKeys adds and removes codes", () => {
  a.setModifierKeys({ shift: true, ctrl: true });
  expect([...env.g.game.keyboard.downKeys].sort()).toEqual(["ControlLeft", "ShiftLeft"]);
  a.setModifierKeys({});
  expect(env.g.game.keyboard.downKeys.size).toBe(0);
});

test("setModifierKeys leaves real keys alone", () => {
  env.g.game.keyboard.downKeys.add("KeyW");
  a.setModifierKeys({ alt: true }); a.setModifierKeys({});
  expect([...env.g.game.keyboard.downKeys]).toEqual(["KeyW"]);
});

test("setModifierKeys leaves real modifier keys alone", () => {
  env.g.game.keyboard.downKeys.add("ShiftLeft"); // held on the Magic Keyboard
  a.setModifierKeys({ shift: false, ctrl: false, alt: false });
  expect(env.g.game.keyboard.downKeys.has("ShiftLeft")).toBe(true);
});

test("heldModifiers reports hardware keys, not the ones we added", () => {
  a.setModifierKeys({ ctrl: true });
  env.g.game.keyboard.downKeys.add("ShiftRight");
  expect(a.heldModifiers()).toEqual({ shift: true, ctrl: false, alt: false });
});

test("cancelDrag cancels Foundry's current mouse workflow", () => {
  const cancel = vi.fn();
  env.g.canvas.currentMouseManager = { cancel };
  expect(a.cancelDrag()).toBe(true);
  expect(cancel).toHaveBeenCalled();
  env.g.canvas.currentMouseManager = null;
  expect(a.cancelDrag()).toBe(false);
});

test("copyText uses Foundry's clipboard helper", async () => {
  env.g.game.clipboard = { copyPlainText: vi.fn(async () => {}) };
  await a.copyText("report");
  expect(env.g.game.clipboard.copyPlainText).toHaveBeenCalledWith("report");
});

test("pressKey emulates down then up with modifiers", () => {
  a.pressKey("KeyZ", { ctrl: true });
  expect(env.emulate.mock.calls.map(c => [c[0], c[1], c[2].ctrlKey])).toEqual([[false, "KeyZ", true], [true, "KeyZ", true]]);
});

test("whenCanvasReady fires immediately when ready and on hook", () => {
  const fn = vi.fn();
  const off = a.whenCanvasReady(fn);
  expect(fn).toHaveBeenCalledTimes(1);
  env.Hooks.call("canvasReady");
  expect(fn).toHaveBeenCalledTimes(2);
  off(); env.Hooks.call("canvasReady");
  expect(fn).toHaveBeenCalledTimes(2);
});

test("setDoubleClickTime returns previous and sets", () => {
  expect(a.setDoubleClickTime(400)).toBe(250);
  expect(env.MIM.DOUBLE_CLICK_TIME_MS).toBe(400);
});

test("view, coordinates, layer and tool", () => {
  expect(a.getView()).toEqual({ x: 10, y: 20, scale: 2 });
  expect(a.clientToCanvas({ x: 1, y: 2 })).toEqual({ x: 2, y: 4 });
  expect(a.screenCenter()).toEqual({ x: 500, y: 400 });
  expect(a.activeLayerName()).toBe("tokens");
  expect(a.activeToolName()).toBe("select");
  expect(a.toolNames("tokens")).toEqual(["select", "target", "ruler"]);
  expect(a.placeableAt({ x: 1, y: 1 })).toBe(true);
  expect(a.placeableAt({ x: 9, y: 9 })).toBe(false);
  expect(a.boardElement()?.id).toBe("board");
});

test("door control points are their centres in client coordinates", () => {
  expect(a.doorControlPoints()).toEqual([{ x: 60, y: 60 }]);
});

test("controlIconPoints lists visible icons in client coordinates", () => {
  const icon = (x, y, visible = true) => ({ visible, getBounds: () => ({ x, y, width: 40, height: 40 }) });
  env.g.canvas.activeLayer.placeables = [
    { visible: true, controlIcon: icon(100, 100) }, { visible: false, controlIcon: icon(0, 0) },
    { visible: true }, { visible: true, controlIcon: icon(5, 5, false) }
  ];
  expect(a.controlIconPoints()).toEqual([{ x: 120, y: 120 }]);
});

test("handlePoints covers shape-control handles and frame handles of controlled placeables only", () => {
  const h = (x, y, visible = true) => ({ visible, getBounds: () => ({ x, y, width: 10, height: 10 }) });
  env.g.canvas.activeLayer.placeables = [{ visible: true, controls: { handles: { children: [h(900, 900)] } } }];
  env.g.canvas.activeLayer.controlled = [{ controls: { handles: { children: [h(0, 0), h(50, 50, false)] } }, frame: { handle: h(200, 100) } }];
  expect(a.handlePoints()).toEqual([{ x: 5, y: 5 }, { x: 205, y: 105 }]);
});

test("placeableAt hit-tests a light's icon, not its radius square", () => {
  const icon = { visible: true, getBounds: () => ({ x: 100, y: 100, width: 40, height: 40 }) };
  env.g.canvas.activeLayer.placeables = [{ visible: true, bounds: { contains: () => true }, controlIcon: icon }];
  expect(a.placeableAt({ x: 240, y: 240 })).toBe(true);   // client (120,120): on the icon
  expect(a.placeableAt({ x: 600, y: 600 })).toBe(false);  // client (300,300): inside the radius only
});

test("placeableAt treats a wall as its line, not its bounding box", () => {
  env.g.canvas.activeLayer.placeables = [{ visible: true, bounds: { contains: () => true }, document: { c: [0, 0, 1000, 1000] } }];
  expect(a.placeableAt({ x: 500, y: 502 })).toBe(true);
  expect(a.placeableAt({ x: 500, y: 0 })).toBe(false);
});

test("hidden placeables and destroyed handles give no snap points", () => {
  const h = (x, y) => ({ visible: true, getBounds: () => ({ x, y, width: 10, height: 10 }) });
  env.g.canvas.activeLayer.controlled = [
    { visible: false, controls: { handles: { children: [h(0, 0)] } } },
    { visible: true, controls: { handles: { children: [{ destroyed: true, getBounds() { throw new Error("transform is null"); } }] } },
      frame: { handle: { ...h(50, 50), worldVisible: false } } }
  ];
  expect(a.handlePoints()).toEqual([]);
});

test("a snap target whose bounds throw is skipped, not fatal", () => {
  env.g.canvas.activeLayer.placeables = [{ visible: true, controlIcon: { visible: true, getBounds() { throw new Error("boom"); } } }];
  expect(() => a.controlIconPoints()).not.toThrow();
  expect(a.controlIconPoints()).toEqual([]);
});

test("snap point helpers return [] without a canvas", () => {
  env.g.canvas = null;
  expect(a.controlIconPoints()).toEqual([]);
  expect(a.handlePoints()).toEqual([]);
});

test("rotateToken adds the delta to the current rotation", async () => {
  await a.rotateToken(env.token, -45);
  expect(env.token.rotate).toHaveBeenCalledWith(45, 45);
});

test("sceneInfo summarises size and video use", () => {
  expect(a.sceneInfo()).toEqual({ id: "s1", width: 4000, height: 3000, backgroundSrc: "bg.webm", tileSrcs: ["a.webp", "b.mp4"], videoCount: 2 });
});

test("settings helpers split namespace at the first dot", async () => {
  expect(a.hasSetting("core.maxFPS")).toBe(true);
  expect(a.hasSetting("core.nope")).toBe(false);
  expect(a.getSetting("core.maxFPS")).toBe(60);
  await a.setSetting("touch-gm.feature-canvas-touch", false);
  expect(env.store["touch-gm.feature-canvas-touch"]).toBe(false);
});

test("confirm resolves to a boolean", async () => {
  await expect(a.confirm({ title: "t", content: "c" })).resolves.toBe(true);
});

test("appElement unwraps jQuery for V1 apps", () => {
  const el = document.createElement("div");
  expect(a.appElement({ element: el })).toBe(el);
  expect(a.appElement({ element: [el], jquery: "3" })).toBe(el);
  expect(a.appElement({})).toBe(null);
});

test("appPosition falls back to element size for auto", () => {
  const el = document.createElement("div");
  Object.defineProperty(el, "offsetWidth", { value: 320 }); Object.defineProperty(el, "offsetHeight", { value: 200 });
  expect(a.appPosition({ element: el, position: { left: 5, top: 6, width: "auto", height: "auto" } })).toEqual({ left: 5, top: 6, width: 320, height: 200 });
});

test("openApps lists V2 instances and V1 windows", () => {
  const v2 = { id: "v2" }, v1 = { id: "v1" };
  env.g.foundry.applications.instances = new Map([["a", v2]]);
  env.g.ui.windows = { 7: v1 };
  expect(a.openApps()).toEqual([v2, v1]);
});

test("isMinimized reads V2 and V1 flags", () => {
  expect(a.isMinimized({ minimized: true })).toBe(true);
  expect(a.isMinimized({ _minimized: true })).toBe(true);
  expect(a.isMinimized({})).toBe(false);
});

test("activeModuleIds lists active modules", () => {
  env.g.game.modules = new Map([["a", { active: true }], ["b", { active: false }], ["touch-gm", { active: true, compatibility: {} }]]);
  expect(a.activeModuleIds()).toEqual(["a", "touch-gm"]);
});

test("moduleActive reads game.modules", () => {
  env.g.game.modules.set("token-action-hud-core", { active: true });
  env.g.game.modules.set("off-module", { active: false });
  expect(a.moduleActive("token-action-hud-core")).toBe(true);
  expect(a.moduleActive("off-module")).toBe(false);
  expect(a.moduleActive("missing")).toBe(false);
});

test("sidebar helpers drive ui.sidebar", () => {
  const calls = [];
  env.g.ui.sidebar = { expanded: false, tabGroups: { primary: "chat" },
    changeTab: (tab, group) => calls.push(["changeTab", tab, group]), expand: () => calls.push(["expand"]), collapse: () => calls.push(["collapse"]) };
  expect(a.sidebarState()).toEqual({ expanded: false, tab: "chat" });
  a.showSidebarTab("combat");
  a.collapseSidebar();
  expect(calls).toEqual([["changeTab", "combat", "primary"], ["expand"], ["collapse"]]);
});

test("sidebar helpers are safe without ui.sidebar", () => {
  delete env.g.ui.sidebar;
  expect(a.sidebarState()).toEqual({ expanded: false, tab: null });
  expect(() => { a.showSidebarTab("chat"); a.collapseSidebar(); }).not.toThrow();
});

test("controlledActor skips tokens without an actor", () => {
  const actor = { id: "a1" };
  env.g.canvas.tokens = { controlled: [{ actor: null }, { actor }] };
  expect(a.controlledActor()).toBe(actor);
  env.g.canvas.tokens = { controlled: [] };
  expect(a.controlledActor()).toBe(null);
});

test("assignedCharacter is the user's own character, or null", () => {
  const actor = { id: "pc" };
  env.g.game.user = { character: actor };
  expect(a.assignedCharacter()).toBe(actor);
  env.g.game.user = { character: null };
  expect(a.assignedCharacter()).toBe(null);
  delete env.g.game.user;
  expect(a.assignedCharacter()).toBe(null);
});

test("render/close/isRendered wrap the app", async () => {
  const app = { rendered: false, render: vi.fn(async () => { app.rendered = true; }), close: vi.fn(async () => { app.rendered = false; }) };
  expect(a.sheetOf({ sheet: app })).toBe(app);
  await a.renderApp(app);
  expect(app.render).toHaveBeenCalledWith(true);
  expect(a.isRendered(app)).toBe(true);
  await a.closeApp(app);
  expect(a.isRendered(app)).toBe(false);
  expect(a.sheetOf(null)).toBe(null);
});

test("viewport is the window size", () => {
  expect(a.viewport()).toEqual({ w: 1000, h: 800 });
});

test("probe marks missing symbols", () => {
  expect(a.probe().every(p => p.ok)).toBe(true);
  delete env.g.canvas.ping;
  expect(a.probe().find(p => p.name === "canvas.ping").ok).toBe(false);
});

test("methods don't throw when canvas is null", () => {
  env.g.canvas = null;
  expect(a.canvasReady()).toBe(false);
  expect(a.placeableAt({ x: 0, y: 0 })).toBe(false);
  expect(a.sceneInfo()).toBe(null);
  expect(a.doorControlPoints()).toEqual([]);
  expect(a.activeLayerName()).toBe(null);
  expect(() => a.probe()).not.toThrow();
});

test("fake adapter has every real adapter method", () => {
  expect(Object.keys(createFakeAdapter())).toEqual(expect.arrayContaining(Object.keys(a)));
});

test("fake adapter records calls and fires hooks", () => {
  const fake = createFakeAdapter();
  const fn = vi.fn();
  fake.onHook("renderTokenHUD", fn);
  fake.fireHook("renderTokenHUD", 1, 2);
  fake.pan({ x: 1, y: 2, scale: 1 });
  expect(fn).toHaveBeenCalledWith(1, 2);
  expect(fake.calls).toContainEqual(["pan", { x: 1, y: 2, scale: 1 }]);
});

test("filterNotifications filters every notice once through Notifications#notify, and undoes cleanly", () => {
  const shown = [];
  class Notifications {
    notify(message, type) { shown.push([message, type]); return { id: shown.length }; }
    error(message, options) { return this.notify(message, "error", options); }
    info(message, options) { return this.notify(message, "info", options); }
  }
  env.g.foundry.applications.ui = { Notifications };
  env.g.ui.notifications = new Notifications();
  const filter = vi.fn(message => message !== "drop");
  const off = a.filterNotifications(filter);
  expect(env.g.ui.notifications.error("drop")).toBe(null);
  env.g.ui.notifications.info("keep");
  expect(shown).toEqual([["keep", "info"]]);
  expect(filter).toHaveBeenCalledTimes(2);
  expect(filter).toHaveBeenCalledWith("drop", "error", undefined);
  off();
  env.g.ui.notifications.error("drop");
  expect(shown).toEqual([["keep", "info"], ["drop", "error"]]);
});

test("filterNotifications falls back to the live ui.notifications, and a throwing filter never hides a notice", () => {
  const shown = [];
  env.g.ui.notifications = { notify: (m, t) => shown.push([m, t]) };
  const off = a.filterNotifications(() => { throw new Error("boom"); });
  env.g.ui.notifications.notify("still here", "warn");
  expect(shown).toEqual([["still here", "warn"]]);
  off();
  expect(typeof env.g.ui.notifications.notify).toBe("function");
});

test("filterNotifications does nothing when there is no notifications API", () => {
  delete env.g.ui.notifications;
  expect(() => a.filterNotifications(() => false)()).not.toThrow();
});

test("translations are the active language's strings, or an empty object", () => {
  env.g.game.i18n.translations = { ERROR: { X: "y" } };
  expect(a.translations()).toEqual({ ERROR: { X: "y" } });
  delete env.g.game.i18n.translations;
  expect(a.translations()).toEqual({});
});

test("localize passes data to game.i18n.localize (v14 merged format() into localize())", () => {
  env.g.game.i18n = { localize: vi.fn((k, d) => (d ? `L:${k}:${JSON.stringify(d)}` : `L:${k}`)) };
  expect(a.localize("K", { x: 1 })).toBe('L:K:{"x":1}');
  expect(a.localize("K")).toBe("L:K");
});

test("sceneInfo reads v14 Level backgrounds and counts videos on every level", () => {
  env.g.canvas.scene = {
    id: "s2", width: 2000, height: 1000, tiles: [],
    levels: [{ background: { src: "l1.webm" }, foreground: { src: "fg.mp4" } }, { background: { src: "l2.webp" } }],
    initialLevel: { background: { src: "l1.webm" } }
  };
  env.g.canvas.level = { background: { src: "l2.webp" } };
  expect(a.sceneInfo()).toMatchObject({ id: "s2", backgroundSrc: "l2.webp", videoCount: 2 });
  delete env.g.canvas.level;
  expect(a.sceneInfo().backgroundSrc).toBe("l1.webm");
});

test("door points use the door's documented center and skip doors the user can't see", () => {
  env.g.canvas.controls.doors.children = [
    { center: { x: 300, y: 200 }, x: 0, y: 0, width: 40, height: 40 },
    { center: { x: 500, y: 200 }, isVisible: false }
  ];
  expect(a.doorControlPoints()).toEqual([a.canvasToClient({ x: 300, y: 200 })]);
});

test("openApps lists only framed, positionable windows (not the sidebar, scene controls or HUDs)", () => {
  const sheet = { id: "sheet", hasFrame: true, options: { window: { positioned: true } } };
  const sidebar = { id: "sidebar", hasFrame: false, options: { window: { positioned: false } } };
  const cssOnly = { id: "css", hasFrame: true, options: { window: { positioned: false } } };
  const v1 = { id: "v1" };
  env.g.foundry.applications.instances = new Map([["a", sheet], ["b", sidebar], ["c", cssOnly]]);
  env.g.ui.windows = { 7: v1 };
  expect(a.openApps()).toEqual([sheet, v1]);
  expect(a.isWindow(sidebar)).toBe(false);
  expect(a.isWindow(sheet)).toBe(true);
});

test("zoomLimits reads the scene's scale limits that Foundry's pan clamps to, or null", () => {
  env.g.canvas.dimensions.scale = { min: 0.08, max: 3, default: 1 };
  expect(a.zoomLimits()).toEqual({ min: 0.08, max: 3 });
  delete env.g.canvas.dimensions.scale;
  expect(a.zoomLimits()).toBe(null);
});

test("controlledTokenCount counts the selected tokens, with or without actors", () => {
  env.g.canvas.tokens = { controlled: [{ actor: null }, { actor: { id: "a" } }] };
  expect(a.controlledTokenCount()).toBe(2);
  env.g.canvas.tokens = undefined;
  expect(a.controlledTokenCount()).toBe(0);
});

// Foundry v14 API docs: Game#paused, Game#togglePause(pause, {broadcast, userId}), hook pauseGame(paused, options).
test("pause helpers read and set Foundry's pause state for everyone", () => {
  expect(a.isGM()).toBe(true);
  expect(a.isPaused()).toBe(false);
  a.setPaused(true);
  expect(env.g.game.togglePause).toHaveBeenCalledWith(true, { broadcast: true });
  expect(a.isPaused()).toBe(true);
  env.g.game.user.isGM = false;
  expect(a.isGM()).toBe(false);
});

test("setPaused says so if Foundry has no togglePause, instead of doing nothing", () => {
  delete env.g.game.togglePause;
  expect(() => a.setPaused(true)).toThrow(/togglePause/);
});
