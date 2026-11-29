import { createModifiers } from "../../scripts/input/modifiers.mjs";
import { createFakeClock } from "../helpers/fake-clock.mjs";

let clock, onChange, m;
beforeEach(() => { clock = createFakeClock(); onChange = vi.fn(); m = createModifiers({ now: clock.now, onChange }); });

test("tap once, consume clears", () => {
  m.tap("shift");
  expect(m.state("shift")).toBe("once");
  expect(m.active()).toEqual({ shift: true, ctrl: false, alt: false });
  m.consume();
  expect(m.state("shift")).toBe("off");
});

test("tapping a once key again turns it off", () => {
  m.tap("shift"); clock.advance(400); m.tap("shift");
  expect(m.state("shift")).toBe("off");
});

test("double tap locks and survives consume", () => {
  m.tap("ctrl"); clock.advance(200); m.tap("ctrl"); m.consume();
  expect(m.state("ctrl")).toBe("locked");
});

test("tap on a locked key turns it off", () => {
  m.tap("ctrl"); clock.advance(100); m.tap("ctrl"); clock.advance(1000); m.tap("ctrl");
  expect(m.state("ctrl")).toBe("off");
});

test("slow second tap turns off instead of locking", () => {
  m.tap("alt"); clock.advance(400); m.tap("alt");
  expect(m.state("alt")).toBe("off");
});

test("onChange reports active flags", () => {
  m.tap("shift");
  expect(onChange).toHaveBeenLastCalledWith({ shift: true, ctrl: false, alt: false });
});

test("consume with nothing active doesn't fire onChange", () => {
  m.consume();
  expect(onChange).not.toHaveBeenCalled();
});

test("subscribe receives changes until unsubscribed", () => {
  const fn = vi.fn();
  const off = m.subscribe(fn);
  m.tap("alt"); off(); m.consume();
  expect(fn).toHaveBeenCalledTimes(1);
});

test("clear turns everything off, locked included", () => {
  m.tap("shift"); clock.advance(100); m.tap("shift"); m.tap("alt"); m.clear();
  expect(m.active()).toEqual({ shift: false, ctrl: false, alt: false });
});
