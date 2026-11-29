/**
 * Copy text even where the async Clipboard API is unavailable (plain-HTTP Foundry on a
 * LAN is not a secure context). Returns true only if something reported success.
 */
export async function copyWithFallback(text, { primary, doc = globalThis.document } = {}) {
  try {
    await primary(text);
    return true;
  } catch { /* fall through to the legacy path */ }
  const area = doc.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  doc.body.appendChild(area);
  try {
    area.select();
    area.setSelectionRange?.(0, text.length);
    return doc.execCommand?.("copy") === true;
  } catch {
    return false;
  } finally {
    area.remove();
  }
}
