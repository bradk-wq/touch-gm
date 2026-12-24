/**
 * On-screen bar: sticky Shift / Ctrl / Alt (tap = next action, double-tap = lock) and
 * quick actions that have no touch equivalent in Foundry: target mode, measure, ping,
 * undo, delete, escape. Draggable by its grip; position is saved on this device.
 */
import { createCleanup } from "../core/cleanup.mjs";

const MARGIN = 8;
const BUTTONS = [
  ["shift", "Shift"], ["ctrl", "Ctrl"], ["alt", "Alt"],
  ["target", '<i class="fa-solid fa-bullseye"></i>'],
  ["measure", '<i class="fa-solid fa-ruler"></i>'],
  ["ping", '<i class="fa-solid fa-location-crosshairs"></i>'],
  ["undo", '<i class="fa-solid fa-rotate-left"></i>'],
  ["delete", '<i class="fa-solid fa-trash"></i>'],
  ["escape", "Esc"],
  ["collapse", '<i class="fa-solid fa-angles-up"></i>']
];
const TOOLS = { target: "target", measure: "ruler" };

/** Keep a {x,y} position so a box of `size` stays inside `viewport`. */
export function clampToViewport(pos, size, viewport) {
  const clamp = (v, max) => Math.min(Math.max(v, 0), Math.max(max, 0));
  return { x: clamp(pos.x, viewport.w - size.w), y: clamp(pos.y, viewport.h - size.h) };
}

const isTextField = el => !!el?.closest?.("input, textarea, select, [contenteditable=''], [contenteditable='true']");

