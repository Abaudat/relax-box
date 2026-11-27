# 🧶 Cozy Knit

> *Curl up under the lamp and knit something small, one soft loop at a time, then watch it find its place in the room.*

![Knitting a scarf of cat faces on the armchair while the room cat sleeps on the armrest](media/knitting.png)

### ▶️ [**Play it in Relax Box**](https://abaudat.github.io/relax-box/games/cozy-knit/)

Draw little circles anywhere and the needles click, the yarn wraps, and a motif grows row by row. Nothing can go wrong: you can't drop a stitch, there's no timer, and you can stop in the middle of a row.

- **Five projects**: mug cozy, coaster, window bunting, scarf and cat blanket.
- **Three patterns each, plus Freeform**: pick a chart and choose a yarn for each of its colours, or change colour whenever you like and make your own stripes and motifs.
- **Twelve yarns** in the Relax Box palette.
- **A small ceremony**: slide along the last row to bind off. The piece lifts into the lamplight, the cat blinks and purrs, and the piece goes off to the room.
- **It's in the room**: back in Relax Box, the cozy is on the mug, the bunting hangs across the window, the scarf is over the armchair and the blanket is under the cat, all in your colours. Every finished piece is kept, and you choose which one is on show.

## Controls

| | |
|---|---|
| 📱 Phone | Draw small circles anywhere on the screen. Keep circling to keep knitting |
| 🖱️ Desktop | Circle with the mouse, or hold **Space** |

## Under the hood

- The knitting corner, the cat, the sprites and the knitted pieces in the room are all rendered in Blender (Cycles) and shipped as small images. The game has no 3D library.
- The pieces in the room are lit using a *stitch map*: for each spot, Blender renders which stitch every pixel belongs to, plus a lighting layer. The room page colours each pixel from your piece, so your colours are lit and draped correctly in the pre-rendered room.
- All sound is generated in your browser: wooden needle clicks, the swish of wool, bells for the bind-off and an optional music box.
