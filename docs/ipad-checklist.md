# Touch GM — iPad checklist

Run these on the iPad (and the one desktop check) after installing a new version.
Mark each line ✅ or ❌; for ❌, open **Settings → Configure Settings → Touch GM → Open status**,
tap **Copy report**, and paste it into the issue.

## Install
- [ ] Module installs from the manifest URL (see README) and enables in the world.
- [ ] Foundry shows the installed version matching the GitHub release.

## Safe mode
- [ ] Settings → Touch GM → "Touch GM on this device" = **Off (safe mode)** → reload → a notice says your previous performance settings were put back → reload again → Foundry behaves exactly as without the module.
- [ ] Set it back to **Auto** → reload → the welcome notice appeared only the first time.
- [ ] On a desktop browser, nothing looks or behaves differently — including a touchscreen laptop if you have one.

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

## Map & tokens (fingers)
- [ ] Tap a token: it's selected. Tap empty map: selection clears.
- [ ] Double-tap a token: its sheet opens (try it 5 times; note how many worked).
- [ ] Drag a token with one finger: it moves and drops where you lift.
- [ ] One-finger drag on empty map pans; two-finger drag pans; pinch zooms around your fingers.
- [ ] Hold a finger still on a token: a ring fills, then the token HUD (right-click menu) opens.
- [ ] Long-press an empty spot and a wall/door: whatever right-click normally does there happens.
- [ ] Tap a door icon (open/close): works on the first try, even slightly off the icon.
- [ ] Settings → "Finger drag on empty map" = **Box-select**: one-finger drag now draws a selection box; two fingers still pan.
- [ ] Wall tool: one-finger drag draws a wall; two fingers pan/zoom without drawing.
- [ ] Token Action HUD still appears when you select a token, and its buttons work by tap.
- [ ] Switch scenes mid-gesture (or let a scene load): nothing gets stuck.
- [ ] Swipe up to the home screen in the middle of a drag, come back: the token isn't stuck to your finger.

