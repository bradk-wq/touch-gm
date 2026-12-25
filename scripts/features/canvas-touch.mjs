/**
 * Finger gestures on the map. Real touch events on #board are stopped in the capture
 * phase (Foundry never sees them) and replayed as what Foundry already understands:
 * synthetic mouse events, or canvas.pan for pan/pinch.
 *
 *   tap → click (snapped to a nearby door icon)   long-press → right-click
 *   drag on a token/placeable or in a drawing tool → left-drag
 *   drag on empty map (token tools) → pan          two fingers → pan + pinch zoom
 *
 * Events arrive through ctx.hub, whose window listener is installed at module load —
 * before PIXI's — so consumed touch events never reach Foundry. An interrupted drag
 * (iOS gesture, second finger, feature turned off) is cancelled, not committed.
 * Touches while the Pencil is in use (or just after) are treated as a resting palm.
 */
import { createGestureRecognizer } from "../input/gestures.mjs";
import { createSynth, isSynthetic } from "../input/synth.mjs";
import { decideDragMode, snapToTargets, nearestTarget } from "../input/router.mjs";
import { viewForGesture, clampedView, clampScale } from "../input/view-math.mjs";
import { combineModifiers } from "../input/modifiers.mjs";
import { createCleanup } from "../core/cleanup.mjs";

const REQUIRED = ["canvas.pan", "canvas.canvasCoordinatesFromClient", "MouseInteractionManager.DOUBLE_CLICK_TIME_MS"];
const HOVER = new Set(["pointerover", "pointerout", "pointerenter", "pointerleave"]);
const DOUBLE_CLICK_MS = 400;
const PALM_MS = 300;
const SNAP_PX = 24;        // small targets (doors, icons, handles) from empty space
const TIGHT_SNAP_PX = 10;  // handles/icons when the finger is already on a placeable's body

