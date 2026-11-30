// Coin Matsuri — 3-reel slot on the cabinet screen. Outcome is decided first, reels are then steered to it.
import { canvas, tex, drawSymbol, SYMBOLS, PAL } from './art.js';
import { tr } from './i18n.js';

const STRIP = ['goldfish', 'fan', 'daruma', 'lantern', 'goldfish', 'fan', 'firework', 'daruma', 'fan', 'lantern'];
const L = STRIP.length;
const W = 512, H = 300, RW = 138, RH = 196, RY = 40, SYM = 92, PITCH = 98;
const RX = [W / 2 - RW * 1.5 - 12, W / 2 - RW / 2, W / 2 + RW / 2 + 12];
export const MAX_QUEUE = 9;

function decide() {
  const r = Math.random();
  if (r < 1 / 40) return { kind: 'jackpot', syms: ['firework', 'firework', 'firework'] };
  if (r < 1 / 40 + 1 / 12) return { kind: 'tower', syms: ['lantern', 'lantern', 'lantern'] };
  if (r < 0.215) { const s = ['goldfish', 'fan', 'daruma'][(Math.random() * 3) | 0]; return { kind: 'big', syms: [s, s, s] }; }
  if (r < 0.43) {
    const a = SYMBOLS[(Math.random() * 5) | 0]; let b; do { b = SYMBOLS[(Math.random() * 5) | 0]; } while (b === a);
    const syms = Math.random() < 0.6 ? [a, a, b] : Math.random() < 0.5 ? [a, b, a] : [b, a, a];
    return { kind: 'small', syms };
  }
  // all different, often teasing a near-miss
  const pool = [...SYMBOLS].sort(() => Math.random() - 0.5);
  return { kind: 'none', syms: pool.slice(0, 3) };
}

export class Slot {
  constructor(sound, onResult) {
    this.sound = sound; this.onResult = onResult;
    this.cv = canvas(W, H); this.g = this.cv.getContext('2d');
    this.texture = tex(this.cv, { aniso: 8 });
    this.reels = [0, 1, 2].map(i => ({ pos: Math.random() * L, state: 'stop', from: 0, to: 0, t: 0, dur: 0, lastTick: 0 }));
    this.queue = 0; this.busy = false; this.paused = false;
    this.msg = ''; this.msgT = 0; this.flash = 0; this.reachT = 0;
    this.time = 0; this.wait = 0;
    this.draw();
  }

  add(n = 1) { this.queue = Math.min(MAX_QUEUE, this.queue + n); }

  start() {
    this.busy = true; this.queue--;
    this.outcome = decide();
    this.spinT = 0;
    this.reach = this.outcome.syms[0] === this.outcome.syms[1];
    this.stopAt = [0.9, 1.35, this.reach ? 3.4 : 1.8];
    this.stopped = 0;
    for (const r of this.reels) { r.state = 'spin'; r.speed = 15 + Math.random() * 2; }
    this.msg = ''; this.reachT = 0;
  }

  stopReel(i) {
    const r = this.reels[i], target = this.outcome.syms[i];
    let to = Math.ceil(r.pos) + 2;
    while (STRIP[((to % L) + L) % L] !== target) to++;
    r.state = 'ease'; r.from = r.pos; r.to = to; r.t = 0; r.dur = 0.5 + (to - r.pos) * 0.02;
  }

  update(dt) {
    this.time += dt;
    if (this.msgT > 0) this.msgT -= dt;
    this.flash = Math.max(0, this.flash - dt * 1.5);
    if (!this.busy) {
      this.wait -= dt;
      if (this.queue > 0 && !this.paused && this.wait <= 0) this.start();
    } else {
      this.spinT += dt;
      for (let i = 0; i < 3; i++) {
        const r = this.reels[i];
        if (r.state === 'spin') {
          let sp = r.speed;
          if (i === 2 && this.reach && this.stopped >= 2) sp = 7 + 5 * Math.max(0, 1 - this.reachT / 1.5);
          r.pos += sp * dt;
          if (this.spinT >= this.stopAt[i] && this.stopped === i) this.stopReel(i);
        } else if (r.state === 'ease') {
          r.t += dt;
          const k = Math.min(1, r.t / r.dur), e = 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.06;
          r.pos = r.from + (r.to - r.from) * e;
          if (k >= 1) {
            r.pos = r.to; r.state = 'stop'; this.stopped++; this.sound.reelStop(i);
            if (i === 1 && this.reach) { this.sound.reach(); this.msg = tr('reach'); this.msgT = 2.4; }
          }
        }
        if (r.state !== 'stop' && Math.floor(r.pos) !== r.lastTick) { r.lastTick = Math.floor(r.pos); if (i === 0) this.sound.tick(); }
      }
      if (this.reach && this.stopped >= 2) this.reachT += dt;
      if (this.stopped === 3) {
        this.busy = false; this.wait = 0.5;
        const o = this.outcome;
        if (o.kind !== 'none') this.flash = 1;
        this.msg = o.kind === 'small' ? '+5' : o.kind === 'big' ? '+20' : o.kind === 'tower' ? tr('tower') : o.kind === 'jackpot' ? tr('chance') : '';
        this.msgT = this.msg ? 2.2 : 0;
        this.onResult(o.kind);
      }
    }
    this.draw();
  }

