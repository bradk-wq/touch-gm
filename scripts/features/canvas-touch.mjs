/**
 * Finger gestures on the map. Real touch events on #board are stopped in the capture
 * phase (Foundry never sees them) and replayed as what Foundry already understands:
 * synthetic mouse events, or canvas.pan for pan/pinch.
 *
 *   tap → click (snapped to a nearby door icon)   long-press → right-click
 *   drag on a token/placeable or in a drawing tool → left-drag
 *   drag on empty map (token tools) → pan          two fingers → pan + pinch zoom
 */
import { createGestureRecognizer } from "../input/gestures.mjs";
import { createSynth, isSynthetic } from "../input/synth.mjs";
import { decideDragMode, snapToTargets } from "../input/router.mjs";
import { viewForGesture } from "../input/view-math.mjs";

const REQUIRED = ["canvas.pan", "canvas.canvasCoordinatesFromClient", "MouseInteractionManager.DOUBLE_CLICK_TIME_MS"];
const EVENTS = ["pointerdown", "pointermove", "pointerup", "pointercancel"];
const DOUBLE_CLICK_MS = 400;

export function createCanvasTouchFeature({
  now = () => performance.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = id => clearTimeout(id),
  raf = fn => requestAnimationFrame(fn)
} = {}) {
  let cleanup = [];

  return {
    id: "canvas-touch",
    label: "TOUCHGM.Feature.canvas-touch",

    requires(ctx) {
      if (!ctx.adapter.boardElement()) return "the map canvas (#board) was not found";
      const probe = new Map(ctx.adapter.probe().map(p => [p.name, p.ok]));
      const missing = REQUIRED.filter(name => probe.get(name) === false);
      return missing.length ? `Foundry is missing: ${missing.join(", ")}` : true;
    },

    enable(ctx) {
      const { adapter, input, settings, registry } = ctx;
      const board = adapter.boardElement();
      const activeMods = () => input.modifiers?.active() ?? { shift: false, ctrl: false, alt: false };
      const consume = () => input.modifiers?.consume();
      const synth = createSynth({ target: board, getModifiers: activeMods, beforeEmit: () => adapter.setModifierKeys(activeMods()) });
      const tracked = new Set();
      let drag = null;      // "left" | "pan" | null
      let gesture = null;   // {startView, startWorld, startDist?}
      let frame = null;     // pending view for the next animation frame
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

      const schedulePan = (mid, scaleRatio) => {
        const pending = frame === null;
        frame = { mid, scaleRatio };
        if (!pending) return;
        raf(registry.guard("canvas-touch", () => {
          const { mid: m, scaleRatio: r } = frame;
          frame = null;
          if (!gesture) return;
          adapter.pan(viewForGesture({ startView: gesture.startView, startWorld: gesture.startWorld, screenCenter: adapter.screenCenter(), mid: m, scaleRatio: r }));
        }));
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
            const p = snapToTargets({ x: g.x, y: g.y }, adapter.doorControlPoints());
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
            const startWorld = adapter.clientToCanvas({ x: g.x0, y: g.y0 });
            const onPlaceable = adapter.placeableAt(startWorld);
            drag = decideDragMode({ layer: adapter.activeLayerName(), tool: adapter.activeToolName(), fingerDrag: settings.get("fingerDrag", "pan"), onPlaceable });
            if (drag === "left") {
              synth.down(g.x0, g.y0);
              synth.move(g.x, g.y);
              if (onPlaceable) recognizer.lockDrag();
            } else {
              gesture = { startView: adapter.getView(), startWorld };
              schedulePan({ x: g.x, y: g.y }, 1);
            }
            break;
          }
          case "drag-move":
            if (drag === "left") synth.move(g.x, g.y);
            else if (drag === "pan") schedulePan({ x: g.x, y: g.y }, 1);
            break;
          case "drag-end":
            if (drag === "left") { synth.up(g.x, g.y); consume(); }
            drag = null; gesture = null;
            break;
          case "two-start":
            gesture = { startView: adapter.getView(), startWorld: adapter.clientToCanvas(g.mid), startDist: g.dist || 1 };
            break;
          case "two-move":
            if (gesture?.startDist) schedulePan(g.mid, g.dist / gesture.startDist);
            break;
          case "two-end":
            gesture = null;
            break;
        }
      };

      const recognizer = createGestureRecognizer({ longPressMs: settings.get("longPressMs", 500), onGesture, now, setTimer, clearTimer });

      const onPointer = registry.guard("canvas-touch", e => {
        if (isSynthetic(e) || e.pointerType !== "touch") return;
        if (e.type === "pointerdown") {
          if (e.target !== board || !adapter.canvasReady()) return;
          tracked.add(e.pointerId);
        } else if (!tracked.has(e.pointerId)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const p = { id: e.pointerId, x: e.clientX, y: e.clientY };
        if (e.type === "pointerdown") recognizer.down(p);
        else if (e.type === "pointermove") recognizer.move(p);
        else {
          tracked.delete(e.pointerId);
          if (e.type === "pointerup") recognizer.up(p); else recognizer.cancel(p);
        }
      });

      const options = { capture: true, passive: false };
      for (const type of EVENTS) window.addEventListener(type, onPointer, options);
      const previousDoubleClick = adapter.setDoubleClickTime(DOUBLE_CLICK_MS);
      const offTearDown = adapter.onHook("canvasTearDown", registry.guard("canvas-touch", () => {
        recognizer.reset(); tracked.clear(); removeRing(); drag = null; gesture = null;
      }));

      cleanup = [
        () => { for (const type of EVENTS) window.removeEventListener(type, onPointer, options); },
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
