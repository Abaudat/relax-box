// Cozy Knit — knit something small by lamplight; finished pieces turn up in the Relax Box room.
import * as RB from '../../../shared/relaxbox.js';
import { Live } from '../../../hub/live.js';
import { YARN, PROJECTS, PROJECT, knitOrder, hasCell, PEN_W } from './data.js';
import { tr } from './i18n.js';
import * as store from './store.js';
import { KnitSound } from './sound.js';
import { Circler, LOOP } from './gesture.js';

RB.recordPlayed('cozy-knit');
RB.injectBackButton();

const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new KnitSound(RB.isMuted());
sound.musicOn = store.state().music;
const live = new Live($('#live'), reduced);
const work = $('#work'), g = work.getContext('2d');
const stage = $('#stage'), plateImg = $('#plate img'), catImg = $('#cat');
const hud = $('#hud'), chartCv = $('#chartCv'), yarnBar = $('#yarnBar'), hint = $('#hint');
const sheet = $('#sheet'), finishCard = $('#finish');

// ---------------------------------------------------------------- images & tinting
const load = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
const IMG = {};
const ready = Promise.all(['stitch', 'ball', 'needle'].map(async k => { IMG[k] = await load(`assets/${k}.webp`); }));
const tintCache = new Map();
function tinted(name, hex, size) {
  size = Math.max(4, Math.round(size));
  const key = name + hex + size;
  let c = tintCache.get(key);
  if (c) return c;
  if (tintCache.size > 400) tintCache.clear();
  const im = IMG[name]; c = document.createElement('canvas');
  const ar = im ? im.height / im.width : 1;
  c.width = size; c.height = Math.max(1, Math.round(size * ar));
  const x = c.getContext('2d');
  if (im) {
    x.drawImage(im, 0, 0, c.width, c.height);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = hex; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0, c.width, c.height);
  } else { x.fillStyle = hex; x.beginPath(); x.ellipse(c.width / 2, c.height / 2, c.width * .4, c.height * .4, 0, 0, 7); x.fill(); }
  tintCache.set(key, c);
  return c;
}
const ballURL = {};
function ballSrc(i) {
  if (!ballURL[i]) ballURL[i] = tinted('ball', YARN[i].hex, 96).toDataURL();
  return ballURL[i];
}

// ---------------------------------------------------------------- piece drawing helpers
// colourFn(x, y) -> { i: yarn index, a: alpha } | null
function drawPiece(ctx, p, colourFn, cs, ox, oy, style = 'auto') {
  const stitchy = style === 'stitch' || (style === 'auto' && cs >= 7 && IMG.stitch);
  for (let y = p.h - 1; y >= 0; y--) for (let x = 0; x < p.w; x++) {
    if (!hasCell(p, x, y)) continue;
    const c = colourFn(x, y);
    if (!c) continue;
    ctx.globalAlpha = c.a ?? 1;
    if (stitchy) { const D = cs * 1.26; ctx.drawImage(tinted('stitch', YARN[c.i].hex, D * DPR), ox + (x + .5) * cs - D / 2, oy + (y + .5) * cs * .8 - D / 2 + cs * .1, D, D); }
    else { ctx.fillStyle = YARN[c.i].hex; ctx.fillRect(ox + x * cs + .3, oy + y * cs + .3, cs - .6, cs - .6); }
  }
  ctx.globalAlpha = 1;
}
const pieceH = (p, cs, stitchy) => stitchy ? p.h * cs * .8 + cs * .5 : p.h * cs;
/** Render a piece into a canvas of max size (w, h) css px. */
function pieceCanvas(cv, p, colourFn, maxW, maxH, style = 'auto') {
  let cs = Math.min(maxW / p.w, maxH / p.h);
  const stitchy = style === 'stitch' || (style === 'auto' && cs >= 7);
  if (stitchy) cs = Math.min(maxW / p.w, maxH / (p.h * .8 + .5));
  const w = p.w * cs, h = pieceH(p, cs, stitchy);
  cv.width = Math.ceil(w * DPR); cv.height = Math.ceil(h * DPR);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const x = cv.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, w, h);
  if (p.shape === 'bunting' && stitchy) { // the string across the top
    x.strokeStyle = '#d9c4a0'; x.lineWidth = Math.max(1, cs * .18);
    x.beginPath(); x.moveTo(0, cs * .2); x.quadraticCurveTo(w / 2, cs * .9, w, cs * .2); x.stroke();
  }
  drawPiece(x, p, colourFn, cs, 0, p.shape === 'bunting' && stitchy ? cs * .25 : 0, stitchy ? 'stitch' : 'flat');
  return cv;
}
const slotOf = ch => ch.charCodeAt(0) - 65;
const chartColour = (chart, slots) => (x, y) => ({ i: slots[slotOf(chart.cell(x, y))] });
const cellsColour = (p, cells) => (x, y) => { const v = cells[y * p.w + x]; return v >= 0 ? { i: v } : null; };

