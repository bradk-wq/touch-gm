/**
 * Long-press anywhere outside the map opens Foundry's right-click menu (sidebar entries,
 * sheet items, chat messages, HUD effects…). iOS Safari never fires `contextmenu` for a
 * long press, so we time it and dispatch one. Listeners are passive: taps and scrolling
 * stay completely native; the only thing we stop is the click that follows a long-press.
 * The long-press sends what a mouse right-click sends — pointerdown(2) and contextmenu when
 * it fires, pointerup(2) when the finger lifts — because some widgets (dnd5e target pills)
 * only react to the pointer events and open their popover after the button is released.
 */
import { createSynth, isSynthetic } from "../input/synth.mjs";
import { createCleanup } from "../core/cleanup.mjs";
const SLOP_PX = 10;
const CLICK_SWALLOW_MS = 400; // after the long-pressing finger lifts
const EXCLUDED = "#board, .tgm-bar, input, textarea, select, [contenteditable=''], [contenteditable='true']";
const TYPES = new Set(["touch", "pen"]);

export function createUiTouchFeature({
  now = () => performance.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = id => clearTimeout(id)
} = {}) {
  const cleanup = createCleanup(); // undo steps, added as each thing is set up
  return {
    id: "ui-touch",
    label: "TOUCHGM.Feature.ui-touch",
    requires: () => true,

    enable(ctx) {
      const undo = cleanup.add;
      const { settings, input, registry } = ctx;
      const guard = fn => registry.guard("ui-touch", fn);
      let press = null;            // {id, target, x, y, timer}
      let ring = null;
      let swallowUntil = -Infinity;
      let awaitingRelease = null;  // pointer id whose long-press fired; its release's click is swallowed
      let release = null;          // sends the right-button pointerup when that finger lifts

      const removeRing = () => { ring?.remove(); ring = null; };
      const cancel = () => {
        if (press?.timer !== undefined) clearTimer(press.timer);
        press = null;
        removeRing();
      };

      const fire = () => {
        const { target, x, y, id } = press;
        press = null;
        awaitingRelease = id;
        removeRing();
        const mods = input.modifiers?.active() ?? {};
        const { shift = false, ctrl = false, alt = false } = mods;
        const synth = createSynth({ target, getModifiers: () => mods });
        synth.down(x, y, 2);
        target.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, composed: true, button: 2, buttons: 2,
          clientX: x, clientY: y, screenX: x, screenY: y, shiftKey: shift, ctrlKey: ctrl, altKey: alt
        }));
        release = () => synth.up(x, y, 2);
        input.modifiers?.consume();
      };

      const onDown = guard(e => {
        if (!TYPES.has(e.pointerType)) return;
        // A new touch is a new interaction: nothing left to swallow from the last long-press.
        swallowUntil = -Infinity;
        awaitingRelease = null;
        if (release) { const up = release; release = null; up(); }
        if (press) { cancel(); return; }  // a second finger: not a long-press
        if (!(e.target instanceof Element) || e.target.closest(EXCLUDED)) return;
        // With the drag helper on, a held draggable item may still become a drag: its menu
        // waits for the release (if the finger moves instead, the helper drags it).
        const deferred = !!(input.dragHelper && e.target.closest('[draggable="true"]'));
        press = { id: e.pointerId, target: e.target, x: e.clientX, y: e.clientY, deferred, ripe: false };
        ring = document.createElement("div");
        ring.className = "tgm-press-ring";
        ring.style.left = `${e.clientX}px`;
        ring.style.top = `${e.clientY}px`;
        const ms = settings.get("longPressMs", 500);
        ring.style.setProperty("--tgm-press-ms", `${ms}ms`);
        document.body.appendChild(ring);
        press.timer = setTimer(guard(() => {
          if (!press) return;
          if (press.deferred) { press.ripe = true; removeRing(); } else fire();
        }), ms);
      });
      // Only real finger/Pencil events count: our own synthetic right-click uses pointerId 1 too.
      const real = e => TYPES.has(e.pointerType) && !isSynthetic(e);
      const onMove = guard(e => {
        if (!real(e) || !press || e.pointerId !== press.id) return;
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP_PX) cancel();
      });
      const onEnd = guard(e => {
        if (!real(e)) return;
        if (press && e.pointerId === press.id) {
          if (e.type === "pointerup" && press.ripe) fire();   // deferred menu: fire now, release below
          else { cancel(); return; }
        }
        if (e.pointerId === awaitingRelease) {
          awaitingRelease = null;
          const up = release;
          release = null;
          up?.();
          if (e.type === "pointerup") swallowUntil = now() + CLICK_SWALLOW_MS;
          return;
        }
      });
      const onNativeDrag = guard(() => { if (press) cancel(); });
      const onClick = guard(e => {
        if (now() > swallowUntil) return;
        swallowUntil = -Infinity;
        e.preventDefault();
        e.stopImmediatePropagation();
      });

      const passive = { capture: true, passive: true };
      const listeners = [
        ["pointerdown", onDown, passive], ["pointermove", onMove, passive],
        ["pointerup", onEnd, passive], ["pointercancel", onEnd, passive],
        ["click", onClick, { capture: true }],
        ["dragstart", onNativeDrag, { capture: true }]
      ];
      // Undone newest first: listeners off, then any pending press cancelled, then a held right-click released.
      undo(() => { if (release) { const up = release; release = null; up(); } });
      undo(cancel);
      for (const [type, fn, options] of listeners) {
        window.addEventListener(type, fn, options);
        undo(() => window.removeEventListener(type, fn, options));
      }
    },

    disable(ctx) {
      cleanup.run(err => ctx?.log?.add("error", "ui-touch", `cleanup failed: ${err?.message ?? err}`, err?.stack));
    }
  };
}
