// Coin Matsuri — full rigid-body physics (Rapier). Same interface as sim.js.
// Coins are rounded-cylinder rigid bodies. Pushers are kinematic boxes. A tower is one rigid cylinder
// (a stack of n coins) that really tips under gravity; once it leans past BREAK_TILT it breaks into
// n individual coin bodies carrying its motion.
import RAPIER from '@dimforge/rapier3d-compat';
import { G, R, T } from './sim.js';

const GRAV = -90, MAX_STEPS = 5;
let STEP = 1 / 120;
const BREAK_TILT = Math.cos(20 * Math.PI / 180), TIP_TILT = Math.cos(5 * Math.PI / 180);
const VMAX = 40;

/** step: physics rate (phones with few cores get 1/90) */
export async function createRapierSim({ step = 1 / 120 } = {}) { STEP = step; await RAPIER.init(); return new RapierSim(); }

class RapierSim {
  constructor() {
    this.full = true;
    const w = this.world = new RAPIER.World({ x: 0, y: GRAV, z: 0 });
    w.timestep = STEP;
    w.integrationParameters.numSolverIterations = 4;
    this.coins = []; this.towers = []; this.events = [];
    this.t = 0; this.acc = 0;
    this.face = G.P_MIN; this.upFace = G.UP_MIN;

    const fixed = (hx, hy, hz, x, y, z, fr = 0.5) => {
      const b = w.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
      w.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(fr), b);
      return b;
    };
    const W = G.W;
    // lower floor (extends under the upper stage where the pusher slides) — ends at the front edge
    fixed(W + 1, 2, 20, 0, -2, G.EDGE - 20);
    // side walls, tall enough for both tiers
    for (const sx of [-1, 1]) fixed(0.5, 12, 22, sx * (W + 0.5), 10, G.EDGE - 22 + 0.6, 0.2);
    // upper stage: its front face is the scraper for coins riding on the pusher
    const stBot = G.PT + 0.14;
    fixed(W + 1, (G.UY - stBot) / 2, 12, 0, (G.UY + stBot) / 2, G.LIP - 12);
    // back wall behind the upper pusher
    fixed(W + 1, 8, 0.5, 0, G.UY + 6, -24);

