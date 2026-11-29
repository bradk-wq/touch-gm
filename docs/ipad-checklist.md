# Touch GM — iPad checklist

Run these on the iPad (and the one desktop check) after installing a new version.
Mark each line ✅ or ❌; for ❌, open **Settings → Configure Settings → Touch GM → Open status**,
tap **Copy report**, and paste it into the issue.

## Install
- [ ] Module installs from the manifest URL (see README) and enables in the world.
- [ ] Foundry shows the installed version matching the GitHub release.

## Safe mode
- [ ] Settings → Touch GM → "Touch GM on this device" = **Off (safe mode)** → reload → Foundry behaves exactly as without the module.
- [ ] Set it back to **Auto** → reload → the welcome notice appeared only the first time.
- [ ] On a desktop browser (no touch screen), nothing looks or behaves differently.

## Browser setup
- [ ] Tapping into a text box (chat, a sheet field) does **not** zoom the page.
- [ ] Long-pressing on the map or the toolbars does **not** select text or show the copy/lookup callout.
- [ ] Dragging on the map doesn't scroll or bounce the page.
- [ ] Added to Home Screen: Foundry opens full screen.

## Status panel
- [ ] Settings → Touch GM → **Open status** shows every feature as "enabled".
- [ ] Every Foundry check says "ok" (note any "missing" — they show what changed in Foundry).
- [ ] **Copy report** puts text on the clipboard (paste it into Notes to check).

## Performance
- [ ] First launch on the iPad shows the "performance preset" notice; after a reload, Configure Settings → Core shows the lower performance mode and 30 fps.
- [ ] Open status → **Revert preset** restores the previous values (and reloads); **Apply preset** puts them back.
- [ ] Open your biggest scene: if it's very large or uses video, a "may be too heavy" warning appears once.
- [ ] Play a normal session's worth of scenes: note any time Safari reloads the page by itself, and which scene was open.
- [ ] If the map ever shows a black overlay, note it (we may need the "Low" performance mode).
