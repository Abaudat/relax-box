// Cozy Knit — the stitch gesture: small circles anywhere. Rotation is measured around the running centre of the
// recent stroke, so any size or direction of circle works and you can keep circling without lifting.
export const LOOP = Math.PI * 2 * (300 / 360); // one stitch = ~300° of turning

export class Circler {
  constructor() { this.pts = []; this.acc = 0; this.last = null; this.active = false; }
  start(x, y, t) { this.pts = [{ x, y, t }]; this.last = null; this.active = true; this.moved = 0; this.x0 = x; this.y0 = y; }
  /** feed a pointer sample; returns radians of turning added */
  move(x, y, t) {
    if (!this.active) return 0;
    const p = this.pts[this.pts.length - 1];
    this.moved = Math.max(this.moved, Math.hypot(x - this.x0, y - this.y0));
    if (Math.hypot(x - p.x, y - p.y) < 1.5) return 0;
    this.pts.push({ x, y, t });
    while (this.pts.length > 3 && t - this.pts[0].t > 600) this.pts.shift();
    if (this.pts.length > 80) this.pts.shift();
    // running centre of the last ~0.6 s
    let cx = 0, cy = 0;
    for (const q of this.pts) { cx += q.x; cy += q.y; }
    cx /= this.pts.length; cy /= this.pts.length;
    const r = Math.hypot(x - cx, y - cy);
    const a = Math.atan2(y - cy, x - cx);
    let add = 0;
    if (this.last !== null && r > 9 && this.pts.length > 5) {
      let d = a - this.last;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      add = Math.min(0.9, Math.abs(d));
    }
    this.last = a;
    return add;
  }
  end() { this.active = false; this.pts = []; this.last = null; }
}
