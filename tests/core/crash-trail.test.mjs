// @vitest-environment jsdom
import { createCrashTrail, TRAIL_KEY, describeTrail } from "../../scripts/core/crash-trail.mjs";

function memoryStorage() {
  const map = new Map();
  return { getItem: k => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), map };
}
function timers() {
  const queue = [];
  return { setTimer: (fn, ms) => queue.push({ fn, ms }), run: () => { for (const t of queue.splice(0)) t.fn(); }, queue };
}
const env = () => ({ pageZoom: 1, w: 867, h: 585, dpr: 3 });

test("a first session has nothing to report", () => {
  const trail = createCrashTrail({ storage: memoryStorage(), env });
  expect(trail.begin()).toBe(null);
});

test("a session that didn't end normally is reported next time, with its last readings", () => {
  const storage = memoryStorage();
  let t = 1000;
  const first = createCrashTrail({ storage, env, now: () => t });
  first.begin();
  first.crumb({ kind: "pinch", scale: 1.2, max: 1.95 });
  t += 1000;
  first.crumb({ kind: "pinch", scale: 1.9, max: 1.95 });
  // Safari kills the page: nothing runs. Next load:
  const prev = createCrashTrail({ storage, env, now: () => t + 5000 }).begin();
  expect(prev.crumbs.at(-1)).toMatchObject({ kind: "pinch", scale: 1.9, max: 1.95, pageZoom: 1, w: 867, h: 585, dpr: 3 });
});

test("a session that ended normally (page closed or put in the background) isn't reported", () => {
  const storage = memoryStorage();
  const first = createCrashTrail({ storage, env });
  first.begin();
  first.crumb({ kind: "pinch", scale: 1.5 });
  first.close();
  expect(createCrashTrail({ storage, env }).begin()).toBe(null);
});

test("coming back from the background reopens the record", () => {
  const storage = memoryStorage();
  const first = createCrashTrail({ storage, env });
  first.begin();
  first.crumb({ kind: "pinch", scale: 1.5 });
  first.close();
  first.reopen();
  expect(createCrashTrail({ storage, env }).begin()).not.toBe(null);
});

test("a session with no readings isn't reported (nothing to say)", () => {
  const storage = memoryStorage();
  createCrashTrail({ storage, env }).begin();
  expect(createCrashTrail({ storage, env }).begin()).toBe(null);
});

test("readings are written at most every 250 ms, and the latest one is still written soon after", () => {
  const storage = memoryStorage();
  const clock = timers();
  let t = 0;
  const writes = [];
  const setItem = storage.setItem;
  storage.setItem = (k, v) => { writes.push(JSON.parse(v).crumbs.length); setItem(k, v); };
  const trail = createCrashTrail({ storage, env, now: () => t, setTimer: clock.setTimer });
  trail.begin();
  writes.length = 0;
  trail.crumb({ kind: "pinch", scale: 1 });   // written at once
  t = 50; trail.crumb({ kind: "pinch", scale: 1.1 });
  t = 100; trail.crumb({ kind: "pinch", scale: 1.2 }); // within 250 ms: one trailing write is scheduled
  expect(writes).toEqual([1]);
  expect(clock.queue).toHaveLength(1);
  t = 300; clock.run();
  expect(writes).toEqual([1, 3]);
});

test("only the last 20 readings are kept", () => {
  const storage = memoryStorage();
  let t = 0;
  const trail = createCrashTrail({ storage, env, now: () => (t += 1000) });
  trail.begin();
  for (let i = 0; i < 30; i++) trail.crumb({ kind: "pinch", scale: i });
  const saved = JSON.parse(storage.map.get(TRAIL_KEY));
  expect(saved.crumbs).toHaveLength(20);
  expect(saved.crumbs.at(-1).scale).toBe(29);
});

test("storage that refuses (private browsing, full) never breaks Touch GM", () => {
  const storage = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
  const trail = createCrashTrail({ storage, env });
  expect(() => { trail.begin(); trail.crumb({ kind: "pinch" }); trail.close(); }).not.toThrow();
  expect(() => createCrashTrail({ storage: null, env }).begin()).not.toThrow();
});

test("it notices the page being hidden, shown and closed, and Safari zooming the page", () => {
  const storage = memoryStorage();
  const win = new EventTarget();
  win.visualViewport = Object.assign(new EventTarget(), { scale: 1 });
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const trail = createCrashTrail({ storage, env: () => ({ pageZoom: win.visualViewport.scale }) });
  trail.begin();
  const off = trail.watch(win, doc);
  win.visualViewport.scale = 2.5;
  win.visualViewport.dispatchEvent(new Event("resize"));
  expect(JSON.parse(storage.map.get(TRAIL_KEY)).crumbs.at(-1)).toMatchObject({ kind: "page-zoom", pageZoom: 2.5 });
  doc.visibilityState = "hidden"; doc.dispatchEvent(new Event("visibilitychange"));
  expect(JSON.parse(storage.map.get(TRAIL_KEY)).open).toBe(false);
  doc.visibilityState = "visible"; doc.dispatchEvent(new Event("visibilitychange"));
  expect(JSON.parse(storage.map.get(TRAIL_KEY)).open).toBe(true);
  win.dispatchEvent(new Event("pagehide"));
  expect(JSON.parse(storage.map.get(TRAIL_KEY)).open).toBe(false);
  off();
  doc.visibilityState = "visible"; doc.dispatchEvent(new Event("visibilitychange"));
  expect(JSON.parse(storage.map.get(TRAIL_KEY)).open).toBe(false);
});

test("the report says, in words, the map zoom, Foundry's limit, Safari's page zoom and the screen", () => {
  const text = describeTrail({ started: 0, crumbs: [{ t: 0, kind: "pinch", scale: 1.94, max: 1.95, pageZoom: 3.2, w: 867, h: 585, dpr: 3 }] });
  expect(text).toContain("map zoom 1.94×");
  expect(text).toContain("Foundry's limit 1.95×");
  expect(text).toContain("Safari page zoom 3.2×");
  expect(text).toContain("867×585");
  expect(text).toContain("pinch");
});

test("a crash loop keeps the evidence: a session that ended with no readings still reports the one before it", () => {
  const storage = memoryStorage();
  const s1 = createCrashTrail({ storage, env });
  s1.begin();
  s1.crumb({ kind: "pinch", scale: 1.9 });
  // Safari reloads; the reload dies too, before any reading.
  expect(createCrashTrail({ storage, env }).begin().crumbs.at(-1).scale).toBe(1.9);
  const s3 = createCrashTrail({ storage, env });
  expect(s3.begin()?.crumbs.at(-1).scale).toBe(1.9);
  s3.close(); // this one ends normally
  expect(createCrashTrail({ storage, env }).begin()).toBe(null);
});

test("fresh readings win over carried ones, and reports don't nest", () => {
  const storage = memoryStorage();
  const s1 = createCrashTrail({ storage, env });
  s1.begin(); s1.crumb({ kind: "pinch", scale: 1.1 });
  const s2 = createCrashTrail({ storage, env });
  s2.begin(); s2.crumb({ kind: "pan", scale: 1.5 });
  const report = createCrashTrail({ storage, env }).begin();
  expect(report.crumbs.at(-1)).toMatchObject({ kind: "pan", scale: 1.5 });
  expect(report.carried).toBeUndefined();
});
