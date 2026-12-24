// @vitest-environment jsdom
import { createLog } from "../../scripts/core/log.mjs";
import { createRegistry } from "../../scripts/core/feature-registry.mjs";

function setup({ isOn = () => true } = {}) {
  const log = createLog();
  const notify = vi.fn();
  const names = { "L-x": "Pretty X" };
  const t = (key, data) => (data ? `${key}:${data.label}` : names[key] ?? key);
  const registry = createRegistry({ log, notify, t, isOn });
  return { log, notify, registry, ctx: { registry } };
}
const feature = (id, over = {}) => ({ id, label: `L-${id}`, requires: () => true, enable: vi.fn(), disable: vi.fn(), ...over });
const state = (registry, id) => registry.status().find(s => s.id === id);

beforeEach(() => { document.body.className = ""; });

test("off feature is never enabled", async () => {
  const { registry, ctx } = setup({ isOn: () => false });
  const f = feature("x"); registry.register(f);
  await registry.enableAll(ctx);
  expect(f.enable).not.toHaveBeenCalled();
  expect(state(registry, "x").state).toBe("off");
});

test("requires string marks unavailable with reason", async () => {
  const { registry, ctx } = setup();
  const f = feature("x", { requires: () => "no canvas" }); registry.register(f);
  await registry.enableAll(ctx);
  expect(f.enable).not.toHaveBeenCalled();
  expect(state(registry, "x")).toMatchObject({ state: "unavailable", reason: "no canvas" });
});

test("enable throwing marks failed, notifies once, removes body class", async () => {
  const { registry, ctx, notify } = setup();
  const f = feature("x", { enable: () => { throw new Error("boom"); } }); registry.register(f);
  await registry.enableAll(ctx);
  expect(state(registry, "x").state).toBe("failed");
  expect(notify).toHaveBeenCalledTimes(1);
  expect(notify).toHaveBeenCalledWith("TOUCHGM.Notify.FeatureFailed:Pretty X");
  expect(document.body.classList.contains("tgm-f-x")).toBe(false);
  expect(f.disable).toHaveBeenCalled();
});

test("guard isolates runtime errors and disables the feature", async () => {
  const { registry, ctx, log, notify } = setup();
  const f = feature("x"); registry.register(f);
  await registry.enableAll(ctx);
  const handler = registry.guard("x", () => { throw new Error("runtime"); });
  expect(handler()).toBeUndefined();
  expect(f.disable).toHaveBeenCalledWith(ctx);
  expect(state(registry, "x").state).toBe("failed");
  expect(log.entries().some(e => e.level === "error" && e.source === "x" && e.message === "runtime")).toBe(true);
  expect(handler()).toBeUndefined();
  expect(notify).toHaveBeenCalledTimes(1);
});

test("guard passes arguments and return values through", async () => {
  const { registry, ctx } = setup();
  registry.register(feature("x"));
  await registry.enableAll(ctx);
  expect(registry.guard("x", (a, b) => a + b)(2, 3)).toBe(5);
});

test("a throwing disable during failure is contained", async () => {
  const { registry, ctx } = setup();
  registry.register(feature("x", { enable: () => { throw new Error("a"); }, disable: () => { throw new Error("b"); } }));
  await expect(registry.enableAll(ctx)).resolves.toBeUndefined();
  expect(state(registry, "x").state).toBe("failed");
});

test("a failed feature does not stop the others", async () => {
  const { registry, ctx } = setup();
  registry.register(feature("a", { enable: async () => { throw new Error("a"); } }));
  const b = feature("b"); registry.register(b);
  await registry.enableAll(ctx);
  expect(b.enable).toHaveBeenCalled();
  expect(state(registry, "b").state).toBe("enabled");
});

test("enabled feature gets body class", async () => {
  const { registry, ctx } = setup();
  registry.register(feature("b"));
  await registry.enableAll(ctx);
  expect(document.body.classList.contains("tgm-f-b")).toBe(true);
});

test("disableAll disables enabled features and removes classes", async () => {
  const { registry, ctx } = setup();
  const b = feature("b"); registry.register(b);
  await registry.enableAll(ctx);
  registry.disableAll(ctx);
  expect(b.disable).toHaveBeenCalled();
  expect(document.body.classList.contains("tgm-f-b")).toBe(false);
});

test("a failure notice that itself throws doesn't stop the features after it", async () => {
  const log = createLog();
  const registry = createRegistry({ log, notify: () => { throw new Error("notify broke"); }, t: k => k, isOn: () => true });
  const bad = feature("bad", { enable: () => { throw new Error("boom"); } });
  const good = feature("good");
  registry.register(bad); registry.register(good);
  await registry.enableAll({ registry });
  expect(state(registry, "bad").state).toBe("failed");
  expect(good.enable).toHaveBeenCalled();
  expect(state(registry, "good").state).toBe("enabled");
  expect(log.entries().some(e => e.message.includes("notify broke"))).toBe(true);
});
