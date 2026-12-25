# Changelog

All versions so far are pre-release builds that have not yet been tested on a real iPad.

## 0.8.19 — The performance preset comes back after safe mode
- Setting **Touch GM on this device** to Off puts back your previous performance settings; switching Touch GM back
  on now applies its preset again (medium quality, 30 fps, no pixel-ratio scaling). Before, it never came back, so a
  phone or tablet that had been in safe mode once drew the map at full sharpness and used much more memory. Your own
  **Revert preset** still sticks.

## 0.8.18 — Dragging from the sidebar works on iPhone out of the box
- The touch drag-and-drop helper now starts **off** on iPhones too (it already did on iPad). On an iPhone Duo,
  Safari's own dragging from the sidebar to the map works, and the helper's didn't: with the helper on, Safari's
  own dragging is switched off. Only the default changes: if you switched the helper on or off yourself, your
  choice stays.

## 0.8.17 — Crash report for "Safari reloaded the page"
- When Safari reloads Foundry unexpectedly (on iOS this is usually Safari running out of memory), Touch GM now
  says so on the next load and shows the last readings in Settings → Touch GM → Open status: the map zoom, Foundry's
  zoom limit, Safari's own page zoom, the screen and canvas size, and the scene size. Nothing is sent anywhere; the
  readings stay on the device (browser storage). This is to find the cause of a crash when zooming in on the
  iPhone Duo.

## 0.8.16 — Pause button for the GM
- A pause / resume button on the bar, for the GM only (after the chat, combat and sheet buttons). On a phone or
  tablet with no Space bar there was no on-screen way to pause. It lights up while the game is paused, also
  when it was paused another way (Space bar, another GM). It can be turned off in Touch GM's settings.

## 0.8.15 — Scene-prep windows sized for touch on Foundry v14
- The file picker's rows, buttons and text fields are now touch-sized on Foundry v14. The old rules used names
  from before v14 and matched nothing.
- The light, sound, region and other placement palettes get touch-sized buttons and section headers. They're
  enlarged to allow for Foundry drawing palettes at 80%.
- Turning Touch GM off with a window that was maximized and then minimized now restores its size and leaves it
  minimized. Before, it opened up full-screen later.
- Every other Touch GM rule that was still marked "to check" was checked against Foundry 14.371's own files and
  matches its names. How it looks still needs testing on a device.

## 0.8.14 — Turning Touch GM off leaves windows as they were
- Turning Touch GM off (or its window feature) now puts maximized windows back where they were, instead of
  leaving them full-screen with no button to shrink them.
- A window you closed while maximized opens again still shown as maximized, so its button shrinks it back.
- If Touch GM turns off while a docked sheet is still opening, the sheet is no longer docked afterwards.

## 0.8.13 — The bar no longer spills over Foundry's sidebar tabs
- On a short screen (for example an iPhone in landscape, or the iPhone Duo) the bar wraps into a second column.
  iPhone Safari didn't widen the bar for it, so the wrapped buttons — usually the collapse button — floated
  outside the bar, over Foundry's Chat tab, and caught its taps. The bar is now sized to its buttons and docked
  fully on screen. It also shrinks back when it fits again (rotation, unfolding, collapsing).
- The bar keeps 8 px clear of the screen's top and bottom edges, so it may wrap slightly sooner.
- A collapsed bar no longer shows the line under the panel buttons.

## 0.8.12 — Long-press time and bar side apply at once
- Changing the long-press time or the bar's side in Touch GM's settings now takes effect straight away, with no
  reload. A new side also moves a bar you had dragged elsewhere, and a docked sheet or a maximized window moves
  out of the bar's way.
- Every other Touch GM setting that needs a reload says so (Foundry asks to reload when you save).

## 0.8.11 — Clearer sheet-button messages
- Tapping the sheet button with a token selected that isn't linked to an actor now says exactly that, instead of
  asking you to select a token. It no longer opens a player's own character in that case either.

## 0.8.10 — Bar tooltips cover damage rolls
- The Alt and Ctrl tooltips (and the README) now say what they do on D&D 5e damage rolls: Alt rolls critical
  damage, Ctrl rolls normal damage, both without the roll dialog. Checked against dnd5e 6.1.1.

## 0.8.9 — A feature that fails to start cleans up after itself
- If one of Touch GM's features fails part-way through starting (for example on a Foundry version it wasn't
  tested with), it now removes what it had already added, such as a dead on-screen bar, its panel buttons,
  touch handling or window hooks, instead of leaving them behind half-working.
- Turning the on-screen bar off also cancels a ping that was waiting for its tap.
- Problems while turning a feature off are now written to Touch GM's log instead of being silently ignored.

## 0.8.8 — Dragging from the sidebar and sheets by touch is steadier
- Only the finger that started a drag moves or drops it; another finger touching the screen no longer steers
  it, drops it early, or scrolls the page out from under it.
