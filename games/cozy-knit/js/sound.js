// Cozy Knit — procedural sounds on top of the room ambience (rain + room tone + purr from the hub).
import { Sound } from '../../../hub/sound.js';

const PENTA = [0, 2, 4, 7, 9];
const hz = semi => 440 * 2 ** ((semi - 9) / 12); // semitones from C4

export class KnitSound extends Sound {
  start() {
    const first = !this.ctx;
    super.start();
    if (!this.ctx || !first) return;
    // rain a little quieter than in the room
    this.bus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.bus.gain.setTargetAtTime(0.65, this.ctx.currentTime, 0.8);
    this.fx = this.ctx.createGain(); this.fx.gain.value = 0.9; this.fx.connect(this.out);
    // soft echo for bells
    const d = this.ctx.createDelay(1); d.delayTime.value = 0.23;
    const fb = this.ctx.createGain(); fb.gain.value = 0.28;
    const wet = this.ctx.createGain(); wet.gain.value = 0.35;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(this.out);
    this.echo = d;
    if (this.musicOn) this.music(true);
  }
  resume() { super.resume(); if (this.ctx && this.bus) this.bus.gain.setTargetAtTime(0.65, this.ctx.currentTime, 0.4); }

  _noise(t, dur, type, f, q, peak, attack = 0.004, dest = this.fx) {
    const ctx = this.ctx, n = ctx.createBufferSource(); n.buffer = this.white;
    const bp = ctx.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(dest); n.start(t, Math.random() * 1.5, dur + 0.05);
    return bp;
  }
  _tone(t, f, dur, peak, type = 'sine', dest = this.fx) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  // two wooden needles touching: alternating soft tones, slightly varied
  click() {
    if (!this.fx) return;
    const t = this.ctx.currentTime + 0.005; this._alt = !this._alt;
    const f = (this._alt ? 1850 : 1560) * (0.96 + Math.random() * 0.08);
    this._tone(t, f, 0.05, 0.05, 'triangle');
    this._tone(t, f * 0.5, 0.07, 0.035, 'sine');
    this._noise(t, 0.02, 'bandpass', 3200, 2, 0.03, 0.002);
  }
  // wool drawn through a loop
  swish(k = 1) {
    if (!this.fx) return;
    const t = this.ctx.currentTime + 0.005;
    const bp = this._noise(t, 0.16 + 0.05 * Math.random(), 'bandpass', 900, 0.8, 0.045 * k, 0.05);
    bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(1500, t + 0.15);
  }
  // the work turned over
  rustle() {
    if (!this.fx) return;
    const t = this.ctx.currentTime + 0.01;
    for (let i = 0; i < 4; i++) this._noise(t + i * 0.06 + Math.random() * 0.03, 0.12, 'bandpass', 1200 + Math.random() * 1400, 0.9, 0.035, 0.03);
  }
  // cast on: a soft rising ripple of loops
  ripple(n = 8) {
    if (!this.fx) return;
    const t = this.ctx.currentTime + 0.02;
    for (let i = 0; i < n; i++) {
      this._noise(t + i * 0.07, 0.08, 'bandpass', 1100 + i * 90, 1.5, 0.03, 0.01);
      this._tone(t + i * 0.07, 1400 + i * 60, 0.04, 0.02, 'triangle');
    }
  }
  bell(semi, vol = 0.07, dur = 1.6) {
    if (!this.fx) return;
    const t = this.ctx.currentTime + 0.01, f = hz(semi);
    const g = this.ctx.createGain(); g.gain.value = 1; g.connect(this.fx); g.connect(this.echo);
    this._tone(t, f, dur, vol, 'sine', g);
    this._tone(t, f * 2.01, dur * 0.5, vol * 0.25, 'sine', g);
    this._tone(t, f * 3.98, dur * 0.2, vol * 0.08, 'sine', g);
  }
  // bind-off: each closed loop a gently rising note
  bindNote(i) { const s = PENTA[i % 5] + 12 * Math.floor(i / 5); this.bell(12 + s, 0.045, 1.1); this.click(); }
  snip() {
    if (!this.fx) return;
    const t = this.ctx.currentTime + 0.01;
    for (const dt of [0, 0.09]) { this._noise(t + dt, 0.05, 'highpass', 4200, 1, 0.07, 0.002); this._tone(t + dt, 2600, 0.03, 0.02, 'triangle'); }
  }
  ceremony() { [0, 4, 7, 12, 16].forEach((s, i) => setTimeout(() => this.bell(12 + s, 0.05, 2.2), i * 170)); }
  pennantDone() { [7, 12].forEach((s, i) => setTimeout(() => this.bell(12 + s, 0.04, 1.2), i * 140)); }

  // optional music box: a slow pentatonic wander
  music(on) {
    this.musicOn = on;
    clearTimeout(this._mt);
    if (!on || !this.fx) return;
    let deg = 0, step = 0;
    const tick = () => {
      this._mt = setTimeout(tick, 520 + (step % 8 === 7 ? 520 : 0));
      if (this.ctx.state !== 'running' || this.muted) return;
      step++;
      if (step % 8 === 0 && Math.random() < 0.5) return; // breathe
      deg = Math.max(-2, Math.min(9, deg + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]));
      const semi = 12 + PENTA[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5);
      this.bell(semi, 0.028, 1.8);
      if (step % 4 === 1) this.bell(semi - 12 - (Math.random() < 0.5 ? 5 : 0), 0.014, 2.4);
    };
    tick();
  }
}