// ---------------------------------------------------------------- layout (stage = plate, cover-fitted)
let layout = null, F = null, frameKey = '', DPR = 1, W = 1, H = 1, SW = 1, SH = 1, SX = 0, SY = 0;
const portrait = () => W / H < 1;
async function loadLayout() {
  try { const r = await fetch('assets/layout.json', { cache: 'no-cache' }); if (r.ok) return await r.json(); } catch (_) { /* below */ }
  return null;
}
// Mobile browsers with a bottom toolbar (e.g. Firefox) can cover the bottom of the layout viewport:
// measure the visible area and keep bottom-anchored UI above it.
function syncViewport() {
  const vv = window.visualViewport, root = document.documentElement;
  const vh = vv ? vv.height : innerHeight, top = vv ? vv.offsetTop : 0;
  const hidden = Math.max(0, root.clientHeight - (top + vh));
  root.style.setProperty('--vvh', vh + 'px');
  root.style.setProperty('--vb', hidden + 'px');
}
if (window.visualViewport) { visualViewport.addEventListener('resize', syncViewport); visualViewport.addEventListener('scroll', syncViewport); }
function fit() {
  syncViewport();
  W = innerWidth; H = innerHeight; DPR = Math.min(devicePixelRatio || 1, 2);
  work.width = Math.round(W * DPR); work.height = Math.round(H * DPR);
  document.body.classList.toggle('portrait', portrait());
  const key = portrait() ? 'portrait' : 'landscape';
  if (layout && key !== frameKey) { frameKey = key; F = layout[key]; applyFrame(); }
  if (F) {
    const s = Math.max(W / F.w, H / F.h);
    SW = F.w * s; SH = F.h * s; SX = (W - SW) / 2; SY = (H - SH) / 2;
    if (portrait()) SY = Math.min(0, Math.max(H - SH, (H - SH) * .35));
    stage.style.width = SW + 'px'; stage.style.height = SH + 'px';
    stage.style.left = SX + 'px'; stage.style.top = SY + 'px';
    live.resize(SW, SH);
    const c = F.cat; Object.assign(catImg.style, { left: c.x * 100 + '%', top: c.y * 100 + '%', width: c.w * 100 + '%', height: c.h * 100 + '%' });
  }
  tintCache.clear();
  if (K) K.dirty = true;
  if (mode === 'menu' && sheet.dataset.screen) renderScreen();
  if (K && mode !== 'menu') renderHud();
}
function applyFrame() {
  const pic = $('#plate');
  pic.querySelector('source').srcset = F.plate.avif;
  plateImg.src = F.plate.webp;
  stage.style.backgroundImage = `url("${F.placeholder}")`;
  live.setFrame(F);
  for (const src of [...F.cat.frames, F.cat.purr, ...F.cat.bat]) { const p = new Image(); p.src = src; }
}
plateImg.addEventListener('load', () => stage.classList.add('ok'));
const toScreen = (u, v) => [SX + u * SW, SY + v * SH];

// ---------------------------------------------------------------- the cat
let catSeq = 0, catPurrUntil = 0, catBat = null, nextBat = 150 + Math.random() * 90;
setInterval(() => {
  if (!F) return;
  const now = performance.now();
  let src;
  if (catBat) src = catBat.frames[0];
  else if (now < catPurrUntil) src = F.cat.purr;
  else { const n = F.cat.frames.length, k = catSeq++ % (n * 2 - 2); src = F.cat.frames[k < n ? k : n * 2 - 2 - k]; }
  if (catImg.getAttribute('src') !== src) catImg.src = src;
}, reduced ? 900 : 480);
function purr(sec = 2.6) { sound.start(); sound.purr(sec); catPurrUntil = performance.now() + sec * 1000; }
function batYarn() {
  // the cat reaches out and taps the yarn ball, which rolls a little
  const b = F.cat.bat;
  catBat = { frames: [b[0]] }; catImg.src = b[0];
  setTimeout(() => { catBat = { frames: [b[1]] }; catImg.src = b[1]; ball.kick = 1; }, 260);
  setTimeout(() => { catBat = { frames: [b[0]] }; catImg.src = b[0]; }, 680);
  setTimeout(() => { catBat = null; }, 980);
}
const ball = { off: 0, kick: 0, rot: 0, sway: 0 };

// ---------------------------------------------------------------- knitting session
let K = null, mode = 'menu';
function flatten(order) {
  const flat = [];
  order.forEach((seg, si) => seg.forEach((row, ri) => row.forEach(([x, y], ci) => flat.push({ x, y, seg: si, row: ri, col: ci, last: ci === row.length - 1 }))));
  return flat;
}
function openSession(pid, w) {
  const p = PROJECT[pid], order = knitOrder(p);
  const chart = w.chart === 'free' ? null : p.charts.find(c => c.id === w.chart);
  K = { p, chart, slots: w.slots || [], cells: w.cells, pos: w.pos || 0, free: w.free ?? 0, order, flat: flatten(order),
        acc: 0, ease: 0, turn: 0, cast: 0, pen: 0, scroll: null, dirty: true, bind: 0, bindStroke: false, hintN: 0 };
  K.total = K.flat.length;
  if (K.pos >= K.total) { K.pos = K.total; startBind(); }
  else { mode = 'knit'; if (K.pos === 0 || isSegStart(K.pos)) castOn(); }
  closeSheet(); renderHud(); hud.hidden = false; $('#doneBtn').hidden = false;
  showHint(K.pos < 4 ? 'circle' : null);
}
const isSegStart = pos => pos > 0 && pos < K.total && K.flat[pos].seg !== K.flat[pos - 1].seg;
const cur = () => K.flat[Math.min(K.pos, K.total - 1)];
function colourFor(x, y) { return K.chart ? K.slots[slotOf(K.chart.cell(x, y))] : K.free; }
function castOn() { K.cast = 1; sound.ripple(Math.min(12, K.order[cur().seg][0].length)); }
function saveWip() { store.setWip(K.p.id, { chart: K.chart ? K.chart.id : 'free', slots: K.slots, cells: K.cells, pos: K.pos, free: K.free }); }

function knitStitch() {
  const s = K.flat[K.pos];
  K.cells[s.y * K.p.w + s.x] = colourFor(s.x, s.y);
  K.pos++; K.dirty = true; K.hintN++;
  ball.rot += .5; ball.off *= .62; ball.sway += .8;
  sound.click(); sound.swish(.8);
  if (K.hintN === 3) showHint(null);
  saveWip(); renderChartCard();
  if (K.pos >= K.total) { startBind(); return; }
  const n = K.flat[K.pos];
  if (n.seg !== s.seg) { K.pen = 1; sound.pennantDone(); }
  else if (n.row !== s.row) { K.turn = 1; sound.rustle(); }
  renderHud();
}

