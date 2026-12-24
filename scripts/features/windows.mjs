/**
 * Windows on an iPad: open inside the screen, get a big maximize/restore button in the
 * header, and are re-fitted when the iPad rotates. Uses Foundry's render hooks and
 * setPosition (through the adapter); CSS under .tgm-f-windows enlarges header controls
 * and lets Foundry's own pointer-driven drag/resize work by touch.
 */
import { createCleanup } from "../core/cleanup.mjs";

const MARGIN = 8;
// v14 API docs (hookEvents): renderApplicationV2 / renderApplication fire for each class in the chain.
const HOOKS = ["renderApplicationV2", "renderApplication"];

/** Position changes that keep a window inside the viewport, or null if it already fits. */
export function fitPosition(pos, viewport, margin = MARGIN) {
  const width = Math.min(pos.width, viewport.w - 2 * margin);
  const height = Math.min(pos.height, viewport.h - 2 * margin);
  const left = Math.min(Math.max(pos.left, margin), viewport.w - margin - width);
  const top = Math.min(Math.max(pos.top, margin), viewport.h - margin - height);
  const next = { left, top, width, height };
  const changed = Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== pos[k]));
  return Object.keys(changed).length ? changed : null;
}

export function createWindowsFeature() {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up
  return {
    id: "windows",
    label: "TOUCHGM.Feature.windows",
    requires: () => true,

    enable(ctx) {
      const undo = cleanup.add;
      const { adapter, registry, t } = ctx;
      const guard = fn => registry.guard("windows", fn);
      const seen = new WeakSet();
      const saved = new WeakMap();   // app → position before maximize (weak: closed windows can be freed)
      let live = true;
      undo(() => { live = false; });
      // Full screen, minus the on-screen bar's column so Shift/Ctrl/Alt stay usable on the sheet.
      const maximizedRect = () => {
        const { w, h } = adapter.viewport();
        let left = MARGIN, right = w - MARGIN;
        const r = ctx.bar?.rect?.();
        if (r && r.width > 0) {
          if (r.left + r.width / 2 > w / 2) right = Math.min(right, Math.round(r.left - MARGIN));
          else left = Math.max(left, Math.round(r.right + MARGIN));
        }
        return { left, top: MARGIN, width: right - left, height: h - 2 * MARGIN };
      };

      async function toggleMaximize(app, element) {
        if (saved.has(app)) {
          adapter.setAppPosition(app, saved.get(app));
          saved.delete(app);
          element.classList.remove("tgm-maximized");
          setIcon(element, false);
          return;
        }
        if (adapter.isMinimized(app)) await adapter.restoreApp(app);
        if (!live) return; // turned off while the window was un-minimizing
        saved.set(app, adapter.appPosition(app));
        adapter.setAppPosition(app, maximizedRect());
        element.classList.add("tgm-maximized");
        setIcon(element, true);
      }
      function setIcon(element, maximized) {
        const icon = element.querySelector(".tgm-maximize i");
        if (icon) icon.className = `fa-solid ${maximized ? "fa-down-left-and-up-right-to-center" : "fa-up-right-and-down-left-from-center"}`;
      }

      function addButton(app, element) {
        const header = element.querySelector(".window-header");
        if (!header || header.querySelector(".tgm-maximize")) return;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "header-control icon tgm-maximize";
        const label = t("TOUCHGM.Windows.Maximize");
        button.setAttribute("aria-label", label);
        button.title = label;
        button.innerHTML = '<i class="fa-solid fa-up-right-and-down-left-from-center"></i>';
        button.addEventListener("click", guard(event => {
          event.preventDefault();
          event.stopPropagation();
          toggleMaximize(app, element).catch(err => ctx.log.add("error", "windows", err?.message ?? String(err), err?.stack));
        }));
        const close = header.querySelector('[data-action="close"], .header-button.close');
        header.insertBefore(button, close ?? null);
      }

      const onRender = guard(app => {
        if (!adapter.isWindow(app)) return; // the sidebar, scene controls and HUDs are ApplicationV2 too
        const element = adapter.appElement(app);
        if (!element) return;
        if (!seen.has(app)) {
          seen.add(app);
          const fit = fitPosition(adapter.appPosition(app), adapter.viewport());
          if (fit) adapter.setAppPosition(app, fit);
        }
        addButton(app, element);
        // Closed while maximized and opened again (a fresh frame, Foundry kept the full-size position):
        // show it as maximized again, so its button restores it and turning off puts it back.
        if (saved.has(app) && !element.classList.contains("tgm-maximized")) {
          adapter.setAppPosition(app, maximizedRect());
          element.classList.add("tgm-maximized");
          setIcon(element, true);
        }
      });
      // Only live windows need cleaning; nothing here keeps closed ones in memory.
      undo(() => {
        // Maximized windows go back to where they were (fitted to the screen as it is now); one failing doesn't
        // stop the rest.
        for (const app of adapter.openApps()) {
          if (!saved.has(app)) continue;
          const failed = err => ctx.log.add("error", "windows", `couldn't restore a maximized window: ${err?.message ?? err}`, err?.stack);
          try {
            const before = saved.get(app);
            const put = () => adapter.setAppPosition(app, { ...before, ...fitPosition(before, adapter.viewport()) });
            // Foundry v14's un-minimize re-applies the size the window had when minimized (here: full screen),
            // so a minimized one is opened up, put back, and minimized again (which records the restored size).
            if (adapter.isMinimized(app)) {
              Promise.resolve(adapter.restoreApp(app)).then(put).then(() => adapter.minimizeApp(app)).catch(failed);
            }
            else put();
          } catch (err) {
            failed(err);
          }
          saved.delete(app);
        }
        for (const el of document.querySelectorAll(".tgm-maximized")) el.classList.remove("tgm-maximized");
        for (const button of document.querySelectorAll(".tgm-maximize")) button.remove();
      });
      for (const name of HOOKS) undo(adapter.onHook(name, onRender));

      const onResize = guard(() => {
        for (const app of adapter.openApps()) {
          if (saved.has(app)) { adapter.setAppPosition(app, maximizedRect()); continue; }
          const fit = fitPosition(adapter.appPosition(app), adapter.viewport());
          if (fit) adapter.setAppPosition(app, fit);
        }
      });
      window.addEventListener("resize", onResize);
      undo(() => window.removeEventListener("resize", onResize));
      undo(ctx.bar?.onMove?.(onResize)); // maximized windows keep clear of the bar when it moves
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "windows", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
