// @vitest-environment jsdom
// Smoke test: main.mjs wires real modules together under fake Foundry globals.
const once = {};
const registered = [];
let menu = null;

beforeAll(async () => {
  globalThis.Hooks = { once: (n, fn) => { once[n] = fn; }, on: () => 1, off: () => {} };
  globalThis.game = {
    settings: {
      register: (ns, key, data) => registered.push([ns, key, data]),
      registerMenu: (ns, key, data) => { menu = data; },
      settings: new Map(),
      get: (ns, key) => registered.find(r => r[1] === key)?.[2].default,
      set: async () => {}
    },
    i18n: { localize: k => k, format: k => k },
    release: { version: "14.370" },
    modules: new Map([["touch-gm", { compatibility: { verified: "14.370" } }]])
  };
  globalThis.ui = { notifications: { info: vi.fn(), warn: vi.fn() } };
  globalThis.foundry = { applications: { api: { ApplicationV2: class {} } } };
  document.head.innerHTML = '<meta name="viewport" content="width=device-width">';
  await import("../scripts/main.mjs");
});

test("init registers client settings and the status menu", () => {
  once.init();
  expect(registered.length).toBeGreaterThan(10);
  expect(menu.type.DEFAULT_OPTIONS.id).toBe("touch-gm-status");
  expect(menu.restricted).toBe(false);
});

test("ready starts without throwing on a non-touch device", async () => {
  expect(() => once.ready()).not.toThrow();
  expect(document.body.classList.contains("touch-gm")).toBe(false);
});