// ---------------------------------------------------------------- input
const circ = new Circler();
let spaceDown = false, ptr = null;
work.addEventListener('pointerdown', e => {
  sound.start();
  try { work.setPointerCapture(e.pointerId); } catch (_) { /* synthetic or already released */ }
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
  if (mode === 'knit') circ.start(e.clientX, e.clientY, performance.now());
  else if (mode === 'bind') bindPointer(e.clientX, e.clientY, true);
  else if (mode === 'ceremony' && store.state().seenCeremony) cer.fast = true;
});
work.addEventListener('pointermove', e => {
  if (!ptr || e.pointerId !== ptr.id) return;
  ptr.moved = Math.max(ptr.moved, Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y));
  if (mode === 'knit') {
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) addTurn(circ.move(ev.clientX, ev.clientY, performance.now()));
  } else if (mode === 'bind') bindPointer(e.clientX, e.clientY, false);
});
const endPtr = e => {
  if (!ptr || e.pointerId !== ptr.id) return;
  if (ptr.moved < 10 && performance.now() - ptr.t < 500) tapAt(e.clientX, e.clientY);
  ptr = null; circ.end(); if (K) K.bindStroke = false;
};
work.addEventListener('pointerup', endPtr);
work.addEventListener('pointercancel', endPtr);
function tapAt(x, y) {
  if (!F) return;
  const c = F.cat, [x0, y0] = toScreen(c.x, c.y), [x1, y1] = toScreen(c.x + c.w, c.y + c.h);
  if (x >= x0 && x <= x1 && y >= y0 && y <= y1) purr();
}
function addTurn(rad) {
  if (!K || mode !== 'knit' || !rad) return;
  K.acc += rad;
}
addEventListener('keydown', e => {
  if (e.code === 'Space' && !e.target.closest('button, input, select')) { e.preventDefault(); spaceDown = true; sound.start(); if (mode === 'ceremony' && store.state().seenCeremony) cer.fast = true; }
});
addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });

// ---------------------------------------------------------------- geometry of the work
function geo() {
  const p = K.p, s = cur(), segIdx = K.pen > 0 ? Math.max(0, s.seg - 1) : s.seg, seg = K.order[segIdx];
  let minX = 1e9, maxX = -1e9;
  for (const row of seg) for (const [x] of row) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  const segW = maxX - minX + 1;
  const P = portrait();
  const maxW = P ? Math.min(W * .66, 440) : Math.min(W * .34, H * .62, 520);
  const sx = Math.max(8, Math.min(46, maxW / Math.max(segW, 8)));
  const cx = P ? W * .56 : W * .53, NY = P ? H * .585 : H * .36;
  return { p, seg, segIdx, minX, segW, sx, py: sx * .8, D: sx * 1.26, cx, NY, left: cx - segW * sx / 2 };
}
const rowsDoneInSeg = () => { if (K.pos >= K.total) return K.order[K.order.length - 1].length; const s = cur(); return K.pen > 0 ? K.order[Math.max(0, s.seg - 1)].length : s.row; };

// ---------------------------------------------------------------- update
let last = performance.now(), T = 0;
function step(dt) {
  T += dt;
  ball.kick && (ball.off = Math.max(ball.off, ball.kick), ball.kick = 0);
  ball.sway *= Math.exp(-dt * 3);
  if (!K) return;
  if (mode === 'knit') {
    if (spaceDown) K.acc += dt * LOOP / .8;
    const blocked = K.turn > 0 || K.cast > 0 || K.pen > 0;
    if (blocked) K.acc = Math.min(K.acc, LOOP * .92);
    else while (K.acc >= LOOP && mode === 'knit') { K.acc -= LOOP; knitStitch(); if (K.turn || K.pen) { K.acc = Math.min(K.acc, LOOP * .5); break; } }
    if (!circ.active && !spaceDown) K.acc = Math.max(0, K.acc - dt * LOOP * 1.6); // partial loops relax back
    K.turn = Math.max(0, K.turn - dt / .5);
    K.cast = Math.max(0, K.cast - dt / .9);
    if (K.pen > 0) { K.pen = Math.max(0, K.pen - dt / 1.1); if (K.pen === 0) { castOn(); K.dirty = true; } }
    nextBat -= dt;
    if (nextBat <= 0 && !K.turn && !K.pen) { nextBat = 140 + Math.random() * 120; batYarn(); }
  }
  if (mode === 'bind' && spaceDown) bindAdvance(K.bind + dt / 2.2);
  if (mode === 'ceremony') stepCeremony(dt);
  // ease the work's scroll and the needle phase
  const target = rowsDoneInSeg();
  if (K.scroll === null) K.scroll = target;
  K.scroll += (target - K.scroll) * Math.min(1, dt * 7);
  K.ease += (Math.min(1, K.acc / LOOP) - K.ease) * Math.min(1, dt * 18);
  for (const m of motes) { m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; }
  while (motes.length && motes[0].t > motes[0].life) motes.shift();
}

// ---------------------------------------------------------------- draw
function draw() {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, W, H);
  if (!F) return;
  const showWork = K && mode !== 'menu';
  let tip = null, G = null;
  if (showWork && mode !== 'ceremony') {
    G = geo();
    drawFabric(G);
    tip = drawNeedles(G);
  }
  // yarn ball on the armrest + the working strand
  const [bx, by] = toScreen(F.ball.x, F.ball.y), br = F.ball.r * SW * 1.05;
  const ox = ball.off * br * 1.5, oy = ball.off * br * .5;
  const yc = K && mode !== 'menu' ? colourFor(cur().x, cur().y) : null;
  const ballCol = yc ?? 0;
  if (tip && yc !== null) drawStrand(bx + ox, by + oy - br * .2, tip, YARN[yc].hex, G.sx);
  if (IMG.ball) {
    const im = tinted('ball', YARN[ballCol].hex, br * 2 * DPR);
    g.save(); g.translate(bx + ox, by + oy); g.rotate(ball.rot * .15 + ball.off * 2.2);
    g.shadowColor = 'rgba(30,18,10,.45)'; g.shadowBlur = br * .5; g.shadowOffsetY = br * .25;
    g.drawImage(im, -br, -br, br * 2, br * 2); g.restore();
  }
  if (mode === 'bind') drawBind(G);
  if (mode === 'ceremony') drawCeremony();
  for (const m of motes) {
    const k = m.t / m.life, a = Math.sin(Math.PI * Math.min(1, k)) * .8;
    g.fillStyle = `rgba(255,214,150,${a})`; g.beginPath(); g.arc(m.x, m.y, m.r, 0, 7); g.fill();
  }
}

