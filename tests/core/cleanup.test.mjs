import { createCleanup } from "../../scripts/core/cleanup.mjs";

test("undo steps run newest first, once, and keep going past a failing step", () => {
  const order = [];
  const c = createCleanup();
  c.add(() => order.push("first"));
  c.add(() => { order.push("boom"); throw new Error("boom"); });
  c.add(() => order.push("last"));
  c.run();
  expect(order).toEqual(["last", "boom", "first"]);
  c.run();
  expect(order).toHaveLength(3);
});

test("add returns its step and ignores anything that isn't a function", () => {
  const c = createCleanup();
  const step = () => {};
  expect(c.add(step)).toBe(step);
  c.add(undefined); c.add(null); c.add(42);
  expect(c.size).toBe(1);
});

test("a step added while running is run too, not left behind", () => {
  const order = [];
  const c = createCleanup();
  c.add(() => { order.push("a"); c.add(() => order.push("late")); });
  c.run();
  expect(order).toEqual(["a", "late"]);
  expect(c.size).toBe(0);
});

test("a failing undo step is reported to run's onError, and the rest still run", () => {
  const errors = [];
  const ran = [];
  const c = createCleanup();
  c.add(() => ran.push("a"));
  c.add(() => { throw new Error("boom"); });
  c.run(err => errors.push(err.message));
  expect(errors).toEqual(["boom"]);
  expect(ran).toEqual(["a"]);
});