export function createModifierBarFeature({ isTrusted = e => e.isTrusted } = {}) {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up
  return {
    id: "modifier-bar",
    label: "TOUCHGM.Feature.modifier-bar",
    requires: ctx => (ctx.settings.get("modifierBar", "auto") === "never" ? "turned off in settings (On-screen bar: Never)" : true),

    enable(ctx) {
      const undo = cleanup.add;
      const { adapter, input, settings, registry, t } = ctx;
      const guard = fn => registry.guard("modifier-bar", fn);
      const el = document.createElement("div");
      el.className = "tgm-bar";
      el.setAttribute("role", "toolbar");
      el.setAttribute("aria-label", "Touch GM");
      el.innerHTML = `<div class="tgm-bar-grip" aria-hidden="true"><i class="fa-solid fa-grip-lines"></i></div><div class="tgm-bar-panels"></div>` +
        BUTTONS.map(([id, html]) => {
          const label = t(`TOUCHGM.Bar.${id}`);
          return `<button type="button" data-tgm="${id}" aria-label="${label}" title="${label}">${html}</button>`;
        }).join("");
      document.body.appendChild(el);
      undo(() => el.remove());
      // Without the bar there's no way to see or turn off a locked key: turn them all off.
      undo(() => input.modifiers?.clear());
      const button = id => el.querySelector(`[data-tgm="${id}"]`);

      // Hide tool buttons Foundry doesn't offer in this version.
      const tokenTools = adapter.toolNames("tokens");
      for (const [id, toolName] of Object.entries(TOOLS)) button(id).hidden = !tokenTools.includes(toolName);

      const refreshModifiers = () => {
        for (const key of ["shift", "ctrl", "alt"]) {
          const s = input.modifiers?.state(key) ?? "off";
          button(key).classList.toggle("is-once", s === "once");
          button(key).classList.toggle("is-locked", s === "locked");
          button(key).setAttribute("aria-pressed", String(s !== "off"));
        }
      };
      const refreshTools = () => {
        const current = adapter.activeToolName();
        for (const [id, toolName] of Object.entries(TOOLS)) button(id).classList.toggle("is-active", current === toolName);
      };
      const refreshArmed = () => button("ping").classList.toggle("is-active", input.armed === "ping");
      refreshModifiers(); refreshTools(); refreshArmed();

      const actions = {
        shift: () => input.modifiers?.tap("shift"),
        ctrl: () => input.modifiers?.tap("ctrl"),
        alt: () => input.modifiers?.tap("alt"),
        target: () => toggleTool("target"),
        measure: () => toggleTool("measure"),
        ping: () => { input.armed = input.armed === "ping" ? null : "ping"; },
        undo: () => adapter.pressKey("KeyZ", { ctrl: true }),
        escape: () => adapter.pressKey("Escape"),
        async delete() {
          const ok = await adapter.confirm({ title: t("TOUCHGM.Bar.delete"), content: `<p>${t("TOUCHGM.Bar.DeleteConfirm")}</p>` });
          if (ok) adapter.pressKey("Delete");
        },
        collapse: () => { el.classList.toggle("is-collapsed"); replace(); }
      };
      async function toggleTool(id) {
        const next = adapter.activeToolName() === TOOLS[id] ? "select" : TOOLS[id];
        await adapter.activateTool("tokens", next);
        refreshTools();
      }
      const onClick = guard(e => {
        const id = e.target.closest?.("[data-tgm]")?.dataset.tgm;
        if (!id || !actions[id]) return;
        const result = actions[id]();
        if (result?.catch) result.catch(err => ctx.log.add("error", "modifier-bar", err?.message ?? String(err), err?.stack));
      });
      el.addEventListener("click", onClick);

      // Position: saved spot, else docked to the chosen side, vertically centred.
      const viewport = () => ({ w: window.innerWidth, h: window.innerHeight });
      const size = () => ({ w: el.offsetWidth, h: el.offsetHeight });
      const place = pos => {
        const p = clampToViewport(pos, size(), viewport());
        el.style.left = `${p.x}px`;
        el.style.top = `${p.y}px`;
        return p;
      };
      // A bar too tall for the screen wraps into a second column, but the bar isn't always widened for it:
      // iPhone Safari keeps a column-wrap flex box one column wide (seen on the user's iPhone Duo: the wrapped
      // buttons floated over Foundry's sidebar tabs), and in any browser a fixed box placed with `left` can't
      // grow past the screen's right edge. Size the bar to where its buttons really are (else a no-op).
      const fitWidth = () => {
        el.style.width = "";
        const box = el.getBoundingClientRect();
        let right = -Infinity;
        for (const kid of el.children) {
          const r = kid.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) right = Math.max(right, r.right);
        }
        if (!Number.isFinite(right)) return;
        const cs = getComputedStyle(el);
        const need = Math.ceil(right + (parseFloat(cs.paddingRight) || 0) + (parseFloat(cs.borderRightWidth) || 0) - box.left);
        if (need > box.width + 1) el.style.width = `${need}px`;
      };
      const stored = settings.get("barPosition", null);
      const saved = Number.isFinite(stored?.x) && Number.isFinite(stored?.y) ? stored : null;
      const docked = () => ({
        x: settings.get("barSide", "right") === "left" ? MARGIN : viewport().w - size().w - MARGIN,
        y: (viewport().h - size().h) / 2
      });
      let userPlaced = !!saved;
      fitWidth();
      let position = place(saved ?? docked());
      // Features that keep clear of the bar (docked sheet, maximized windows) re-lay out when it moves.
      const moveListeners = new Set();
      const moved = () => { for (const fn of [...moveListeners]) fn(); };
      // The bar's size changes when panel buttons come and go: keep it docked and on screen.
      const replace = () => { fitWidth(); position = place(userPlaced ? position : docked()); moved(); };
      // Folding/unfolding (iPhone Duo) or rotating: a docked bar goes back to its edge;
      // a bar the user dragged is just kept on screen.
      const onResize = guard(replace);
      window.addEventListener("resize", onResize);
      undo(() => window.removeEventListener("resize", onResize));
      // A new side in settings: the bar goes there at once, even if it had been dragged somewhere
      // (the setting itself forgets the dragged position).
      undo(settings.onChange?.("barSide", guard(() => { userPlaced = false; replace(); })));

      // Drag by the grip.
      const grip = el.querySelector(".tgm-bar-grip");
      let dragFrom = null;
      const onGripDown = guard(e => {
        dragFrom = { px: e.clientX, py: e.clientY, x: position.x, y: position.y };
        grip.setPointerCapture?.(e.pointerId);
        e.preventDefault();
      });
      const onGripMove = guard(e => {
        if (!dragFrom) return;
        position = place({ x: dragFrom.x + e.clientX - dragFrom.px, y: dragFrom.y + e.clientY - dragFrom.py });
      });
      const onGripUp = guard(() => {
        if (!dragFrom) return;
        dragFrom = null;
        userPlaced = true;
        settings.set("barPosition", position);
        moved();
      });
      grip.addEventListener("pointerdown", onGripDown);
      grip.addEventListener("pointermove", onGripMove);
      grip.addEventListener("pointerup", onGripUp);
      grip.addEventListener("pointercancel", onGripUp);

      // Auto: hide while a hardware keyboard is in use; show again on touch/Pencil.
      const mode = settings.get("modifierBar", "auto");
      const onKey = guard(e => {
        if (mode !== "auto" || el.hidden || !isTrusted(e) || isTextField(e.target)) return;
        el.hidden = true;
        // A key locked on the bar would stay held out of sight: the hardware keyboard has its own.
        ctx.input.modifiers?.clear();
      });
      const onAnyPointer = guard(e => {
        if (el.hidden && (e.pointerType === "touch" || e.pointerType === "pen")) { el.hidden = false; replace(); }
      });
      window.addEventListener("keydown", onKey, true);
      undo(() => window.removeEventListener("keydown", onKey, true));
      // Through the hub when there is one: it sees map taps before canvas-touch consumes them.
      const offAnyPointer = ctx.hub?.onPointerDown
        ? ctx.hub.onPointerDown(onAnyPointer)
        : (window.addEventListener("pointerdown", onAnyPointer, { capture: true, passive: true }),
          () => window.removeEventListener("pointerdown", onAnyPointer, { capture: true, passive: true }));
      undo(offAnyPointer);

      // Extension point for other features (e.g. tablet-layout's panel tabs).
      const panels = el.querySelector(".tgm-bar-panels");
      ctx.bar = {
        addButton({ id, html = "", label = "", onClick }) {
          const element = document.createElement("button");
          element.type = "button";
          element.dataset.tgmPanel = id;
          element.setAttribute("aria-label", label);
          element.title = label;
          element.innerHTML = html;
          // A failing panel action is logged, not allowed to take the whole bar down.
          element.addEventListener("click", event => {
            event.preventDefault();
            const fail = err => ctx.log.add("error", `panel:${id}`, err?.message ?? String(err), err?.stack);
            try { onClick?.(event)?.catch?.(fail); } catch (err) { fail(err); }
          });
          panels.appendChild(element);
          replace();
          return {
            element,
            setActive: active => {
              element.classList.toggle("is-active", !!active);
              element.setAttribute("aria-pressed", String(!!active));
            },
            remove: () => { element.remove(); replace(); }
          };
        },
        rect: () => el.getBoundingClientRect(),
        /** Run `fn` whenever the bar moves or changes size. Returns an unsubscribe function. */
        onMove(fn) { moveListeners.add(fn); return () => moveListeners.delete(fn); },
        /** "shown", or "keyboard" while auto-hidden for a hardware keyboard (for the status window). */
        visibility: () => (el.hidden ? "keyboard" : "shown")
      };
      undo(() => { ctx.bar = null; });
      // The ping button is gone with the bar: a ping still waiting for its tap would be stuck armed.
      undo(() => { if (input.armed === "ping") input.armed = null; });

      undo(input.modifiers?.subscribe(guard(refreshModifiers)));
      undo(input.onArmedChange?.(guard(refreshArmed)));
      undo(adapter.onHook("renderSceneControls", guard(refreshTools)));
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "modifier-bar", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
