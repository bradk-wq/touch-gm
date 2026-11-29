/** Manual clock for timer-driven code: now(), setTimer/clearTimer, advance(ms). */
export function createFakeClock() {
  let time = 0, nextId = 0;
  const timers = new Map();
  return {
    now: () => time,
    setTimer(fn, ms) { const id = ++nextId; timers.set(id, { fn, at: time + ms }); return id; },
    clearTimer(id) { timers.delete(id); },
    advance(ms) {
      const end = time + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]); time = due[1].at; due[1].fn();
      }
      time = end;
    }
  };
}