export function createCanvasTouchFeature({
  now = () => performance.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = id => clearTimeout(id),
  raf = fn => requestAnimationFrame(fn)
} = {}) {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up

  return {
    id: "canvas-touch",
    label: "TOUCHGM.Feature.canvas-touch",

    requires(ctx) {
      if (!ctx.hub) return "the pointer hub was not installed at module load";
      if (!ctx.adapter.boardElement()) return "the map canvas (#board) was not found";
      const probe = new Map(ctx.adapter.probe().map(p => [p.name, p.ok]));
      const missing = REQUIRED.filter(name => probe.get(name) === false);
      return missing.length ? `Foundry is missing: ${missing.join(", ")}` : true;
    },

    enable(ctx) {
      const undo = cleanup.add;
      const { adapter, input, settings, registry } = ctx;
      const board = adapter.boardElement();
      const barMods = () => input.modifiers?.active() ?? { shift: false, ctrl: false, alt: false };
      const consume = () => input.modifiers?.consume();
      const synth = createSynth({
        target: board,
        getModifiers: () => combineModifiers(barMods(), adapter.heldModifiers()),
        beforeEmit: () => adapter.setModifierKeys(barMods())
      });
      const tracked = new Set();
      const palms = new Set();
      const penBusy = () => !!input.pen?.down || now() - (input.pen?.lastAt ?? -Infinity) < PALM_MS;
      let last = { x: 0, y: 0 };
      let drag = null;      // "left" | "pan" | null
      let gesture = null;   // {startView, startWorld, startDist?}
      let frame = null;     // pending {gesture, mid, dist?} for the next animation frame
      let ring = null;

      const showRing = (x, y) => {
        removeRing();
        ring = document.createElement("div");
        ring.className = "tgm-press-ring";
        ring.style.left = `${x}px`;
        ring.style.top = `${y}px`;
        ring.style.setProperty("--tgm-press-ms", `${settings.get("longPressMs", 500)}ms`);
        document.body.appendChild(ring);
      };
      const removeRing = () => { ring?.remove(); ring = null; };

      // Each frame remembers its own gesture and is dropped if that gesture is gone (scene torn down, feature
      // off), so it can't land on the next gesture; gestures flush their pending frame when they end or hand over.
      const applyFrame = () => {
        if (!frame) return;
        const { gesture: g, mid, dist } = frame;
        frame = null;
        if (!g || g !== gesture) return;
        const scaleRatio = g.startDist && dist ? dist / g.startDist : 1;
        const screenCenter = adapter.screenCenter();
        const aim = scale => viewForGesture({ startView: { scale }, startWorld: g.startWorld, screenCenter, mid, scaleRatio: 1 });
        const asked = g.startView.scale * scaleRatio;
        // Aim for the scale Foundry will really use, so the touched point stays under the fingers at its limits.
        let view = aim(clampScale(asked, adapter.zoomLimits()));
        adapter.pan(view);
        // Fallback when the limits are unknown: read back what Foundry used and re-aim.
        const fix = clampedView({ requested: view, actualScale: adapter.getView()?.scale, startWorld: g.startWorld, screenCenter, mid });
        if (fix) { adapter.pan(fix); view = fix; }
        // Re-base at a limit, so pinching back responds at once instead of after the fingers return past it.
        if (g.startDist && dist && Math.abs(view.scale / asked - 1) > 1e-6) { g.startView = view; g.startDist = dist; }
        // For the crash report (Safari reloading the page while zoomed in): the zoom Foundry used and its limit.
        ctx.trail?.crumb({ kind: g.startDist ? "pinch" : "pan", scale: adapter.getView()?.scale, max: adapter.zoomLimits()?.max });
      };
      const flushPan = () => applyFrame();
      const schedulePan = (mid, dist) => {
        if (!gesture) return;
        const pending = frame !== null;
        frame = { gesture, mid, dist };
        if (!pending) raf(registry.guard("canvas-touch", applyFrame));
      };

      const onGesture = g => {
        switch (g.type) {
          case "press-start": showRing(g.x, g.y); break;
          case "press-cancel": removeRing(); break;
          case "tap": {
            removeRing();
            if (input.armed === "ping") {
              adapter.ping(adapter.clientToCanvas({ x: g.x, y: g.y }));
              input.armed = null;
              break;
            }
            const onPlaceable = adapter.placeableAt(adapter.clientToCanvas({ x: g.x, y: g.y }));
            const p = onPlaceable ? { x: g.x, y: g.y } : snapToTargets({ x: g.x, y: g.y }, [...adapter.doorControlPoints(), ...adapter.controlIconPoints()]);
            synth.down(p.x, p.y);
            synth.up(p.x, p.y);
            consume();
            break;
          }
          case "long-press":
            removeRing();
            synth.rightClick(g.x, g.y);
            consume();
            break;
          case "drag-start": {
            flushPan();
            // Grab small handles/icons near the finger. On a placeable's body only snap to one
            // that's very close, so "drag to move" a small tile doesn't become a resize.
            const onBody = adapter.placeableAt(adapter.clientToCanvas({ x: g.x0, y: g.y0 }));
            const grab = nearestTarget({ x: g.x0, y: g.y0 }, [...adapter.handlePoints(), ...adapter.controlIconPoints()], onBody ? TIGHT_SNAP_PX : SNAP_PX);
            if (grab) g = { ...g, x0: grab.x, y0: grab.y };
            const startWorld = adapter.clientToCanvas({ x: g.x0, y: g.y0 });
            const onPlaceable = !!grab || onBody;
            drag = decideDragMode({ layer: adapter.activeLayerName(), tool: adapter.activeToolName(), fingerDrag: settings.get("fingerDrag", "pan"), onPlaceable });
            if (drag === "left") {
              synth.down(g.x0, g.y0);
              synth.move(g.x, g.y);
              if (onPlaceable) recognizer.lockDrag();
            } else {
              gesture = { startView: adapter.getView(), startWorld };
              schedulePan({ x: g.x, y: g.y });
            }
            break;
          }
          case "drag-move":
            if (drag === "left") synth.move(g.x, g.y);
            else if (drag === "pan") schedulePan({ x: g.x, y: g.y });
            break;
          case "drag-end":
            if (drag === "left") { finishLeft(g.x, g.y, g.cancelled); consume(); }
            if (drag === "pan" && !g.cancelled) schedulePan({ x: g.x, y: g.y });
            flushPan();
            drag = null; gesture = null;
            break;
          case "two-start":
            flushPan(); // finish a one-finger pan first, so the pinch starts from the view on screen
            gesture = { startView: adapter.getView(), startWorld: adapter.clientToCanvas(g.mid), startDist: g.dist || 1 };
            break;
          case "two-move":
            if (gesture?.startDist) schedulePan(g.mid, g.dist);
            break;
          case "two-end":
            flushPan();
            gesture = null;
            break;
        }
      };

      // Cancelled drags are undone through Foundry's own cancel; mouse-up only if there's none.
      function finishLeft(x, y, cancelled) {
        if (cancelled && adapter.cancelDrag()) synth.reset();
        else synth.up(x, y);
      }

      // Read at each press, so a new long-press time applies without a reload.
      const recognizer = createGestureRecognizer({ longPressMs: () => settings.get("longPressMs", 500), onGesture, now, setTimer, clearTimer });

      /** @returns {boolean} true = consumed (Foundry never sees it) */
      const onPointer = registry.guard("canvas-touch", e => {
        if (isSynthetic(e) || e.pointerType !== "touch") return false;
        const id = e.pointerId;
        if (e.type === "pointerdown") {
          if (e.target !== board || !adapter.canvasReady()) return false;
          if (penBusy()) { palms.add(id); return true; }
          tracked.add(id);
        } else if (palms.has(id)) {
          if (e.type === "pointerup" || e.type === "pointercancel") palms.delete(id);
          return true;
        } else if (HOVER.has(e.type)) {
          return e.target === board || tracked.has(id);
        } else if (!tracked.has(id)) {
          return false;
        }
        const p = { id, x: e.clientX, y: e.clientY };
        if (id === [...tracked][0]) last = { x: p.x, y: p.y };
        if (e.type === "pointerdown") recognizer.down(p);
        else if (e.type === "pointermove") recognizer.move(p);
        else {
          tracked.delete(id);
          if (e.type === "pointerup") recognizer.up(p); else recognizer.cancel(p);
        }
        return true;
      });

      undo(() => { recognizer.reset(); removeRing(); gesture = null; frame = null; });
      undo(() => { tracked.clear(); palms.clear(); });
      undo(ctx.hub.setHandler("touch", onPointer));
      const previousDoubleClick = adapter.setDoubleClickTime(DOUBLE_CLICK_MS);
      undo(() => adapter.setDoubleClickTime(previousDoubleClick));
      undo(adapter.onHook("canvasTearDown", registry.guard("canvas-touch", () => {
        recognizer.reset(); tracked.clear(); removeRing(); drag = null; gesture = null; frame = null;
      })));
      // Runs first: a drag in progress is cancelled while the touch handler is still in place.
      undo(() => { if (drag === "left") finishLeft(last.x, last.y, true); drag = null; });
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "canvas-touch", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
