/**
 * Tablet layout: one-tap slide-out panels in the on-screen bar.
 *  - Chat / Combat open Foundry's own sidebar on that tab; tap again to tuck it away.
 *  - Sheet docks the selected token's actor sheet along the left edge and follows the
 *    selection. Uses Foundry's own apps only (never rebuilt copies) and no edge swipes
 *    (Safari owns the left edge).
 */
import { createCleanup } from "../core/cleanup.mjs";

const MARGIN = 8;
const MAX_SHEET_WIDTH = 480;
const MIN_SHEET_WIDTH = 420; // narrowest useful side panel
const MIN_MAP_WIDTH = 240;   // map that must stay visible beside a side panel, else the sheet goes full width
const TABS = [
  ["chat", "chat", "fa-comments"],
  ["combat", "combat", "fa-swords"]
];
// v14 API docs (hookEvents): closeApplicationV2 / closeApplication fire for each class in the chain.
const CLOSE_HOOKS = ["closeApplicationV2", "closeApplication"];

export function createTabletLayoutFeature() {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up
  return {
    id: "tablet-layout",
    label: "TOUCHGM.Feature.tablet-layout",
    requires: ctx => (ctx.bar ? true : "needs the on-screen bar (Settings → On-screen Shift/Ctrl/Alt bar)"),

    enable(ctx) {
      const undo = cleanup.add;
      const { adapter, registry, t } = ctx;
      const guard = fn => registry.guard("tablet-layout", fn);
      const logError = err => ctx.log.add("error", "tablet-layout", err?.message ?? String(err), err?.stack);
      const buttons = {};
      let docked = null;       // { actor, app } currently shown
      let panelOn = false;     // the user wants the sheet panel open
      let wanted;              // next actor to show (null = close), undefined = nothing queued
      let busy = false;
      let queue = Promise.resolve();
      // A swap can still be waiting on Foundry when the feature turns off: once off, it does nothing more.
      let live = true;
      undo(() => { live = false; });
      undo(() => { if (docked) adapter.appElement(docked.app)?.classList.remove("tgm-docked"); docked = null; panelOn = false; wanted = undefined; });
      undo(() => { for (const b of Object.values(buttons)) b.remove(); });

      const refresh = () => {
        // The user closed the docked sheet themselves (its ✕): forget it.
        if (docked && !busy && wanted === undefined && !adapter.isRendered(docked.app)) { docked = null; panelOn = false; }
        const { expanded, tab } = adapter.sidebarState();
        for (const [id, tabName] of TABS) buttons[id]?.setActive(expanded && tab === tabName);
        buttons.sheet?.setActive(panelOn);
      };

      // Never over the bar (Shift/Ctrl/Alt stay usable). A side panel (420–480 px) whenever at
      // least 240 px of map stays visible beside it (every iPad, iPhone Duo sideways);
      // otherwise (iPhone Duo upright or folded) the sheet takes all the width beside the bar.
      const dockLayout = () => {
        const { w, h } = adapter.viewport();
        let left = MARGIN, right = w - MARGIN;
        const r = ctx.bar?.rect?.();
        if (r && r.width > 0) {
          if (r.left + r.width / 2 < w / 2) left = Math.round(r.right + MARGIN);
          else right = Math.round(r.left - MARGIN);
        }
        const available = right - left;
        const side = Math.min(MAX_SHEET_WIDTH, Math.max(MIN_SHEET_WIDTH, Math.floor(w * 0.45)));
        const full = available - side < MIN_MAP_WIDTH;
        return { full, rect: { left, top: MARGIN, width: full ? available : side, height: h - 2 * MARGIN } };
      };
      const dockRect = () => dockLayout().rect;

      async function openDocked(actor) {
        const app = adapter.sheetOf(actor);
        if (!app) { ctx.notify.info(t("TOUCHGM.Panels.NoSheet")); return false; }
        await adapter.renderApp(app);
        if (!live) return false; // turned off meanwhile: leave the sheet open where Foundry put it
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
          if (!live) return; // turned off just after it docked: the old sheet stays open too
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
            if (expanded && tab === tabName) { adapter.collapseSidebar(); refresh(); return undefined; }
            adapter.showSidebarTab(tabName);
            // A full-width sheet would cover the sidebar: they take turns.
            if (panelOn && dockLayout().full) { panelOn = false; refresh(); return request(null); }
            refresh();
            return undefined;
          }
        });
      }
      buttons.sheet = ctx.bar.addButton({
        id: "sheet", label: t("TOUCHGM.Panels.sheet"), html: '<i class="fa-solid fa-id-card"></i>',
        onClick: () => {
          if (panelOn) { panelOn = false; refresh(); return request(null); }
          // A selected token first; otherwise (nothing selected) a player's own character.
          const selectedActor = adapter.controlledActor();
          const anySelected = adapter.controlledTokenCount() > 0;
          const actor = selectedActor ?? (anySelected ? null : adapter.assignedCharacter());
          if (!actor) { ctx.notify.info(t(anySelected ? "TOUCHGM.Panels.NoActor" : "TOUCHGM.Panels.SelectToken")); return undefined; }
          if (dockLayout().full && adapter.sidebarState().expanded) adapter.collapseSidebar(); // take turns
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
      undo(adapter.onHook("collapseSidebar", guard(refresh)));
      undo(adapter.onHook("changeSidebarTab", guard(refresh)));
      undo(adapter.onHook("controlToken", onSelect));
      for (const name of CLOSE_HOOKS) undo(adapter.onHook(name, guard(refresh)));
      // Folding/unfolding the iPhone Duo or rotating changes the screen size: re-dock to fit
      // (also mid-swap: `docked` is always an app that's already positioned). A sheet the user
      // maximized or minimized is left to the windows feature.
      const onResize = guard(() => {
        if (!docked || !adapter.isRendered(docked.app) || adapter.isMinimized(docked.app)) return;
        if (adapter.appElement(docked.app)?.classList.contains("tgm-maximized")) return;
        adapter.setAppPosition(docked.app, dockRect());
      });
      window.addEventListener("resize", onResize);
      undo(() => window.removeEventListener("resize", onResize));
      undo(ctx.bar.onMove?.(onResize)); // the bar changed side or size: keep the sheet clear of it
      refresh();
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "tablet-layout", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