// the fabric hanging from the needle: newest row on top, older rows below
const fab = document.createElement('canvas'), fg = fab.getContext('2d');
let fabBox = null, fabKey = '';
function drawFabric(G) {
  const rowsDone = rowsDoneInSeg(), sc = K.scroll ?? rowsDone;
  const key = [K.pos, Math.round(sc * 40), W, H, K.pen > 0].join('|');
  if (K.dirty || key !== fabKey) {
    K.dirty = false; fabKey = key;
    fab.width = work.width; fab.height = work.height;
    fg.setTransform(DPR, 0, 0, DPR, 0, 0);
    const done = K.pos >= K.total ? K.flat.length : K.pos;
    const seg = G.seg, segIdx = G.segIdx;
    let minY = 1e9, maxY = -1e9, minXp = 1e9, maxXp = -1e9;
    // rows of this segment, oldest first (drawn first, newer rows overlap them)
    let rowStart = K.flat.findIndex(f => f.seg === segIdx);
    for (let r = 0; r < seg.length; rowStart += seg[r].length, r++) {
      const ry = G.NY + G.py * .62 + (sc - r) * G.py;
      if (ry > H + G.D || ry < G.NY - G.py) continue;
      const row = seg[r];
      for (let ci = 0; ci < row.length; ci++) {
        const [x, y] = row[ci];
        const fi = rowStart + ci;
        if (fi >= done) continue;
        const v = K.cells[y * K.p.w + x];
        if (v < 0) continue;
        const px = G.left + (x - G.minX + .5) * G.sx;
        const fade = Math.max(0, Math.min(1, (H - (portrait() ? 100 : 50) - ry) / (G.py * 2.5)));
        if (fade <= 0) continue;
        fg.globalAlpha = fade;
        fg.drawImage(tinted('stitch', YARN[v].hex, G.D * DPR), px - G.D / 2, ry - G.D / 2, G.D, G.D);
        minY = Math.min(minY, ry); maxY = Math.max(maxY, ry); minXp = Math.min(minXp, px); maxXp = Math.max(maxXp, px);
      }
    }
    fg.globalAlpha = 1;
    fabBox = minY < 1e9 ? [minXp - G.D, minY - G.D, maxXp - minXp + G.D * 2, maxY - minY + G.D * 2] : null;
  }
  if (!fabBox) return;
  g.save();
  // the work turns over at the end of each row; a finished pennant lifts away
  let sx = 1, dy = 0, a = 1;
  if (K.turn > 0) sx = Math.max(.04, Math.abs(Math.cos(Math.PI * (1 - K.turn))));
  if (K.pen > 0) { const k = 1 - K.pen; dy = -k * k * H * .25; a = Math.max(0, 1 - k * 1.3); }
  g.globalAlpha = a;
  g.translate(G.cx, dy); g.scale(sx, 1); g.translate(-G.cx, 0);
  g.shadowColor = 'rgba(28,16,10,.5)'; g.shadowBlur = 16; g.shadowOffsetY = 8;
  const [x, y, w, h] = fabBox;
  g.drawImage(fab, x * DPR, y * DPR, w * DPR, h * DPR, x, y, w, h);
  g.restore();
}

