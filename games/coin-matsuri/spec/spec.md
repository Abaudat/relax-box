# Coin Matsuri — Specification

## Elevator pitch
*Endless medal pusher: topple tall coin towers, one nudge at a time.*

## Hook
Tall coin towers creep toward the edge a few millimetres at a time, then suddenly lean and give way in a glittering cascade — all inside a soft, colorful summer-festival medal cabinet that never runs dry.

## Pillars
- **Relax Box first:** gentle, no fail state, no timers, soft sound.
- **Arcade identity:** colorful and lively — a Japanese medal-game cabinet, softened.
- **The towers are the star:** there are always towers on the field, and their fall is the best moment in the game.
- **Readable:** every object has a soft ink outline so coins, towers and cabinet parts stay distinct.

## References
- **Gameplay / structure:** Japanese medal-game pushers (two-tier field, coin towers).
- **Visuals:** summer matsuri — paper lanterns, goldfish, yukata patterns.

## Core loop
1. **Insert:** coins are free and unlimited. Tap/click anywhere to drop a coin at that position across the cabinet; hold to stream (~5 coins/s). A coin chute on a rail high on the back wall shows where coins drop.
2. **Upper tier:** coins fall onto the **slate**, a table that slides in and out of the back wall. Coins ride it forward; as it retracts, the back wall scrapes them off its front edge onto the upper stage, where the slate's face pushes them over the lip onto the lower field.
3. **Lower field:** the main pusher moves back and forth. **Coin towers** (20–40 stacked coins in festival colours) stand on it, three at a time. The coin tide nudges them forward. When a tower's base reaches the front edge, it tips and breaks into a cascade of loose coins over the lip.
4. **Towers return:** after a tower falls, a new one drops in from above onto a free spot of the lower field.
5. **Winnings:** every gold coin falling over the front edge adds 1 to the winnings tally; every coloured coin from a tower adds 5, so a toppled tower pays 100–200. The sides are walled; nothing is lost. Winnings are a number only — never spent.

## Physics
- Rigid-body simulation (Rapier, loaded from a CDN as WebAssembly).
- Coins are rounded-cylinder rigid bodies: they slide, tumble, roll on edge, lean on each other and pile up.
- The slate and the lower pusher are kinematic bodies; the back wall and the upper stage's front face act as scrapers.
- A tower is a single rigid column (a stack of n coins) that really tips under gravity; once it leans past 20° it breaks into its n individual coins, which keep its motion. A falling tower clears its landing spot so it lands upright.
- Speeds are clamped so pinched coins never explode; phones with few cores step the physics at 90 Hz instead of 120 Hz.
- Soft cap of ~430 loose coins on the field.

## Presentation
- **Camera:** fixed 3D seated view looking down through the glass at both tiers, with the cabinet's festival marquee above. On phones (portrait) the field fills the screen height as well as its width; on desktop the whole cabinet is framed.
- **Look:** cabinet in festival colors (coral, mint, sky, butter yellow, lilac) built on Relax Box tones, lit like a dim evening arcade; paper lanterns and a lit marquee on top; cream and gold coins; colorful towers; soft dark ink outlines on everything; gentle bloom on lamps.
- **HUD:** winnings tally, mute, "Back to the room" — Relax Box shared theme (palette tokens, Fraunces / Nunito).

## Sound
Procedural (Web Audio), soft arcade:
- Coin clinks, velocity-scaled with a gentle loudness cap for streams.
- Creak as a tower starts to lean; rolling cascade when it falls; soft thunk when a new tower lands.
- Quiet festival music loop (flute + taiko), low in the mix.

## Persistence
- Winnings and the current field (loose coins and towers) are saved locally; returning players find the machine as they left it.
- A fresh machine starts with a full field of coins and three towers.
- No ending, no unlocks, no prizes.

## Relax Box integration
- Lives at `/games/coin-matsuri/`.
- Uses the shared module: "Back to the room" button, last-played recording, shared mute and language.
- Shelf box: Blender-rendered box with the game's cover, portrait and landscape framings.
- Catalogue entry with translated name and description.
- Languages: English, Spanish, French, Japanese, Simplified Chinese, Traditional Chinese.
