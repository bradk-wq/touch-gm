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
