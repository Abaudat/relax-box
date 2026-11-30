// Coin Matsuri — lightweight medal-pusher physics.
// Loose coins are flat discs (y = bottom face). Horizontal contacts are position-based within a layer;
// vertical support comes from the floor, the pusher top, the upper stage or coins underneath.
// Towers are scripted stacks: they slide as a unit, tip once their base passes the front edge, then burst.

export const R = 1, T = 0.3;
export const G = {
  W: 8,            // half width of the field (side walls at ±W)
  EDGE: 7,         // front edge of the lower field
  LIP: -8,         // front lip of the upper stage (also scrapes the pusher top)
  PT: 1.4,         // lower pusher top height
  P_MIN: -8, P_MAX: -4.2, P_PERIOD: 4.4,
  UY: 4.2,         // upper stage floor height
  UP_MIN: -15.6, UP_MAX: -12.6, UP_PERIOD: 6.6, UP_H: 2.2,
  DROP_Z: -11.0, DROP_Y: 8.4,
  LANES: [-4.6, 0, 4.6], LANE_HW: 0.42,
  CAP: 430,
};
const GRAV = -140;
const CELL = 2, GX0 = -10, GZ0 = -18, GCOLS = 10, GROWS = 16;
const LAYER = 0.45 * T;

let nextId = 1;

export class Sim {
  constructor() {
    this.coins = [];
    this.towers = [];
    this.events = [];
    this.t = 0;
    this.face = G.P_MIN; this.faceDz = 0;
    this.upFace = G.UP_MIN;
    this.grid = Array.from({ length: GCOLS * GROWS }, () => []);
  }

  pusherAt(t) { return G.P_MIN + (G.P_MAX - G.P_MIN) * (0.5 - 0.5 * Math.cos(2 * Math.PI * t / G.P_PERIOD)); }
  upAt(t) { return G.UP_MIN + (G.UP_MAX - G.UP_MIN) * (0.5 - 0.5 * Math.cos(2 * Math.PI * t / G.UP_PERIOD)); }

  addCoin(x, y, z, o = {}) {
    const level = (z < G.LIP && y >= G.UY - 0.2) ? 1 : 0;
    const c = {
      id: nextId++, x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, level, color: o.color ?? 0,
      px: x, pz: z, cx: 0, cz: 0, ldx: 0, ldz: 0, sup: -Infinity, supC: null, slideX: 0, slideZ: 0,
      rx: o.rx || 0, rz: o.rz || 0, wx: o.wx || 0, wz: o.wz || 0, yaw: Math.random() * 6.283,
      tx: 0, tz: 0, quiet: !!o.quiet,
    };
    this.coins.push(c);
    return c;
  }

  addTower(x, z, n, o = {}) {
    const jit = [];
    for (let i = 0; i < n; i++) jit.push([(Math.random() - 0.5) * 0.09, (Math.random() - 0.5) * 0.09, Math.random() * 6.283]);
    const tw = {
      id: nextId++, x, z, y: o.y ?? 0, vy: 0, vx: 0, vz: 0, px: x, pz: z, n, h: n * T,
      M: 14 + n * 0.6, state: (o.y ?? 0) > 0 ? 'drop' : 'stand', ang: 0, w: 0, lean: 0, color: o.color ?? 1, jit, landed: (o.y ?? 0) <= 0,
    };
    this.towers.push(tw);
    return tw;
  }

  // ---------------------------------------------------------------- grid
  cellOf(x, z) {
    const cx = Math.min(GCOLS - 1, Math.max(0, ((x - GX0) / CELL) | 0));
    const cz = Math.min(GROWS - 1, Math.max(0, ((z - GZ0) / CELL) | 0));
    return cz * GCOLS + cx;
  }
  buildGrid() {
    for (const c of this.grid) c.length = 0;
    for (const c of this.coins) {
      c.active = c.y > -1.5 && c.z < G.EDGE + 3;
      if (c.active) this.grid[this.cellOf(c.x, c.z)].push(c);
    }
  }
  forNear(x, z, fn) {
    const cx = Math.min(GCOLS - 1, Math.max(0, ((x - GX0) / CELL) | 0));
    const cz = Math.min(GROWS - 1, Math.max(0, ((z - GZ0) / CELL) | 0));
    for (let j = Math.max(0, cz - 1); j <= Math.min(GROWS - 1, cz + 1); j++)
      for (let i = Math.max(0, cx - 1); i <= Math.min(GCOLS - 1, cx + 1); i++) {
        const cell = this.grid[j * GCOLS + i];
        for (let k = 0; k < cell.length; k++) fn(cell[k]);
      }
  }