function needle(x, y, ang, len) {
  if (!IMG.needle) return;
  const h = len * IMG.needle.height / IMG.needle.width;
  g.save(); g.translate(x, y); g.rotate(ang);
  g.shadowColor = 'rgba(28,16,10,.45)'; g.shadowBlur = 8; g.shadowOffsetY = 5;
  g.drawImage(IMG.needle, -len, -h / 2, len, h); g.restore();
}
// returns the working needle's tip (where the strand goes)
function drawNeedles(G) {
  const len = Math.max(G.segW * G.sx + G.sx * 3.2, G.sx * 9);
  const done = K.pos >= K.total || K.pen > 0;
  const s = cur();
  const rowW = K.pen > 0 ? K.order[G.segIdx][0] : K.order[s.seg][Math.min(s.row, K.order[s.seg].length - 1)];
  let rowMax = -1e9; for (const [x] of rowW) rowMax = Math.max(rowMax, x);
  // holding needle from the left, carrying the live loops
  const hx = G.left + (rowMax - G.minX + 1) * G.sx + G.sx * .9;
  const turnSquash = K.turn > 0 ? Math.max(.04, Math.abs(Math.cos(Math.PI * (1 - K.turn)))) : 1;
  needle(G.cx + (hx - G.cx) * turnSquash, G.NY, -.05, len);
  // cast-on loops sparkle along the needle
  if (K.cast > 0) {
    const row = K.order[s.seg][0];
    row.forEach(([x], i) => {
      const k = Math.max(0, Math.min(1, (1 - K.cast) * row.length * 1.3 - i));
      if (k <= 0) return;
      g.globalAlpha = k * (K.cast > .2 ? 1 : K.cast * 5);
      const px = G.left + (x - G.minX + .5) * G.sx, D = G.D * .55;
      g.drawImage(tinted('stitch', YARN[colourFor(x, row[0][1])].hex, D * DPR), px - D / 2, G.NY - D * .1, D, D);
    });
    g.globalAlpha = 1;
  }
  // working needle: dip in, wrap, pull through, slip off
  const ph = done ? 0 : K.ease;
  const px = G.left + (s.x - G.minX + .5) * G.sx, py = G.NY + G.py * .2;
  const key = [[.55, -.6], [.05, .2], [.05, .2], [.5, -.65], [.55, -.6]], ts = [0, .3, .55, .85, 1];
  let k = 0; while (k < 3 && ph > ts[k + 1]) k++;
  const f = (ph - ts[k]) / (ts[k + 1] - ts[k]), e = f * f * (3 - 2 * f);
  const ox = key[k][0] + (key[k + 1][0] - key[k][0]) * e, oy = key[k][1] + (key[k + 1][1] - key[k][1]) * e;
  const tx = px + ox * G.sx, ty = py + oy * G.sx;
  needle(tx, ty, Math.atan2(-.42, -.9), len * .8);
  // the new loop riding on the needle
  if (!done && ph > .55) {
    const lk = Math.min(1, (ph - .55) / .45), D = G.D * (.5 + .5 * Math.max(0, (ph - .85) / .15));
    const lx = ph > .85 ? tx + (px - tx) * ((ph - .85) / .15) : tx, ly = ph > .85 ? ty + (py + G.py * .42 - ty) * ((ph - .85) / .15) : ty;
    g.globalAlpha = Math.min(1, lk * 3);
    g.drawImage(tinted('stitch', YARN[colourFor(s.x, s.y)].hex, D * DPR), lx - D / 2, ly - D / 2, D, D);
    g.globalAlpha = 1;
  }
  // during the wrap the strand circles the needle tip
  let sx = tx, sy = ty;
  if (ph > .3 && ph < .55) { const a = (ph - .3) / .25 * Math.PI * 2; sx += Math.cos(a) * G.sx * .32; sy += Math.sin(a) * G.sx * .32; }
  return [sx, sy];
}
function drawStrand(x0, y0, [x1, y1], hex, sx) {
  const mx = (x0 + x1) / 2, my = Math.max(y0, y1) + Math.hypot(x1 - x0, y1 - y0) * .18 + Math.sin(T * 3) * ball.sway * 6;
  const w = Math.max(2, sx * .14);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(28,16,10,.35)'; g.lineWidth = w + 2;
  g.beginPath(); g.moveTo(x0, y0 + 2); g.quadraticCurveTo(mx, my + 3, x1, y1 + 2); g.stroke();
  g.strokeStyle = hex; g.lineWidth = w;
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke();
  g.strokeStyle = 'rgba(255,240,220,.25)'; g.lineWidth = w * .35;
  g.beginPath(); g.moveTo(x0, y0 - w * .2); g.quadraticCurveTo(mx, my - w * .2, x1, y1 - w * .2); g.stroke();
}

// ---------------------------------------------------------------- bind-off
function startBind() {
  mode = 'bind'; document.body.classList.add('binding'); K.bind = 0; K.bindN = 0; K.ease = 0; K.acc = 0;
  showHint('bind'); renderHud();
}
function bindRow(G) { const seg = K.order[G.segIdx]; return seg.reduce((a, r) => r.length > a.length ? r : a, seg[0]); } // the widest row spans the bind-off stroke
function bindPointer(x, y, down) {
  const G = geo(), row = bindRow(G);
  const x0 = G.left + (row[0][0] - G.minX) * G.sx, x1 = G.left + (row[row.length - 1][0] - G.minX + 1) * G.sx;
  const near = Math.abs(y - (G.NY + G.py * .4)) < Math.max(70, G.sx * 2.5);
  if (down) K.bindStroke = near && x < x0 + (x1 - x0) * (K.bind + .25);
  if (!K.bindStroke || !near) return;
  const prog = (x - x0) / (x1 - x0);
  if (prog > K.bind && prog < K.bind + .35) bindAdvance(prog);
}
function bindAdvance(prog) {
  const G = geo(), n = bindRow(G).length;
  K.bind = Math.min(1, prog);
  const closed = Math.floor(K.bind * n + .001);
  while (K.bindN < closed) sound.bindNote(K.bindN++);
  if (K.bind >= .98) finishPiece();
}
function drawBind(G) {
  const row = bindRow(G);
  const y = G.NY + G.py * .4;
  const x0 = G.left + (row[0][0] - G.minX) * G.sx, x1 = G.left + (row[row.length - 1][0] - G.minX + 1) * G.sx;
  const xp = x0 + (x1 - x0) * K.bind;
  g.save();
  g.setLineDash([2, 10]); g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(245,233,215,.85)';
  g.beginPath(); g.moveTo(xp, y); g.lineTo(x1, y); g.stroke();
  g.setLineDash([]);
  // closed edge: a neat chain in the last yarn
  const hex = YARN[K.cells[row[row.length - 1][1] * K.p.w + row[row.length - 1][0]]].hex;
  g.strokeStyle = hex; g.lineWidth = Math.max(3, G.sx * .22);
  g.shadowColor = 'rgba(28,16,10,.4)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
  for (let x = x0 + G.sx * .5; x < xp; x += G.sx * .5) { g.beginPath(); g.ellipse(x, y, G.sx * .3, G.sx * .16, 0, 0, 7); g.stroke(); }
  g.shadowColor = 'transparent';
  const pulse = 1 + .15 * Math.sin(T * 4);
  g.fillStyle = 'rgba(242,166,90,.9)'; g.beginPath(); g.arc(xp, y, 9 * pulse, 0, 7); g.fill();
  g.fillStyle = 'rgba(245,233,215,.95)'; g.beginPath(); g.arc(xp, y, 4, 0, 7); g.fill();
  g.restore();
}

