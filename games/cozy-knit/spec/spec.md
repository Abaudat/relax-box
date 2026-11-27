# Cozy Knit — Specification

## Elevator pitch
*Curl up under the lamp and knit something small, one soft loop at a time — then watch it find its place in the room.*

## Hook
Knitting as a hands-on toy: circle your finger and the needles click, the yarn wraps, and a little motif grows row by row. There's no way to make a mistake. Every finished piece leaves the game and turns up in the Relax Box room, in your colours.

## Pillars
Inherits the Relax Box pillars (cozy, gentle, interactive, consistent, light). Specific to Cozy Knit:
- **Physical:** every stitch is a small gesture you make, not a button you press.
- **Forgiving:** no wrong stitch, no dropped stitch, no undo needed — just a fresh colour or a new piece.
- **Yours:** what you knit is visible in the room and stays there.

## References
- Real knitting motions (knit stitch: insert, wrap, pull through, slip off) and colourwork / fair-isle charts.
- Cozy "satisfying" crafting toys; pixel-art motif charts.
- Relax Box hub: same lamplight, palette, fonts and cat.

## Scene & presentation
- A lamplit close-up of the armchair from the hub: the player's lap with a blanket, the knitting in hand, a yarn basket beside the chair, the room cat drowsing on the armrest. Rain on the window, slightly out of focus, behind.
- **Pre-rendered in Blender (Cycles)** in the hub's style, one plate per framing (portrait / landscape). Live layers drawn on top in a 2D canvas:
  - The **fabric**: drawn stitch by stitch with a yarn-textured stitch sprite (V-shaped knit stitches), tinted per stitch, with soft lamp shading and a slight drape at the bottom edge.
  - The **needles** (sprites) that dip, wrap and slide with the gesture.
  - The **working yarn** running from the needle to the ball in the basket (a soft curve that tugs a little on each stitch).
  - The **yarn balls** in the basket (tinted sprites), the cat (frame sprites), rain and lamp flicker reused from the hub.
- The framing does not move during knitting; the fabric scrolls up gently as it grows so the needle row stays in place.

