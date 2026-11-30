// Coin Matsuri — palette and canvas-drawn art (slot symbols, coin faces, panel patterns, marquee, jackpot dish).
import * as THREE from 'three';

export const PAL = {
  coral: '#f08f7e', coralDeep: '#d9705f', mint: '#8fd4bd', mintDeep: '#5fb79c', sky: '#8cc3e8', skyDeep: '#5f9fd0',
  butter: '#f6d77c', butterDeep: '#e5b84f', lilac: '#b9a3e0', lilacDeep: '#9580c7', cream: '#f5e9d7', night: '#2b1d16',
  indigo: '#3a2f58', plum: '#5b3d66', gold: '#f2c86b', rose: '#f4b6c2', red: '#e76f61',
};

// coin colour tiers (instance colours): 0 = gold medal, 1.. = festival tower colours
export const COIN_COLORS = ['#f6cf72', '#f3a493', '#9edcc6', '#a3cdef', '#c8b6ec', '#f7b9c8'];

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(cv, { srgb = true, repeat = false, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }

// ------------------------------------------------------------------ slot symbols
export const SYMBOLS = ['goldfish', 'fan', 'daruma', 'lantern', 'firework'];

export function drawSymbol(g, id, cx, cy, s) {
  g.save(); g.translate(cx, cy); g.scale(s / 100, s / 100);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const outline = (w = 5) => { g.lineWidth = w; g.strokeStyle = 'rgba(43,29,22,.55)'; g.stroke(); };
  if (id === 'goldfish') {
    g.rotate(-0.15);
    // tail
    g.beginPath(); g.moveTo(14, 0); g.bezierCurveTo(40, -38, 52, -30, 46, -6); g.bezierCurveTo(44, 0, 44, 2, 46, 8);
    g.bezierCurveTo(52, 32, 40, 38, 14, 0); g.fillStyle = '#ffb08f'; g.fill(); outline(4);
    // body
    g.beginPath(); g.ellipse(-8, 0, 30, 22, 0, 0, Math.PI * 2); g.fillStyle = PAL.red; g.fill(); outline();
    g.beginPath(); g.ellipse(-10, 6, 18, 9, 0, 0, Math.PI * 2); g.fillStyle = '#ffd2c2'; g.fill();
    // fin
    g.beginPath(); g.moveTo(-6, -20); g.quadraticCurveTo(4, -38, 14, -18); g.fillStyle = '#ffb08f'; g.fill();
    // eye
    g.beginPath(); g.arc(-26, -5, 5, 0, 7); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.arc(-27, -5, 2.6, 0, 7); g.fillStyle = PAL.night; g.fill();
  } else if (id === 'fan') {
    g.beginPath(); rr(g, -5, 18, 10, 34, 4); g.fillStyle = '#c99a6b'; g.fill(); outline(4);
    g.beginPath(); g.arc(0, -6, 34, 0, 7); g.fillStyle = PAL.sky; g.fill(); outline();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(0, -6); g.lineTo(Math.cos(a) * 32, -6 + Math.sin(a) * 32); g.stroke(); }
    // little goldfish-wave motif
    g.beginPath(); g.arc(0, -6, 15, 0, 7); g.fillStyle = PAL.cream; g.fill();
    g.beginPath(); g.arc(-4, -2, 9, Math.PI * 1.05, Math.PI * 1.95); g.arc(6, -2, 9, Math.PI * 1.05, Math.PI * 1.95); g.strokeStyle = PAL.skyDeep; g.lineWidth = 3; g.stroke();
  } else if (id === 'daruma') {
    g.beginPath(); g.moveTo(0, -42); g.bezierCurveTo(30, -42, 40, -14, 38, 10); g.bezierCurveTo(36, 36, 20, 44, 0, 44);
    g.bezierCurveTo(-20, 44, -36, 36, -38, 10); g.bezierCurveTo(-40, -14, -30, -42, 0, -42); g.fillStyle = PAL.red; g.fill(); outline();
    g.beginPath(); g.ellipse(0, -8, 22, 19, 0, 0, Math.PI * 2); g.fillStyle = PAL.cream; g.fill();
    g.fillStyle = PAL.night;
    g.beginPath(); g.arc(-9, -10, 5, 0, 7); g.fill(); g.beginPath(); g.arc(9, -10, 5, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-6, 3); g.quadraticCurveTo(0, 7, 6, 3); g.strokeStyle = PAL.night; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.ellipse(0, 26, 12, 6, 0, 0, Math.PI * 2); g.fillStyle = PAL.gold; g.fill();
  } else if (id === 'lantern') {
    g.beginPath(); rr(g, -14, -46, 28, 10, 3); g.fillStyle = PAL.night; g.fill();
    g.beginPath(); rr(g, -14, 34, 28, 10, 3); g.fill();
    g.beginPath(); g.ellipse(0, -1, 32, 38, 0, 0, Math.PI * 2); g.fillStyle = PAL.coral; g.fill(); outline();
    g.strokeStyle = 'rgba(255,230,200,.7)'; g.lineWidth = 2.5;
    for (let y = -26; y <= 26; y += 10) { const w = Math.sqrt(1 - (y / 38) ** 2) * 32; g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke(); }
    g.beginPath(); g.ellipse(0, -1, 14, 30, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(255,240,180,.45)'; g.fill();
    g.beginPath(); g.moveTo(0, 44); g.lineTo(0, 54); g.strokeStyle = PAL.butterDeep; g.lineWidth = 4; g.stroke();
  } else if (id === 'firework') {
    const cols = [PAL.butter, PAL.rose, PAL.mint, PAL.sky, PAL.lilac];
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, c = cols[i % cols.length];
      g.beginPath(); g.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); g.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      g.strokeStyle = c; g.lineWidth = 6; g.stroke();
      g.beginPath(); g.arc(Math.cos(a) * 44, Math.sin(a) * 44, 4.5, 0, 7); g.fillStyle = c; g.fill();
    }
    g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fillStyle = '#fff8e0'; g.fill();
  }
  g.restore();
}

