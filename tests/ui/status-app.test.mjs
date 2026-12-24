import { renderStatusHTML, statusReport } from "../../scripts/ui/status-app.mjs";

const status = [{ id: "canvas-touch", label: "Finger gestures", state: "failed", reason: "boom" }, { id: "perf", label: "Perf", state: "enabled" }];
const probe = [{ name: "canvas.ping", ok: false }, { name: "canvas.pan", ok: true }];

test("status HTML escapes log text", () => {
  const html = renderStatusHTML({ status: [], probe: [], entries: [{ level: "error", source: "x", message: "<img onerror=1>", time: 0 }] });
  expect(html).not.toContain("<img");
  expect(html).toContain("&lt;img");
});

test("status HTML lists each feature state", () => {
  const html = renderStatusHTML({ status, probe, entries: [] });
  expect(html).toContain("canvas-touch");
  expect(html).toContain("failed");
  expect(html).toContain('data-action="copy"');
});

test("on a device where Touch GM is off, the preset section explains instead of offering Apply", () => {
  const html = renderStatusHTML({ status, probe, entries: [], preset: { applied: false, available: false } });
  expect(html).not.toContain('data-action="applyPreset"');
  expect(html).toContain("TOUCHGM.Status.PresetInactive");
});

test("status report lists conflicting modules", () => {
  const text = statusReport({ status, probe, entries: [], versionInfo: {}, userAgent: "", conflicts: [{ id: "touch-vtt", name: "Touch VTT" }] });
  expect(text).toContain("Other touch modules: Touch VTT (touch-vtt)");
  expect(renderStatusHTML({ status, probe, entries: [], conflicts: [{ id: "touch-vtt", name: "Touch VTT" }] })).toContain("Touch VTT");
});

test("report includes versions, user agent, failed probes", () => {
  const text = statusReport({ status, probe, entries: [], versionInfo: { current: "14.371", verified: "14.370" }, userAgent: "iPad UA" });
  expect(text).toContain("14.370");
  expect(text).toContain("14.371");
  expect(text).toContain("iPad UA");
  expect(text).toContain("canvas.ping: missing");
  expect(text).toContain("canvas-touch: failed (boom)");
});

test("report says which screen layout the device got", () => {
  const text = statusReport({ status, probe, entries: [], versionInfo: {}, userAgent: "", viewport: { w: 669, h: 902 } });
  expect(text).toContain("Screen: 669×902 (compact layout)");
});