  draw() {
    const g = this.g;
    g.clearRect(0, 0, W, H);
    // bezel
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#433468'); bg.addColorStop(1, '#2f2550');
    g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, H, 34); g.fill();
    // reels
    for (let i = 0; i < 3; i++) {
      const x = RX[i], r = this.reels[i];
      g.save();
      g.beginPath(); g.roundRect(x, RY, RW, RH, 18); g.fillStyle = '#fff7ea'; g.fill(); g.clip();
      const base = Math.floor(r.pos), frac = r.pos - base;
      const blur = r.state === 'spin';
      for (let k = -2; k <= 2; k++) {
        const idx = (((base - k) % L) + L) % L;
        const y = RY + RH / 2 + (k + frac) * PITCH;
        g.globalAlpha = blur ? 0.55 : 1;
        drawSymbol(g, STRIP[idx], x + RW / 2, y, SYM);
        if (blur) { g.globalAlpha = 0.25; drawSymbol(g, STRIP[idx], x + RW / 2, y - 14, SYM); }
      }
      g.globalAlpha = 1;
      // shading top/bottom
      const sh = g.createLinearGradient(0, RY, 0, RY + RH);
      sh.addColorStop(0, 'rgba(60,40,80,.45)'); sh.addColorStop(0.28, 'rgba(60,40,80,0)'); sh.addColorStop(0.72, 'rgba(60,40,80,0)'); sh.addColorStop(1, 'rgba(60,40,80,.45)');
      g.fillStyle = sh; g.fillRect(x, RY, RW, RH);
      // reach glow on the last reel
      if (i === 2 && this.reach && this.busy && this.stopped >= 2) {
        g.fillStyle = `rgba(246,215,124,${0.18 + 0.14 * Math.sin(this.time * 10)})`; g.fillRect(x, RY, RW, RH);
      }
      g.restore();
      g.lineWidth = 6; g.strokeStyle = this.flash > 0 ? `rgba(246,215,124,${0.5 + this.flash * 0.5})` : PAL.coral;
      g.beginPath(); g.roundRect(x, RY, RW, RH, 18); g.stroke();
    }
    // payline
    g.strokeStyle = 'rgba(240,143,126,.8)'; g.lineWidth = 3; g.setLineDash([10, 8]);
    g.beginPath(); g.moveTo(14, RY + RH / 2); g.lineTo(W - 14, RY + RH / 2); g.stroke(); g.setLineDash([]);
    // message ribbon
    if (this.msgT > 0 && this.msg) {
      const a = Math.min(1, this.msgT * 2);
      g.globalAlpha = a;
      g.fillStyle = 'rgba(246,215,124,.95)';
      g.beginPath(); g.roundRect(W / 2 - 200, RY + RH / 2 - 34, 400, 68, 34); g.fill();
      g.font = '800 40px Nunito, "Hiragino Maru Gothic ProN", "PingFang SC", "Microsoft YaHei", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAL.plum;
      let fs = 40; while (g.measureText(this.msg).width > 370 && fs > 20) { fs -= 2; g.font = g.font.replace(/\d+px/, fs + 'px'); }
      g.fillText(this.msg, W / 2, RY + RH / 2 + 2);
      g.globalAlpha = 1;
    }
    // queue lamps
    for (let i = 0; i < MAX_QUEUE; i++) {
      const x = W / 2 + (i - (MAX_QUEUE - 1) / 2) * 34, y = H - 30, on = i < this.queue;
      g.beginPath(); g.arc(x, y, 10, 0, 7);
      g.fillStyle = on ? PAL.butter : 'rgba(255,255,255,.14)'; g.fill();
      if (on) { g.beginPath(); g.arc(x - 3, y - 3, 3.5, 0, 7); g.fillStyle = '#fffbe9'; g.fill(); }
    }
    this.texture.needsUpdate = true;
  }
}
