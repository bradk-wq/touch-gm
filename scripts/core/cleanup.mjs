/**
 * Undo steps for a feature, added as each thing is set up — so a feature that throws part-way through
 * enable() still undoes what it had already made when the registry calls disable(). run() undoes newest
 * first, once, and keeps going past a step that throws (reported to `onError`, if given).
 */
export function createCleanup() {
  const steps = [];
  return {
    add(step) {
      if (typeof step === "function") steps.push(step);
      return step;
    },
    run(onError) {
      while (steps.length) {
        const step = steps.pop();
        try { step(); } catch (err) {
          try { onError?.(err); } catch { /* keep cleaning up */ }
        }
      }
    },
    get size() { return steps.length; }
  };
}
