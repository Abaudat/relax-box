# Coin Matsuri — Specification

## Elevator pitch
*Endless medal pusher, topple tall coin towers and hit the jackpot.*

## Hook
Tall coin towers creep toward the edge a few millimetres at a time, then suddenly lean and give way in a glittering cascade — all inside a soft, colorful summer-festival medal cabinet that never runs dry.

## Pillars
- **Relax Box first:** gentle, no fail state, no timers, soft sound.
- **Arcade identity:** colorful, lively, generous with small rewards — a Japanese medal-game cabinet, softened.
- **The towers are the star:** there is always a tower on the field, and its fall is the best moment in the game.

## References
- **Gameplay / structure:** Japanese medal-game pushers (two-tier field, checker pockets, slot lottery, jackpot ball spiral, coin towers).
- **Visuals:** summer matsuri — paper lanterns, goldfish scooping, yukata patterns, hanabi.

## Core loop
1. **Insert:** coins are free and unlimited. Tap/click anywhere across the back of the cabinet to drop a coin at that position; hold to stream (~5 coins/s).
2. **Upper stage:** dropped coins land on the upper stage, where a slow pusher sweeps them forward and down onto the lower field. Three **checker gates** stand over lanes on the front lip of the upper stage; a coin dropping through one earns a slot spin. Aiming at a lane makes hits more likely.
3. **Lower field:** the main pusher moves back and forth. **Coin towers** (20–40 stacked coins) stand on it; 2–3 at a time. The coin tide nudges them forward. When a tower's base overhangs the front edge, it tips and breaks into a cascade of loose coins over the lip.
4. **Winnings:** every coin falling over the front edge adds 1 to the winnings tally. The sides are walled; nothing is lost. Winnings are a number only — never spent.

## Slot
- 3 reels on the cabinet screen. Symbols: goldfish, fan, daruma, lantern, firework.
- Spin results:
  - Any pair → **small shower**: 5 coins from the side chutes.
  - Goldfish / fan / daruma triple → **big shower**: 20 coins.
  - Lantern triple → **new tower** drops from above onto the lower field.
  - Firework triple → **jackpot ball** released.
- Spins earned while the reels are turning are queued (max 9), shown as lit lamps under the screen.
- Odds: a checker hit roughly every 15–20 coins; lantern triple ≈ 1 in 12 spins; firework triple ≈ 1 in 40 spins.

## Jackpot
- A glowing ball rolls down a spiral track on top of the cabinet into one of 5 holes.
- 4 holes → **medium shower** (30 coins). 1 hole (**JP**) → fireworks show over the field, 3 towers drop in, and a coin waterfall pours for 10 s.

## Tower supply
- If the lower field has no towers, one drops in automatically after a short pause.

## Physics
- Custom lightweight simulation (no rigid-body library).
- Loose coins are flat discs that slide, collide and stack up to ~2 deep on each tier; pushers push them; they fall off ledges.
- Towers are scripted stacks: they slide as a unit when pushed and, once their base overhangs the edge, tip and burst into loose coins.
- Soft cap of ~400 loose coins on the field for phone performance.

## Presentation
- **Camera:** fixed 3D seated view, looking down through the glass; slot screen and jackpot spiral in the upper frame. Portrait on phones (field fills the width, cabinet top above), landscape on desktop.
- **Look:** cabinet in soft pastel festival colors (coral, mint, sky, butter yellow, lilac) built on Relax Box tones; paper lanterns along the top; goldfish-pattern back panel; cream and gold coins; gentle bloom on lamps.
- **HUD:** winnings tally, mute, "Back to the room" — Relax Box shared theme (palette tokens, Fraunces / Nunito).

## Sound
Procedural (Web Audio), soft arcade:
- Coin clinks, velocity-scaled with a gentle loudness cap for streams.
- Rolling cascade rumble when a tower falls.
- Mellow slot jingles (spin, small win, big win).
- Muffled firework pops for the jackpot.
- Quiet festival music loop (flute + taiko), low in the mix.

## Persistence
- Winnings and the current field (loose coins and towers) are saved locally; returning players find the machine as they left it.
- A fresh machine starts with a full field of coins and 3 towers.
- No ending, no unlocks, no prizes.

## Relax Box integration
- Lives at `/games/coin-matsuri/`.
- Uses the shared module: "Back to the room" button, last-played recording, shared mute and language.
- Shelf box: Blender-rendered cover (mini matsuri cabinet with a lantern), portrait and landscape framings.
- Catalogue entry with translated name and description.
- Languages: English, Spanish, French, Japanese, Simplified Chinese, Traditional Chinese.