  // ---------------------------------------------------------------- support
  ground(c) {
    if (c.level === 1) {
      if (c.z <= G.LIP) return G.UY;
      c.level = 0; // slid off the upper stage: check the gates it fell through
      for (let i = 0; i < G.LANES.length; i++)
        if (Math.abs(c.x - G.LANES[i]) < G.LANE_HW) this.events.push({ type: 'checker', lane: i, x: c.x });
    }
    if (c.z > G.EDGE) return -Infinity;
    if (c.z < this.face && c.y >= G.PT - LAYER) return G.PT;
    return 0;
  }

  support() {
    const lim2 = (1.9 * R) ** 2;
    for (const c of this.coins) {
      let s = this.ground(c), sup = null;
      if (c.active) {
        this.forNear(c.x, c.z, n => {
          if (n === c || n.y > c.y - LAYER) return;
          const dx = c.x - n.x, dz = c.z - n.z;
          if (dx * dx + dz * dz < lim2 && n.y + T > s) { s = n.y + T; sup = n; }
        });
        for (const tw of this.towers) {
          if (tw.state === 'tip') continue;
          const top = tw.y + tw.h;
          if (c.y < top - LAYER) continue;
          const dx = c.x - tw.x, dz = c.z - tw.z;
          if (dx * dx + dz * dz < lim2 && top > s) { s = top; sup = null; }
        }
      }
      c.sup = s; c.supC = sup;
      // supported by coins: slide away from the centroid of the supporters when perched on a rim
      c.slideX = 0; c.slideZ = 0; c.tx = 0; c.tz = 0;
      if (sup) {
        let sx = 0, sz = 0, k = 0;
        this.forNear(c.x, c.z, n => {
          if (n === c || n.y > c.y - LAYER || n.y + T < s - 0.09) return;
          const dx = c.x - n.x, dz = c.z - n.z;
          if (dx * dx + dz * dz < lim2) { sx += n.x; sz += n.z; k++; }
        });
        // the floor/pusher right under also props it up
        const g = this.ground(c);
        if (g > s - T - 0.05 && g > -1) { sx += c.x; sz += c.z; k += 0.6; }
        if (k > 0) {
          const ox = c.x - sx / k, oz = c.z - sz / k, d = Math.hypot(ox, oz);
          if (d > 0.5 * R) { const a = 30 * (d - 0.5 * R) / d; c.slideX = ox * a; c.slideZ = oz * a; }
          const tl = Math.min(0.32, d * 0.28);
          if (d > 1e-3) { c.tx = (oz / d) * tl; c.tz = -(ox / d) * tl; }
        }
      }
    }
  }

  // ---------------------------------------------------------------- step
  step(dt) {
    this.t += dt;
    const nf = this.pusherAt(this.t);
    this.faceDz = nf - this.face; this.face = nf;
    this.upFace = this.upAt(this.t);
    this.buildGrid();
    this.support();
    this.integrate(dt);
    for (let k = 0; k < 3; k++) this.solve(k === 2);
    this.finish(dt);
  }

  integrate(dt) {
    const fr = Math.exp(-9 * dt);
    for (const c of this.coins) {
      c.px = c.x; c.pz = c.z; c.cx = 0; c.cz = 0;
      const grounded = c.y <= c.sup + 0.003;
      if (grounded) {
        if (c.sup - c.y < T * 1.2) c.y = c.sup;
        c.vy = 0;
        c.vx *= fr; c.vz *= fr;
        if (c.supC) { c.cx = c.supC.ldx * 0.95; c.cz = c.supC.ldz * 0.95; }
        else if (c.level === 0 && c.sup === G.PT && c.z < this.face) c.cz = this.faceDz;
        c.vx += c.slideX * dt; c.vz += c.slideZ * dt;
        c.wx *= 0.8; c.wz *= 0.8;
      } else {
        c.vy += GRAV * dt;
        c.vx *= 0.998; c.vz *= 0.998;
      }
      c.x += c.vx * dt + c.cx;
      c.z += c.vz * dt + c.cz;
      c.y += c.vy * dt;
      if (c.y < c.sup) {
        const impact = -c.vy;
        c.y = c.sup;
        c.vy = impact > 22 ? impact * 0.14 : 0;
        if (impact > 7 && !c.quiet) this.events.push({ type: 'land', v: impact, x: c.x, z: c.z });
      }
      // render orientation: tumble in the air, settle (with a little tilt) when resting
      if (grounded || c.y <= c.sup + 0.003) {
        c.rx -= Math.round(c.rx / Math.PI) * Math.PI;
        c.rz -= Math.round(c.rz / Math.PI) * Math.PI;
        c.rx += (c.tx - c.rx) * 0.25; c.rz += (c.tz - c.rz) * 0.25;
      } else { c.rx += c.wx * dt; c.rz += c.wz * dt; }
    }
    for (const tw of this.towers) this.towerIntegrate(tw, dt);
  }