// ---------------------------------------------------------------- ceremony
const cer = { t: 0, fast: false, cv: document.createElement('canvas'), out: 0, card: false };
const motes = [];
function finishPiece() {
  mode = 'ceremony'; document.body.classList.remove('binding');
  showHint(null);
  const p = K.p;
  store.addFinished(p.id, K.chart ? K.chart.id : 'free', K.cells);
  const G = geo();
  const maxW = portrait() ? Math.min(W * .7, 460) : Math.min(W * .36, 520), maxH = portrait() ? H * .4 : H * .5;
  pieceCanvas(cer.cv, p, cellsColour(p, K.cells), maxW, maxH, 'stitch');
  Object.assign(cer, { t: 0, fast: false, out: 0, card: false, x: G.cx, y: G.NY + parseFloat(cer.cv.style.height) / 2 + 10, done: false });
  sound.snip(); hud.hidden = true; $('#doneBtn').hidden = true;
}
function stepCeremony(dt) {
  const sp = cer.fast ? 3 : 1;
  cer.t += dt * sp;
  if (cer.t > .9 && !cer.belled) { cer.belled = true; sound.ceremony(); }
  if (cer.t > 1.3 && !cer.purred) { cer.purred = true; purr(2.8); }
  if (cer.t > .5 && cer.t < 3 && Math.random() < dt * 22) {
    const w = parseFloat(cer.cv.style.width) || 200;
    motes.push({ x: cer.x + (Math.random() - .5) * w * 1.2, y: cer.y + (Math.random() - .2) * 140, vx: (Math.random() - .5) * 14, vy: -18 - Math.random() * 26, r: 1.2 + Math.random() * 2.2, t: 0, life: 2 + Math.random() * 1.5 });
  }
  if (cer.t > 2.4 && !cer.card) { cer.card = true; showFinishCard(); }
  if (cer.out > 0) {
    cer.out += dt / .9;
    if (cer.out >= 1 && !cer.done) { cer.done = true; endCeremony(); }
  }
}
function drawCeremony() {
  const t = cer.t, cv = cer.cv, w = parseFloat(cv.style.width), h = parseFloat(cv.style.height);
  const lift = Math.min(1, t / 1.6), e = 1 - (1 - lift) ** 3;
  const ty = Math.min(cer.y, (portrait() ? H * .4 : H * .42)); let x = cer.x, y = cer.y + (ty - cer.y) * e, s = 1 + e * .06, a = Math.min(1, t * 3);
  if (cer.out > 0) { const k = cer.out * cer.out; x += (W * .08 - x) * k; y += (-h - y) * k * .9; s *= 1 - k * .6; a *= 1 - k; }
  const rot = Math.sin(t * 1.3) * .045 * e;
  g.save(); g.globalAlpha = Math.max(0, a); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  // a warm halo behind the piece
  const R = Math.max(w, h) * .75, gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
  gr.addColorStop(0, `rgba(242,166,90,${.28 * e})`); gr.addColorStop(1, 'rgba(242,166,90,0)');
  g.fillStyle = gr; g.fillRect(-R, -R, R * 2, R * 2);
  g.shadowColor = 'rgba(28,16,10,.5)'; g.shadowBlur = 24; g.shadowOffsetY = 14 + e * 10;
  g.drawImage(cv, -w / 2, -h / 2, w, h);
  g.restore();
}
function showFinishCard() {
  const p = K.p;
  finishCard.querySelector('h2').textContent = tr('finishedTitle', { name: tr('p_' + p.id) });
  finishCard.querySelector('p').textContent = tr('waiting');
  const btn = finishCard.querySelector('button'); btn.textContent = tr('lovely');
  pieceCanvas(finishCard.querySelector('canvas'), p, cellsColour(p, K.cells), 140, 90, 'flat');
  finishCard.hidden = false; requestAnimationFrame(() => finishCard.classList.add('show'));
  setTimeout(() => btn.focus({ preventScroll: true }), 200);
}
finishCard.querySelector('button').addEventListener('click', () => {
  finishCard.classList.remove('show'); setTimeout(() => { finishCard.hidden = true; }, 250);
  cer.out = .001; sound.swish(1.2);
});
function endCeremony() {
  store.setSeenCeremony();
  const pid = K.p.id; K = null; mode = 'menu';
  openScreen('project', pid);
}

