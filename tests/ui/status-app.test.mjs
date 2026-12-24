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

test("report says whether Touch GM is active on this device, and from what", () => {
  const activation = { active: false, mode: "auto", maxTouchPoints: 0, primaryCoarse: false, platform: "MacIntel" };
  const text = statusReport({ status, probe, entries: [], versionInfo: {}, userAgent: "", activation });
  expect(text).toContain("Touch GM: not active on this device (setting: auto; touch points: 0; coarse pointer: no; platform: MacIntel)");
  const on = statusReport({ status, probe, entries: [], activation: { ...activation, active: true, maxTouchPoints: 5 } });
  expect(on).toContain("Touch GM: active on this device (setting: auto; touch points: 5;");
});

test("report says whether the on-screen bar is showing, and why not", () => {
  const report = bar => statusReport({ status, probe, entries: [], bar });
  expect(report("keyboard")).toContain("On-screen bar: hidden while a hardware keyboard is in use (tap the screen to show it)");
  expect(report("shown")).toContain("On-screen bar: shown");
  expect(report(null)).toContain("On-screen bar: not running");
});

test("the status window opens with whether Touch GM is active and where the bar is", () => {
  const html = renderStatusHTML({ activation: { active: false, mode: "auto" }, bar: null, t: k => k });
  expect(html).toMatch(/<p class="tgm-activation tgm-inactive">TOUCHGM\.Status\.Inactive/);
  const on = renderStatusHTML({ activation: { active: true, mode: "auto" }, bar: "keyboard", t: k => k });
  expect(on).toMatch(/tgm-active">TOUCHGM\.Status\.Active/);
  expect(on).toContain("TOUCHGM.Status.BarKeyboard");
});