// ------------------------------------------------------------------ coin face
export function coinFaceTexture() {
  const S = 128, cv = canvas(S, S), g = cv.getContext('2d');
  const grd = g.createRadialGradient(S * .4, S * .38, 4, S / 2, S / 2, S / 2);
  grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#e6e0d6');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(120,100,80,.55)'; g.lineWidth = 5;
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 9, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2;
  g.beginPath(); g.arc(S / 2 - 1, S / 2 - 1, S / 2 - 12, 0, 7); g.stroke();
  // sakura-ish five-petal emboss
  g.save(); g.translate(S / 2, S / 2);
  for (let i = 0; i < 5; i++) {
    g.rotate(Math.PI * 2 / 5);
    g.beginPath(); g.ellipse(0, -17, 10, 15, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(150,125,95,.35)'; g.fill();
    g.beginPath(); g.ellipse(-1.5, -18.5, 8, 12, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
  }
  g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fillStyle = 'rgba(150,125,95,.5)'; g.fill();
  g.restore();
  return tex(cv);
}
export function coinEdgeTexture() {
  const cv = canvas(64, 8), g = cv.getContext('2d');
  g.fillStyle = '#f2ede4'; g.fillRect(0, 0, 64, 8);
  g.fillStyle = 'rgba(120,100,80,.35)'; for (let x = 0; x < 64; x += 4) g.fillRect(x, 0, 2, 8);
  const t = tex(cv, { repeat: true }); t.repeat.set(6, 1); return t;
}

// ------------------------------------------------------------------ playfield (seigaiha waves on mint)
export function fieldTexture() {
  const S = 512, cv = canvas(S, S), g = cv.getContext('2d');
  g.fillStyle = '#9fdcc7'; g.fillRect(0, 0, S, S);
  const r = 32;
  for (let row = -1; row < S / (r / 2) + 2; row++) {
    for (let col = -1; col < S / (r * 2) + 2; col++) {
      const x = col * r * 2 + (row % 2 ? r : 0), y = row * r / 2;
      for (let k = 4; k >= 1; k--) {
        g.beginPath(); g.arc(x, y, r * k / 4, Math.PI, 0);
        g.fillStyle = k % 2 ? '#a9e2ce' : '#94d5bf'; g.fill();
      }
    }
  }
  return tex(cv, { repeat: true, aniso: 8 });
}

export function stripeTexture(a, b, n = 8) {
  const cv = canvas(256, 64), g = cv.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 256 / n, 0, 256 / n + 1, 64); }
  return tex(cv, { repeat: true });
}

