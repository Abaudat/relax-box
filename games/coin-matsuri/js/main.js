// Coin Matsuri — bootstrap: renderer, camera fit, coins rendering, input, slot/jackpot flow, HUD, save.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as RB from '../../../shared/relaxbox.js';
import { Sim, G, R, T } from './sim.js';
import { Sound } from './audio.js';
import { Slot } from './slot.js';
import { buildCabinet } from './cabinet.js';
import { Sparkles } from './fx.js';
import { COIN_COLORS, coinFaceTexture, coinEdgeTexture, HOLES, JP_HOLE } from './art.js';
import { setLang, tr } from './i18n.js';

RB.recordPlayed('coin-matsuri');
RB.injectBackButton();
setLang(RB.getLang());
document.documentElement.lang = RB.getLang();

const $ = id => document.getElementById(id);
const SAVE_KEY = 'coinmatsuri.save.v1';
const isTouch = matchMedia('(pointer: coarse)').matches;
const lowEnd = isTouch && (navigator.hardwareConcurrency || 4) <= 4;

// fonts first, so canvas-drawn marquee/slot text uses them
try { await Promise.race([Promise.all([document.fonts.load('800 40px Nunito'), document.fonts.load('800 80px Fraunces')]), new Promise(r => setTimeout(r, 1500))]); } catch (_) { /* fine */ }

// ------------------------------------------------------------------ renderer & scene
const canvasEl = $('c');
const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, alpha: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.8;

const camera = new THREE.PerspectiveCamera(38, 1, 1, 400);

scene.add(new THREE.HemisphereLight('#fff1e0', '#6a4f8e', 0.9));
const sun = new THREE.DirectionalLight('#fff0dc', 1.9);
sun.position.set(-9, 34, 20); sun.target.position.set(0, 0, -2);
sun.castShadow = true;
sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 16, bottom: -16, near: 5, far: 80 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const warm = new THREE.PointLight('#ffb98a', 10, 40, 1.6); warm.position.set(0, G.UY + 12, 2); scene.add(warm);

// ------------------------------------------------------------------ systems
const sound = new Sound(); sound.muted = RB.isMuted();
const sim = new Sim();
const slot = new Slot(sound, onSlotResult);
const cab = buildCabinet(scene, slot.texture);
const fx = new Sparkles(scene);

// ------------------------------------------------------------------ coins (instanced)
const MAX_INST = 1000;
const coinGeo = new THREE.CylinderGeometry(R, R, T, 30, 1);
const faceTex = coinFaceTexture();
const faceMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: faceTex, metalness: 0.4, roughness: 0.34 });
const edgeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: coinEdgeTexture(), metalness: 0.4, roughness: 0.4 });
const coinsMesh = new THREE.InstancedMesh(coinGeo, [edgeMat, faceMat, faceMat], MAX_INST);
coinsMesh.castShadow = true; coinsMesh.receiveShadow = true;
coinsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
coinsMesh.frustumCulled = false;
scene.add(coinsMesh);
const colors = COIN_COLORS.map(c => new THREE.Color(c));
for (let i = 0; i < MAX_INST; i++) coinsMesh.setColorAt(i, colors[0]);
const dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ';
const tmp = {};

function renderCoins() {
  let n = 0;
  for (const c of sim.coins) {
    if (n >= MAX_INST) break;
    if (c.y < -8) continue;
    dummy.position.set(c.x, c.y + T / 2, c.z);
    dummy.rotation.set(c.rx, c.yaw, c.rz);
    dummy.updateMatrix();
    coinsMesh.setMatrixAt(n, dummy.matrix);
    coinsMesh.setColorAt(n, colors[c.color] || colors[0]);
    n++;
  }
  for (const tw of sim.towers) {
    if (tw.state === 'gone') continue;
    for (let i = 0; i < tw.n && n < MAX_INST; i++) {
      sim.towerCoin(tw, i, tmp);
      dummy.position.set(tmp.x, tmp.y + T / 2, tmp.z);
      dummy.rotation.set(tmp.rx, tmp.yaw, 0);
      dummy.updateMatrix();
      coinsMesh.setMatrixAt(n, dummy.matrix);
      coinsMesh.setColorAt(n, colors[tw.color] || colors[1]);
      n++;
    }
  }
  coinsMesh.count = n;
  coinsMesh.instanceMatrix.needsUpdate = true;
  if (coinsMesh.instanceColor) coinsMesh.instanceColor.needsUpdate = true;
}