    const kin = (hx, hy, hz) => {
      const b = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
      w.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(0.5), b);
      return b;
    };
    this.pusherLen = 7; this.upLen = 5;
    this.pusher = kin(W - 0.02, G.PT / 2, this.pusherLen);
    this.pusher.collider(0).setFriction(0.2);
    this.upPusher = kin(W - 0.02, G.UP_H / 2, this.upLen);
    this.placePushers(true);
  }

  pusherAt(t) { return G.P_MIN + (G.P_MAX - G.P_MIN) * (0.5 - 0.5 * Math.cos(2 * Math.PI * t / G.P_PERIOD)); }
  // the upper pusher reaches further so real-friction heaps keep flowing over the lip
  upAt(t) { return G.UP_MIN + (-10.9 - G.UP_MIN) * (0.5 - 0.5 * Math.cos(2 * Math.PI * t / 5.2)); }
  placePushers(teleport) {
    this.face = this.pusherAt(this.t); this.upFace = this.upAt(this.t);
    const p = { x: 0, y: G.PT / 2, z: this.face - this.pusherLen }, u = { x: 0, y: G.UY + G.UP_H / 2, z: this.upFace - this.upLen };
    if (teleport) { this.pusher.setTranslation(p, true); this.upPusher.setTranslation(u, true); }
    else { this.pusher.setNextKinematicTranslation(p); this.upPusher.setNextKinematicTranslation(u); }
  }

  // ---------------------------------------------------------------- coins
  addCoin(x, y, z, o = {}) {
    const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y + T / 2, z)
      .setLinvel(o.vx || 0, o.vy || 0, o.vz || 0).setAngvel({ x: o.wx || 0, y: 0, z: o.wz || 0 })
      .setLinearDamping(0.05).setAngularDamping(0.4).setCanSleep(true);
    if (o.q) desc.setRotation(o.q);
    else if (o.rx) { const h = o.rx / 2; desc.setRotation({ x: Math.sin(h), y: 0, z: 0, w: Math.cos(h) }); }
    const body = this.world.createRigidBody(desc);
    this.world.createCollider(RAPIER.ColliderDesc.roundCylinder(T / 2 - 0.04, R - 0.04, 0.04)
      .setFriction(0.28).setRestitution(0.08).setDensity(1), body);
    const c = { body, color: o.color ?? 0, x, y, z, q: { x: 0, y: 0, z: 0, w: 1 }, pvy: 0, quiet: !!o.quiet };
    this.sync(c);
    this.coins.push(c);
    return c;
  }
  sync(c) {
    const p = c.body.translation(), q = c.body.rotation();
    c.x = p.x; c.y = p.y - T / 2; c.z = p.z; c.q = q;
  }
  removeCoin(i) { const c = this.coins[i]; this.world.removeRigidBody(c.body); this.coins.splice(i, 1); }

  // ---------------------------------------------------------------- towers
  addTower(x, z, n, o = {}) {
    const h = n * T, y0 = (o.y ?? 0) + h / 2;
    this.clearFootprint(x, z);
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y0, z)
      .setAngularDamping(0.3).setCanSleep(true).setCcdEnabled(true));
    this.world.createCollider(RAPIER.ColliderDesc.roundCylinder(h / 2 - 0.04, R - 0.04, 0.04)
      .setFriction(0.55).setRestitution(0.02).setDensity(1), body);
    const tw = { body, n, h, color: o.color ?? 1, state: (o.y ?? 0) > 0 ? 'drop' : 'stand', x, z, tipped: false, age: 0, pvy: 0, yaw: Math.random() * 6.28 };
    this.towers.push(tw);
    return tw;
  }
  /** push loose coins out of the spot a tower is about to land on */
  clearFootprint(x, z) {
    for (const c of this.coins) {
      const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz);
      if (d < 2.2 * R && c.y < 3) {
        const k = d > 1e-3 ? 1 / d : 0, nx = d > 1e-3 ? dx * k : 1, nz = d > 1e-3 ? dz * k : 0;
        const p = c.body.translation();
        c.body.setTranslation({ x: x + nx * 2.3 * R, y: p.y + 0.8, z: z + nz * 2.3 * R }, true);
        c.body.setLinvel({ x: nx * 2, y: 1, z: nz * 2 }, true);
      }
    }
  }
  /** while a tower lands: slide coins out from under it (no lift, keeps them calm) */
  nudgeOut(x, z) {
    for (const c of this.coins) {
      const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz);
      if (d >= 2 * R || c.y > 3) continue;
      const k = d > 1e-3 ? (2.05 * R) / d : 0, p = c.body.translation();
      c.body.setTranslation({ x: d > 1e-3 ? x + dx * k : x + 2.05 * R, y: p.y, z: d > 1e-3 ? z + dz * k : z }, true);
    }
  }
  towerUp(tw) { // y component of the tower's axis
    const q = tw.body.rotation();
    return 1 - 2 * (q.x * q.x + q.z * q.z);
  }
  towerCoin(tw, i, out) {
    const p = tw.body.translation(), q = tw.body.rotation();
    const ly = -tw.h / 2 + i * T + T / 2;
    // rotate (0, ly, 0) by q
    const x = 2 * (q.x * q.y - q.w * q.z) * ly, y = (1 - 2 * (q.x * q.x + q.z * q.z)) * ly, z = 2 * (q.y * q.z + q.w * q.x) * ly;
    out.x = p.x + x; out.y = p.y + y - T / 2; out.z = p.z + z; out.q = q;
    return out;
  }
  breakTower(tw) {
    const lv = tw.body.linvel(), av = tw.body.angvel(), p = tw.body.translation(), o = {};
    const bodyPos = { x: p.x, y: p.y, z: p.z };
    const items = [];
    for (let i = 0; i < tw.n; i++) { this.towerCoin(tw, i, o); items.push({ x: o.x, y: o.y, z: o.z, q: { ...o.q } }); }
    this.world.removeRigidBody(tw.body);
    tw.state = 'gone';
    items.forEach((it, i) => {
      const rx = it.x - bodyPos.x, ry = it.y + T / 2 - bodyPos.y, rz = it.z - bodyPos.z;
      const s = 0.4 + i / tw.n;
      this.addCoin(it.x, it.y, it.z, {
        q: it.q, color: tw.color, quiet: true,
        vx: lv.x + (av.y * rz - av.z * ry) + (Math.random() - 0.5) * 2 * s,
        vy: lv.y + (av.z * rx - av.x * rz),
        vz: lv.z + (av.x * ry - av.y * rx) + Math.random() * 1.5 * s,
        wx: (Math.random() - 0.5) * 8, wz: (Math.random() - 0.5) * 8,
      });
    });
    this.events.push({ type: 'burst', x: bodyPos.x, n: tw.n });
  }
  standingTowers() { return this.towers.filter(t => t.state !== 'gone').length; }
  towerSpot() {
    let best = null, bestScore = -1;
    for (let k = 0; k < 24; k++) {
      const x = (Math.random() * 2 - 1) * (G.W - 2.2), z = -1.8 + Math.random() * 4.6;
      let d = 99;
      for (const tw of this.towers) if (tw.state !== 'gone') { const p = tw.body.translation(); d = Math.min(d, Math.hypot(p.x - x, p.z - z)); }
      if (d > bestScore) { bestScore = d; best = { x, z }; }
    }
    return best;
  }

  // ---------------------------------------------------------------- step
  step(dt) {
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n < MAX_STEPS) {
      this.t += STEP;
      this.placePushers(false);
      this.world.step();
      this.acc -= STEP; n++;
      this.post();
    }
    if (n === MAX_STEPS) this.acc = 0;
  }

  post() {
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i], b = c.body;
      if (b.isSleeping()) continue;
      const v = b.linvel();
      const sp = Math.hypot(v.x, v.y, v.z);
      if (sp > VMAX) { const k = VMAX / sp; b.setLinvel({ x: v.x * k, y: v.y * k, z: v.z * k }, true); }
      if (c.pvy < -8 && v.y > -1 && !c.quiet) this.events.push({ type: 'land', v: -c.pvy, x: c.x, z: c.z });
      if (c.pvy < -8 && v.y > -1) c.quiet = false;
      c.pvy = v.y;
      this.sync(c);
      // coins that bounced onto the upper pusher's top slide back off it
      if (c.y > G.UY + G.UP_H - 0.3 && c.z < this.upFace + 0.4) b.setLinvel({ x: v.x, y: v.y, z: Math.max(v.z, 4) }, true);
      if (c.y < -7 || c.z > G.EDGE + 12) {
        this.events.push({ type: 'win', x: c.x, color: c.color });
        this.removeCoin(i);
      }
    }
    for (const tw of this.towers) {
      if (tw.state === 'gone') continue;
      tw.age += STEP;
      const p = tw.body.translation(), v = tw.body.linvel();
      tw.x = p.x; tw.z = p.z;
      const up = this.towerUp(tw);
      if (tw.state === 'drop') {
        if (p.y - tw.h / 2 < 2.5) this.nudgeOut(p.x, p.z);
        if ((tw.pvy < -5 && v.y > -1) || tw.age > 2) { this.events.push({ type: 'towerLand', x: p.x, z: p.z }); tw.state = 'stand'; }
        tw.pvy = v.y;
        if (up < BREAK_TILT) this.breakTower(tw);
        continue;
      }
      if (!tw.tipped && up < TIP_TILT) { tw.tipped = true; this.events.push({ type: 'tip', x: p.x }); }
      if (up < BREAK_TILT || p.y < tw.h / 2 - 1) this.breakTower(tw);
    }
    this.towers = this.towers.filter(t => t.state !== 'gone');
  }

  // ---------------------------------------------------------------- save / load
  serialize() {
    const r = v => Math.round(v * 100) / 100;
    return {
      c: this.coins.filter(c => c.y > -0.5 && c.z < G.EDGE).map(c => [r(c.x), r(c.y), r(c.z), c.color]),
      t: this.towers.filter(t => t.state !== 'gone').map(t => { const p = t.body.translation(); return [r(p.x), r(Math.min(p.z, G.EDGE - 1.2)), t.n, t.color]; }),
    };
  }
  load(data) {
    for (const [x, y, z, color] of data.c || []) this.addCoin(x, y + 0.02, z, { color, quiet: true });
    for (const [x, z, n, color] of data.t || []) this.addTower(x, z, n, { color });
  }
}
