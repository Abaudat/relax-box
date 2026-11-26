// Relax Box — live layers drawn over the room plate:
// rain beads + rivulets on the window glass, a subtle lamp-glow flicker, mug steam.
// All coordinates come from the framing (normalised 0..1 image coords) and are drawn in stage pixels.

const rnd = (a, b) => a + Math.random() * (b - a);

function sprite(size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d'), size); return c;
}
// a water bead: faint teal body, darker rim, a cream lamp highlight and a warm under-glint
const DROP = sprite(64, (g, S) => {
  const c = S / 2, R = S / 2 - 2;
  const gr = g.createRadialGradient(c, c - R * .2, 0, c, c, R);
  gr.addColorStop(0, 'rgba(170,210,205,.10)');
  gr.addColorStop(.72, 'rgba(120,170,168,.26)');
  gr.addColorStop(1, 'rgba(18,32,36,.38)');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
  g.fillStyle = 'rgba(245,233,215,.75)'; g.beginPath(); g.ellipse(c - R * .32, c - R * .38, R * .24, R * .17, -.5, 0, 7); g.fill();
  g.fillStyle = 'rgba(242,166,90,.35)'; g.beginPath(); g.arc(c + R * .28, c + R * .45, R * .14, 0, 7); g.fill();
});
const PUFF = sprite(64, (g, S) => {
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(245,233,215,.9)'); gr.addColorStop(.5, 'rgba(245,233,215,.35)'); gr.addColorStop(1, 'rgba(245,233,215,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
});

export class Live {
  constructor(canvas, reduced) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.reduced = reduced; this.w = 1; this.h = 1; this.F = null;
    this.beads = []; this.runs = []; this.puffs = [];
    this.t = 0; this.nextRun = 1; this.nextPuff = 0; this.glow = 0; this.debug = false;
    this.maxBeads = reduced ? 28 : 70;
  }

  setFrame(F) {
    this.F = F; this.beads = []; this.runs = []; this.puffs = [];
    const q = F.window;
    this.quad = Array.isArray(q) && q.length === 4 ? q : null;
    if (this.quad) for (let i = 0; i < this.maxBeads * .7; i++) this.beads.push(this.bead(true));
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.c.width = Math.round(w * this.dpr); this.c.height = Math.round(h * this.dpr);
  }

  // bilinear map from window (u, v) to stage px; corners clockwise from top-left
  P(u, v) {
    const [a, b, c, d] = this.quad;
    const tx = a[0] + (b[0] - a[0]) * u, ty = a[1] + (b[1] - a[1]) * u;
    const bx = d[0] + (c[0] - d[0]) * u, by = d[1] + (c[1] - d[1]) * u;
    return [(tx + (bx - tx) * v) * this.w, (ty + (by - ty) * v) * this.h];
  }
  get winW() { const [a, b] = this.quad; return Math.hypot((b[0] - a[0]) * this.w, (b[1] - a[1]) * this.h); }

  bead(initial) {
    return { u: Math.random(), v: Math.random(), r: rnd(.004, .013) * (Math.random() < .12 ? 1.5 : 1), a: initial ? 1 : 0 };
  }

  start() {
    let last = performance.now();
    const loop = now => {
      requestAnimationFrame(loop);
      if (now - last < 31) return; // ~30 fps is plenty for slow rain
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      this.step(dt); this.draw();
    };
    requestAnimationFrame(loop);
  }

  step(dt) {
    this.t += dt;
    const R = this.reduced;
    if (this.quad) {
      // new beads land now and then
      if (this.beads.length < this.maxBeads && Math.random() < dt * (R ? 1.2 : 4)) this.beads.push(this.bead(false));
      for (const b of this.beads) if (b.a < 1) b.a = Math.min(1, b.a + dt * 2.5);
      // rivulets
      this.nextRun -= dt;
      if (this.nextRun <= 0 && this.runs.filter(r => !r.done).length < (R ? 1 : 4)) {
        this.nextRun = R ? rnd(7, 12) : rnd(1.8, 4.5);
        this.runs.push({ u: rnd(.05, .95), v: rnd(-.02, .45), r: rnd(.011, .017), vy: 0, target: .02, switchT: 0, du: 0, pts: [], done: false });
      }
      const ww = this.winW, speed = R ? .45 : 1;
      for (const run of this.runs) {
        if (!run.done) {
          run.switchT -= dt;
          if (run.switchT <= 0) { // stick-slip: crawl, then slide
            const slide = Math.random() < .55;
            run.target = (slide ? rnd(.09, .22) : rnd(0, .025)) * speed;
            run.du = (Math.random() - .5) * .05;
            run.switchT = slide ? rnd(.25, .9) : rnd(.3, 1.4);
          }
          run.vy += (run.target - run.vy) * Math.min(1, dt * 6);
          run.v += run.vy * dt; run.u += run.du * run.vy * dt * 4;
          const [x, y] = this.P(run.u, run.v), last = run.pts[run.pts.length - 1];
          if (!last || Math.hypot(x - last.x, y - last.y) > 2.5) {
            run.pts.push({ u: run.u, v: run.v, x, y, t: this.t });
            if (Math.random() < .05) this.beads.push({ u: run.u + (Math.random() - .5) * .01, v: run.v - .01, r: run.r * .45, a: 1 });
          }
          // swallow beads in the way
          const rp = run.r * ww;
          for (let i = this.beads.length - 1; i >= 0; i--) {
            const b = this.beads[i], [bx, by] = this.P(b.u, b.v);
            if (Math.hypot(bx - x, by - y) < rp + b.r * ww) {
              this.beads.splice(i, 1);
              run.r = Math.min(.022, Math.sqrt(run.r * run.r + b.r * b.r * .4));
              run.target = Math.max(run.target, .12 * speed); run.switchT = Math.max(run.switchT, .3);
            }
          }
          if (run.v > 1.04) run.done = true;
        }
        // trails dry up
        while (run.pts.length && this.t - run.pts[0].t > 5) run.pts.shift();
      }
      this.runs = this.runs.filter(r => !r.done || r.pts.length);
      if (this.beads.length > this.maxBeads * 1.3) this.beads.splice(0, this.beads.length - this.maxBeads);
    }
    // lamp flicker: a few slow sines plus a gentle random walk (static when reduced)
    if (!R) {
      this.glow += (Math.random() - .5) * dt * .6; this.glow *= Math.exp(-dt * 1.5);
    }
    // steam
    if (this.F && this.F.steam) {
      this.nextPuff -= dt;
      if (this.nextPuff <= 0) {
        this.nextPuff = R ? rnd(.9, 1.4) : rnd(.32, .55);
        this.puffs.push({ age: 0, life: rnd(3, 4.4), ph: rnd(0, 6.28), dx: rnd(-.004, .004) });
      }
      for (const p of this.puffs) p.age += dt * (R ? .6 : 1);
      this.puffs = this.puffs.filter(p => p.age < p.life);
    }
  }

  draw() {
    const g = this.g, w = this.w, h = this.h, F = this.F;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!F) return;

    // lamp glow
    if (F.lamp) {
      const { x, y, r } = F.lamp, R = r * w;
      const flick = this.reduced ? 0 : Math.sin(this.t * 1.3) * .012 + Math.sin(this.t * 3.1 + 1) * .006 + this.glow * .05;
      const a = .085 + flick;
      const gr = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, R);
      gr.addColorStop(0, `rgba(242,166,90,${a})`); gr.addColorStop(.45, `rgba(242,166,90,${a * .45})`); gr.addColorStop(1, 'rgba(242,166,90,0)');
      g.globalCompositeOperation = 'screen';
      g.fillStyle = gr; g.fillRect(x * w - R, y * h - R, R * 2, R * 2);
      g.globalCompositeOperation = 'source-over';
    }

    // rain on the glass, clipped to the window quad
    if (this.quad) {
      const ww = this.winW;
      g.save();
      g.beginPath();
      for (const [u, v] of this.quad) g.lineTo(u * w, v * h);
      g.closePath(); g.clip();
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const run of this.runs) {
        const pts = run.pts;
        for (let i = 1; i < pts.length; i++) {
          const age = this.t - pts[i].t, a = .2 * Math.max(0, 1 - age / 5);
          if (a <= .005) continue;
          g.strokeStyle = `rgba(140,186,182,${a})`;
          g.lineWidth = run.r * ww * (.55 + .35 * Math.max(0, 1 - age / 2));
          g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y); g.stroke();
        }
      }
      for (const b of this.beads) {
        const [x, y] = this.P(b.u, b.v), r = b.r * ww;
        g.globalAlpha = b.a * .9;
        g.drawImage(DROP, x - r, y - r, r * 2, r * 2);
      }
      g.globalAlpha = 1;
      for (const run of this.runs) {
        if (run.done) continue;
        const [x, y] = this.P(run.u, run.v), r = run.r * ww;
        g.drawImage(DROP, x - r, y - r * 1.15, r * 2, r * 2.3);
      }
      g.restore();
      if (this.debug) {
        g.strokeStyle = '#7fc0bb'; g.lineWidth = 2; g.beginPath();
        for (const [u, v] of this.quad) g.lineTo(u * w, v * h);
        g.closePath(); g.stroke();
      }
    }

    // mug steam: soft cream wisps rising and swaying
    if (F.steam) {
      const sx = F.steam.x * w, sy = F.steam.y * h;
      for (const p of this.puffs) {
        const k = p.age / p.life;
        const x = sx + (Math.sin(p.age * 1.3 + p.ph) * .012 * k + p.dx * k) * w * 1.6;
        const y = sy - k * .085 * Math.max(w, h * .6);
        const s = (.016 + k * .045) * w;
        g.globalAlpha = .13 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k * .3);
        g.drawImage(PUFF, x - s / 2, y - s / 2, s, s);
      }
      g.globalAlpha = 1;
    }

    if (this.debug) {
      g.strokeStyle = 'rgba(242,166,90,.8)'; g.lineWidth = 1.5;
      for (const s of F.slots) g.strokeRect(s.x * w, s.y * h, s.w * w, s.h * h);
      if (F.cat) g.strokeRect(F.cat.x * w, F.cat.y * h, F.cat.w * w, F.cat.h * h);
      if (F.lamp) { g.beginPath(); g.arc(F.lamp.x * w, F.lamp.y * h, 6, 0, 7); g.stroke(); }
      if (F.steam) { g.beginPath(); g.arc(F.steam.x * w, F.steam.y * h, 4, 0, 7); g.stroke(); }
    }
  }
}
