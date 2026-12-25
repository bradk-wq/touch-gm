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
  // A display object that is drawn right now (not hidden, not destroyed mid-redraw).
  const shown = obj => !!obj && !obj.destroyed && (obj.worldVisible ?? obj.visible) !== false;
  // Client-space rectangle of a PIXI object's global bounds (+ #board's page offset), or null.
  const clientRect = obj => {
    try {
      const b = obj.getBounds();
      const r = g.document?.getElementById("board")?.getBoundingClientRect?.() ?? { left: 0, top: 0 };
      return { x: r.left + b.x, y: r.top + b.y, w: b.width, h: b.height };
    } catch { return null; }
  };
  const centerOf = rect => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
  const WALL_HIT_PX = 10; // screen px either side of a wall's line
  const segmentDistance = ([x1, y1, x2, y2], { x, y }) => {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2)) : 0;
    return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
  };
  const ours = new Set(); // modifier key codes this module added to downKeys

  const adapter = {
    versionInfo: () => ({
      current: g.game?.release?.version ?? "",
      verified: g.game?.modules?.get("touch-gm")?.compatibility?.verified ?? ""
    }),
    systemId: () => g.game?.system?.id ?? "",
    moduleActive: id => !!g.game?.modules?.get(id)?.active,
    activeModuleIds: () => [...(g.game?.modules?.entries?.() ?? [])].filter(([, m]) => m?.active).map(([id]) => id),
    notify: (level, message) => g.ui?.notifications?.[level]?.(message),
    // v14 merged format() into localize(key, data) (release 14.353; format is kept only as an alias).
    localize: (key, data) => (data ? g.game?.i18n?.localize(key, data) : g.game?.i18n?.localize(key)) ?? key,
    /** The active language's strings, nested as in lang/*.json (used to recognise Foundry's own notices). */
    translations: () => g.game?.i18n?.translations ?? {},
    /**
     * Calls `filter(message, type, options)` before Foundry shows each notification; `false` drops it.
     * A filter that throws never hides a notice. Wraps Notifications#notify on the class, so an instance
     * made later is covered too (v14 API docs: foundry.applications.ui.Notifications defines notify itself and
     * info/warn/error/success are documented as passing to it); otherwise the live ui.notifications. Returns an
     * undo function.
     */
    filterNotifications(filter) {
      const proto = g.foundry?.applications?.ui?.Notifications?.prototype;
      const target = proto && Object.hasOwn(proto, "notify") ? proto : g.ui?.notifications;
      const original = target?.notify;
      if (typeof original !== "function") return () => {};
      const own = Object.hasOwn(target, "notify");
      const wrapped = function (message, type, ...rest) {
        let keep;
        try { keep = filter(message, type, rest[0]) !== false; } catch { keep = true; }
        return keep ? original.call(this, message, type, ...rest) : null;
      };
      target.notify = wrapped;
      return () => {
        if (target.notify !== wrapped) return;
        if (own) target.notify = original; else delete target.notify;
      };
    },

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
    /** The scale limits canvas.pan clamps to (Foundry 14.371: canvas.dimensions.scale.min/max), or null. */
    zoomLimits() {
      const s = cv()?.dimensions?.scale;
      return Number.isFinite(s?.min) && Number.isFinite(s?.max) ? { min: s.min, max: s.max } : null;
    },
    ping: point => cv()?.ping(point),

    activeLayerName: () => cv()?.activeLayer?.options?.name ?? null,
    activeToolName: () => g.ui?.controls?.tool?.name ?? null,
    activateTool: (control, tool) => g.ui?.controls?.activate({ control, tool }),
    toolNames: control => Object.keys(g.ui?.controls?.controls?.[control]?.tools ?? {}),

    // Hit-test like Foundry does: lights/sounds/notes by their control icon (their bounds
    // are the whole radius), walls by their line (their bounds are the diagonal's box).
    placeableAt(point) {
      const placeables = cv()?.activeLayer?.placeables ?? [];
      const scale = adapter.getView().scale || 1;
      return placeables.some(p => {
        try {
          if (!p.visible) return false;
          if (p.controlIcon) {
            const rect = shown(p.controlIcon) ? clientRect(p.controlIcon) : null;
            if (!rect) return false;
            const c = adapter.canvasToClient(point);
            return c.x >= rect.x && c.x <= rect.x + rect.w && c.y >= rect.y && c.y <= rect.y + rect.h;
          }
          const c = p.document?.c;
          if (Array.isArray(c) && c.length === 4) return segmentDistance(c, point) <= WALL_HIT_PX / scale;
          return !!p.bounds?.contains(point.x, point.y);
        } catch { return false; }
      });
    },
    // v14 API docs: DoorControl#center is "the center of the wall which contains the door"; #isVisible says
    // whether the user can see it. The x/y + size fallback is for anything without `center`.
    doorControlPoints() {
      const doors = cv()?.controls?.doors?.children ?? [];
      return doors.filter(d => d && d.isVisible !== false && d.visible !== false)
        .map(d => adapter.canvasToClient(d.center ?? { x: d.x + (d.width ?? 0) / 2, y: d.y + (d.height ?? 0) / 2 }));
    },

    /** Light/sound/note control icons in the active layer, as client points. */
    controlIconPoints() {
      const placeables = cv()?.activeLayer?.placeables ?? [];
      return placeables.filter(p => p.visible !== false && shown(p.controlIcon))
        .map(p => clientRect(p.controlIcon)).filter(Boolean).map(centerOf);
    },
    // v14 API docs: ShapeControls#handles (tiles, drawings, lights, sounds). `frame.handle` is a v13 leftover.
    /** Resize/shape handles of the controlled placeables, as client points. */
    handlePoints() {
      const controlled = (cv()?.activeLayer?.controlled ?? []).filter(p => p.visible !== false && !p.destroyed);
      const handles = controlled.flatMap(p => [...(p.controls?.handles?.children ?? []), p.frame?.handle]);
      return handles.filter(shown).map(clientRect).filter(Boolean).map(centerOf);
    },

    // Only ever removes codes it added itself, so a Shift held on a hardware keyboard survives.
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

    // v14 API docs: backgrounds moved from Scene to its Levels (LevelData background/foreground); canvas.level is
    // the displayed Level. `scene.background` is the pre-v14 fallback.
    sceneInfo() {
      const scene = cv()?.scene;
      if (!scene) return null;
      const levels = [...(scene.levels ?? [])];
      const backgroundSrc = cv().level?.background?.src ?? scene.initialLevel?.background?.src ?? scene.background?.src ?? null;
      const tileSrcs = [...(scene.tiles ?? [])].map(t => t.texture?.src).filter(Boolean);
      const layerSrcs = levels.length ? levels.flatMap(l => [l?.background?.src, l?.foreground?.src]) : [backgroundSrc];
      const videoCount = [...layerSrcs, ...tileSrcs].filter(s => s && VIDEO.test(s)).length;
      const dims = cv().dimensions ?? {};
      return { id: scene.id, width: dims.sceneWidth ?? scene.width, height: dims.sceneHeight ?? scene.height, backgroundSrc, tileSrcs, videoCount };
    },

    // ---- Windows (ApplicationV2 and V1) ----
    // v14 API docs: foundry.applications.instances is every rendered ApplicationV2 — including the sidebar, scene
    // controls and HUDs — and ui.windows the V1 apps. Only framed, JS-positioned ones are windows.
    isWindow: app => !!app && app.hasFrame !== false && app.options?.window?.positioned !== false,
    openApps: () => [...(g.foundry?.applications?.instances?.values?.() ?? []), ...Object.values(g.ui?.windows ?? {})]
      .filter(app => adapter.isWindow(app)),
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
    // Pause (v14 API docs): Game#paused, Game#togglePause(pause, {broadcast, userId}); fires hook pauseGame.
    isGM: () => !!g.game?.user?.isGM,
    isPaused: () => !!g.game?.paused,
    setPaused: paused => {
      if (typeof g.game?.togglePause !== "function") throw new Error("Foundry has no game.togglePause");
      return g.game.togglePause(paused, { broadcast: true });
    },
    minimizeApp: app => app.minimize(),
    viewport: () => ({ w: g.innerWidth, h: g.innerHeight }),

    // ---- Sidebar and sheets (v14 Sidebar: expanded, tabGroups.primary, changeTab, expand, collapse) ----
    sidebarState() {
      const sidebar = g.ui?.sidebar;
      return { expanded: !!sidebar?.expanded, tab: sidebar?.tabGroups?.primary ?? sidebar?.activeTab ?? null };
    },
    showSidebarTab(tab) {
      const sidebar = g.ui?.sidebar;
      sidebar?.changeTab?.(tab, "primary");
      sidebar?.expand?.();
    },
    collapseSidebar: () => g.ui?.sidebar?.collapse?.(),
    controlledActor: () => (cv()?.tokens?.controlled ?? []).find(t => t?.actor)?.actor ?? null,
    controlledTokenCount: () => (cv()?.tokens?.controlled ?? []).length,
    /** The player's own character (User#character), or null. */
    assignedCharacter: () => g.game?.user?.character ?? null,
    sheetOf: actor => actor?.sheet ?? null,
    renderApp: app => app.render(true),
    closeApp: app => app.close(),
    isRendered: app => !!app?.rendered,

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
