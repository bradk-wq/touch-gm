// jsdom may not provide PointerEvent; define a minimal one so tests can build pointer events.
if (typeof globalThis.MouseEvent === "function" && typeof globalThis.PointerEvent !== "function") {
  globalThis.PointerEvent = class PointerEvent extends globalThis.MouseEvent {
    constructor(type, init = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? "";
      this.isPrimary = init.isPrimary ?? false;
      this.width = init.width ?? 1;
      this.height = init.height ?? 1;
      this.pressure = init.pressure ?? 0;
    }
  };
}
