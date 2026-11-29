import { createInputState } from "../../scripts/input/input-state.mjs";

test("armed is readable and writable, and notifies subscribers", () => {
  const input = createInputState({ modifiers: null });
  const fn = vi.fn();
  const off = input.onArmedChange(fn);
  input.armed = "ping";
  expect(input.armed).toBe("ping");
  expect(fn).toHaveBeenCalledWith("ping");
  off(); input.armed = null;
  expect(fn).toHaveBeenCalledTimes(1);
});

test("setting the same value doesn't notify", () => {
  const input = createInputState({ modifiers: null });
  const fn = vi.fn(); input.onArmedChange(fn);
  input.armed = null;
  expect(fn).not.toHaveBeenCalled();
});
