// Relax Box — procedural hub audio: rain on glass, warm room tone, wooden "tok", cat purr.
// Everything is soft; nothing sudden. No downloads.

export class Sound {
  constructor(muted) { this.ctx = null; this.muted = !!muted; this.tickT = 0; }

  start() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.out = ctx.createGain(); this.out.gain.value = this.muted ? 0 : 1; this.out.connect(ctx.destination);
    this.bus = ctx.createGain(); this.bus.gain.value = 0.0001; this.bus.connect(this.out);
    this.bus.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2.5); // ambience eases in

    // 2 s of white noise, and a brown (integrated) version for the room tone
    const n = ctx.sampleRate * 2;
    this.white = ctx.createBuffer(1, n, ctx.sampleRate);
    const brown = ctx.createBuffer(1, n, ctx.sampleRate);
    const w = this.white.getChannelData(0), b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { w[i] = Math.random() * 2 - 1; last = (last + 0.02 * w[i]) / 1.02; b[i] = last * 3.5; }

    const loop = (buf, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(); return s; };
    const filt = (type, f, q = 0.7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };

    // rain: a soft hiss band plus a darker "patter body", slowly breathing
    const hiss = loop(this.white), hp = filt('highpass', 650), lp = filt('lowpass', 3200), hg = ctx.createGain();
    hg.gain.value = 0.028; hiss.connect(hp); hp.connect(lp); lp.connect(hg); hg.connect(this.bus);
    const body = loop(this.white, 0.77), bp = filt('bandpass', 900, 0.5), bg = ctx.createGain();
    bg.gain.value = 0.03; body.connect(bp); bp.connect(bg); bg.connect(this.bus);
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.06; lg.gain.value = 0.009; lfo.connect(lg); lg.connect(hg.gain); lg.connect(bg.gain); lfo.start();

    // warm low room tone
    const room = loop(brown), rl = filt('lowpass', 160), rg = ctx.createGain();
    rg.gain.value = 0.05; room.connect(rl); rl.connect(rg); rg.connect(this.bus);

    this.scheduleTicks();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ctx.suspend(); else if (!this.muted) this.resume(); });
  }

  resume() { if (this.ctx && this.ctx.state !== 'running' && !this.muted) this.ctx.resume(); if (this.ctx) this.bus.gain.setTargetAtTime(1, this.ctx.currentTime, 0.4); }

  setMuted(m) {
    this.muted = m;
    if (!this.ctx) return;
    this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.12);
    if (!m) this.resume();
  }

  fadeOut(sec) { if (this.ctx) this.bus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, sec / 3); }

  // sparse droplet ticks on the glass
  scheduleTicks() {
    const ctx = this.ctx;
    const go = () => {
      setTimeout(go, 90 + Math.random() * 520);
      if (ctx.state !== 'running' || this.muted) return;
      const t = ctx.currentTime + 0.01;
      const src = ctx.createBufferSource(); src.buffer = this.white;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 3600; f.Q.value = 6 + Math.random() * 8;
      const g = ctx.createGain(); const peak = 0.02 + Math.random() * 0.05;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.03);
      let node = g;
      if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.2 - 0.6; g.connect(p); node = p; }
      src.connect(f); f.connect(g); node.connect(this.bus);
      src.start(t, Math.random() * 1.5, 0.08);
    };
    go();
  }

  // soft wooden "tok"
  tok(vol = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.005, v = 0.16 * vol;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(this.out);
    const partial = (f0, f1, peak, dur, type) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.02);
    };
    partial(540, 400, v, 0.13, 'sine');
    partial(1240, 1100, v * 0.28, 0.05, 'triangle');
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 1.5;
    const ng = ctx.createGain(); ng.gain.setValueAtTime(v * 0.5, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    n.connect(bp); bp.connect(ng); ng.connect(lp); n.start(t, 0, 0.03);
  }

  // purr: low noise, amplitude-modulated at ~25 Hz, with a slow breathe in/out
  purr(dur = 2.5) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.02;
    const src = ctx.createBufferSource(); src.buffer = this.white; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 1.2;
    const am = ctx.createGain(); am.gain.value = 0.5;
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.setValueAtTime(23, t); lfo.frequency.linearRampToValueAtTime(27, t + dur * 0.4); lfo.frequency.linearRampToValueAtTime(24, t + dur);
    depth.gain.value = 0.5; lfo.connect(depth); depth.connect(am.gain);
    const thump = ctx.createOscillator(); thump.frequency.value = 52; const tg = ctx.createGain(); tg.gain.value = 0.25;
    const env = ctx.createGain(), e = env.gain, pk = 0.55;
    e.setValueAtTime(0.0001, t);
    e.linearRampToValueAtTime(pk, t + 0.3);
    e.linearRampToValueAtTime(pk * 0.55, t + dur * 0.42);
    e.linearRampToValueAtTime(pk * 0.95, t + dur * 0.58);
    e.linearRampToValueAtTime(pk * 0.5, t + dur * 0.86);
    e.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(lp); lp.connect(am); thump.connect(tg); tg.connect(am); am.connect(env); env.connect(this.out);
    src.start(t); lfo.start(t); thump.start(t);
    for (const n of [src, lfo, thump]) n.stop(t + dur + 0.05);
  }
}
