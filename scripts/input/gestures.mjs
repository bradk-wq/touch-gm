/**
 * Pure gesture recogniser for finger input on the map. Feed it pointer positions;
 * it reports taps, long-presses, one-finger drags and two-finger pan/pinch.
 *
 * States: idle → pending (finger down) → tap | long-pressed | dragging;
 * pending/dragging + 2nd finger → two; two loses a finger → draining (ignore the rest
 * until every finger is up). A drag locked with lockDrag() ignores extra fingers.
 */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function createGestureRecognizer({
  longPressMs = 500, slopPx = 10, tapSnap = { px: 30, ms: 400 }, onGesture,
  now = () => performance.now(), setTimer = setTimeout, clearTimer = clearTimeout
}) {
  let mode = "idle";
  let primary = null;            // {id, x0, y0, x, y}
  let pair = null;               // [{id,x,y}, {id,x,y}]
  let timer = null;
  let locked = false;
  let lastTap = null;            // {x, y, t}
  const ignored = new Set();

  const emit = g => onGesture(g);
  const stopTimer = () => { if (timer !== null) clearTimer(timer); timer = null; };
  const toIdle = () => { stopTimer(); mode = "idle"; primary = null; pair = null; locked = false; };
  const pairGesture = type => ({ type, mid: midpoint(pair[0], pair[1]), dist: dist(pair[0], pair[1]) });

  function startTwo(second) {
    pair = [{ id: primary.id, x: primary.x, y: primary.y }, { id: second.id, x: second.x, y: second.y }];
    mode = "two";
    emit(pairGesture("two-start"));
  }

  function emitTap(x, y) {
    const t = now();
    if (lastTap && t - lastTap.t <= tapSnap.ms && dist(lastTap, { x, y }) <= tapSnap.px) {
      emit({ type: "tap", x: lastTap.x, y: lastTap.y });
      lastTap = null;
    } else {
      emit({ type: "tap", x, y });
      lastTap = { x, y, t };
    }
  }

  function release(p, cancelled) {
    if (ignored.delete(p.id)) {
      if (mode === "draining" && ignored.size === 0) toIdle();
      return;
    }
    if (primary && p.id === primary.id) { primary.x = p.x; primary.y = p.y; }
    if (mode === "pending" && p.id === primary?.id) {
      stopTimer();
      emit({ type: "press-cancel" });
      const { x, y } = primary;
      toIdle();
      if (!cancelled) emitTap(x, y);
    } else if (mode === "dragging" && p.id === primary?.id) {
      const { x, y } = primary;
      toIdle();
      emit({ type: "drag-end", x, y, cancelled });
    } else if (mode === "long-pressed" && p.id === primary?.id) {
      toIdle();
    } else if (mode === "two" && pair.some(q => q.id === p.id)) {
      emit({ type: "two-end" });
      for (const q of pair) if (q.id !== p.id) ignored.add(q.id);
      pair = null;
      primary = null;
      mode = ignored.size ? "draining" : "idle";
    }
  }

  return {
    down(p) {
      if (mode === "idle") {
        primary = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y };
        mode = "pending";
        emit({ type: "press-start", x: p.x, y: p.y });
        timer = setTimer(() => {
          timer = null;
          if (mode !== "pending") return;
          mode = "long-pressed";
          emit({ type: "long-press", x: primary.x, y: primary.y });
        }, typeof longPressMs === "function" ? longPressMs() : longPressMs); // a getter = read at each press
      } else if (mode === "pending") {
        stopTimer();
        emit({ type: "press-cancel" });
        startTwo(p);
      } else if (mode === "dragging" && !locked) {
        emit({ type: "drag-end", x: primary.x, y: primary.y, cancelled: true });
        startTwo(p);
      } else {
        ignored.add(p.id);
      }
    },

    move(p) {
      if (ignored.has(p.id)) return;
      if (primary && p.id === primary.id) {
        primary.x = p.x; primary.y = p.y;
        if (mode === "pending" && dist({ x: primary.x0, y: primary.y0 }, p) > slopPx) {
          stopTimer();
          emit({ type: "press-cancel" });
          mode = "dragging";
          emit({ type: "drag-start", x0: primary.x0, y0: primary.y0, x: p.x, y: p.y });
        } else if (mode === "dragging") {
          emit({ type: "drag-move", x: p.x, y: p.y });
        }
      }
      if (mode === "two") {
        const q = pair.find(item => item.id === p.id);
        if (!q) return;
        q.x = p.x; q.y = p.y;
        emit(pairGesture("two-move"));
      }
    },

    up: p => release(p, false),
    cancel: p => release(p, true),
    lockDrag() { if (mode === "dragging") locked = true; },
    reset() { toIdle(); ignored.clear(); lastTap = null; }
  };
}