// ---------------------------------------------------------------- HUD (while knitting)
function renderHud() {
  if (!K) return;
  const p = K.p, s = cur();
  const lbl = $('#rowLbl');
  if (p.shape === 'bunting') lbl.textContent = tr('pennant', { k: Math.min(s.seg + 1, 5), n: 5 }) + ' · ' + tr('row', { r: Math.min(s.row + 1, 8), n: 8 });
  else lbl.textContent = tr('row', { r: Math.min(s.row + 1, p.h), n: p.h });
  renderChartCard(); renderYarnBar();
  $('#doneBtn').textContent = tr('doneForNow');
}
function renderChartCard() {
  if (!K) return;
  const p = K.p, P = portrait();
  const s = K.pos < K.total ? cur() : null;
  const maxW = P ? Math.min(W * .3, 150) : Math.min(W * .16, 190), maxH = P ? H * .17 : H * .36;
  pieceCanvas(chartCv, p, (x, y) => {
    const v = K.cells[y * p.w + x];
    if (v >= 0) return { i: v };
    if (K.chart) return { i: K.slots[slotOf(K.chart.cell(x, y))], a: .28 };
    return { i: 1, a: .14 };
  }, maxW, maxH, 'flat');
  if (s) {
    const cs = parseFloat(chartCv.style.width) / p.w, x = chartCv.getContext('2d');
    x.strokeStyle = '#f2a65a'; x.lineWidth = Math.max(1.5, cs * .28);
    x.strokeRect(s.x * cs - .5, s.y * cs - .5, cs + 1, cs + 1);
  }
}
let paletteFor = null; // slot index whose yarn is being changed
function renderYarnBar() {
  yarnBar.textContent = '';
  const mk = (i, sel, label, on) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'yarn' + (sel ? ' sel' : '');
    b.style.setProperty('--c', YARN[i].hex); b.setAttribute('aria-label', label);
    const im = new Image(); im.alt = ''; im.src = ballSrc(i); b.appendChild(im);
    b.addEventListener('click', () => { sound.start(); on(); });
    yarnBar.appendChild(b); return b;
  };
  const s = K.pos < K.total ? cur() : null;
  if (K.chart && paletteFor === null) {
    const curSlot = s ? slotOf(K.chart.cell(s.x, s.y)) : -1;
    K.slots.forEach((yi, si) => {
      const b = mk(yi, si === curSlot, tr('slot', { s: 'ABCD'[si] }), () => { paletteFor = si; renderYarnBar(); });
      const t = document.createElement('span'); t.className = 'tag'; t.textContent = 'ABCD'[si]; b.appendChild(t);
    });
    const h = document.createElement('span'); h.className = 'note'; h.textContent = tr('changeYarn'); yarnBar.appendChild(h);
  } else {
    YARN.forEach((y, i) => mk(i, paletteFor !== null ? K.slots[paletteFor] === i : K.free === i, y.id, () => {
      if (paletteFor !== null) { K.slots[paletteFor] = i; paletteFor = null; }
      else K.free = i;
      saveWip(); renderHud(); sound.swish(.6);
    }));
  }
  yarnBar.classList.toggle('wide', !(K.chart && paletteFor === null));
}
$('#doneBtn').addEventListener('click', () => {
  if (!K) return;
  saveWip(); const pid = K.p.id; K = null; mode = 'menu'; document.body.classList.remove('binding'); hud.hidden = true; $('#doneBtn').hidden = true; showHint(null);
  openScreen('project', pid);
});
function showHint(kind) {
  if (!kind) { hint.classList.remove('show'); return; }
  hint.querySelector('b').textContent = kind === 'bind' ? tr('hintBind') : tr('hintCircle');
  hint.querySelector('span').textContent = kind === 'bind' ? '' : (matchMedia('(pointer: fine)').matches ? tr('hintKey') : '');
  hint.dataset.kind = kind;
  hint.classList.add('show');
}

// ---------------------------------------------------------------- menu screens (in a sheet over the room)
let draft = null; // { pid, chart, slots, sel }
function openScreen(name, arg) {
  sheet.dataset.screen = name; sheet.dataset.arg = arg || '';
  mode = 'menu'; hud.hidden = true; $('#doneBtn').hidden = true;
  renderScreen();
  sheet.hidden = false; requestAnimationFrame(() => sheet.classList.add('show'));
}
function closeSheet() { sheet.classList.remove('show'); setTimeout(() => { if (!sheet.classList.contains('show')) sheet.hidden = true; }, 300); sheet.dataset.screen = ''; }
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (cls, text, on) => { const b = el('button', 'rb-btn ' + cls, text); b.type = 'button'; b.addEventListener('click', () => { sound.start(); sound.tok(.5); on(); }); return b; };
function backBtn(on) { const b = btn('rb-btn-ghost rb-btn-icon back', '', on); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; b.setAttribute('aria-label', tr('back')); return b; }

