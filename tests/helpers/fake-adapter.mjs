/**
 * Test double for scripts/core/foundry-adapter.mjs: same method names, simple
 * defaults, every call recorded in `calls` as [method, ...args]. `fireHook` is test-only.
 */
export function createFakeAdapter(overrides = {}) {
  const hooks = new Map();
  const calls = [];
  const settings = new Map();
  const sidebar = { expanded: true, tab: "chat" };
  const defaults = {
    versionInfo: () => ({ current: "14.370", verified: "14.370" }),
    systemId: () => "dnd5e",
    moduleActive: () => true,
    activeModuleIds: () => [],
    notify: () => {},
    localize: (key, data) => (data ? `${key}:${JSON.stringify(data)}` : key),
    onHook(name, fn) {
      if (!hooks.has(name)) hooks.set(name, new Set());
      hooks.get(name).add(fn);
      return () => hooks.get(name).delete(fn);
    },
    whenCanvasReady(fn) {
      if (fake.canvasReady()) fn();
      return fake.onHook("canvasReady", fn);
    },
    canvasReady: () => true,
    boardElement: () => globalThis.document?.getElementById("board") ?? null,
    clientToCanvas: p => ({ x: p.x, y: p.y }),
    canvasToClient: p => ({ x: p.x, y: p.y }),
    getView: () => ({ x: 0, y: 0, scale: 1 }),
    screenCenter: () => ({ x: 500, y: 400 }),
    pan: () => {},
    zoomLimits: () => null,
    controlledTokenCount: () => 0,
    ping: () => {},
    activeLayerName: () => "tokens",
    activeToolName: () => "select",
    activateTool: async () => {},
    toolNames: () => ["select", "target", "ruler"],
    placeableAt: () => false,
    doorControlPoints: () => [],
    controlIconPoints: () => [],
    handlePoints: () => [],
    setModifierKeys: () => {},
    heldModifiers: () => ({ shift: false, ctrl: false, alt: false }),
    cancelDrag: () => true,
    copyText: async () => {},
    pressKey: () => {},
    confirm: async () => true,
    setDoubleClickTime: () => 250,
    rotateToken: async () => {},
    sceneInfo: () => null,
    openApps: () => [],
    appElement: app => app?.element ?? null,
    appPosition: app => ({ ...app.position }),
    setAppPosition: (app, position) => { app.position = { ...app.position, ...position }; },
    isMinimized: app => !!app?.minimized,
    restoreApp: async app => { app.minimized = false; },
    isGM: () => false,
    isPaused: () => false,
    setPaused: () => {},
    minimizeApp: async app => { app.minimized = true; },
    viewport: () => ({ w: 1180, h: 820 }),
    sidebarState: () => ({ ...sidebar }),
    showSidebarTab: tab => { sidebar.tab = tab; sidebar.expanded = true; },
    collapseSidebar: () => { sidebar.expanded = false; },
    controlledActor: () => null,
    translations: () => ({}),
    isWindow: () => true,
    filterNotifications: () => () => {},
    assignedCharacter: () => null,
    sheetOf: actor => actor?.sheet ?? null,
    renderApp: async app => { app.rendered = true; },
    closeApp: async app => { app.rendered = false; },
    isRendered: app => !!app?.rendered,
    hasSetting: key => settings.has(key),
    getSetting: key => settings.get(key),
    setSetting: async (key, value) => { settings.set(key, value); },
    perfModeValue: name => ({ LOW: 0, MED: 1, HIGH: 2, MAX: 3 })[name],
    reload: () => {},
    probe: () => []
  };
  const fake = { calls, settings, sidebar };
  for (const [name, impl] of Object.entries({ ...defaults, ...overrides })) {
    fake[name] = (...args) => { calls.push([name, ...args]); return impl(...args); };
  }
  fake.fireHook = (name, ...args) => { for (const fn of hooks.get(name) ?? []) fn(...args); };
  return fake;
}
