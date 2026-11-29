/**
 * The ONLY place Touch GM touches Foundry's APIs (design rule 1). When a Foundry
 * update changes something, the fix belongs here. Every method is defensive: if the
 * canvas or a symbol is missing it returns a neutral value instead of throwing.
 *
 * Sources: Foundry v14 API docs (foundryvtt.com/api/v14). Re-verify against the v14
 * client source; items marked VERIFY are educated guesses about internals.
 */
const VIDEO = /\.(webm|mp4|m4v|ogv|mov)(\?.*)?$/i;

export function createFoundryAdapter(g = globalThis) {
  const KM = () => g.foundry?.helpers?.interaction?.KeyboardManager;
  const MIM = () => g.foundry?.canvas?.interaction?.MouseInteractionManager;
  const cv = () => g.canvas ?? null;
  const split = full => { const i = full.indexOf("."); return [full.slice(0, i), full.slice(i + 1)]; };
  const modifierCode = name => {
    const km = KM();
    const key = km?.MODIFIER_KEYS?.[name];
    return key ? km.MODIFIER_CODES?.[key]?.[0] : undefined;
  };
  const MODS = { shift: "SHIFT", ctrl: "CONTROL", alt: "ALT" };
  // Centre of a PIXI display object's global bounds, offset by where #board sits on the page.
  const boundsCenter = obj => {
    const b = obj.getBounds();
    const r = g.document?.getElementById("board")?.getBoundingClientRect?.() ?? { left: 0, top: 0 };
    return { x: r.left + b.x + b.width / 2, y: r.top + b.y + b.height / 2 };
  };
  const ours = new Set(); // modifier key codes this module added to downKeys

  const adapter = {
    versionInfo: () => ({
      current: g.game?.release?.version ?? "",
      verified: g.game?.modules?.get("touch-gm")?.compatibility?.verified ?? ""
    }),
    systemId: () => g.game?.system?.id ?? "",
    moduleActive: id => !!g.game?.modules?.get(id)?.active,
    notify: (level, message) => g.ui?.notifications?.[level]?.(message),
    localize: (key, data) => (data ? g.game?.i18n?.format(key, data) : g.game?.i18n?.localize(key)) ?? key,

    onHook(name, fn) {
      const id = g.Hooks.on(name, fn);
      return () => g.Hooks.off(name, id);
    },
    whenCanvasReady(fn) {
      if (cv()?.ready) fn();
      return adapter.onHook("canvasReady", () => fn());
    },
    canvasReady: () => !!cv()?.ready,
    boardElement: () => g.document?.getElementById("board") ?? null,

    clientToCanvas: p => cv().canvasCoordinatesFromClient(p),
    canvasToClient: p => cv().clientCoordinatesFromCanvas(p),
    getView() {
      const stage = cv()?.stage;
      return stage ? { x: stage.pivot.x, y: stage.pivot.y, scale: stage.scale.x } : { x: 0, y: 0, scale: 1 };
    },
    screenCenter: () => ({ x: g.innerWidth / 2, y: g.innerHeight / 2 }),
    pan: view => cv()?.pan(view),
    ping: point => cv()?.ping(point),

    activeLayerName: () => cv()?.activeLayer?.options?.name ?? null,
    activeToolName: () => g.ui?.controls?.tool?.name ?? null,
    activateTool: (control, tool) => g.ui?.controls?.activate({ control, tool }),
    toolNames: control => Object.keys(g.ui?.controls?.controls?.[control]?.tools ?? {}),

    placeableAt({ x, y }) {
      const placeables = cv()?.activeLayer?.placeables ?? [];
      return placeables.some(p => p.visible && p.bounds?.contains(x, y));
    },
    // VERIFY: DoorControl x/y are its top-left corner in canvas coordinates.
    doorControlPoints() {
      const doors = cv()?.controls?.doors?.children ?? [];
      return doors.map(d => adapter.canvasToClient({ x: d.x + (d.width ?? 0) / 2, y: d.y + (d.height ?? 0) / 2 }));
    },

    // Only ever removes codes it added itself, so a Shift held on a hardware keyboard survives.
    /** Light/sound/note control icons in the active layer, as client points. */
    controlIconPoints() {
      const placeables = cv()?.activeLayer?.placeables ?? [];
      return placeables.filter(p => p.visible && p.controlIcon && p.controlIcon.visible !== false).map(p => boundsCenter(p.controlIcon));
    },
    // VERIFY: v14 ShapeControls#handles children and Tile/Drawing frame.handle.
    /** Resize/shape handles of the controlled placeables, as client points. */
    handlePoints() {
      const controlled = cv()?.activeLayer?.controlled ?? [];
      const handles = controlled.flatMap(p => [...(p.controls?.handles?.children ?? []), p.frame?.handle].filter(Boolean));
      return handles.filter(h => h.visible !== false).map(boundsCenter);
    },

    setModifierKeys(active = {}) {
      const keys = g.game?.keyboard?.downKeys;
      if (!keys) return;
      for (const [flag, name] of Object.entries(MODS)) {
        const code = modifierCode(name);
        if (!code) continue;
        if (active[flag]) {
          if (!keys.has(code)) { keys.add(code); ours.add(code); }
        } else if (ours.has(code)) {
          keys.delete(code); ours.delete(code);
        }
      }
    },
    /** Modifiers held on a hardware keyboard (not the ones this module added). */
    heldModifiers() {
      const keys = g.game?.keyboard?.downKeys ?? new Set();
      const km = KM();
      const held = name => (km?.MODIFIER_CODES?.[km.MODIFIER_KEYS?.[name]] ?? []).some(code => keys.has(code) && !ours.has(code));
      return { shift: held("SHIFT"), ctrl: held("CONTROL"), alt: held("ALT") };
    },
    /** Cancel Foundry's in-progress mouse workflow (e.g. a token drag). True if one was cancelled. */
    cancelDrag() {
      const manager = cv()?.currentMouseManager;
      if (!manager?.cancel) return false;
      manager.cancel();
      return true;
    },
    copyText: text => g.game.clipboard.copyPlainText(text),
    pressKey(code, { shift = false, ctrl = false, alt = false } = {}) {
      const options = { shiftKey: shift, ctrlKey: ctrl, altKey: alt };
      KM().emulateKeypress(false, code, options);
      KM().emulateKeypress(true, code, options);
    },
    async confirm({ title, content }) {
      const result = await g.foundry.applications.api.DialogV2.confirm({ window: { title }, content, rejectClose: false, modal: true });
      return result === true;
    },
    setDoubleClickTime(ms) {
      const mim = MIM();
      const previous = mim.DOUBLE_CLICK_TIME_MS;
      mim.DOUBLE_CLICK_TIME_MS = ms;
      return previous;
    },
    rotateToken: (token, delta) => token.rotate(token.document.rotation + delta, Math.abs(delta)),

    // VERIFY: v14 Scene Levels may move backgrounds into scene.levels.
    sceneInfo() {
      const scene = cv()?.scene;
      if (!scene) return null;
      const backgroundSrc = scene.background?.src ?? scene.initialLevel?.background?.src ?? null;
      const tileSrcs = [...(scene.tiles ?? [])].map(t => t.texture?.src).filter(Boolean);
      const videoCount = [backgroundSrc, ...tileSrcs].filter(s => s && VIDEO.test(s)).length;
      const dims = cv().dimensions ?? {};
      return { id: scene.id, width: dims.sceneWidth ?? scene.width, height: dims.sceneHeight ?? scene.height, backgroundSrc, tileSrcs, videoCount };
    },

    // ---- Windows (ApplicationV2 and V1) ----
    // VERIFY: foundry.applications.instances (V2 registry) and ui.windows (V1) in v14.
    openApps: () => [...(g.foundry?.applications?.instances?.values?.() ?? []), ...Object.values(g.ui?.windows ?? {})],
    appElement(app) {
      const el = app?.element;
      if (!el) return null;
      return el instanceof (g.HTMLElement ?? globalThis.HTMLElement) ? el : (el[0] ?? null);
    },
    appPosition(app) {
      const p = app?.position ?? {};
      const el = adapter.appElement(app);
      const num = (value, fallback) => (typeof value === "number" ? value : fallback ?? 0);
      return { left: num(p.left), top: num(p.top), width: num(p.width, el?.offsetWidth), height: num(p.height, el?.offsetHeight) };
    },
    setAppPosition: (app, position) => app.setPosition(position),
    isMinimized: app => !!(app?.minimized ?? app?._minimized),
    restoreApp: app => app.maximize(),
    viewport: () => ({ w: g.innerWidth, h: g.innerHeight }),

    hasSetting: full => !!g.game?.settings?.settings?.has(full),
    getSetting: full => g.game.settings.get(...split(full)),
    setSetting: (full, value) => g.game.settings.set(...split(full), value),
    perfModeValue: name => g.CONST?.CANVAS_PERFORMANCE_MODES?.[name],
    reload: () => g.foundry?.utils?.debouncedReload?.(),

    probe() {
      const has = fn => { try { return !!fn(); } catch { return false; } };
      const checks = {
        "#board": () => adapter.boardElement(),
        "canvas.pan": () => typeof cv()?.pan === "function",
        "canvas.ping": () => typeof cv()?.ping === "function",
        "canvas.canvasCoordinatesFromClient": () => typeof cv()?.canvasCoordinatesFromClient === "function",
        "canvas.clientCoordinatesFromCanvas": () => typeof cv()?.clientCoordinatesFromCanvas === "function",
        "canvas.controls.doors": () => cv()?.controls?.doors,
        "game.keyboard.downKeys": () => g.game?.keyboard?.downKeys instanceof Set,
        "KeyboardManager.MODIFIER_CODES": () => modifierCode("SHIFT"),
        "KeyboardManager.emulateKeypress": () => typeof KM()?.emulateKeypress === "function",
        "MouseInteractionManager.DOUBLE_CLICK_TIME_MS": () => typeof MIM()?.DOUBLE_CLICK_TIME_MS === "number",
        "MouseInteractionManager.cancel": () => typeof MIM()?.prototype?.cancel === "function",
        "game.clipboard.copyPlainText": () => typeof g.game?.clipboard?.copyPlainText === "function",
        "ui.controls.activate": () => typeof g.ui?.controls?.activate === "function",
        "DialogV2.confirm": () => typeof g.foundry?.applications?.api?.DialogV2?.confirm === "function"
      };
      return Object.entries(checks).map(([name, fn]) => ({ name, ok: has(fn) }));
    }
  };
  return adapter;
}
