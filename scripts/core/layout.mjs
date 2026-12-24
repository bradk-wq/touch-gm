/**
 * Screen-size layout classes. iPhone Duo (Safari 27.1, per published measurements):
 * closed outer screen ≈ 382 px wide, split view ≈ 385 px, open screen ≈ 669 px portrait /
 * 951 px landscape. iPads are 744 px and up. Folding, unfolding and rotating arrive as
 * ordinary resizes, so the class is recomputed on every `resize`.
 */
export const LAYOUT_BREAKPOINTS = { phone: 600, compact: 1024 };
const KINDS = ["phone", "compact", "tablet"];

/** @returns {"phone"|"compact"|"tablet"} */
export function layoutFor({ w }) {
  if (w < LAYOUT_BREAKPOINTS.phone) return "phone";
  if (w < LAYOUT_BREAKPOINTS.compact) return "compact";
  return "tablet";
}

/**
 * Keep `body.tgm-layout-<kind>` in step with the viewport.
 * @returns {() => void} stop watching (also removes the class)
 */
export function watchLayout({ body, win, viewport }) {
  const apply = () => {
    const kind = layoutFor(viewport());
    for (const k of KINDS) body.classList.toggle(`tgm-layout-${k}`, k === kind);
  };
  apply();
  win.addEventListener("resize", apply);
  return () => {
    win.removeEventListener("resize", apply);
    for (const k of KINDS) body.classList.remove(`tgm-layout-${k}`);
  };
}
