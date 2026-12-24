/**
 * Touch GM status panel (Settings → Touch GM → Status): feature states, Foundry
 * checks, the diagnostics log, and a Copy button so the user can send a report.
 */
import { copyWithFallback } from "./clipboard.mjs";
import { layoutFor } from "../core/layout.mjs";

const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const same = key => key;

/** @returns {string} HTML for the panel body. All dynamic text is escaped. */
const BAR_REPORT = {
  shown: "shown",
  keyboard: "hidden while a hardware keyboard is in use (tap the screen to show it)"
};
const BAR_KEY = { shown: "TOUCHGM.Status.BarShown", keyboard: "TOUCHGM.Status.BarKeyboard" };

/** "active on this device (setting: auto; touch points: 5; coarse pointer: yes; platform: MacIntel)" */
function describeActivation(a) {
  const yesNo = v => (v ? "yes" : "no");
  return `${a.active ? "active" : "not active"} on this device (setting: ${a.mode}; touch points: ${a.maxTouchPoints ?? "?"}; coarse pointer: ${yesNo(a.primaryCoarse)}; platform: ${a.platform || "?"})`;
}

export function renderStatusHTML({ status = [], probe = [], entries = [], preset = null, conflicts = [], activation = null, bar = null, t = same }) {
  const rows = status.map(s => `<tr><td>${escapeHtml(s.id)}</td><td>${escapeHtml(t(s.label))}</td><td class="tgm-state-${escapeHtml(s.state)}">${escapeHtml(s.state)}</td><td>${escapeHtml(s.reason ?? "")}</td></tr>`).join("");
  const checks = probe.map(p => `<li class="${p.ok ? "ok" : "missing"}">${escapeHtml(p.name)}: ${p.ok ? "ok" : "missing"}</li>`).join("");
  const log = entries.map(e => `<li class="tgm-log-${escapeHtml(e.level)}">${escapeHtml(new Date(e.time).toLocaleTimeString())} ${escapeHtml(e.level)} [${escapeHtml(e.source)}] ${escapeHtml(e.message)}</li>`).join("");
  const presetHtml = !preset ? "" : preset.available === false
    ? `<section><h3>${escapeHtml(t("TOUCHGM.Status.Preset"))}</h3><p>${escapeHtml(t("TOUCHGM.Status.PresetInactive"))}</p></section>`
    : `<section><h3>${escapeHtml(t("TOUCHGM.Status.Preset"))}</h3><p>${escapeHtml(preset.applied ? t("TOUCHGM.Status.PresetOn") : t("TOUCHGM.Status.PresetOff"))}</p>
       <button type="button" data-action="applyPreset">${escapeHtml(t("TOUCHGM.Status.Apply"))}</button>
       <button type="button" data-action="revertPreset">${escapeHtml(t("TOUCHGM.Status.Revert"))}</button></section>`;
  const conflictHtml = conflicts.length
    ? `<section class="tgm-conflicts"><h3>${escapeHtml(t("TOUCHGM.Status.Conflicts"))}</h3><p>${conflicts.map(c => escapeHtml(c.name)).join(", ")}</p></section>`
    : "";
  const activationHtml = activation
    ? `<p class="tgm-activation ${activation.active ? "tgm-active" : "tgm-inactive"}">${escapeHtml(t(activation.active ? "TOUCHGM.Status.Active" : "TOUCHGM.Status.Inactive"))}
       ${escapeHtml(t(BAR_KEY[bar] ?? "TOUCHGM.Status.BarOff"))}</p>`
    : "";
  return `<div class="tgm-status">
  ${activationHtml}
  ${conflictHtml}
  <section><h3>${escapeHtml(t("TOUCHGM.Status.Features"))}</h3><table>${rows}</table></section>
  <section><h3>${escapeHtml(t("TOUCHGM.Status.Checks"))}</h3><ul>${checks}</ul></section>
  ${presetHtml}
  <section><h3>${escapeHtml(t("TOUCHGM.Status.Log"))}</h3><ul class="tgm-log">${log}</ul></section>
  <footer>
    <button type="button" data-action="copy">${escapeHtml(t("TOUCHGM.Status.Copy"))}</button>
    <button type="button" data-action="clear">${escapeHtml(t("TOUCHGM.Status.Clear"))}</button>
  </footer>
</div>`;
}