  solve(last) {
    const lim = G.W - R;
    // coin-coin contacts in the same layer
    const D2 = (2 * R) ** 2;
    for (const a of this.coins) {
      if (!a.active) continue;
      this.forNear(a.x, a.z, b => {
        if (b.id <= a.id) return;
        const dy = a.y - b.y;
        if (dy > LAYER || dy < -LAYER) return;
        let dx = a.x - b.x, dz = a.z - b.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= D2) return;
        let d = Math.sqrt(d2);
        if (d < 1e-4) { dx = Math.random() - 0.5; dz = Math.random() - 0.5; d = Math.hypot(dx, dz); }
        const ov = 2 * R - d, k = ov * 0.45 / d;
        a.x += dx * k; a.z += dz * k; b.x -= dx * k; b.z -= dz * k;
        if (last && ov > 0.75) { // pinched: one coin rides up onto the other (shingling)
          const up = a.y > b.y || (a.y === b.y && (a.id & 1)) ? a : b;
          up.y += 0.55 * T;
        }
      });
    }
    // coins vs towers
    for (const tw of this.towers) {
      if (tw.state === 'tip') continue;
      const wt = tw.state === 'stand' ? 1 / tw.M : 0;
      const top = tw.y + tw.h;
      this.forNear(tw.x, tw.z, c => {
        if (c.y >= top - LAYER || c.y + T <= tw.y) return;
        const dx = c.x - tw.x, dz = c.z - tw.z, d2 = dx * dx + dz * dz;
        if (d2 >= D2) return;
        const d = Math.sqrt(d2) || 1e-3, ov = 2 * R - d;
        const kc = ov / (1 + wt) * 0.9 / d, kt = ov * wt / (1 + wt) * 0.9 / d;
        c.x += dx * kc; c.z += dz * kc; tw.x -= dx * kt; tw.z -= dz * kt;
      });
    }
    // towers vs towers
    for (let i = 0; i < this.towers.length; i++) for (let j = i + 1; j < this.towers.length; j++) {
      const a = this.towers[i], b = this.towers[j];
      if (a.state === 'tip' || b.state === 'tip') continue;
      const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz) || 1e-3;
      if (d >= 2 * R) continue;
      const k = (2 * R - d) * 0.5 / d;
      a.x += dx * k; a.z += dz * k; b.x -= dx * k; b.z -= dz * k;
    }
    // walls, pushers, scraper
    for (const c of this.coins) {
      if (c.x < -lim) c.x = -lim; else if (c.x > lim) c.x = lim;
      if (c.level === 1) { if (c.z < this.upFace + R) c.z = this.upFace + R; continue; }
      if (c.y < G.PT - LAYER && c.z < this.face + R) c.z = this.face + R;
      if (c.y < G.UY - 0.2 && c.z < G.LIP + R) c.z = G.LIP + R;
    }
    for (const tw of this.towers) {
      if (tw.state === 'tip') continue;
      if (tw.x < -lim) tw.x = -lim; else if (tw.x > lim) tw.x = lim;
      if (tw.y < G.PT && tw.z < this.face + R) tw.z = this.face + R;
      if (tw.z < G.LIP + R) tw.z = G.LIP + R;
    }
  }

  finish(dt) {
    const inv = 1 / dt;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.ldx = c.x - c.px; c.ldz = c.z - c.pz;
      if (c.y <= c.sup + 0.003) {
        c.vx = (c.ldx - c.cx) * inv; c.vz = (c.ldz - c.cz) * inv;
        const sp = Math.hypot(c.vx, c.vz);
        if (sp > 12) { c.vx *= 12 / sp; c.vz *= 12 / sp; }
      }
      if (c.y < -7) {
        this.coins.splice(i, 1);
        this.events.push({ type: 'win', x: c.x, color: c.color, quiet: c.quiet });
      }
    }
    for (let i = this.towers.length - 1; i >= 0; i--) {
      const tw = this.towers[i];
      if (tw.state === 'stand') {
        tw.vx = (tw.x - tw.px) * inv; tw.vz = (tw.z - tw.pz) * inv;
      }
      if (tw.state === 'gone') this.towers.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------- towers
  towerIntegrate(tw, dt) {
    tw.px = tw.x; tw.pz = tw.z;
    if (tw.state === 'drop') {
      tw.vy += GRAV * 0.6 * dt;
      tw.y += tw.vy * dt;
      if (tw.y <= 0) {
        tw.y = 0;
        if (!tw.landed) { tw.landed = true; this.events.push({ type: 'towerLand', x: tw.x, z: tw.z, quiet: tw.quiet }); }
        if (tw.vy < -14) tw.vy = -tw.vy * 0.18; else { tw.vy = 0; tw.state = 'stand'; }
      }
      return;
    }
    if (tw.state === 'stand') {
      const f = Math.exp(-14 * dt);
      tw.vx *= f; tw.vz *= f;
      tw.x += tw.vx * dt; tw.z += tw.vz * dt;
      const over = tw.z - (G.EDGE - 0.7 * R);
      tw.lean = over > 0 ? over * 0.07 + Math.sin(this.t * 13 + tw.id) * 0.012 * Math.min(1, over * 2) : 0;
      if (tw.z > G.EDGE - 0.08) {
        tw.state = 'tip'; tw.ang = Math.max(0.03, tw.lean); tw.w = 0.35;
        this.events.push({ type: 'tip', x: tw.x });
      }
      return;
    }
    if (tw.state === 'tip') {
      tw.w += 8 * Math.sin(tw.ang + 0.25) * dt;
      tw.ang += tw.w * dt;
      if (tw.ang > 0.8) this.burst(tw);
    }
  }

  /** world transform of coin i in a tower (for rendering and bursting) */
  towerCoin(tw, i, out) {
    const [jx, jz, yaw] = tw.jit[i];
    const h = i * T;
    if (tw.state === 'tip' || tw.lean > 0) {
      const a = tw.state === 'tip' ? tw.ang : tw.lean;
      const ca = Math.cos(a), sa = Math.sin(a);
      const dz = tw.z + jz - G.EDGE;
      out.x = tw.x + jx; out.z = G.EDGE + dz * ca + h * sa; out.y = tw.y - dz * sa + h * ca;
      out.rx = a; out.yaw = yaw;
      out.vz = tw.w * (-dz * sa + h * ca); out.vy = tw.w * (-dz * ca - h * sa);
    } else {
      out.x = tw.x + jx; out.z = tw.z + jz; out.y = tw.y + h; out.rx = 0; out.yaw = yaw; out.vz = 0; out.vy = 0;
    }
    return out;
  }

  burst(tw) {
    const o = {};
    for (let i = 0; i < tw.n; i++) {
      this.towerCoin(tw, i, o);
      const s = 0.4 + i / tw.n;
      this.addCoin(o.x, o.y, o.z, {
        vx: (Math.random() - 0.5) * 5 * s, vy: o.vy * 1.1 + Math.random() * 3, vz: o.vz * 1.15 + (Math.random() - 0.3) * 4 * s,
        color: tw.color, rx: o.rx, wx: 6 + Math.random() * 12, wz: (Math.random() - 0.5) * 10, quiet: tw.quiet,
      });
    }
    tw.state = 'gone';
    this.events.push({ type: 'burst', x: tw.x, n: tw.n });
  }

  standingTowers() { return this.towers.filter(t => t.state !== 'gone').length; }

  /** find a spot on the lower field for a falling tower */
  towerSpot() {
    let best = null, bestScore = -1;
    for (let k = 0; k < 24; k++) {
      const x = (Math.random() * 2 - 1) * (G.W - 2.2), z = -1.8 + Math.random() * 4.6;
      let d = 99;
      for (const tw of this.towers) if (tw.state !== 'gone') d = Math.min(d, Math.hypot(tw.x - x, tw.z - z));
      if (d > bestScore) { bestScore = d; best = { x, z }; }
    }
    return best;
  }

  // ---------------------------------------------------------------- save / load
  serialize() {
    const r = v => Math.round(v * 100) / 100;
    return {
      c: this.coins.filter(c => c.y > -0.5 && c.z < G.EDGE).map(c => [r(c.x), r(c.y), r(c.z), c.color]),
      t: this.towers.filter(t => t.state !== 'gone').map(t => [r(t.x), r(Math.min(t.z, G.EDGE - 1.2)), t.n, t.color]),
    };
  }
  load(data) {
    this.coins.length = 0; this.towers.length = 0;
    for (const [x, y, z, color] of data.c || []) this.addCoin(x, y, z, { color, quiet: true });
    for (const [x, z, n, color] of data.t || []) this.addTower(x, z, n, { color });
    for (const c of this.coins) c.quiet = false;
  }
}
