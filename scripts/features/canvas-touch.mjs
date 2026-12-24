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
import { viewForGesture, clampedView } from "../input/view-math.mjs";
import { combineModifiers } from "../input/modifiers.mjs";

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
  let cleanup = [];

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

      // Each frame remembers its own gesture, so a frame left over from a one-finger pan can't be applied
      // to the pinch that follows it; gestures flush their pending frame when they end or hand over.
      const applyFrame = () => {
        if (!frame) return;
        const { gesture: g, mid, dist } = frame;
        frame = null;
        const scaleRatio = g.startDist && dist ? dist / g.startDist : 1;
        const screenCenter = adapter.screenCenter();
        const want = viewForGesture({ startView: g.startView, startWorld: g.startWorld, screenCenter, mid, scaleRatio });
        adapter.pan(want);
        const fix = clampedView({ requested: want, actualScale: adapter.getView()?.scale, startWorld: g.startWorld, screenCenter, mid });
        if (!fix) return;
        adapter.pan(fix);
        // Re-base at the limit, so pinching back responds at once instead of after the fingers return past it.
        if (g.startDist && dist) { g.startView = fix; g.startDist = dist; }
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
              flushPan();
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

      const recognizer = createGestureRecognizer({ longPressMs: settings.get("longPressMs", 500), onGesture, now, setTimer, clearTimer });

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

      const offHandler = ctx.hub.setHandler("touch", onPointer);
      const previousDoubleClick = adapter.setDoubleClickTime(DOUBLE_CLICK_MS);
      const offTearDown = adapter.onHook("canvasTearDown", registry.guard("canvas-touch", () => {
        recognizer.reset(); tracked.clear(); removeRing(); drag = null; gesture = null;
      }));

      cleanup = [
        () => { if (drag === "left") finishLeft(last.x, last.y, true); drag = null; },
        offHandler,
        () => { tracked.clear(); palms.clear(); },
        () => adapter.setDoubleClickTime(previousDoubleClick),
        offTearDown,
        () => { recognizer.reset(); removeRing(); }
      ];
    },

    disable() {
      const steps = cleanup;
      cleanup = [];
      for (const step of steps) { try { step(); } catch { /* keep cleaning up */ } }
    }
  };
}
