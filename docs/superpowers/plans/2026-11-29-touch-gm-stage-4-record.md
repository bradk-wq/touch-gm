# Stage 4 build record: rulings, review fixes, deferred items

## Rulings
- Task 1: Ruling: snap points use PIXI getBounds() centres offset by #board getBoundingClientRect (VERIFY on device); handle snap applies to every left-drag start in any layer, which also lets a drag that begins near a handle win over the placeable body — cost if wrong: a drag meant to move a small tile could resize it (24 px radius).
- Task 2: Ruling: scene-tools selectors are all VERIFY (v14 Placeables Palette / FilePicker / scene navigation markup unconfirmed) — cost: some controls stay small until fixed on device.
- Final: Ruling: Minor 1 (misplaced comment) fixed in passing while editing the same lines — cost: none.
- Final: Ruling: declined-to-judge items stand — v14 handle/frame names and DOM selectors are VERIFY; wall chaining end-to-end is on the checklist; handle jump ≤24 px under the finger is acceptable; culled icons harmless; per-tap getBounds cost ~1 ms; 24 px radius kept; "handles enlarged" read as a larger grab radius — cost: small.

## Fixed in the final review
- Final: fixed I1 placeableAt used light/sound radius squares and wall boxes — icons are hit-tested by their control icon, walls by distance to their line (10 screen px) — "placeableAt hit-tests a light's icon, not its radius square", "placeableAt treats a wall as its line, not its bounding box" RED→GREEN, suite 306/306
- Final: fixed I2 drag starts didn't snap to icons — drag start snaps to the nearest handle or control icon and is locked — "drag starting slightly off a light icon moves the light" RED→GREEN, suite 306/306
- Final: fixed I3 handle snap stole moves on small tiles — on a placeable's body only targets within 10 px snap (24 px from empty space); router gains nearestTarget, so an exact hit also locks — "drag from the centre of a small controlled tile moves it", "a finger exactly on a handle locks the drag", "nearestTarget reports a hit…" RED→GREEN, suite 306/306
- Final: fixed I4 hidden/destroyed handles — skips hidden placeables, destroyed or non-worldVisible objects, and any getBounds that throws — "hidden placeables and destroyed handles give no snap points", "a snap target whose bounds throw is skipped, not fatal" RED→GREEN, suite 306/306

## Deferred minors
- getBounds measures drawn content (tooltips, elevation text), so snap centres can be off; consider canvasToClient(p.center) / h.toGlobal.
- file picker CSS display:flex on li.file/.file may squash thumbnail/tile display modes (VERIFY; scope to list mode).
- the <file-picker> browse button (a tag, not a class) in config sheets isn't sized.
- wall endpoints aren't snap targets (nice-to-have for scene prep).
