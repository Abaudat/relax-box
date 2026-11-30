// Coin Matsuri — procedural "soft arcade" sound: clinks, cascades, slot jingles, muffled fireworks,
// and a quiet festival loop (shinobue-like flute + taiko). Everything is gentle and capped.

const YO = { D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0, B4: 493.88, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, B5: 987.77, D6: 1174.66 };

// 8 bars × 4 beats; [note | null, beats]
const MELODY = [
  ['A4', 1], ['B4', 1], ['D5', 2],
  ['B4', 1], ['A4', .5], ['G4', .5], ['A4', 2],
  ['E5', 1], ['D5', 1], ['B4', 1], ['D5', 1],
  ['A4', 3], [null, 1],
  ['G4', 1], ['A4', 1], ['B4', 1], ['A4', 1],
  ['G4', 1], ['E4', 1], ['D4', 2],
  ['E4', 1], ['G4', 1], ['A4', 1], ['B4', 1],
  ['A4', 3], [null, 1],
];
const BPM = 84;

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.lastClink = 0; this.clinkBudget = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.8; this.sfx.connect(this.master);
    this.mus = ctx.createGain(); this.mus.gain.value = 0.2; this.mus.connect(this.master);
    // small room reverb
    const len = ctx.sampleRate * 1.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir;
    this.verbIn = ctx.createGain(); this.verbIn.gain.value = 0.3;
    this.verbIn.connect(this.verb); this.verb.connect(this.master);
    // noise buffer
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this.startMusic();
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  get ok() { return this.ctx && !this.muted && this.ctx.state === 'running'; }

  // ---------------------------------------------------------------- helpers
  env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  out(pan = 0, dest = this.sfx, verb = 0.3) {
    const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const g = this.ctx.createGain();
    if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(dest); if (verb) { const s = this.ctx.createGain(); s.gain.value = verb; p.connect(s); s.connect(this.verbIn); } }
    else g.connect(dest);
    return g;
  }
  tone(freq, t, { type = 'sine', a = 0.004, d = 0.2, vol = 0.2, pan = 0, dest, verb = 0.3, detune = 0 } = {}) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
    const g = this.out(pan, dest, verb);
    this.env(g, t, a, vol, d);
    o.connect(g); o.start(t); o.stop(t + a + d + 0.05);
    return o;
  }
  noise(t, { d = 0.2, vol = 0.2, f = 1000, q = 0.7, type = 'lowpass', a = 0.005, pan = 0, dest, verb = 0.2 } = {}) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = this.out(pan, dest, verb);
    this.env(g, t, a, vol, d);
    s.connect(fl); fl.connect(g); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05);
    return fl;
  }

  // ---------------------------------------------------------------- coins
  /** soft metallic clink; rate-limited so streams never get loud */
  clink(v = 0.5, pan = 0, dull = false) {
    if (!this.ok) return;
    const now = this.ctx.currentTime;
    if (now - this.lastClink < 0.028) return;
    this.lastClink = now;
    const vol = Math.min(0.09, 0.025 + v * 0.06);
    const f0 = (dull ? 1500 : 2300) + Math.random() * 900;
    for (const [r, k, d] of [[1, 1, 0.12], [2.41, 0.55, 0.07], [4.3, 0.25, 0.04]])
      this.tone(f0 * r, now, { d: d * (dull ? 0.8 : 1.2), vol: vol * k, pan, verb: 0.18 });
  }

  /** tower collapse: a rolling cascade of clinks over a soft rumble */
  cascade(n = 30, pan = 0) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.noise(t, { d: 1.4, vol: 0.08, f: 380, a: 0.08, pan, verb: 0.4 });
    this.noise(t + 0.05, { d: 1.0, vol: 0.035, f: 3200, q: 1.2, type: 'bandpass', a: 0.1, pan, verb: 0.3 });
    const k = Math.min(36, n);
    for (let i = 0; i < k; i++) {
      const tt = t + 0.05 + Math.pow(i / k, 1.4) * 1.3 + Math.random() * 0.04;
      const f0 = 2000 + Math.random() * 1500;
      this.tone(f0, tt, { d: 0.09, vol: 0.03 + Math.random() * 0.02, pan: pan + (Math.random() - 0.5) * 0.6, verb: 0.25 });
      this.tone(f0 * 2.41, tt, { d: 0.05, vol: 0.012, pan, verb: 0.2 });
    }
  }

  creak(pan = 0) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) this.tone(2600 + i * 180, t + i * 0.06, { d: 0.05, vol: 0.02, pan, verb: 0.2 });
  }

  thunk(pan = 0) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const o = this.tone(130, t, { d: 0.35, vol: 0.18, pan, verb: 0.3 });
    o.frequency.exponentialRampToValueAtTime(55, t + 0.3);
    this.noise(t, { d: 0.18, vol: 0.06, f: 600, pan });
    for (let i = 0; i < 8; i++) this.tone(2200 + Math.random() * 1200, t + 0.03 + Math.random() * 0.25, { d: 0.07, vol: 0.025, pan: pan + (Math.random() - .5) * .5 });
  }

  drop(pan = 0) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.tone(1800 + Math.random() * 200, t, { type: 'triangle', d: 0.04, vol: 0.03, pan, verb: 0.1 });
  }

  // ---------------------------------------------------------------- music
  startMusic() {
    if (this.musicOn) return;
    this.musicOn = true;
    const beat = 60 / BPM;
    this.mStart = this.ctx.currentTime + 0.3;
    this.mBeatLen = beat;
    this.loopBeats = MELODY.reduce((s, m) => s + m[1], 0);
    this.nextLoop = this.mStart;
    this.sched = setInterval(() => this.schedule(), 200);
    this.schedule();
  }
  schedule() {
    const ctx = this.ctx; if (!ctx) return;
    const ahead = ctx.currentTime + 0.6;
    while (this.nextLoop < ahead) {
      this.queueLoop(this.nextLoop);
      this.nextLoop += this.loopBeats * this.mBeatLen;
    }
  }
  queueLoop(t0) {
    const b = this.mBeatLen;
    let t = t0;
    for (const [n, beats] of MELODY) {
      if (n) this.flute(YO[n], t, beats * b);
      t += beats * b;
    }
    for (let i = 0; i < this.loopBeats; i++) {
      const tt = t0 + i * b, inBar = i % 4;
      if (inBar === 0) this.taiko(tt, 1);
      if (inBar === 2) this.taiko(tt, 0.6);
      if (inBar === 3) this.ka(tt + b * 0.5);
      if (i % 8 === 0) this.kane(tt);
    }
    // soft drone
    for (const f of [YO.D4 / 2, YO.A4 / 2]) {
      this.tone(f, t0, { a: 1.2, d: this.loopBeats * b - 1.2, vol: 0.05, dest: this.mus, verb: 0.2 });
    }
  }
  flute(f, t, dur) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.2;
    const lg = ctx.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.5, dur * 0.6));
    lfo.connect(lg); lg.connect(o.frequency);
    const g = this.out(0, this.mus, 0.5);
    const d = Math.max(0.15, dur - 0.04);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.06);
    g.gain.setValueAtTime(0.14, t + d * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.12);
    const g2 = ctx.createGain(); g2.gain.value = 0.08;
    o.connect(g); o2.connect(g2); g2.connect(g);
    for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + d + 0.2); }
    this.noise(t, { d: Math.min(0.12, d), vol: 0.012, f: 2400, type: 'bandpass', q: 1.5, dest: this.mus, verb: 0.3 });
  }
  taiko(t, k) {
    const o = this.tone(95, t, { d: 0.45, vol: 0.35 * k, dest: this.mus, verb: 0.35 });
    o.frequency.exponentialRampToValueAtTime(52, t + 0.35);
    this.noise(t, { d: 0.08, vol: 0.08 * k, f: 500, dest: this.mus, verb: 0.3 });
  }
  ka(t) { this.noise(t, { d: 0.03, vol: 0.06, f: 2500, type: 'bandpass', q: 3, dest: this.mus, verb: 0.2 }); }
  kane(t) {
    this.tone(YO.D6 * 1.0, t, { d: 0.6, vol: 0.04, dest: this.mus, verb: 0.5 });
    this.tone(YO.D6 * 2.76, t, { d: 0.25, vol: 0.012, dest: this.mus, verb: 0.5 });
  }
}
