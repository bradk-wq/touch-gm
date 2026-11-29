/**
 * Tablet layout: one-tap slide-out panels in the on-screen bar.
 *  - Chat / Combat open Foundry's own sidebar on that tab; tap again to tuck it away.
 *  - Sheet docks the selected token's actor sheet along the left edge and follows the
 *    selection. Uses Foundry's own apps only (never rebuilt copies) and no edge swipes
 *    (Safari owns the left edge).
 */
const MARGIN = 8;
const MAX_SHEET_WIDTH = 480;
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
      let docked = null; // { actor, app }

      const dockedOpen = () => {
        if (docked && !adapter.isRendered(docked.app)) docked = null;
        return !!docked;
      };
      const refresh = () => {
        const { expanded, tab } = adapter.sidebarState();
        for (const [id, tabName] of TABS) buttons[id]?.setActive(expanded && tab === tabName);
        buttons.sheet?.setActive(dockedOpen());
      };

      async function openDocked(actor) {
        const app = adapter.sheetOf(actor);
        if (!app) { ctx.notify.info(t("TOUCHGM.Panels.NoSheet")); return; }
        await adapter.renderApp(app);
        const { w, h } = adapter.viewport();
        adapter.setAppPosition(app, {
          left: MARGIN, top: MARGIN,
          width: Math.min(MAX_SHEET_WIDTH, Math.floor(w * 0.45)), height: h - 2 * MARGIN
        });
        adapter.appElement(app)?.classList.add("tgm-docked");
        docked = { actor, app };
      }
      async function closeDocked() {
        const { app } = docked;
        docked = null;
        adapter.appElement(app)?.classList.remove("tgm-docked");
        await adapter.closeApp(app);
      }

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
        onClick: async () => {
          if (dockedOpen()) await closeDocked();
          else {
            const actor = adapter.controlledActor();
            if (!actor) ctx.notify.info(t("TOUCHGM.Panels.SelectToken"));
            else await openDocked(actor);
          }
          refresh();
        }
      });

      const onSelect = guard((token, controlled) => {
        if (!controlled || !dockedOpen() || !token?.actor || token.actor === docked.actor) return;
        closeDocked().then(() => openDocked(token.actor)).then(refresh).catch(logError);
      });
      const offs = [
        adapter.onHook("collapseSidebar", guard(refresh)),
        adapter.onHook("changeSidebarTab", guard(refresh)),
        adapter.onHook("controlToken", onSelect),
        ...CLOSE_HOOKS.map(name => adapter.onHook(name, guard(refresh)))
      ];
      refresh();

      cleanup = [
        ...offs,
        () => { for (const b of Object.values(buttons)) b.remove(); },
        () => { if (docked) adapter.appElement(docked.app)?.classList.remove("tgm-docked"); docked = null; }
      ];
    },

    disable() {
      const steps = cleanup;
      cleanup = [];
      for (const step of steps) { try { step(); } catch { /* keep cleaning up */ } }
    }
  };
}
