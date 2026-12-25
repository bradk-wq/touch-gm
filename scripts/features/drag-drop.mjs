/**
 * Optional touch → HTML5 drag-and-drop helper (off by default: iPad Safari is reported, and iPhone Safari was seen on
 * the user's iPhone Duo, to drag natively; turn this on if dragging from the sidebar doesn't work).
 * Hold a draggable element ~350 ms (or the long-press time, if shorter), then move: we dispatch dragstart / dragenter /
 * dragover / dragleave / drop / dragend with one shared DataTransfer, so Foundry's own
 * DragDrop handlers (sidebar, sheets, the canvas) do the real work.
 */
import { createCleanup } from "../core/cleanup.mjs";

const HOLD_MS = 350;
const MIN_HOLD_MS = 150;
const RING_LEAD_MS = 50;

/** The hold before a drag arms: a little shorter than the long-press ring, so a finished ring always means "drag now". */
export function holdMs(longPressMs) {
  const ms = Number(longPressMs);
  return Number.isFinite(ms) ? Math.max(MIN_HOLD_MS, Math.min(HOLD_MS, ms - RING_LEAD_MS)) : HOLD_MS;
}
const SLOP_PX = 10;
const EXCLUDED = "#board, .tgm-bar, input, textarea, select, [contenteditable=''], [contenteditable='true']";

/** A DataTransfer, or a minimal stand-in where the browser class can't be constructed. */
export function createDataTransfer({ useNative = true } = {}) {
  if (useNative && typeof DataTransfer === "function") {
    try { return new DataTransfer(); } catch { /* fall through */ }
  }
  const data = new Map();
  return {
    dropEffect: "move",
    effectAllowed: "all",
    files: [],
    items: [],
    get types() { return [...data.keys()]; },
    setData: (type, value) => { data.set(type, String(value)); },
    getData: type => data.get(type) ?? "",
    clearData: type => { if (type) data.delete(type); else data.clear(); },
    setDragImage: () => {}
  };
}

/** A drag event that carries `dataTransfer` (DragEvent where it keeps it, else a MouseEvent). */
export function dragEvent(type, { dataTransfer, clientX = 0, clientY = 0 }) {
  const init = { bubbles: true, cancelable: true, composed: true, clientX, clientY, screenX: clientX, screenY: clientY };
  if (typeof DragEvent === "function") {
    try {
      const event = new DragEvent(type, { ...init, dataTransfer });
      if (event.dataTransfer === dataTransfer) return event;
    } catch { /* fall through */ }
  }
  const event = new MouseEvent(type, init);
  Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
  return event;
}

