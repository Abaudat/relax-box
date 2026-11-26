# Relax Box — Specification

## Elevator pitch
*A rainy-evening room that's always open. Pull a box off the shelf, play something gentle, and put it back whenever you like.*

## Hook
Relax Box is one cozy place, not a menu of unrelated apps. Every minigame shares the room's lamplight, palette and quiet. Nothing has a timer, a fail state or a sudden sound — you can come in at any moment, wind down, and leave.

## Pillars
- **Cozy:** warm, soft, cute. The room should make people want to stay.
- **Gentle:** no shocks, no deadlines, no timers, no fail states, no thunder, no loud stingers.
- **Interactive:** soothing does not mean passive; every game is tactile and responsive.
- **Consistent:** the hub and all minigames share one palette and one typographic voice.
- **Light:** opens fast on a phone; content streams only when needed.

## References
- **Ambience:** rainy-evening rooms (lo-fi "study girl" scenes, cozy isometric room dioramas), warm lamplight against blue rain.
- **Gameplay / structure:** collections of small calm toys; tactile "satisfying" mobile games (Purrdozer's own roots).

## User journey
1. The page opens on the room: a blurred preview appears instantly, the full render fades in.
2. First tap anywhere starts the ambient sound (browser requirement).
3. The player looks at the shelf of game boxes; they may tap the cat to hear it purr.
4. Tapping a game box slides it off the shelf; the screen fades to warm lamplight and the game opens.
5. In any game, a **"Back to the room"** button (top corner) returns to the hub.
6. Back in the room, the game just played is now the first box on the shelf.

## The room (hub)
### Composition
- Isometric diorama of a small cozy room at night, viewed slightly from above.
- **Elements:** a window with rain running down it and a dim blue night outside; a wooden shelf holding the game boxes and decorations (books, a plant, a candle, small knick-knacks); a lamp casting warm light; an armchair with only the sleeping cat on it; a side table with a steaming mug; a rug; fairy lights.
- Always evening; no day/night cycle.

### Framings
- **Portrait (phones):** window at top, shelf in the middle, lamp + armchair + cat at the bottom.
- **Landscape (desktop / tablets):** same room, wider composition with the shelf centered.
- Both framings are rendered separately (not crops of one another).

### Production
- Built in **Blender** from CC0 asset kits (modified) and custom models (game boxes, blanket, window, cat as needed).
- Rendered with **Cycles**: warm key light from the lamp, cool fill from the window, soft shadows, bounce light.
- Exported as compressed raster layers:
  - Background plate per framing (room without live elements).
  - Game box images (one per game, cover art + side).
  - Cat frames (sleeping loop: breathing + slow tail sway; purr pose).
- Live layers drawn in the browser on top of the plate:
  - Rain droplets and rivulets on the window glass.
  - Subtle lamp-glow flicker.
  - Mug steam.

### The cat
- An original Relax Box cat (not Purrdozer's cat): round, soft, sleepy, warm-toned fur.
- Idle: sleeps on the armchair, breathing, tail swaying slowly.
- Tap: purrs (soft procedural purr sound), small ear twitch / content squint. Never wakes up abruptly.

## The collection
- Each minigame is a **box on the shelf** with cover art, the game's name and a one-line description (shown on the box / on hover-focus).
- **Order:** most recently played first; games never played follow in their catalogue order.
- No dates, no "new" badges, no counters.
- Free shelf space is filled with decorations, never placeholder games.
- Selecting a box: it slides forward off the shelf, the screen fades to warm amber, then the game page loads.
- Keyboard accessible on desktop (Tab / Enter), large tap targets on mobile.

## Sound
- All procedural (Web Audio), no audio downloads.
- Ambient: soft rain on glass, low warm room tone.
- UI: soft wooden "tok" on box selection.
- Cat: purr.
- A mute toggle is always visible in the hub; mute state is shared with games.
- No thunder, no sharp or loud sounds.

## Visual identity
### Palette (shared tokens)
| Token | Hex | Use |
|---|---|---|
| `--rb-night` | `#2b1d16` | Deep brown: backgrounds, text on light |
| `--rb-wood` | `#6b4630` | Warm wood: panels, buttons |
| `--rb-amber` | `#f2a65a` | Lamplight: highlights, primary actions |
| `--rb-cream` | `#f5e9d7` | Cream: text on dark, cards |
| `--rb-teal` | `#4f7c7a` | Muted teal: rain, window, secondary |
| `--rb-rose` | `#c97b6b` | Soft rose: accent |

### Typography
- **Fraunces** (warm serif) for titles.
- **Nunito** for UI and body text.
- Only the needed weights are loaded.

### UI style
Rounded, soft-shadowed cream and wood panels; amber primary buttons; no harsh contrast; generous sizes for mobile.

## Shared structure
- `/` — the hub (room + collection).
- `/games/<id>/` — each minigame is a self-contained page.
- `/shared/` — shared module used by the hub and every game:
  - `theme.css`: palette tokens, fonts, base button/panel styles.
  - `relaxbox.js`: records "last played" (localStorage), shared mute state, injects the "Back to the room" button, shared translations.
  - `games.js`: the catalogue — one entry per game (`id`, translated name and description, box image).
- Adding a game = one catalogue entry + its folder + calling the shared module from its page.

## Weight & loading
- Hub total on first visit: **≤ ~700 KB**.
  - Room plate: ~150–250 KB per framing (AVIF with WebP fallback, responsive sizes); only the framing for the current screen is downloaded.
  - Box images, cat frames, live-layer sprites: ~100–150 KB.
  - Fonts: ~60 KB (subset weights).
  - Audio: 0 KB (procedural).
- A tiny blurred placeholder of the room is inlined in the HTML so the first paint is immediate; the full plate fades in.
- No Three.js or other heavy libraries on the hub; no build step.
- Games load only when opened.

## Purrdozer in Relax Box
- Lives at `/games/purrdozer/`; gameplay is unchanged.
- Its UI (title screen, HUD, buttons, toasts, ending card) uses the Relax Box theme: palette tokens and fonts; the purple UI is removed.
- Its world color grade is warmed toward the Relax Box palette; its five zones keep their identity (dirt, lava, ice, jungle, vault), toned to sit within the palette.
- It uses the shared module: "Back to the room" button, last-played recording, shared mute.
- Its save data stays separate from the hub's.

## Platform
- Hosted on GitHub Pages: `https://abaudat.github.io/relax-box/`.
- Desktop and mobile browsers; mobile designed for portrait.
- Languages: English, Spanish, French, Japanese, Simplified Chinese, Traditional Chinese. Language follows the browser, with a selector in the hub; the choice is shared with games.
- All progress stored locally in the browser.

## README
A showcase page: hero image of the room, the pitch, the play link, the list of games in the box, and how to run locally.