function renderScreen() {
  const name = sheet.dataset.screen, arg = sheet.dataset.arg, box = $('#sheetBody');
  box.textContent = ''; box.scrollTop = 0;
  const P = portrait(), mini = P ? 60 : 86;
  if (name === 'basket') {
    box.append(el('h1', 'rb-title', tr('title')), el('p', 'lead', tr('tagline')));
    const grid = el('div', 'cards');
    for (const p of PROJECTS) {
      const c = el('button', 'card'); c.type = 'button';
      const shown = store.shownFor(p.id), w = store.wip(p.id);
      const pv = el('div', 'pv');
      if (shown) pv.append(pieceCanvas(el('canvas'), p, cellsColour(p, store.unpackCells(shown.cells)), mini, mini, 'flat'));
      else pv.append(el('span', 'empty'));
      c.append(pv, el('b', '', tr('p_' + p.id)), el('small', '', tr('minutes', { n: p.minutes })));
      if (w) { const pr = el('i', 'prog'); pr.style.setProperty('--p', (w.pos / flatten(knitOrder(p)).length * 100).toFixed(1) + '%'); c.append(pr); }
      c.addEventListener('click', () => { sound.start(); sound.tok(.5); openScreen('project', p.id); });
      grid.append(c);
    }
    box.append(grid);
    const lab = el('label', 'toggle'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = store.state().music;
    cb.addEventListener('change', () => { store.setMusic(cb.checked); sound.start(); sound.music(cb.checked); });
    lab.append(cb, el('span', 'sw'), el('span', '', tr('music'))); box.append(lab);
  } else if (name === 'project') {
    const p = PROJECT[arg], w = store.wip(p.id), shown = store.shownFor(p.id);
    const head = el('div', 'head'); head.append(backBtn(() => openScreen('basket')), el('h2', 'rb-title', tr('p_' + p.id)));
    box.append(head, el('p', 'lead', tr('spot_' + p.id)));
    const pv = el('div', 'bigpv');
    if (w) pv.append(pieceCanvas(el('canvas'), p, (x, y) => { const v = w.cells[y * p.w + x]; return v >= 0 ? { i: v } : (w.chart !== 'free' ? { i: w.slots[slotOf(p.charts.find(c => c.id === w.chart).cell(x, y))], a: .22 } : null); }, P ? 220 : 260, P ? 130 : 170, 'stitch'));
    else if (shown) pv.append(pieceCanvas(el('canvas'), p, cellsColour(p, store.unpackCells(shown.cells)), P ? 220 : 260, P ? 130 : 170, 'stitch'));
    else pv.append(el('span', 'empty big'));
    box.append(pv);
    const acts = el('div', 'acts');
    if (w) {
      const tot = flatten(knitOrder(p)).length;
      const bar = el('div', 'bar'); bar.style.setProperty('--p', (w.pos / tot * 100).toFixed(1) + '%'); box.append(bar);
      acts.append(btn('rb-btn-primary', tr('continue'), () => openSession(p.id, w)));
      acts.append(btn('rb-btn-ghost', tr('startOver'), () => {
        acts.textContent = ''; acts.append(el('p', 'q', tr('startOverQ')),
          btn('rb-btn-ghost', tr('no'), () => renderScreen()),
          btn('', tr('yes'), () => { store.setWip(p.id, null); renderScreen(); }));
      }));
    } else acts.append(btn('rb-btn-primary', tr('newPiece'), () => { draft = { pid: p.id }; openScreen('charts', p.id); }));
    box.append(acts);
    const fin = store.finishedFor(p.id);
    if (fin.length) {
      box.append(el('h3', '', tr('finished')));
      const row = el('div', 'pieces');
      for (const d of fin.slice().reverse()) {
        const b = el('button', 'piece' + (shown && shown.id === d.id ? ' on' : '')); b.type = 'button';
        b.append(pieceCanvas(el('canvas'), p, cellsColour(p, store.unpackCells(d.cells)), 64, 64, 'flat'));
        b.append(el('small', '', shown && shown.id === d.id ? tr('shown') : tr('showInRoom')));
        b.addEventListener('click', () => { sound.start(); sound.tok(.4); store.showInRoom(p.id, d.id); renderScreen(); });
        row.append(b);
      }
      box.append(row);
    }
  } else if (name === 'charts') {
    const p = PROJECT[arg];
    const head = el('div', 'head'); head.append(backBtn(() => openScreen('project', p.id)), el('h2', 'rb-title', tr('pickChart')));
    box.append(head);
    const grid = el('div', 'cards charts');
    for (const ch of [...p.charts, null]) {
      const c = el('button', 'card'); c.type = 'button';
      const pv = el('div', 'pv');
      pv.append(pieceCanvas(el('canvas'), p, ch ? chartColour(ch, ch.slots) : () => ({ i: 1, a: .35 }), mini * 1.1, mini, 'flat'));
      c.append(pv, el('b', '', tr(ch ? 'c_' + ch.id : 'c_free')));
      if (!ch) c.append(el('small', '', tr('freeDesc')));
      c.addEventListener('click', () => {
        sound.start(); sound.tok(.5);
        if (!ch) { startNew(p.id, 'free', []); return; }
        draft = { pid: p.id, chart: ch.id, slots: ch.slots.slice(), sel: 0 }; openScreen('colours', p.id);
      });
      grid.append(c);
    }
    box.append(grid);
  } else if (name === 'colours') {
    const p = PROJECT[arg], ch = p.charts.find(c => c.id === draft.chart);
    const head = el('div', 'head'); head.append(backBtn(() => openScreen('charts', p.id)), el('h2', 'rb-title', tr('pickColours')));
    box.append(head);
    const pv = el('div', 'bigpv'); pv.append(pieceCanvas(el('canvas'), p, chartColour(ch, draft.slots), P ? 200 : 260, P ? 84 : 160, 'stitch')); box.append(pv);
    const slots = el('div', 'slots');
    draft.slots.forEach((yi, si) => {
      const b = el('button', 'yarn' + (si === draft.sel ? ' sel' : '')); b.type = 'button';
      const im = new Image(); im.alt = ''; im.src = ballSrc(yi); b.append(im, el('span', 'tag', 'ABCD'[si]));
      b.setAttribute('aria-label', tr('slot', { s: 'ABCD'[si] }));
      b.addEventListener('click', () => { draft.sel = si; renderScreen(); });
      slots.append(b);
    });
    box.append(slots);
    const pal = el('div', 'palette');
    YARN.forEach((y, i) => {
      const b = el('button', 'yarn' + (draft.slots[draft.sel] === i ? ' sel' : '')); b.type = 'button'; b.setAttribute('aria-label', y.id);
      const im = new Image(); im.alt = ''; im.src = ballSrc(i); b.append(im);
      b.addEventListener('click', () => { sound.start(); sound.swish(.6); draft.slots[draft.sel] = i; renderScreen(); });
      pal.append(b);
    });
    box.append(pal);
    const acts = el('div', 'acts'); acts.append(btn('rb-btn-primary', tr('castOn'), () => startNew(p.id, ch.id, draft.slots))); box.append(acts);
  }
}
function startNew(pid, chart, slots) {
  const p = PROJECT[pid];
  const w = { chart, slots: slots.slice(), cells: new Array(p.w * p.h).fill(-1), pos: 0, free: 0 };
  store.setWip(pid, w);
  openSession(pid, w);
}

// ---------------------------------------------------------------- controls & language
const muteBtn = $('#mute');
function setMuteUI(m) { muteBtn.classList.toggle('muted', m); muteBtn.setAttribute('aria-pressed', String(m)); muteBtn.setAttribute('aria-label', m ? RB.t('soundOff') : RB.t('soundOn')); muteBtn.title = muteBtn.getAttribute('aria-label'); }
muteBtn.addEventListener('click', () => { RB.setMuted(!RB.isMuted()); sound.start(); });
RB.onMuteChange(m => { sound.setMuted(m); setMuteUI(m); });
function refreshTexts() {
  document.documentElement.lang = RB.getLang();
  document.title = tr('title') + ' · Relax Box';
  setMuteUI(RB.isMuted());
  catImg.alt = '';
  if (sheet.dataset.screen) renderScreen();
  if (K) renderHud();
  if (hint.classList.contains('show')) showHint(hint.dataset.kind);
}
RB.onLangChange(refreshTexts);
addEventListener('pointerdown', () => sound.start(), { once: true, capture: true });

// ---------------------------------------------------------------- boot
refreshTexts();
layout = await loadLayout();
await ready;
fit();
addEventListener('resize', fit);
live.start();
openScreen('basket');
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  step(dt); draw();
}
requestAnimationFrame(loop);
if (/[?&]debug/.test(location.search)) window.__ck = { get K() { return K; }, store, get mode() { return mode; }, live, batYarn, purr };