// ------------------------------------------------------------------ post
const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lowEnd ? 2 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.45, 1.05);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ------------------------------------------------------------------ camera fit
const VIEW_DIR = new THREE.Vector3(0, 1.05, 1).normalize();
const CAM_TARGET = new THREE.Vector3(0, 10, -5);
const FIT_FULL = [], FIT_PLAY = [];
for (const sx of [-1, 1]) {
  const front = new THREE.Vector3(sx * (G.W + 0.9), -0.6, G.EDGE + 0.6);
  FIT_FULL.push(front, new THREE.Vector3(sx * (G.W + 1.3), G.UY + 28.4, -15.2), new THREE.Vector3(sx * (G.W + 1.6), G.UY + 10, -8.5));
  // while playing in landscape: field up to the slot screen (the top swings into view for the jackpot)
  FIT_PLAY.push(front, new THREE.Vector3(sx * (G.W + 1.6), cab.screenY + 4.2, -16), new THREE.Vector3(sx * (G.W + 1.6), G.UY + 3, -8.5));
}
const v3 = new THREE.Vector3();
let pixelScale = 400, vw = 1, vh = 1;
const camFit = { full: { d: 60, shift: 0 }, play: { d: 60, shift: 0 } };
let camMix = 0;
function placeCamera(d, shift) {
  camera.position.copy(CAM_TARGET).addScaledVector(VIEW_DIR, d); camera.lookAt(CAM_TARGET);
  camera.setViewOffset(vw, vh, 0, shift * vh / 2, vw, vh);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function fitFor(pts, w, h) {
  // HUD margins in NDC (top bar + bottom winnings pill)
  const mTop = 1 - 2 * (Math.min(110, h * 0.12)) / h, mBot = -1 + 2 * (Math.min(120, h * 0.14)) / h, mX = 1 - 2 * 10 / w;
  const span = (d) => {
    placeCamera(d, 0);
    let minX = 9, maxX = -9, minY = 9, maxY = -9;
    for (const p of pts) { v3.copy(p).project(camera); minX = Math.min(minX, v3.x); maxX = Math.max(maxX, v3.x); minY = Math.min(minY, v3.y); maxY = Math.max(maxY, v3.y); }
    return { minX, maxX, minY, maxY };
  };
  let lo = 10, hi = 300;
  for (let k = 0; k < 30; k++) {
    const d = (lo + hi) / 2, s = span(d);
    if (Math.max(-s.minX, s.maxX) > mX || s.maxY - s.minY > mTop - mBot) lo = d; else hi = d;
  }
  const s = span(hi);
  return { d: hi, shift: (mTop + mBot) / 2 - (s.minY + s.maxY) / 2 };
}
function fitCamera(w, h) {
  vw = w; vh = h;
  camera.aspect = w / h;
  camera.fov = w < h ? 44 : 36;
  camera.updateProjectionMatrix();
  camFit.full = fitFor(FIT_FULL, w, h);
  camFit.play = w / h > 0.9 ? fitFor(FIT_PLAY, w, h) : camFit.full;
  applyCamera();
}
function applyCamera() {
  const e = camMix * camMix * (3 - 2 * camMix);
  placeCamera(camFit.play.d + (camFit.full.d - camFit.play.d) * e, camFit.play.shift + (camFit.full.shift - camFit.play.shift) * e);
}

function resize() {
  const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, lowEnd ? 1.5 : 2);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  composer.setPixelRatio(pr); composer.setSize(w, h);
  fitCamera(w, h);
  pixelScale = h * pr / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}
addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ HUD
const ui = { mute: $('muteBtn'), win: $('winNum'), winLbl: $('winLbl'), hint: $('hint'), toast: $('toast'), pops: $('pops') };
let winnings = 0, shownWin = 0, dropped = 0;
function setMuteIcon() { ui.mute.classList.toggle('muted', sound.muted); ui.mute.setAttribute('aria-label', RB.t(sound.muted ? 'soundOff' : 'soundOn')); }
ui.mute.addEventListener('pointerdown', e => e.stopPropagation());
ui.mute.onclick = e => { e.stopPropagation(); sound.init(); RB.setMuted(!sound.muted); };
RB.onMuteChange(m => { sound.setMuted(m); setMuteIcon(); });
RB.onLangChange(l => { setLang(l); document.documentElement.lang = l; refreshTexts(); });
function refreshTexts() { ui.winLbl.textContent = tr('winnings'); ui.hint.textContent = tr('hint'); setMuteIcon(); }
refreshTexts();
const fmt = n => Math.round(n).toLocaleString(RB.getLang());

let toastTimer = 0;
function toast(text, big = false) {
  ui.toast.textContent = text;
  ui.toast.className = ''; void ui.toast.offsetWidth;
  ui.toast.className = 'show' + (big ? ' big' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { ui.toast.className = ''; }, 2600);
}
let popAcc = 0, popT = 0;
function popWin(n) {
  const el = document.createElement('div'); el.className = 'pop'; el.textContent = '+' + fmt(n);
  ui.pops.appendChild(el); setTimeout(() => el.remove(), 1300);
}

// ------------------------------------------------------------------ input
let aimX = 0, holding = false, streamT = 0;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const planeField = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const planeBack = new THREE.Plane(new THREE.Vector3(0, 0, 1), 12);
function aimFrom(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  let x = null;
  if (ray.ray.intersectPlane(planeField, hit) && hit.z > G.LIP - 1) x = hit.x;
  else if (ray.ray.intersectPlane(planeBack, hit)) x = hit.x;
  if (x != null) aimX = Math.max(-(G.W - R - 0.15), Math.min(G.W - R - 0.15, x));
}
function dropCoin(x = aimX) {
  if (sim.coins.length > G.CAP + 120) return;
  sim.addCoin(x + (Math.random() - 0.5) * 0.3, G.DROP_Y, G.DROP_Z + (Math.random() - 0.5) * 0.4, { vy: -4, color: 0, wx: (Math.random() - 0.5) * 4 });
  sound.drop(x / G.W);
  dropped++;
  if (dropped === 6) ui.hint.classList.remove('show');
}
canvasEl.addEventListener('pointerdown', e => {
  sound.init();
  aimFrom(e); holding = true; streamT = 0.22;
  cab.carriage.position.x += (aimX - cab.carriage.position.x) * 0.6;
  dropCoin();
  try { canvasEl.setPointerCapture(e.pointerId); } catch (_) { /* */ }
});
canvasEl.addEventListener('pointermove', e => { if (holding || e.pointerType === 'mouse') aimFrom(e); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvasEl.addEventListener(ev, () => { holding = false; });
addEventListener('keydown', e => {
  if (e.code === 'ArrowLeft') aimX = Math.max(-(G.W - R - 0.15), aimX - 0.8);
  else if (e.code === 'ArrowRight') aimX = Math.min(G.W - R - 0.15, aimX + 0.8);
  else if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) { sound.init(); dropCoin(); } e.preventDefault(); }
});

// ------------------------------------------------------------------ timed spawns
const queue = [];
let clock = 0;
function later(t, fn) { queue.push({ at: clock + t, fn }); }
function shower(n) {
  for (let i = 0; i < n; i++) later(i * 0.07, () => {
    const ch = cab.chutes[i % 2];
    sim.addCoin(ch.x, ch.y, ch.z + (Math.random() - 0.5) * 0.8, {
      vx: ch.dir * (4 + Math.random() * 5), vy: 2 + Math.random() * 2, vz: 1 + Math.random() * 3, wx: Math.random() * 10, wz: Math.random() * 6, color: 0,
    });
    if (i % 3 === 0) sound.clink(0.4, -ch.dir * 0.7);
  });
}
function dropTower(delay = 0) {
  pendingTowers++;
  later(delay, () => {
    pendingTowers--;
    const p = sim.towerSpot();
    const n = 20 + ((Math.random() * 21) | 0);
    sim.addTower(p.x, p.z, n, { y: 20, color: 1 + ((Math.random() * (COIN_COLORS.length - 1)) | 0) });
    fx.sparkle(p.x, 14, p.z, 20);
  });
}
let pendingTowers = 0, noTowerT = 0;