// ------------------------------------------------------------------ back panel (night festival, goldfish, fireworks)
export function backPanelTexture() {
  const W = 512, H = 768, cv = canvas(W, H), g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#4a3a73'); grd.addColorStop(0.55, '#6a4f8e'); grd.addColorStop(1, '#8a6aa6');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // asanoha-ish faint grid
  g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2;
  for (let x = -H; x < W + H; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H * .58, H); g.stroke(); g.beginPath(); g.moveTo(x, 0); g.lineTo(x - H * .58, H); g.stroke(); }
  // soft firework dots
  const cols = [PAL.butter, PAL.rose, PAL.mint, PAL.sky];
  for (let k = 0; k < 7; k++) {
    const cx = 40 + Math.random() * (W - 80), cy = 40 + Math.random() * H * .45, rad = 26 + Math.random() * 30, c = cols[k % 4];
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2;
      g.beginPath(); g.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 2.6, 0, 7); g.fillStyle = c; g.globalAlpha = .45; g.fill();
    }
    g.globalAlpha = 1;
  }
  // goldfish swimming low
  for (let k = 0; k < 5; k++) drawSymbol(g, 'goldfish', 60 + k * 100 + Math.random() * 20, H * .78 + Math.sin(k * 2) * 40, 70);
  // waves at the bottom
  g.fillStyle = 'rgba(140,195,232,.35)';
  for (let x = 0; x < W + 40; x += 40) { g.beginPath(); g.arc(x, H - 6, 26, Math.PI, 0); g.fill(); }
  return tex(cv);
}

// ------------------------------------------------------------------ marquee
export function marqueeTexture() {
  const W = 1024, H = 256, cv = canvas(W, H), g = cv.getContext('2d');
  rr(g, 6, 6, W - 12, H - 12, 60);
  const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#fbe3a6'); grd.addColorStop(1, PAL.butter);
  g.fillStyle = grd; g.fill();
  g.lineWidth = 12; g.strokeStyle = PAL.coral; g.stroke();
  // bulbs
  for (let i = 0; i < 26; i++) {
    const x = 50 + i * (W - 100) / 25;
    for (const y of [26, H - 26]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = '#fff6dc'; g.fill(); }
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 46px Nunito, "Hiragino Maru Gothic ProN", sans-serif';
  g.fillStyle = PAL.coralDeep; g.fillText('コ イ ン ま つ り', W / 2, 74);
  g.font = '800 104px Fraunces, Georgia, serif';
  g.lineWidth = 14; g.strokeStyle = '#fff6e4'; g.strokeText('Coin Matsuri', W / 2, 160);
  g.fillStyle = PAL.plum; g.fillText('Coin Matsuri', W / 2, 160);
  drawSymbol(g, 'lantern', 92, H / 2, 120); drawSymbol(g, 'lantern', W - 92, H / 2, 120);
  return tex(cv);
}

// ------------------------------------------------------------------ jackpot dish
export const HOLES = 5, JP_HOLE = 0;
export function dishTexture() {
  const S = 512, cv = canvas(S, S), g = cv.getContext('2d'), c = S / 2;
  const dg = g.createRadialGradient(c, c, 20, c, c, c); dg.addColorStop(0, '#6a4f8e'); dg.addColorStop(1, '#3a2f58');
  g.beginPath(); g.arc(c, c, c - 4, 0, 7); g.fillStyle = dg; g.fill();
  // spiral groove
  g.strokeStyle = 'rgba(214,196,255,.45)'; g.lineWidth = 6; g.beginPath();
  for (let a = 0; a < Math.PI * 6; a += 0.05) { const r = c - 22 - a / (Math.PI * 6) * (c * .16); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); }
  g.stroke();
  // rim segments
  const cols = [PAL.coral, PAL.mint, PAL.sky, PAL.butter, PAL.lilac];
  for (let i = 0; i < 20; i++) { g.beginPath(); g.arc(c, c, c - 10, i / 20 * Math.PI * 2, (i + 1) / 20 * Math.PI * 2); g.strokeStyle = cols[i % 5]; g.lineWidth = 14; g.stroke(); }
  // holes ring
  const hr = c * 0.55;
  for (let i = 0; i < HOLES; i++) {
    const a = i / HOLES * Math.PI * 2, x = c + Math.cos(a) * hr, y = c + Math.sin(a) * hr, jp = i === JP_HOLE;
    g.beginPath(); g.arc(x, y, 30, 0, 7); g.fillStyle = jp ? PAL.gold : cols[(i + 1) % 5]; g.fill();
    g.beginPath(); g.arc(x, y, 17, 0, 7); g.fillStyle = PAL.indigo; g.fill();
    g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2);
    g.font = '800 24px Nunito, sans-serif'; g.textAlign = 'center'; g.fillStyle = PAL.cream;
    g.fillText(jp ? 'JP' : '30', 0, -36); g.restore();
  }
  g.beginPath(); g.arc(c, c, 46, 0, 7); g.fillStyle = PAL.coral; g.fill();
  drawSymbol(g, 'firework', c, c, 70);
  return tex(cv);
}
