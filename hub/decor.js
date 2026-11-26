// Relax Box — stylised fallback room, drawn from the layout when the rendered plate is unavailable.
// Only loaded in that case. Keeps the hub usable and cozy: wall, window, shelf planks, lamp, armchair, mug.

const C = { night: '#2b1d16', wood: '#6b4630', amber: '#f2a65a', cream: '#f5e9d7', teal: '#4f7c7a', rose: '#c97b6b' };

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export function drawDecor(canvas, F) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const U = Math.min(w, h); // unit for thicknesses
  const slots = F.slots || [];
  const shelfBottom = slots.length ? Math.max(...slots.map(s => s.y + s.h)) : 0.6;
  const floorY = Math.min(0.92, Math.max(shelfBottom + 0.06, F.cat ? F.cat.y + F.cat.h * 0.2 : 0.7)) * h;

  // wall + floor
  let gr = g.createLinearGradient(0, 0, 0, floorY);
  gr.addColorStop(0, '#3b2a20'); gr.addColorStop(1, '#46301f');
  g.fillStyle = gr; g.fillRect(0, 0, w, floorY);
  gr = g.createLinearGradient(0, floorY, 0, h);
  gr.addColorStop(0, '#5a3a27'); gr.addColorStop(1, '#3a2619');
  g.fillStyle = gr; g.fillRect(0, floorY, w, h - floorY);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, floorY - U * 0.012, w, U * 0.012);
  // floorboards
  g.strokeStyle = 'rgba(43,29,22,.35)'; g.lineWidth = 1;
  for (let i = 1; i < 7; i++) { const y = floorY + (h - floorY) * (i / 7) ** 1.3; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // rug
  const rugX = (F.cat ? F.cat.x + F.cat.w / 2 : 0.5) * w;
  g.fillStyle = 'rgba(201,123,107,.38)';
  g.beginPath(); g.ellipse(Math.min(rugX, w * 0.6), floorY + (h - floorY) * 0.55, w * 0.32, (h - floorY) * 0.28, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(245,233,215,.18)'; g.lineWidth = U * 0.006; g.stroke();

  // window
  const q = F.window;
  if (Array.isArray(q) && q.length === 4) {
    const P = q.map(([u, v]) => [u * w, v * h]);
    const path = () => { g.beginPath(); P.forEach(p => g.lineTo(p[0], p[1])); g.closePath(); };
    const ys = P.map(p => p[1]), xs = P.map(p => p[0]);
    gr = g.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
    gr.addColorStop(0, '#16262b'); gr.addColorStop(1, '#2d4d4e');
    path(); g.fillStyle = gr; g.fill();
    g.save(); path(); g.clip();
    // distant blurred town lights
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys), ww = x1 - x0;
    for (let i = 0; i < 14; i++) {
      const x = x0 + ww * ((i * 0.37) % 1), y = y1 - (Math.max(...ys) - Math.min(...ys)) * (0.08 + ((i * 0.53) % 0.3));
      const r = ww * (0.03 + (i % 3) * 0.012);
      const lg = g.createRadialGradient(x, y, 0, x, y, r);
      lg.addColorStop(0, i % 4 ? 'rgba(242,166,90,.35)' : 'rgba(245,233,215,.28)'); lg.addColorStop(1, 'rgba(242,166,90,0)');
      g.fillStyle = lg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.restore();
    // frame + mullions
    g.lineJoin = 'round'; g.strokeStyle = C.wood; g.lineWidth = U * 0.028; path(); g.stroke();
    g.strokeStyle = '#7a5139'; g.lineWidth = U * 0.012;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let a = mid(P[0], P[1]), b = mid(P[3], P[2]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    a = mid(P[0], P[3]); b = mid(P[1], P[2]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    // sill
    g.fillStyle = '#7a5139';
    rr(g, Math.min(P[3][0], P[0][0]) - U * 0.03, Math.max(P[2][1], P[3][1]) + U * 0.006, Math.abs(P[2][0] - P[3][0]) + U * 0.06, U * 0.022, U * 0.006); g.fill();
  }

  // warm wash of lamplight over everything
  if (F.lamp) {
    const { x, y, r } = F.lamp;
    gr = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w * 2.2);
    gr.addColorStop(0, 'rgba(242,166,90,.30)'); gr.addColorStop(.5, 'rgba(242,166,90,.10)'); gr.addColorStop(1, 'rgba(242,166,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }

  // shelf: back panel, uprights and a plank under each row of slots
  if (slots.length) {
    const rows = new Map();
    for (const s of slots) { const k = Math.round((s.y + s.h) * 200); (rows.get(k) || rows.set(k, []).get(k)).push(s); }
    const minX = Math.min(...slots.map(s => s.x)) * w, maxX = Math.max(...slots.map(s => s.x + s.w)) * w;
    const top = Math.min(...slots.map(s => s.y)) * h, pad = U * 0.03, th = U * 0.022;
    g.fillStyle = 'rgba(43,29,22,.45)';
    rr(g, minX - pad, top - pad * 1.4, maxX - minX + pad * 2, shelfBottom * h - top + pad * 1.4 + th, U * 0.01); g.fill();
    g.fillStyle = C.wood;
    g.fillRect(minX - pad - th * 0.5, top - pad * 1.4, th, shelfBottom * h - top + pad * 1.4 + th * 1.6);
    g.fillRect(maxX + pad - th * 0.5, top - pad * 1.4, th, shelfBottom * h - top + pad * 1.4 + th * 1.6);
    g.fillRect(minX - pad - th * 0.5, top - pad * 1.4 - th, maxX - minX + pad * 2 + th, th);
    for (const k of rows.keys()) {
      const y = (k / 200) * h;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(minX - pad, y + th, maxX - minX + pad * 2, th * 0.6);
      g.fillStyle = C.wood; g.fillRect(minX - pad - th * 0.5, y, maxX - minX + pad * 2 + th, th);
      g.fillStyle = '#8a5d40'; g.fillRect(minX - pad - th * 0.5, y, maxX - minX + pad * 2 + th, th * 0.3);
    }
  }

  // armchair with a knitted teal blanket, under the cat
  if (F.cat) {
    const { x, y, w: cw, h: ch } = F.cat;
    const ax = (x - cw * 0.12) * w, aw = cw * 1.24 * w, ay = (y + ch * 0.55) * h, ah = ch * 1.3 * h;
    g.fillStyle = '#7a4636'; rr(g, ax, ay - ah * 0.5, aw, ah * 1.2, U * 0.03); g.fill();            // back
    g.fillStyle = '#8f5443'; rr(g, ax - aw * 0.06, ay, aw * 0.18, ah * 0.85, U * 0.025); g.fill();   // arms
    rr(g, ax + aw * 0.88, ay, aw * 0.18, ah * 0.85, U * 0.025); g.fill();
    g.fillStyle = '#9a5e4b'; rr(g, ax + aw * 0.08, ay + ah * 0.18, aw * 0.84, ah * 0.4, U * 0.02); g.fill(); // seat
    g.fillStyle = 'rgba(79,124,122,.9)'; rr(g, ax + aw * 0.55, ay - ah * 0.3, aw * 0.36, ah * 1.05, U * 0.02); g.fill();
    g.strokeStyle = 'rgba(245,233,215,.18)'; g.lineWidth = U * 0.004;
    for (let i = 1; i < 5; i++) { const yy = ay - ah * 0.3 + ah * 1.05 * i / 5; g.beginPath(); g.moveTo(ax + aw * 0.56, yy); g.lineTo(ax + aw * 0.9, yy); g.stroke(); }
  }

  // floor lamp
  if (F.lamp) {
    const lx = F.lamp.x * w, ly = F.lamp.y * h, sw = U * 0.16;
    g.strokeStyle = '#3a2619'; g.lineWidth = U * 0.01;
    g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx, Math.max(floorY + U * 0.03, ly + U * 0.3)); g.stroke();
    g.fillStyle = '#3a2619'; g.beginPath(); g.ellipse(lx, Math.max(floorY + U * 0.03, ly + U * 0.3), U * 0.05, U * 0.012, 0, 0, 7); g.fill();
    gr = g.createLinearGradient(0, ly - sw * 0.5, 0, ly + sw * 0.1);
    gr.addColorStop(0, '#f7cf98'); gr.addColorStop(1, C.amber);
    g.fillStyle = gr; g.beginPath();
    g.moveTo(lx - sw * 0.3, ly - sw * 0.5); g.lineTo(lx + sw * 0.3, ly - sw * 0.5); g.lineTo(lx + sw * 0.5, ly + sw * 0.08); g.lineTo(lx - sw * 0.5, ly + sw * 0.08); g.closePath(); g.fill();
  }

  // side table + mug under the steam
  if (F.steam) {
    const mx = F.steam.x * w, my = F.steam.y * h, m = U * 0.05;
    g.fillStyle = C.wood; rr(g, mx - m * 1.6, my + m * 1.1, m * 3.2, m * 0.35, m * 0.1); g.fill();
    g.fillRect(mx - m * 0.12, my + m * 1.4, m * 0.24, Math.max(m, floorY + U * 0.02 - my - m * 1.4));
    g.strokeStyle = C.cream; g.lineWidth = m * 0.16; g.beginPath(); g.arc(mx + m * 0.55, my + m * 0.55, m * 0.28, -1.4, 1.4); g.stroke();
    g.fillStyle = C.cream; rr(g, mx - m * 0.55, my + m * 0.1, m * 1.1, m * 1.0, m * 0.18); g.fill();
    g.fillStyle = C.rose; g.fillRect(mx - m * 0.55, my + m * 0.45, m * 1.1, m * 0.2);
  }

  // vignette
  gr = g.createRadialGradient(w / 2, h / 2, U * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  gr.addColorStop(0, 'rgba(43,29,22,0)'); gr.addColorStop(1, 'rgba(43,29,22,.55)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