- If a drag's lift is lost (for example the sheet redraws mid-drag), the next touch ends it instead of leaving
  the dragged item stuck on screen.
- The hold before a drag starts is always a little shorter than your long-press setting, so once the press ring
  finishes you can drag.

## 0.8.7 — Pinch zoom stays under your fingers
- Pinching past Foundry's closest or farthest zoom no longer slides the map: the spot you touched stays under
  your fingers, and pinching back the other way responds straight away.
- A one-finger pan that turns into a pinch no longer makes the map jump, and a pan now ends exactly where you
  lift your finger.

## 0.8.6 — Checked against Foundry v14's API docs
- Audited every Foundry call against the official v14 API documentation (and Foundry 14.371 itself):
  - Messages with values use `localize(key, data)` (v14 merged `format` into it).
  - The heavy-scene check reads v14 Scene Levels (backgrounds moved there), so video backgrounds are noticed again.
  - Door snapping uses the door's documented centre and skips doors you can't see.
  - Window fitting no longer touches Foundry's frameless UI (sidebar, scene controls, HUDs).
- If a feature fails to start and even its failure notice fails, the remaining features still start.

## 0.8.5 — Sidebar tabs scroll on the iPhone Duo
- Fixes 0.8.2's scrolling for Foundry v14 (checked against the stylesheet Foundry 14.371 serves): the list of tab
  buttons itself now scrolls — the column around it ignores touches, which iPhone Safari may not scroll — and its
  height follows Foundry's interface scale, so with a larger interface scale the last tab no longer stays below
  the screen.

## 0.8.4 — No stuck keys behind a hidden bar
- When the on-screen bar hides because you started using a hardware keyboard, any Shift/Ctrl/Alt you had locked on
  it is released, so it can't stay held down out of sight.

## 0.8.3 — Status window says whether Touch GM is on
- The status window and its copied report now open with whether Touch GM is active on this device and what that
  was based on (setting, touch points, pointer, platform), and whether the on-screen bar is showing or hidden
  because a hardware keyboard is in use.

## 0.8.2 — Scrollable sidebar tabs
- The column of sidebar tabs on the right (Chat, Combat, … Settings) scrolls by finger when it's taller than the
  screen, so the bottom tabs can be reached (user report: labelled tabs plus module tabs didn't fit).

## 0.8.1 — Quieter on small screens
- In a world, Foundry's "requires a usable window of 1024px by 768px" warning no longer pops up again every
  time Safari's window changes size (iPhone Duo). It may still show once while the world loads, and on the
  setup and login screens, where modules don't run. New switch: "Hide Foundry's repeated small-screen warning".

## 0.8.0 — iPhone Duo
- Works on the iPhone Duo's open screen (about 669–951 px wide): upright, the sheet panel takes the full width
  beside the bar and takes turns with the chat/combat sidebar; sideways, a side panel and smaller bar buttons.
  iPads are unchanged. The closed screen and split view keep working.
- Folding, unfolding and rotating put the bar back on its edge and re-dock an open sheet panel.
- The status report shows the screen size and layout.
- Players: with nothing selected, the Sheet button opens your own character.
- On iPhones the touch drag-and-drop helper starts on.

## 0.7.0 — Publish prep
- Warns when another touch module (Touch VTT, Mobile Improvements, Swipe VTT, VE Mobile, …) is active.
- Release manifest carries issues / readme / licence / changelog links; user guide, release checklist and
  package-listing draft.

## 0.6.0 — Tablet layout
- Chat / Combat / Sheet panel buttons on the bar: Foundry's own sidebar slides out on that tab; the selected
  token's sheet docks on the left (beside a left-side bar) and follows the selection.

## 0.5.0 — Scene setup tools
- Fingers grab light/sound icons and resize handles; touch-sized scene tools, file picker, scene navigation.

## 0.4.0 — Combat & rolling
- On-screen Shift/Ctrl/Alt work for dnd5e rolls (advantage / disadvantage / skip dialog), also through usage
  dialogs. Long-press sends a full right-click (dnd5e target pills). Touch-sized combat tracker, chat, roll
  privacy, dnd5e chat cards and damage tray, Token Action HUD.

## 0.3.0 — Windows & sheets
- Windows fit the screen, maximize/restore, re-fit on rotation. Long-press opens right-click menus outside the
  map. Optional touch drag-and-drop helper. Touch-sized Foundry controls and dnd5e sheets.

## 0.2.0 — Map & tokens
- Finger gestures on the map, Apple Pencil as a mouse (with palm rejection), on-screen Shift/Ctrl/Alt bar with
  quick actions, touch-sized token HUD with rotate buttons.

## 0.1.0 — Foundations
- Self-checking features with safe mode, status panel with Copy report, iPad browser setup, performance
  preset and heavy-scene warning, GitHub release workflow.
