/**
 * Tablet layout: one-tap slide-out panels in the on-screen bar.
 *  - Chat / Combat open Foundry's own sidebar on that tab; tap again to tuck it away.
 *  - Sheet docks the selected token's actor sheet along the left edge and follows the
 *    selection. Uses Foundry's own apps only (never rebuilt copies) and no edge swipes
 *    (Safari owns the left edge).
 */
const MARGIN = 8;
const MAX_SHEET_WIDTH = 480;
const MIN_SHEET_WIDTH = 420; // below this a side panel is too narrow for a sheet: use the full width
const TABS = [
  ["chat", "chat", "fa-comments"],
  ["combat", "combat", "fa-swords"]
];
// VERIFY: v14 close hook names (fired per class in the inheritance chain).
const CLOSE_HOOKS = ["closeApplicationV2", "closeApplication"];

export function createTabletLayoutFeature() {
  let cleanup = [];
  return {
    id: "tablet-layout",
    label: "TOUCHGM.Feature.tablet-layout",
    requires: ctx => (ctx.bar ? true : "needs the on-screen bar (Settings → On-screen Shift/Ctrl/Alt bar)"),

    enable(ctx) {
      const { adapter, registry, t } = ctx;
      const guard = fn => registry.guard("tablet-layout", fn);
      const logError = err => ctx.log.add("error", "tablet-layout", err?.message ?? String(err), err?.stack);
      const buttons = {};
      let docked = null;       // { actor, app } currently shown
      let panelOn = false;     // the user wants the sheet panel open
      let wanted;              // next actor to show (null = close), undefined = nothing queued
      let busy = false;
      let queue = Promise.resolve();

      const refresh = () => {
        // The user closed the docked sheet themselves (its ✕): forget it.
        if (docked && !busy && wanted === undefined && !adapter.isRendered(docked.app)) { docked = null; panelOn = false; }
        const { expanded, tab } = adapter.sidebarState();
        for (const [id, tabName] of TABS) buttons[id]?.setActive(expanded && tab === tabName);
        buttons.sheet?.setActive(panelOn);
      };

      // Never over the bar (Shift/Ctrl/Alt stay usable). Wide screens: a side panel of up to
      // 480 px. Narrow screens (iPhone Duo, ~669 px open): all the width beside the bar.
      const dockRect = () => {
        const { w, h } = adapter.viewport();
        let left = MARGIN, right = w - MARGIN;
        const r = ctx.bar?.rect?.();
        if (r && r.width > 0) {
          if (r.left + r.width / 2 < w / 2) left = Math.round(r.right + MARGIN);
          else right = Math.round(r.left - MARGIN);
        }
        const preferred = Math.floor(w * 0.45);
        const width = preferred >= MIN_SHEET_WIDTH ? Math.min(MAX_SHEET_WIDTH, preferred, right - left) : right - left;
        return { left, top: MARGIN, width, height: h - 2 * MARGIN };
      };

      async function openDocked(actor) {
        const app = adapter.sheetOf(actor);
        if (!app) { ctx.notify.info(t("TOUCHGM.Panels.NoSheet")); return false; }
        await adapter.renderApp(app);
        adapter.setAppPosition(app, dockRect());
        adapter.appElement(app)?.classList.add("tgm-docked");
        docked = { actor, app };
        return true;
      }
      async function closeApp(app) {
        adapter.appElement(app)?.classList.remove("tgm-docked");
        await adapter.closeApp(app);
      }
      // Swaps run one at a time; the latest request wins (quick B-then-C taps end on C).
      async function apply() {
        if (wanted === undefined) return;
        const target = wanted;
        wanted = undefined;
        busy = true;
        try {
          if (target === null) {
            if (docked) { const { app } = docked; docked = null; await closeApp(app); }
            return;
          }
          if (docked?.actor === target && adapter.isRendered(docked.app)) return;
          const old = docked;
          const opened = await openDocked(target);  // open the new sheet before closing the old one
          if (!opened) { if (!old) panelOn = false; return; }
          if (old && old.app !== docked.app) await closeApp(old.app);
        } finally {
          busy = false;
        }
      }
      const request = target => {
        wanted = target;
        queue = queue.then(apply).then(refresh).catch(logError);
        return queue;
      };

      for (const [id, tabName, icon] of TABS) {
        buttons[id] = ctx.bar.addButton({
          id, label: t(`TOUCHGM.Panels.${id}`), html: `<i class="fa-solid ${icon}"></i>`,
          onClick: () => {
            const { expanded, tab } = adapter.sidebarState();
            if (expanded && tab === tabName) adapter.collapseSidebar();
            else adapter.showSidebarTab(tabName);
            refresh();
          }
        });
      }
      buttons.sheet = ctx.bar.addButton({
        id: "sheet", label: t("TOUCHGM.Panels.sheet"), html: '<i class="fa-solid fa-id-card"></i>',
        onClick: () => {
          if (panelOn) { panelOn = false; refresh(); return request(null); }
          // A selected token first; otherwise a player's own character.
          const actor = adapter.controlledActor() ?? adapter.assignedCharacter();
          if (!actor) { ctx.notify.info(t("TOUCHGM.Panels.SelectToken")); return undefined; }
          panelOn = true;
          refresh();
          return request(actor);
        }
      });

      const onSelect = guard((token, controlled) => {
        if (!controlled || !panelOn || !token?.actor) return;
        const current = wanted !== undefined ? wanted : docked?.actor;
        if (token.actor !== current) request(token.actor);
      });
      const offs = [
        adapter.onHook("collapseSidebar", guard(refresh)),
        adapter.onHook("changeSidebarTab", guard(refresh)),
        adapter.onHook("controlToken", onSelect),
        ...CLOSE_HOOKS.map(name => adapter.onHook(name, guard(refresh)))
      ];
      // Folding/unfolding the iPhone Duo or rotating changes the screen size: re-dock to fit.
      const onResize = guard(() => {
        if (docked && !busy && adapter.isRendered(docked.app)) adapter.setAppPosition(docked.app, dockRect());
      });
      window.addEventListener("resize", onResize);
      refresh();

      cleanup = [
        ...offs,
        () => window.removeEventListener("resize", onResize),
        () => { for (const b of Object.values(buttons)) b.remove(); },
        () => { if (docked) adapter.appElement(docked.app)?.classList.remove("tgm-docked"); docked = null; panelOn = false; wanted = undefined; }
      ];
    },

    disable() {
      const steps = cleanup;
      cleanup = [];
      for (const step of steps) { try { step(); } catch { /* keep cleaning up */ } }
    }
  };
}
