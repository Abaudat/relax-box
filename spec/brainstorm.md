# Relax Box — Brainstorm log

## Session 1 — 2026-11-26

### Setup
- Relax Box is a collection of relaxing minigames. Purrdozer (originally its own repo, Abaudat/zombie-miner-clone) is the first one.
- Decision: new repo `Abaudat/relax-box`. Purrdozer copied in under `games/purrdozer/` (from zombie-miner-clone@334b792). The old repo stays as-is.

### Vision (user)
- Relax Box should feel like a **cozy place** where someone can come in at any time and play a relaxing game to wind down.
- **No shocks, no deadlines, no timers** — yet the gameplay must be soothing and *interactive*, not passive.
- A **collection UI** shows the games, **ordered by last played**.
- All minigames stay in the **same theme as the Relax Box UI**, with a **consistent palette** across games.
  - Consequence noted: Purrdozer's current look (glossy purple toy diorama, lava/ice zones) will need restyling toward the shared palette.

### Ambience / visual identity
Options proposed: (1) rainy-evening room, (2) pastel paper craft, (3) twilight garden, (4) literal toy box.
- **User picked (1): rainy-evening room.** Warm lamplight, wood, soft blankets, rain on the window. Games are boxes on a shelf. Palette direction: amber, cream, muted teal, deep brown.

### Minigame ideas (proposed, not yet chosen)
Window fog doodles, tea brewing, shelf tidy, cat grooming, pottery wheel, puddle ripples/chimes.
Idea floated: Purrdozer's cat becomes the Relax Box house cat, present in the room and across games.
- **User decision:** build the *structure* (hub + shared theme + Purrdozer integrated) first; new games come in a second phase.

### Spec draft v1 feedback (user)
- **Don't show when a game was last played.** Don't mark never-played games as "New".
- **Don't use Purrdozer's cat** — but a (different) cat in the room is welcome.
- Main menu visuals must be **really cozy, cute and nice looking**. Explicitly *not* the "everything procedural in code" approach used for Purrdozer — those graphics looked weak.
- Tooling discussion: Blender MCP is connected. Options were Blender + CC0 assets, an image-gen tool, or user art.
  - **User decision:** use Blender — importing/modifying existing assets or modelling from scratch are both fine.
  - **Constraint:** the site must stay **light**, and/or stream content, so it opens fast.
- Resulting direction: pre-render the room in Blender (Cycles) to compressed images instead of shipping 3D; layer live elements on top; separate portrait/landscape framings; tiny inline placeholder then fade-in; games load only when opened.

### Session 1 — prototype feedback
- User: remove the cushion from the armchair; leave only the cat. (Pillow and draped blanket removed.)

## Session 2 — 2026-11-30 — Coin pusher

### Direction (user)
- Add a **coin pusher** minigame. Of the directions proposed (lamplit arcade pusher / prize pusher / rainwater pusher), closest to the classic pusher, but **more arcadey than lamplit**: keep Relax Box's soft tones, but **colorful**.
- Theme: **Japanese arcade medal game**.
- Core fantasy: **tall towers of coins** that get pushed little by little, then suddenly fall and break down.

### Medal-game machinery
Options: pure pusher / pusher + slot / full medal game (slot + jackpot).
- **User picked: full medal game.**
- Economy (user): **never runs out**. Inserted coins are free and unlimited; coins that fall off the edge are a "reward" counted separately, never spent to play.

### Winnings
Options: just a number / prize counter (gachapon) / machine upgrades.
- **User picked: just a number**, a big satisfying tally, never spent.

### Camera & style
Options: 3D player's-seat view / 3D top-down diorama / 2D side view.
- **User picked: real 3D, player's-seat view**, looking down through the cabinet glass.
- Note: Purrdozer's full rigid-body coin experiment was reverted; plan is scripted towers + lightweight coin simulation.

### Input
Options: aim & drop / swinging launcher / shooter dial.
- **User picked: aim & drop**: tap/click anywhere across the back to drop a coin there; hold to stream.

### Cabinet theme
Options: summer matsuri / maneki-neko lucky cat / wagashi sweets shop.
- **User picked: summer matsuri**: lanterns, goldfish, fireworks, yukata patterns. Jackpot = fireworks.

### Loop (proposed, user approved as-is)
- Two tiers: upper stage with a slow pusher receives dropped coins; three checker pockets on its back wall. Lower field with the main pusher holds coin towers (20–40 coins). The tide nudges towers forward; when one overhangs the edge it tips and breaks into a cascade into the winnings.
- Slot: checker pocket → 3-reel slot on the cabinet screen (goldfish, fan, daruma, lantern, firework). Pairs / small triples → coin shower from side chutes. Lantern triple → a new tower drops onto the field. Firework triple → jackpot ball.
- Jackpot: glowing ball rolls a spiral track on top of the cabinet into one of several holes; most = medium shower; JP hole = fireworks show + several towers + coin waterfall.

### Name & pitch (user)
- **Coin Matsuri** — *"Endless medal pusher, topple tall coin towers and hit the jackpot."*

### Sound
Options: soft arcade / evening festival ambience / coins only.
- **User picked: soft arcade**: gentle clinks, mellow slot jingles, muffled fireworks, low flute + taiko festival loop. Procedural.

### Spec approval (user)
- Approved the Coin Matsuri spec draft as presented. Spec lives at `games/coin-matsuri/spec/spec.md`.
- User note: start with the lightweight custom physics, but **we might need to go full physics** (rigid bodies) if it doesn't sell the towers.

### Coin Matsuri — prototype feedback 1 (user)
- Physics feel good.
- Way too bright; too zoomed out on phone (vertical space unused).
- Objects have no outlines, they merge together; gates and other details too faint.
- **Remove the slot, the checker gates, the showers (and so the jackpot)**. Keep only the two tiers and the coins. When a tower is toppled, a new one is simply added back.

### Coin Matsuri — full physics trial (user request)
- User: "Let's try a version with full physics." Built as an opt-in variant at `?physics=full` (Rapier rigid bodies) so both can be compared; the lightweight solver stays the default until the user picks.
- Full-physics design: coins are rounded-cylinder rigid bodies; pushers are kinematic; each tower is a single rigid cylinder that genuinely tips under gravity and breaks into individual coin bodies once it leans past 20°. Upper pusher stroke lengthened and coin friction lowered so real-friction heaps keep flowing over the lip.
- **User decision:** full physics is better — keep it. The lightweight solver is removed.
- User: move the coin chute higher so coins drop onto the moving slate (upper pusher). Implemented the classic arrangement: coins land on the slate, ride it, and the back wall scrapes them off as it retracts.
- User: make the towers worth more points. Coloured tower coins now count 5 each (a tower pays 100–200).