/** @returns {string} plain-text report for the Copy button. */
export function statusReport({ status = [], probe = [], entries = [], versionInfo = {}, userAgent = "", conflicts = [], viewport = null, activation = null, bar = null }) {
  const lines = [
    "Touch GM status report",
    `Foundry: ${versionInfo.current ?? "?"} (module verified for ${versionInfo.verified ?? "?"})`,
    ...(activation ? [`Touch GM: ${describeActivation(activation)}`] : []),
    `On-screen bar: ${BAR_REPORT[bar] ?? "not running"}`,
    `User agent: ${userAgent}`,
    ...(viewport ? [`Screen: ${viewport.w}×${viewport.h} (${layoutFor(viewport)} layout)`] : []),
    `Other touch modules: ${conflicts.length ? conflicts.map(c => `${c.name} (${c.id})`).join(", ") : "none"}`,
    "Features:",
    ...status.map(s => `- ${s.id}: ${s.state}${s.reason ? ` (${s.reason})` : ""}`),
    "Checks:",
    ...probe.map(p => `- ${p.name}: ${p.ok ? "ok" : "missing"}`),
    "Log:",
    ...entries.map(e => `${new Date(e.time).toISOString()} ${e.level} [${e.source}] ${e.message}${e.detail ? `\n${e.detail}` : ""}`)
  ];
  return lines.join("\n");
}

/**
 * The ApplicationV2 window. `extras.preset` (added by the perf feature) supplies
 * {applied(): boolean, apply(): Promise, revert(): Promise}.
 */
export function createStatusAppClass(ctx, extras = {}) {
  const { ApplicationV2 } = foundry.applications.api;
  const data = () => ({
    status: ctx.registry.status(),
    probe: ctx.adapter.probe(),
    entries: ctx.log.entries(),
    versionInfo: ctx.adapter.versionInfo(),
    userAgent: globalThis.navigator?.userAgent ?? "",
    conflicts: ctx.conflicts ?? [],
    viewport: ctx.adapter.viewport(),
    activation: ctx.activation ?? null,
    bar: ctx.bar?.visibility?.() ?? null
  });
  return class TouchGMStatus extends ApplicationV2 {
    static DEFAULT_OPTIONS = {
      id: "touch-gm-status",
      classes: ["touch-gm-status"],
      window: { title: "TOUCHGM.Status.Title", resizable: true },
      position: { width: 560, height: "auto" },
      actions: {
        async copy() {
          const report = statusReport(data());
          if (await copyWithFallback(report, { primary: text => ctx.adapter.copyText(text) })) {
            ctx.notify.info(ctx.t("TOUCHGM.Status.Copied"));
            return;
          }
          // Couldn't copy (e.g. plain-HTTP server): show the text so it can be copied by hand.
          ctx.notify.warn(ctx.t("TOUCHGM.Status.CopyFailed"));
          const area = document.createElement("textarea");
          area.className = "tgm-report";
          area.readOnly = true;
          area.rows = 10;
          area.value = report;
          this.element.querySelector(".tgm-status footer")?.after(area);
          area.focus();
          area.select();
        },
        clear() { ctx.log.clear(); this.render(); },
        async applyPreset() { await extras.preset?.apply(); this.render(); },
        async revertPreset() { await extras.preset?.revert(); this.render(); }
      }
    };

    async _renderHTML() {
      const el = document.createElement("div");
      const preset = extras.preset ? { applied: extras.preset.applied(), available: extras.preset.available?.() ?? true } : null;
      el.innerHTML = renderStatusHTML({ ...data(), preset, t: key => ctx.t(key) });
      return el;
    }

    _replaceHTML(result, content) {
      content.replaceChildren(result);
    }
  };
}