// ------------------------------------------------------------------ slot results & jackpot
function onSlotResult(kind) {
  if (kind === 'small') { sound.win(1); shower(5); }
  else if (kind === 'big') { sound.win(2); shower(20); toast(tr('big')); }
  else if (kind === 'tower') { sound.win(3); dropTower(0.4); toast(tr('tower')); }
  else if (kind === 'jackpot') { sound.win(3); toast(tr('chance'), true); startJackpot(); }
  else sound.miss();
}

let jp = null;
function startJackpot() {
  slot.paused = true;
  const target = Math.random() < 0.2 ? JP_HOLE : 1 + ((Math.random() * (HOLES - 1)) | 0);
  const th0 = Math.random() * Math.PI * 2;
  const holeAng = -target / HOLES * Math.PI * 2;
  let thf = holeAng; while (thf < th0 + Math.PI * 6) thf += Math.PI * 2;
  jp = { t: 0, dur: 6.2, th0, thf, target, done: false };
  cab.dish.ball.visible = true;
  sound.rollStart();
}
function updateJackpot(dt) {
  if (!jp) return;
  jp.t += dt;
  const k = Math.min(1, jp.t / jp.dur);
  const e = 1 - Math.pow(1 - k, 2.4);
  const th = jp.th0 + (jp.thf - jp.th0) * e;
  const r = cab.dish.r * (0.86 - 0.31 * Math.pow(k, 1.6)) + Math.sin(jp.t * 9) * 0.05 * (1 - k);
  cab.dish.ball.position.set(Math.cos(th) * r, Math.sin(th) * r, 0.35 - (k >= 1 ? 0.3 : 0));
  sound.rollSpeed(1 - k);
  cab.holeMarks.forEach((m, i) => { m.emissiveIntensity = jp.done ? (i === jp.target ? 2 + Math.sin(clock * 12) : 0) : 0.15 + 0.15 * Math.sin(clock * 6 + i); });
  if (k >= 1 && !jp.done) {
    jp.done = true;
    sound.rollStop();
    const isJP = jp.target === JP_HOLE;
    sound.holeIn(isJP);
    if (isJP) jackpotShow(); else { shower(30); popToastLater('+30'); }
    later(isJP ? 11 : 2.4, () => {
      cab.dish.ball.visible = false; cab.holeMarks.forEach(m => { m.emissiveIntensity = 0; });
      jp = null; slot.paused = false;
    });
  }
}
function popToastLater(text) { toast(text); }
function jackpotShow() {
  toast(tr('jackpot'), true);
  for (let i = 0; i < 7; i++) later(0.2 + i * 0.6, () => {
    const x = (Math.random() * 2 - 1) * 6, y = G.UY + 12 + Math.random() * 8;
    fx.firework(x, y, -9 + Math.random() * 2, 1.1);
    sound.firework(x / 8);
  });
  for (let i = 0; i < 3; i++) dropTower(1.2 + i * 0.7);
  // coin waterfall across the upper stage for 10 s
  for (let i = 0; i < 150; i++) later(1 + i * (10 / 150), () => {
    const x = (Math.random() * 2 - 1) * (G.W - 1.5);
    sim.addCoin(x, G.DROP_Y + 1, -10.2 + Math.random() * 1.5, { vy: -2, color: 0, wx: Math.random() * 6 });
    if (i % 4 === 0) sound.clink(0.3, x / 8);
  });
}

// ------------------------------------------------------------------ events from the sim
let lastWinSound = 0;
function handleEvents() {
  for (const ev of sim.events) {
    switch (ev.type) {
      case 'land': if (Math.abs(ev.z) < 40) sound.clink(Math.min(1, ev.v / 40), ev.x / G.W); break;
      case 'win':
        winnings++; popAcc++; popT = 0.5;
        cab.edgeMat.emissiveIntensity = Math.min(2.2, cab.edgeMat.emissiveIntensity + 0.25);
        if (clock - lastWinSound > 0.06) { lastWinSound = clock; sound.clink(0.35, ev.x / G.W, true); }
        break;
      case 'checker':
        slot.add(1); cab.gates[ev.lane].pulse = 1; sound.gate(ev.lane);
        fx.sparkle(G.LANES[ev.lane], G.UY + 1, G.LIP - 0.4, 16);
        break;
      case 'tip': sound.creak(ev.x / G.W); break;
      case 'burst': sound.cascade(ev.n, ev.x / G.W); fx.sparkle(ev.x, 2, G.EDGE, 26); break;
      case 'towerLand': if (!ev.quiet) sound.thunk(ev.x / G.W); break;
    }
  }
  sim.events.length = 0;
}

