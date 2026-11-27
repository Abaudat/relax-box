// Relax Box — knitted pieces from Cozy Knit, drawn into the pre-rendered room.
// Each spot ships a lighting layer (white yarn rendered in the room, alpha = coverage) and a stitch map
// (R = column, G = row of the knitted surface). Every pixel looks up its stitch's yarn colour and is lit by the layer.
import { getRoomKnits } from '../shared/relaxbox.js';

let spots = null;
async function loadSpots() {
  if (spots) return spots;
  try { const r = await fetch('assets/room/knits.json', { cache: 'no-cache' }); spots = r.ok ? await r.json() : {}; } catch (_) { spots = {}; }
  return spots;
}
const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const pixels = im => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const CH = '0123456789abcdefghijklmnopqrstuvwxyz';

async function paint(spot, piece) {
  const [shade, map] = await Promise.all([img(spot.shade), img(spot.map)]);
  if (!shade || !map) return null;
  const S = pixels(shade), M = pixels(map), w = S.width, h = S.height;
  const pal = (piece.palette || []).map(hexRGB);
  const cells = [...piece.cells].map(c => c === '.' ? null : pal[CH.indexOf(c)] || null);
  const out = new ImageData(w, h), o = out.data, s = S.data, m = M.data;
  for (let i = 0; i < w * h; i++) {
    const a = s[i * 4 + 3];
    if (!a) continue;
    const col = Math.min(piece.w - 1, Math.floor(m[i * 4] / 255 * piece.w)), row = Math.min(piece.h - 1, Math.floor(m[i * 4 + 1] / 255 * piece.h));
    const c = cells[row * piece.w + col];
    if (!c) continue;
    for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.min(255, c[k] * s[i * 4 + k] / 200);
    o[i * 4 + 3] = a;
  }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d').putImageData(out, 0, 0);
  return cv;
}

/** (Re)draw every displayed piece for the framing `key` into `layer` (a stage-sized container). */
export async function drawKnits(layer, key) {
  const all = await loadSpots(), frame = all[key] || {}, pieces = getRoomKnits();
  const want = Object.keys(pieces).filter(id => frame[id]);
  const made = await Promise.all(want.map(id => paint(frame[id], pieces[id]).catch(() => null)));
  layer.textContent = '';
  want.forEach((id, i) => {
    const cv = made[i]; if (!cv) return;
    const r = frame[id];
    cv.className = 'knit'; cv.dataset.spot = id;
    Object.assign(cv.style, { left: r.x * 100 + '%', top: r.y * 100 + '%', width: r.w * 100 + '%', height: r.h * 100 + '%' });
    layer.appendChild(cv);
  });
}
