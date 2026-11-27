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

## Session 2 — 2026-11-27 — second minigame

### Ideas proposed
Window Fog (draw on fogged glass), Rain Chimes (vessels catch raindrops → generative music), Steeping (tea brewing + recipe book), Knit by Lamplight, Paper Boats (gutter stream), Windowsill Garden.
Cross-cutting hook floated: **what you make in a game shows up in the room.**

### Decision
- **User picked: Knit by Lamplight.** Knit row by row at your own pace, choose yarn colours, a pattern builds up, the room cat bats at the yarn; finished pieces appear in the hub room.