// ------------------------------------------------------------------ fresh machine / save
function freshField() {
  // dense jittered layers on the lower field, a few on the upper stage
  for (let layer = 0; layer < 4; layer++) {
    for (let z = -3.0; z < G.EDGE - 0.6; z += 1.85) for (let x = -G.W + 1.1; x < G.W - 1; x += 2.05) {
      if (Math.random() < [0, 0.1, 0.4, 0.7][layer]) continue;
      sim.addCoin(x + (Math.random() - 0.5) * 0.6 + (layer % 2) * 1.0, layer * T * 1.2 + 0.02, z + (Math.random() - 0.5) * 0.5 + (layer % 2) * 0.9, { color: 0, quiet: true });
    }
  }
  for (let i = 0; i < 22; i++) sim.addCoin((Math.random() * 2 - 1) * (G.W - 1.5), G.UY + 0.05 + (i % 2) * T * 1.2, -11.5 + Math.random() * 3, { color: 0, quiet: true });
  [[-4.6, 0.6, 32], [3.4, -1.2, 26], [0.2, 3.1, 22]].forEach(([x, z, n], i) => sim.addTower(x, z, n, { color: 1 + i * 2 }));
  for (let i = 0; i < 600; i++) sim.step(1 / 150);
  for (const c of sim.coins) c.quiet = false;
  sim.events.length = 0;
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, w: winnings, q: slot.queue, f: sim.serialize() })); } catch (_) { /* */ }
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d || !d.f || !d.f.c || d.f.c.length < 20) return false;
    winnings = shownWin = d.w | 0; slot.queue = Math.min(9, d.q | 0);
    sim.load(d.f);
    for (let i = 0; i < 90; i++) sim.step(1 / 150);
    sim.events.length = 0;
    return true;
  } catch (_) { return false; }
}
if (location.search.includes('fresh') || !load()) { freshField(); ui.hint.classList.add('show'); }
ui.win.textContent = fmt(shownWin);
setInterval(save, 5000);
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// ------------------------------------------------------------------ loop
setMuteIcon();
$('hud').hidden = false;
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 20, (now - last) / 1000) * (window.__ts || 1); last = now;
  clock += dt;

  // timed spawns
  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].at <= clock) { const q = queue[i]; queue.splice(i, 1); q.fn(); }

  // stream while holding
  if (holding) { streamT -= dt; if (streamT <= 0) { streamT = 0.2; dropCoin(); } }
  cab.carriage.position.x += (aimX - cab.carriage.position.x) * Math.min(1, dt * 14);

  // physics
  const n = Math.max(1, Math.ceil(dt / (1 / 150)));
  for (let i = 0; i < n; i++) sim.step(dt / n);
  handleEvents();

  // a tower is always on the way
  if (sim.standingTowers() === 0 && pendingTowers === 0) { noTowerT += dt; if (noTowerT > 2.5) { noTowerT = 0; dropTower(0); } }
  else noTowerT = 0;

  slot.update(dt);
  updateJackpot(dt);
  { const want = jp ? 1 : 0; if (camMix !== want) { camMix = want > camMix ? Math.min(1, camMix + dt / 1.2) : Math.max(0, camMix - dt / 1.6); applyCamera(); } }
  cab.update(sim, clock);
  fx.update(dt, pixelScale);
  renderCoins();

  // winnings counter
  if (shownWin < winnings) { shownWin = Math.min(winnings, shownWin + Math.max(1, (winnings - shownWin) * dt * 6)); ui.win.textContent = fmt(shownWin); }
  if (popAcc > 0) { popT -= dt; if (popT <= 0) { popWin(popAcc); popAcc = 0; } }

  composer.render(dt);
}
requestAnimationFrame(frame);
window.__cm = { sim, slot, dropCoin, dropTower, shower, startJackpot, get winnings() { return winnings; } };
