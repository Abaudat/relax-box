# Relax Box

> *A rainy-evening room that's always open. Pull a box off the shelf, play something gentle, and put it back whenever you like.*

![The Relax Box room: a lamplit shelf of game boxes, rain running down the window, a cat asleep in the armchair](media/room.webp)

### ▶️ [**Come in: abaudat.github.io/relax-box**](https://abaudat.github.io/relax-box/)

Relax Box is one cozy place, not a menu of unrelated apps. Every minigame shares the room's lamplight, palette and quiet. There are no timers, no fail states and no sudden sounds, so you can come in at any moment, wind down, and leave.

- **The room**: rain beads and trickles down the glass, the lamp glows softly, steam curls from a mug, and a cat sleeps in the armchair. Tap the cat and it purrs.
- **The shelf**: each game is a box on the shelf, and the one you played last sits first.
- **Your knits**: whatever you finish in Cozy Knit turns up in the room in your colours: a cozy on the mug, a coaster, bunting across the window, a scarf over the armchair, a blanket under the cat. Tap a box and it slides out, the room fades to lamplight, and the game opens.
- **Sound**: soft rain on the window and a warm room tone, all generated live in your browser. There's one mute switch for the room and every game.
- **Languages**: English · Español · Français · 日本語 · 简体中文 · 繁體中文

Works on desktop and phones. Everything is saved locally in your browser.

## Games in the box

| | Game | |
|---|---|---|
| 🐱 | **[Purrdozer](games/purrdozer/)** | Push oceans of gems into the crusher and watch them pour out as gold. |
| 🧶 | **[Cozy Knit](games/cozy-knit/)** | Knit something small by lamplight, one soft loop at a time, and find it waiting in the room. |

More boxes are on the way.

## Run locally

No build step. It's plain ES modules and static files:

```sh
python -m http.server 8000
# open http://localhost:8000
```

## How it's put together

- `/`: the hub (`index.html` + `hub/`). The room is pre-rendered in Blender, and the rain, lamp flicker and steam are drawn on a canvas on top. The hub doesn't load any 3D library.
- `/games/<id>/`: each minigame is a self-contained page.
- `/shared/`: `theme.css` (palette and fonts), `relaxbox.js` (last-played order, shared mute and language, the "Back to the room" button) and `games.js` (the catalogue).
- Adding a game takes one catalogue entry, its folder, and a call to the shared module from its page.

Design docs live in [`spec/`](spec/).