export function createDragDropFeature({
  setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = id => clearTimeout(id)
} = {}) {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up
  return {
    id: "drag-drop",
    label: "TOUCHGM.Feature.drag-drop",
    requires: () => true,

    enable(ctx) {
      const undo = cleanup.add;
      const guard = fn => ctx.registry.guard("drag-drop", fn);
      if (ctx.input) ctx.input.dragHelper = true; // ui-touch then defers menus on draggable items
      undo(() => { if (ctx.input) ctx.input.dragHelper = false; });
      let state = null; // {phase, id, source, x0, y0, timer, dt, target, accepted, ghost, last}

      const abort = () => {
        if (state?.timer !== undefined) clearTimer(state.timer);
        state?.ghost?.remove();
        state = null;
      };
      // Only the finger that started the drag counts (a second finger mustn't steer or drop it).
      const point = e => e.changedTouches?.[0] ?? e.touches?.[0] ?? null;
      const ours = e => {
        const list = [...(e.changedTouches ?? [])];
        if (!list.length || state?.id === undefined) return point(e);
        return list.find(t => t.identifier === state.id) ?? null;
      };
      // An end with no touch list can't be checked: treat it as ours rather than leave the drag open.
      const endsOurs = e => {
        const list = [...(e.changedTouches ?? [])];
        return !list.length || state?.id === undefined || list.some(t => t.identifier === state.id);
      };
      // Is the finger that started the drag still on the screen? (Unknown → assume it is.)
      const stillDown = e => !e.touches || state?.id === undefined || [...e.touches].some(t => t.identifier === state.id);

      function start(t) {
        const dt = createDataTransfer();
        const ev = dragEvent("dragstart", { dataTransfer: dt, clientX: t.clientX, clientY: t.clientY });
        state.source.dispatchEvent(ev);
        if (ev.defaultPrevented) { abort(); return false; }
        const ghost = state.source.cloneNode(true);
        ghost.removeAttribute("id");
        ghost.classList.add("tgm-drag-ghost");
        ghost.style.position = "fixed";
        ghost.style.pointerEvents = "none";
        ghost.style.width = `${state.source.offsetWidth || 120}px`;
        document.body.appendChild(ghost);
        Object.assign(state, { phase: "dragging", dt, ghost, target: null, accepted: false });
        return true;
      }

      function update(t) {
        const { clientX: x, clientY: y } = t;
        state.last = { x, y };
        state.ghost.style.left = `${x + 8}px`;
        state.ghost.style.top = `${y + 8}px`;
        const target = document.elementFromPoint(x, y);
        if (target !== state.target) {
          state.target?.dispatchEvent(dragEvent("dragleave", { dataTransfer: state.dt, clientX: x, clientY: y }));
          target?.dispatchEvent(dragEvent("dragenter", { dataTransfer: state.dt, clientX: x, clientY: y }));
          state.target = target;
        }
        if (!target) { state.accepted = false; return; }
        const over = dragEvent("dragover", { dataTransfer: state.dt, clientX: x, clientY: y });
        target.dispatchEvent(over);
        state.accepted = over.defaultPrevented;
      }

      function finish(cancelled) {
        const { x, y } = state.last ?? { x: 0, y: 0 };
        if (!cancelled && state.accepted && state.target) {
          state.target.dispatchEvent(dragEvent("drop", { dataTransfer: state.dt, clientX: x, clientY: y }));
        }
        state.source.dispatchEvent(dragEvent("dragend", { dataTransfer: state.dt, clientX: x, clientY: y }));
        abort();
      }

      const onStart = guard(e => {
        if (state) {
          if (stillDown(e)) { if (state.phase !== "dragging") abort(); return; } // a second finger
          // Our finger's lift never arrived (e.g. its element was re-rendered away): end that drag, start afresh.
          if (state.phase === "dragging") finish(true); else abort();
        }
        if ((e.touches?.length ?? 1) !== 1) return;
        const target = e.target instanceof Element ? e.target : null;
        const source = target?.closest('[draggable="true"]');
        if (!source || target.closest(EXCLUDED)) return;
        const t = point(e);
        if (!t) return;
        state = { phase: "pending", id: t.identifier, source, x0: t.clientX, y0: t.clientY };
        const hold = holdMs(ctx.settings?.get?.("longPressMs", 500));
        state.timer = setTimer(guard(() => { if (state?.phase === "pending") state.phase = "armed"; }), hold);
      });
      const onMove = guard(e => {
        if (!state) return;
        // No page scroll or zoom from any finger mid-drag: iOS would answer it with a touchcancel.
        if (state.phase === "dragging" && e.cancelable) e.preventDefault();
        const t = ours(e);
        if (!t) return;
        const moved = Math.hypot(t.clientX - state.x0, t.clientY - state.y0) > SLOP_PX;
        if (state.phase === "pending") { if (moved) abort(); return; }
        if (state.phase === "armed") {
          if (!moved || !start(t)) return;
        }
        e.preventDefault();
        update(t);
      });
      const onEnd = guard(e => {
        if (!state || !endsOurs(e)) return;
        if (state.phase === "dragging") finish(e.type === "touchcancel");
        else abort();
      });
      const onMenu = guard(() => { if (state && state.phase !== "dragging") abort(); });

      const listeners = [
        [window, "touchstart", onStart, { capture: true, passive: true }],
        [window, "touchmove", onMove, { capture: true, passive: false }],
        [window, "touchend", onEnd, { capture: true, passive: true }],
        [window, "touchcancel", onEnd, { capture: true, passive: true }],
        [document, "contextmenu", onMenu, { capture: true }]
      ];
      undo(() => { if (state?.phase === "dragging") finish(true); else abort(); });
      for (const [target, type, fn, options] of listeners) {
        target.addEventListener(type, fn, options);
        undo(() => target.removeEventListener(type, fn, options));
      }
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "drag-drop", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
