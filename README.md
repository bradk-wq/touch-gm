# Touch GM

Run Foundry VTT **as the GM from an iPad or an iPhone Duo** — fingers, Apple Pencil and (optionally) a
Magic Keyboard. Players on those devices get the same touch controls.
Touch GM keeps Foundry's normal interface and makes it work by touch: gestures on the map, an on-screen
Shift / Ctrl / Alt bar, windows that fit the screen, long-press for right-click menus, touch-sized
controls, slide-out chat / combat / sheet panels, and an iPad performance preset. It's tuned for
**D&D 5e**, and works alongside **Token Action HUD**.

> **Status: beta, not yet tested on a real iPad or iPhone Duo.** Everything is covered by automated tests, but Foundry
> can't run where it was built. Some parts rely on Foundry v14 internals or page structure that still need
> checking on a device (marked `VERIFY` in the code). Please run [`docs/ipad-checklist.md`](docs/ipad-checklist.md) (it has an iPhone Duo section)
> and report what you find.

## Requirements

- Foundry VTT **v14** (checked against 14.370).
- iPad with iPadOS Safari, or an **iPhone Duo** with iOS 27 Safari — ideally added to the Home Screen
  (Share → Add to Home Screen) for full screen. See [Devices](#devices).
- Optional: the **dnd5e** system (6.x) for sheet/chat-card tuning and bar-driven advantage/disadvantage;
  **Token Action HUD Core** (2.x) for its touch sizing.

## Install

In Foundry: **Add-on Modules → Install Module**, paste the manifest URL, then **Install**:

    https://github.com/bradk-wq/touch-gm/releases/latest/download/module.json

Enable **Touch GM** in
your world. It switches itself on only on tablets; desktop browsers (including touchscreen laptops) see no
change.

On the iPad's first launch you'll see a welcome notice and an **iPad performance preset** notice
(medium quality, 30 fps, no pixel-ratio scaling) — reload once to finish applying it. It's applied
automatically only that once; **Revert preset** in the status panel sticks.

## Using it

### On the map (fingers)
| Gesture | Does |
|---|---|
| Tap | Click (select a token, open/close a door — taps near small door/light/sound icons snap to them) |
| Double-tap | Double-click (open a token's sheet) |
| Drag a token | Move it |
| Drag empty map | Pan (or box-select — see settings) |
| Two-finger drag / pinch | Pan / zoom |
| Hold still (ring fills) | Right-click (token HUD, context menus) |
| Drag near a resize handle or icon | Grabs the handle/icon (resize a light, tile, region…) |
| In wall/light/sound/tile/drawing/region tools | One finger draws, two fingers pan/zoom |

A resting palm is ignored while you use the Apple Pencil.

### Apple Pencil
The Pencil acts exactly like a mouse: precise clicks, drags, box-select, wall drawing, the ruler. Holding it
still pings (Foundry's own long-press ping). Pencil hover (on iPads that support it) works like mouse hover.

### The on-screen bar
Drag it by its grip; it remembers where you put it.

- **Shift / Ctrl / Alt** — tap = on for the next action (blue), double-tap = locked (orange), tap again = off.
  On the map they work like held keys (Shift: add to selection / ignore the grid; Ctrl: chain walls…).
  On **D&D 5e rolls**: Alt = advantage, Ctrl = disadvantage, Shift = skip the roll dialog.
  On **damage rolls**: Alt = critical damage, Ctrl = normal damage, both without the dialog.
- **Target**, **Measure** — switch to Foundry's target / ruler tools (tap again to go back).
- **Ping** — then tap the map to ping that spot.
- **Undo**, **Delete** (asks first), **Esc**.
- **Panels** (top of the bar): **Chat** and **Combat** slide out Foundry's sidebar on that tab (tap again to
  hide it); **Sheet** docks the selected token's sheet beside the bar and follows your selection (with nothing
  selected, a player gets their own character).
- **Pause** (GM only, after the panel buttons): pauses or resumes the game for everyone — handy on a phone or
  tablet with no Space bar. It lights up while the game is paused, including when it was paused another way.
- With a hardware keyboard the bar hides while you type on it and comes back when you touch the screen
  (map included). Maximized windows leave the bar's column free.

### Everywhere else
- **Long-press** anywhere outside the map opens the right-click menu (sidebar entries, sheet items, chat
  messages, target pills…). Quick swipes still scroll.
- Windows open inside the screen, get a **maximize / restore** button, and re-fit when you rotate the iPad.
- Sidebar, scene controls, chat, combat tracker, file picker, dnd5e sheets and chat cards, the damage tray and
  Token Action HUD get touch-sized buttons.

## Settings

All settings are **per device** (stored in this browser only; nothing is saved in your world).
**Configure Settings → Touch GM**:

| Setting | Default | What it does |
|---|---|---|
| Touch GM on this device | Auto | Auto = on for tablets. **Off = safe mode** (Foundry behaves exactly as without the module; the performance preset is put back). |
| Finger drag on empty map | Move the map | Or box-select tokens with one finger. |
| Long-press time (ms) | 500 | How long to hold before it counts as a right-click. |
| On-screen Shift/Ctrl/Alt bar | Auto | Auto hides it while you use a hardware keyboard. Never removes it (and the panels). |
| Bar side | Right | Where the bar starts. |
| One switch per feature | On (drag-drop helper: Off on iPad, On on iPhone) | Turn any part off on this device. The **touch drag-and-drop helper** is off by default on iPad because iPad Safari is reported to support dragging from the sidebar natively — turn it on if dragging actors/items doesn't work. On iPhones (including the iPhone Duo) it starts on, because it isn't certain that iPhone Safari supports native drag-and-drop for web pages — if dragging works without it, you can turn it off. With it on, hold a draggable item about ⅓ s and move to drag it; hold and lift without moving for its right-click menu. |
| **Touch GM status** (button) | | Opens the status panel (below). |

## Devices

| Device | Screen width in Safari | Layout |
|---|---|---|
| iPad (all sizes, upright or sideways) | 744 px and up | Side panels, full-size bar |
| **iPhone Duo, open** | about 669 px upright, 951 px sideways | Upright: the sheet panel takes the full width beside the bar and takes turns with the chat/combat sidebar. Sideways: a side panel, with smaller bar buttons because the screen is short |
| iPhone Duo, closed (outer screen) | about 382 px | Works, without a special layout — Foundry itself is cramped at this size |
| iPhone Duo split view | about 385 px per app | As closed |

Folding, unfolding and rotating are handled as the screen changing size: the bar goes back to its edge,
windows re-fit, and a docked sheet re-docks. The status panel's report shows the screen size and layout. (iPhone Duo widths are from published Safari 27.1 measurements.)

**Foundry's "requires a usable window of 1024px by 768px" warning:** Foundry shows this on any screen
narrower than 1024 px, including the Duo, and shows it again each time the window changes size, which on
iPhone Safari is constant. It's harmless: tap **×**. On the setup and login screens Touch GM can't stop it
(modules don't run there). In a world, Touch GM hides the repeats; you may still see it once while the world
loads. Turn this off with **Hide Foundry's repeated small-screen warning** in the settings.

## Troubleshooting

Open **Configure Settings → Touch GM → Open status**. It shows every feature's state (enabled, off,
unavailable, failed), checks for the Foundry functions Touch GM uses, the iPad performance preset
(apply / revert), other touch modules, and a log. **Copy report** puts all of it on the clipboard (on a
plain-HTTP server, where copying is blocked, it shows the text to copy by hand) — please paste it into any
bug report.

If Safari reloads Foundry by itself (usually Safari running out of memory), Touch GM says so on the next load and
the status log shows what the map was doing just before: zoom, Foundry's zoom limit, Safari's page zoom, screen,
canvas and scene size. These readings stay on the device; they aren't sent anywhere.

If something misbehaves: turn the specific feature off, or set **Touch GM on this device** to **Off** and
reload. A part of Touch GM that hits an error turns itself off with one notice; Foundry keeps working.

## Compatibility

- **Other touch modules** (Touch VTT, Mobile Improvements, Swipe VTT, VE Mobile, Beaver's Mobile, iPad
  Viewport Fix, Gaming Table) also take over touch input — Touch GM warns if one is active; use one or the
  other.
- **Token Action HUD Core** — supported (touch sizing; its own touch dragging keeps working).
- **D&D 5e** — supported (sheets, chat cards, damage tray, roll modifiers). Other systems get the
  system-independent parts.
- Desktop clients in the same game are unaffected.

## Known limits

- Not yet verified on a real iPad; see the checklist.
- Foundry officially lists Safari as unsupported, and very large scenes (huge map images, many videos) can make
  iPad Safari reload — Touch GM warns about heavy scenes.
- Screenshots for this README and the package listing still need to be taken on a device: the bar, a docked
  sheet, the status panel, a long-press menu.

## Development

    npm install
    npm test      # Vitest + jsdom (runs with --expose-gc for one memory test)
    npm run lint  # ESLint; only main.mjs, foundry-adapter.mjs and status-app.mjs may use Foundry globals

Design: `docs/superpowers/specs/2026-11-29-touch-gm-design.md`. Build records per stage:
`docs/superpowers/plans/*-record.md`. Releasing: [`docs/RELEASING.md`](docs/RELEASING.md).

## Credits and licence

MIT — see `LICENSE`. Touch GM contains no third-party code. It learned from the public descriptions of other
touch modules (none of their code is included).