## Apple Pencil
- [ ] Pencil tap selects; Pencil drag on empty map draws a selection box (like a mouse).
- [ ] Pencil drag moves a token precisely; the ruler shows while dragging.
- [ ] Walls tool: Pencil draws walls exactly where you point.
- [ ] Hold the Pencil still on the map: a ping appears (Foundry's own long-press ping).
- [ ] If your iPad + Pencil support hover: hovering over a token shows its name/border like a mouse hover.
- [ ] With Shift on in the bar, a Pencil drag ignores grid snapping.

## Modifier bar
- [ ] The bar appears on the right edge; drag its grip to move it; reload: it stays where you put it.
- [ ] Rotate the iPad: the bar stays fully on screen.
- [ ] **Shift** once (blue) then tap two tokens: both end up selected; Shift turns itself off after the next action.
- [ ] Double-tap **Shift** (orange = locked): it stays on until you tap it again.
- [ ] With Shift on, drag a token: it ignores the grid (no snapping).
- [ ] **Target**: tap tokens to target them; tap Target again to go back to normal selecting.
- [ ] **Measure**: drag to measure; tap Measure again to stop.
- [ ] **Ping**, then tap the map: a ping appears there (players see it too).
- [ ] **Undo** undoes the last token move / wall / etc.
- [ ] **Delete** asks first; Cancel does nothing; OK deletes the selection.
- [ ] **Esc** clears the selection / closes the token HUD.
- [ ] Attach the Magic Keyboard and press a key: the bar hides; touch the screen: it comes back.
- [ ] Typing in chat with the on-screen keyboard does **not** hide the bar.

## Token HUD
- [ ] Long-press a token: the HUD buttons are big enough to hit with a finger on the first try.
- [ ] The two rotate buttons turn the token 45°; with Shift on, 15°.
- [ ] The status-effect picker icons are tappable without hitting the wrong one.
- [ ] Token Action HUD still appears on select and its buttons work.

## Windows
- [ ] Open a big window (a character sheet, the settings window): it fits inside the screen.
- [ ] Drag a window by its title bar with a finger; resize it from the corner handle.
- [ ] The maximize button (next to ✕) fills the screen; tapping it again puts the window back exactly.
- [ ] Minimize a window (double-tap its title bar), then tap maximize: it opens full screen.
- [ ] Rotate the iPad with windows open: none ends up with its title bar off-screen.
- [ ] Header buttons (close, menu, maximize) are easy to hit.

## Long-press menus (outside the map)
- [ ] Long-press an actor in the sidebar: its right-click menu opens (and the sheet does **not** also open) — also when you keep holding for 2 seconds before letting go.
- [ ] Long-press an actor and then drag it: exactly one thing happens (a menu or a drag, not both).
- [ ] Right after a long-press menu, tap one of its items: it works on the first tap.
- [ ] Long-press an item on a character sheet, a chat message, a scene in the Scenes tab: their menus open.
- [ ] A quick swipe on the sidebar or a sheet scrolls normally; no menu appears.
- [ ] Long-press inside a text box still lets you select text / move the cursor as usual.
- [ ] In the token HUD, long-press a status effect: it toggles as an overlay (Foundry's right-click action).

## Drag and drop
- [ ] With the helper **off** (default): press and hold an actor in the sidebar, then drag it onto the map. Does a token appear? Note yes/no.
- [ ] Drag an item from the Items tab onto a character sheet. Note yes/no.
- [ ] If either was "no": Settings → Touch GM → "Touch drag-and-drop helper" → on → reload, and try both again.
- [ ] With the helper on, a quick swipe on the sidebar still scrolls; hold ~⅓ second before dragging.

## Touch-sized controls and D&D 5e sheets
- [ ] Sidebar tabs, scene control buttons, chat buttons and hotbar slots are easy to hit with a finger.
- [ ] Right-click menu items (from a long-press) are tall enough to pick the right one.
- [ ] On a character sheet: the item "…" menu buttons, equip/prepare toggles, config cog and tabs are easy to tap.
- [ ] Nothing on the sheet overlaps or is cut off after the sizing changes (note any spot that looks broken).

## Rolling with the bar (D&D 5e)
- [ ] Tap **Alt** on the bar, then tap an attack on a sheet: it rolls with advantage and skips the dialog.
- [ ] Tap **Ctrl**, then an attack: disadvantage. Tap **Shift**, then an attack: a normal roll with no dialog.
- [ ] After that roll, the next thing you tap behaves normally (the key turned itself off).
- [ ] Tap **Alt**, then roll a weapon's damage: it rolls critical damage with no dialog. **Ctrl** + damage: normal damage, no dialog.
- [ ] Double-tap **Alt** (locked), roll twice: both with advantage; tap Alt again to unlock.
- [ ] On a chat card, long-press a target pill (the target chips): its menu opens.

## Combat, chat and Token Action HUD
- [ ] Combat tracker: start combat, roll initiative, next/previous turn — all easy to tap; editing an initiative number doesn't zoom the page.
- [ ] Token HUD: tap the HP bar box, type a new value — no zoom, value saves.
- [ ] Roll privacy buttons above chat (public / GM / blind / self) are easy to tap.
- [ ] dnd5e chat card: Attack / Damage buttons, the damage tray's Apply button and multipliers, target pills — all tappable on the first try.
- [ ] Damage tray: switch between "selected" and "targeted" tokens and apply damage to each.
- [ ] Token Action HUD: drag it by its handle with a finger (the page doesn't scroll); its buttons are easy to tap.
- [ ] Long-press a target pill and lift your finger: its menu stays open until you pick something.
- [ ] Cast a spell that asks which slot to use (or fire a weapon with ammunition) with **Alt** on: after tapping "Use", the attack still rolls with advantage.
- [ ] Lock **Alt**, tap into the chat box, then roll from a sheet: still advantage.
- [ ] Damage tray: the multiplier buttons fit inside the tray.

## Scene prep
- [ ] Walls: one finger draws a wall; with **Ctrl** locked on the bar, each new wall chains from the last point; **Esc** stops; tap a door icon to open/close it.
- [ ] Lights: tap the lighting tool, drag to place a light; tap its icon to select it (works slightly off the icon too); drag from just beside the icon: the light moves (no new light is created); drag its radius handle to resize.
- [ ] Sounds: place and move a sound the same way.
- [ ] Tiles: place one via the file picker; drag to move; drag a corner handle to resize (starts on the handle even a little off).
- [ ] Drawings and regions: draw a rectangle; draw a polygon by tapping points and double-tapping to finish.
- [ ] Shift on the bar: placing/moving ignores the grid.
- [ ] File picker: folders and files are easy to tap; the search box doesn't zoom; uploading from Photos/Files works.
- [ ] Scene navigation bar at the top: scenes are easy to tap; long-press a scene shows its menu.
- [ ] The Placeables Palette (v14) entries are easy to tap.
- [ ] Zoom out so a tile is small, select it, drag from its middle: it moves (doesn't resize).
- [ ] Change a tile's image in its config, then immediately drag the tile: finger gestures keep working (Status panel shows canvas-touch enabled).

## Tablet layout (panels in the bar)
- [ ] The bar shows three panel buttons above Shift/Ctrl/Alt: chat, combat, sheet.
- [ ] Chat: the sidebar slides out on the chat tab; tap again: it tucks away and the map is uncovered.
- [ ] Combat: same for the combat tracker; switching between chat and combat works in one tap.
- [ ] Collapse the sidebar with Foundry's own button: the bar's chat/combat buttons stop showing as active.
- [ ] Select a token, tap sheet: its sheet opens docked on the left, full height; tap again: it closes.
- [ ] With the sheet open, select a different token: the panel switches to that token's sheet. Tap empty map (deselect): the sheet stays.
- [ ] Close the docked sheet with its ✕: the sheet button stops showing as active; tapping it opens the sheet again.
- [ ] Tap sheet with nothing selected: a short notice says to select a token first.
- [ ] Bar on the left (Settings → Bar side → Left): the docked sheet opens beside the bar, not over it.
- [ ] On a small iPad or in Split View, the whole bar is reachable (it continues in a second column if needed).
- [ ] Tap token A, open its sheet, then quickly tap B and C: the panel ends on C's sheet.
- [ ] A dnd5e character sheet at the docked width (≈480 px) is usable (note if it's too narrow).

## Pause button (GM only)
- [ ] As GM, the bar shows a pause button after the panel buttons; as a player it doesn't.
- [ ] Tap it: the game pauses for everyone ("Game Paused" shows) and the button lights up with a play icon.
- [ ] Tap again: the game resumes and the button goes back to a pause icon.
- [ ] Pause with the Space bar (Magic Keyboard), then touch the screen (the bar hides while you type): the button
      is lit too.

## Crash report (Safari reloading the page)
- [ ] After Safari reloads Foundry by itself, the next load shows "Foundry was reloaded unexpectedly last time" and
      Open status has a `crash-trail` line with the map zoom, Foundry's limit and Safari's page zoom.
- [ ] Closing the tab, reloading by hand, or switching apps and coming back does **not** show that notice.

## Hardware keyboard and trackpad (Magic Keyboard)
- [ ] Trackpad click, drag and two-finger right-click on the map behave like a desktop mouse.
- [ ] Hold the keyboard's Shift and tap two tokens with a finger: both stay selected.
- [ ] Type in chat, then use the bar's Esc / Undo: note whether they act (Foundry ignores keys while a text field has focus — tap the map first if not).

## More checks
- [ ] Install another touch module (e.g. Touch VTT) in a test world: Touch GM shows one warning naming it.
- [ ] Turn off a single Touch GM feature in its settings and reload: just that part goes back to stock Foundry.
- [ ] The bar's collapse button folds it down to the grip and back.
- [ ] Maximize a sheet: the bar stays visible beside it; Alt on the bar + an attack on the maximized sheet rolls with advantage.
- [ ] Rest your palm on the screen first, then draw with the Pencil: the palm doesn't pan, select or right-click.
- [ ] Hide the bar with a hardware key press, then tap the map: the bar comes back.
- [ ] Status panel → Revert preset → reload: the preset stays reverted (it isn't applied again).
- [ ] Set Touch GM on this device to Off, reload, then back to Auto and reload: the preset notice shows again and Core shows 30 fps (safe mode's undo isn't a Revert).

- [ ] Swipe up and down on the column of sidebar tabs on the right: it scrolls, and the last tab (Settings) can be tapped.

## iPhone Duo (open screen)
First, on your **iPad held upright**: the sheet panel is still a side panel (not full width) and the bar buttons are full size.
Then run the sections above on the Duo **unfolded**, then these:
- [ ] Unfolded upright and sideways: the bar fits on screen (it may continue in a second column) and its buttons are easy to tap.
- [ ] Open the sheet panel: the sheet uses the full width beside the bar, not a narrow strip.
- [ ] With the sheet panel open, fold the Duo, then unfold it again, then rotate it: the sheet re-docks to fit each time, and the bar goes back to its edge (not left in the middle).
- [ ] Unfolded upright with the sheet panel open, tap Chat: the sheet closes and the chat slides out; tap Sheet: the chat tucks away and the sheet comes back. Sideways, both fit side by side.
- [ ] With the drag-and-drop helper off (default since 0.8.18), hold an actor in the sidebar, then drag it onto the map: exactly one token appears.
- [ ] Folded (outer screen): Touch GM still works — map gestures, bar, long-press menus (layout may be cramped).
- [ ] Split view with another app: Foundry still responds to touch.
- [ ] Log in as a **player** with an assigned character, select nothing, tap the sheet button: your own character opens.
- [ ] As a player, roll from your sheet with Alt on the bar: advantage.
- [ ] In a world, scroll the sidebar and rotate the Duo: Foundry's "requires a usable window of 1024px by 768px" warning shows at most once (on the setup/login screens it still repeats; that's expected).

## Before moving on
- [ ] Every section above checked; anything ❌ reported with a copied status report.
- [ ] A desktop browser in the same game sees no change.
- [ ] Settings → Touch GM → **Off (safe mode)** → reload restores stock Foundry on the iPad.