## Controls — the stitch gesture
- **One loop = one stitch.** Draw a small circle anywhere on the knitting area (finger, mouse drag or trackpad). Each completed loop (≈300° of rotation around the touch's running centre) knits one stitch, with the needle animation following the finger's angle: dip in → wrap → pull through → slip off.
- **Keep circling to keep knitting.** No need to lift; speed follows circling speed. Direction doesn't matter.
- **Partial loops** move the needle partway and relax back if released — nothing is lost.
- **Keyboard alternative:** hold **Space** to knit at a calm steady pace (same needle motion). Accessibility-friendly; never needs to be fast.
- **End of row:** the work turns over with a soft rustle and the next row begins. Automatic.
- No failure, no aiming, no tension meter.

## Colour & yarn
- A **yarn basket** holds 12 colours: the six Relax Box tokens plus soft companions (oat, sage, dusty blue, butter, plum, charcoal-brown), all chosen to sit within the shared palette.
- Tap a ball to change the working colour; the new yarn starts at the next stitch.

## Projects
All five ship together. Each has a fixed size, 3 preset charts plus freeform, and a fixed spot in the room.

| Project | Stitches (w×h) | Typical time | Preset charts | Room spot |
|---|---|---|---|---|
| Mug cozy | 14×8 | ~2 min | Paw, Raindrop, Stripes | Wrapped around the steaming mug on the side table |
| Coaster | 12×12 | ~3 min | Heart, Checker, Star | Under the mug |
| Window bunting | 5 pennants, 8 wide tapering to 1 | ~4 min | Alternating, Ombré, Dots | Strung across the top of the window |
| Scarf | 10×44 | ~8 min | Fair-isle band, Stripes, Cat faces | Draped over the armchair arm |
| Cat blanket | 22×22 | ~9 min | Fish, Patchwork, Moon & stars | Folded under the sleeping cat |

- **Preset chart:** a small paper chart pinned beside the work, current stitch highlighted. Chart colours are *slots* (A/B/C…); the player picks a yarn per slot before starting (defaults pre-filled) and may change a slot's yarn mid-piece. Chart stitches use the slot's colour automatically — the player only makes the gesture.
- **Freeform:** a blank chart; each stitch uses whichever ball was last tapped. Stripes, gradients and hand-placed pixel motifs are all possible.
- **Bunting:** knitted as 5 small pennants (each ends with a mini bind-off); the strand joins them during the ceremony.

## Flow
1. **Workbasket** (on entering): the five projects as soft knitted swatches in a basket, each showing the piece currently displayed in the room (or a dotted outline if none). Tap one.
2. **Choose a chart or Freeform**, then **choose slot colours** (or keep defaults). One "Cast on" button.
3. **Cast on:** a short animation of loops forming on the needle.
4. **Knit.** Saved stitch by stitch; leaving and coming back resumes exactly there. One unfinished piece per project.
5. **Bind off — the ceremony** (below).
6. Back to the workbasket; the new piece shows on its swatch.

## Bind-off ceremony
A short, gentle, rewarding moment (~6 s); after the first time, a tap speeds it up.
1. The player makes **one long, slow stroke** across the top row (a soft dotted path shows the way); the last loops close one by one under the finger with gently rising notes.
2. The yarn is snipped, the piece slides off the needles and **lifts up**, turning slowly in the lamplight while a few warm dust motes drift.
3. The cat lifts its head, gives a slow blink, and purrs.
4. A small cream card: "Mug cozy — finished", a tiny preview, and "It's waiting in the room." The piece drifts out of frame toward the room.
5. On the next visit to the hub, the piece is simply in its spot — no badge, no pop-up.

## The room tie-in (hub changes)
- Each project has a fixed spot in the hub room, in both framings.
- **Technique:** for each spot and framing, Blender renders a **stitch-map layer** (pixels encode the stitch column/row on the knitted object's surface), a **shading layer** and a **mask**. The hub canvas looks up each pixel's stitch in the saved colour grid and multiplies by the shading — any colours the player chose appear lit, draped and occluded correctly in the pre-rendered room, without shipping 3D.
- Only the layers for pieces the player has finished are downloaded.
- **Finished pieces are all kept.** On the workbasket, the player can choose which finished piece of each type is displayed in the room. Replacing never deletes.
- The cat blanket sits under the cat's existing frames; draw order and masks must keep the cat on top.
- New shared API in `shared/relaxbox.js`: `getRoomKnits()` / `setRoomKnit(projectId, piece)` (piece = size + colour grid), read by the hub.

## The cat
- The Relax Box cat drowses on the armrest; tap it for the shared purr.
- Occasionally (never during the ceremony, at most every couple of minutes) it reaches out and **bats the yarn ball**, which rolls a little and unwinds a short loop; the yarn line sways and the next stitches gently reel it back. Purely decorative, never disrupts knitting.

## Audio
All procedural (Web Audio), no downloads, shared mute.
- Wooden **needle clicks** (two soft alternating tones per stitch, slightly varied).
- Soft **wool pull** swish on each wrap.
- **Row turn** rustle; **cast-on** ripple; **bind-off** rising notes, **snip**, purr.
- Rain and room tone carried over from the hub, a little quieter.
- Optional gentle music-box loop, off by default (toggle on the workbasket).

## UI
- Relax Box theme: cream/wood panels, amber primary buttons, Fraunces titles, Nunito text.
- Shared "Back to the room" button; leaving mid-piece just saves.
- While knitting, UI is minimal: chart card, yarn basket, a thin row counter ("Row 6 of 8") and "Done for now" (back to the workbasket).

## Localization
English, Spanish, French, Japanese, Simplified Chinese, Traditional Chinese, following the shared language setting.

## Technical
- Lives at `/games/cozy-knit/`; one catalogue entry in `shared/games.js` with a Blender-rendered game box (a yarn-basket box) for the shelf.
- Plain ES modules, no build step, no 3D library: Canvas 2D for the fabric and live layers.
- Save data in local storage under the `cozyknit.` prefix: in-progress piece per project (chart or freeform, slot colours, stitches knitted, position) and the finished-pieces collection. The displayed pieces go through the shared API.
- Weight budget: game first load ≤ ~600 KB (plate per framing ~200 KB, sprites ~150 KB; fonts shared and cached). Room stitch-map layers ~20–40 KB per spot per framing, loaded only when that piece exists.
- Art pipeline extends the hub's Blender scripts in `art/`: close-up plate, needles, basket, yarn balls, stitch sprite, game box, and per-spot stitch-map / shading / mask layers for both framings.
