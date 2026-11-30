// Coin Matsuri — bootstrap: renderer, camera fit, coins rendering, input, tower supply, HUD, save.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as RB from '../../../shared/relaxbox.js';
import { Sim, G, R, T } from './sim.js';
import { Sound } from './audio.js';
import { buildCabinet, TOP_Y, BACK_Z } from './cabinet.js';
import { Sparkles } from './fx.js';
import { Post } from './post.js';
import { COIN_COLORS, coinFaceTexture, coinEdgeTexture } from './art.js';
import { setLang, tr } from './i18n.js';

RB.recordPlayed('coin-matsuri');
RB.injectBackButton();
setLang(RB.getLang());
document.documentElement.lang = RB.getLang();

const $ = id => document.getElementById(id);
const SAVE_KEY = /[?&]physics=full/.test(location.search) ? 'coinmatsuri.full.v1' : 'coinmatsuri.save.v2';
const TOWERS = 3;
const isTouch = matchMedia('(pointer: coarse)').matches;
const lowEnd = isTouch && (navigator.hardwareConcurrency || 4) <= 4;

// fonts first, so the canvas-drawn marquee uses them
try { await Promise.race([Promise.all([document.fonts.load('800 40px Nunito'), document.fonts.load('800 80px Fraunces')]), new Promise(r => setTimeout(r, 1500))]); } catch (_) { /* fine */ }

// ------------------------------------------------------------------ renderer & scene
const canvasEl = $('c');
const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, alpha: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;

const camera = new THREE.PerspectiveCamera(38, 1, 2, 220);

// dim evening arcade: a warm key from the front-left, purple bounce, lantern glow on top
scene.add(new THREE.HemisphereLight('#ffe6cc', '#4a3060', 0.55));
const sun = new THREE.DirectionalLight('#ffe7cc', 1.55);
sun.position.set(-4, 42, 24); sun.target.position.set(0, 0, -2);
sun.castShadow = true;
sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 16, bottom: -16, near: 5, far: 80 });
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.07;
scene.add(sun, sun.target);
const lanternGlow = new THREE.PointLight('#ffb98a', 14, 30, 1.6); lanternGlow.position.set(0, TOP_Y - 3, BACK_Z + 5); scene.add(lanternGlow);

// ------------------------------------------------------------------ systems
const sound = new Sound(); sound.muted = RB.isMuted();
// ?physics=full switches to rigid-body physics (Rapier); the default is the lightweight solver
const FULL = /[?&]physics=full/.test(location.search);
const sim = FULL ? await (await import('./rsim.js')).createRapierSim({ step: lowEnd ? 1 / 90 : 1 / 120 }) : new Sim(); // Rapier only loads when asked for
const cab = buildCabinet(scene);
const fx = new Sparkles(scene);

// ------------------------------------------------------------------ coins (instanced)
const MAX_INST = 1000;
const coinGeo = new THREE.CylinderGeometry(R, R, T, 30, 1);
const faceMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: coinFaceTexture(), metalness: 0.2, roughness: 0.4 });
const edgeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: coinEdgeTexture(), metalness: 0.2, roughness: 0.45 });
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
    if (c.q) dummy.quaternion.set(c.q.x, c.q.y, c.q.z, c.q.w); else dummy.rotation.set(c.rx, c.yaw, c.rz);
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
      if (tmp.q) dummy.quaternion.set(tmp.q.x, tmp.q.y, tmp.q.z, tmp.q.w); else dummy.rotation.set(tmp.rx, tw.id * 0.7, 0);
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
const post = new Post(renderer, scene, camera, { lowEnd, hide: [fx.points, ...cab.noOutline] });

// ------------------------------------------------------------------ camera fit
// Fixed viewing direction; the distance and vertical offset are solved so the cabinet fills the
// HUD-safe area. Portrait screens crop the outer pillars and look down more steeply so the
// field fills the height too.
const v3 = new THREE.Vector3();
let pixelScale = 400;
function fitPoints(portrait) {
  const pts = [], xs = portrait ? G.W + 0.1 : G.W + 1.7;
  for (const sx of [-1, 1]) {
    pts.push(new THREE.Vector3(sx * (portrait ? G.W - 0.2 : G.W + 1.0), -0.4, G.EDGE + 0.5));
    pts.push(new THREE.Vector3(sx * xs, TOP_Y + 0.6, BACK_Z + 1.2));
    pts.push(new THREE.Vector3(sx * xs, G.UY + 2, G.LIP - 0.5));
  }
  return pts;
}
function fitCamera(w, h) {
  const portrait = w / h < 0.9;
  const dir = new THREE.Vector3(0, portrait ? 1.45 : 1.05, 1).normalize();
  const target = new THREE.Vector3(0, 5, -3);
  camera.aspect = w / h;
  camera.fov = portrait ? 46 : 36;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
  const pts = fitPoints(portrait);
  // HUD-safe band in NDC: the back button / mute on top, the winnings pill at the bottom
  const top = portrait ? 58 : 70, bot = portrait ? 76 : 96;
  const mTop = 1 - 2 * top / h, mBot = -1 + 2 * bot / h, mX = 1 - 2 * (portrait ? 2 : 12) / w;
  const span = d => {
    camera.position.copy(target).addScaledVector(dir, d); camera.lookAt(target); camera.updateMatrixWorld();
    let minX = 9, maxX = -9, minY = 9, maxY = -9;
    for (const p of pts) { v3.copy(p).project(camera); minX = Math.min(minX, v3.x); maxX = Math.max(maxX, v3.x); minY = Math.min(minY, v3.y); maxY = Math.max(maxY, v3.y); }
    return { minX, maxX, minY, maxY };
  };
  let lo = 8, hi = 300;
  for (let k = 0; k < 32; k++) {
    const d = (lo + hi) / 2, s = span(d);
    if (Math.max(-s.minX, s.maxX) > mX || s.maxY - s.minY > mTop - mBot) lo = d; else hi = d;
  }
  const s = span(hi);
  const shift = (mTop + mBot) / 2 - (s.minY + s.maxY) / 2;
  camera.setViewOffset(w, h, 0, shift * h / 2, w, h);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function resize() {
  const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, lowEnd ? 1.5 : 2);
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
  post.setSize(w, h, pr);
  fitCamera(w, h);
  pixelScale = h * pr / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
}
addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------ HUD
const ui = { mute: $('muteBtn'), win: $('winNum'), winLbl: $('winLbl'), hint: $('hint'), pops: $('pops') };
let winnings = 0, shownWin = 0, dropped = 0;
function setMuteIcon() { ui.mute.classList.toggle('muted', sound.muted); ui.mute.setAttribute('aria-label', RB.t(sound.muted ? 'soundOff' : 'soundOn')); }
ui.mute.addEventListener('pointerdown', e => e.stopPropagation());
ui.mute.onclick = e => { e.stopPropagation(); sound.init(); RB.setMuted(!sound.muted); };
RB.onMuteChange(m => { sound.setMuted(m); setMuteIcon(); });
RB.onLangChange(l => { setLang(l); document.documentElement.lang = l; refreshTexts(); });
function refreshTexts() { ui.winLbl.textContent = tr('winnings'); ui.hint.textContent = tr('hint'); setMuteIcon(); }
refreshTexts();
const fmt = n => Math.round(n).toLocaleString(RB.getLang());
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
const AIM = G.W - R - 0.15;
function aimFrom(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  let x = null;
  if (ray.ray.intersectPlane(planeField, hit) && hit.z > G.LIP - 1) x = hit.x;
  else if (ray.ray.intersectPlane(planeBack, hit)) x = hit.x;
  if (x != null) aimX = Math.max(-AIM, Math.min(AIM, x));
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
  if (e.code === 'ArrowLeft') aimX = Math.max(-AIM, aimX - 0.8);
  else if (e.code === 'ArrowRight') aimX = Math.min(AIM, aimX + 0.8);
  else if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) { sound.init(); dropCoin(); } e.preventDefault(); }
});

// ------------------------------------------------------------------ tower supply: a toppled tower is replaced
let clock = 0, pendingTowers = 0;
const queue = [];
function later(t, fn) { queue.push({ at: clock + t, fn }); }
function dropTower(delay = 0) {
  pendingTowers++;
  later(delay, () => {
    pendingTowers--;
    const p = sim.towerSpot();
    const n = 20 + ((Math.random() * 21) | 0);
    sim.addTower(p.x, p.z, n, { y: FULL ? 7 : 20, color: 1 + ((Math.random() * (COIN_COLORS.length - 1)) | 0) });
  });
}

// ------------------------------------------------------------------ events from the sim
let lastWinSound = 0;
function handleEvents() {
  for (const ev of sim.events) {
    switch (ev.type) {
      case 'land': sound.clink(Math.min(1, ev.v / 40), ev.x / G.W); break;
      case 'win':
        winnings++; popAcc++; popT = 0.5;
        cab.edgeMat.emissiveIntensity = Math.min(2, cab.edgeMat.emissiveIntensity + 0.25);
        if (clock - lastWinSound > 0.06) { lastWinSound = clock; sound.clink(0.35, ev.x / G.W, true); }
        break;
      case 'tip': sound.creak(ev.x / G.W); break;
      case 'burst': sound.cascade(ev.n, ev.x / G.W); fx.sparkle(ev.x, 2, G.EDGE, 26); break;
      case 'towerLand': if (!ev.quiet) { sound.thunk(ev.x / G.W); fx.sparkle(ev.x, 1, ev.z, 18); } break;
    }
  }
  sim.events.length = 0;
}

// ------------------------------------------------------------------ fresh machine / save
function freshField() {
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
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ w: winnings, f: sim.serialize() })); } catch (_) { /* */ }
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d || !d.f || !d.f.c || d.f.c.length < 20) return false;
    winnings = shownWin = d.w | 0;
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

  for (let i = queue.length - 1; i >= 0; i--) if (queue[i].at <= clock) { const q = queue[i]; queue.splice(i, 1); q.fn(); }

  if (holding) { streamT -= dt; if (streamT <= 0) { streamT = 0.2; dropCoin(); } }
  cab.carriage.position.x += (aimX - cab.carriage.position.x) * Math.min(1, dt * 14);

  const n = Math.max(1, Math.ceil(dt / (1 / 150)));
  for (let i = 0; i < n; i++) sim.step(dt / n);
  handleEvents();

  // keep three towers on the field: each toppled tower is replaced shortly after
  const missing = TOWERS - sim.standingTowers() - pendingTowers;
  for (let i = 0; i < missing; i++) dropTower(1.6 + i * 0.8);

  cab.update(sim, clock);
  fx.update(dt, pixelScale);
  renderCoins();

  if (shownWin < winnings) { shownWin = Math.min(winnings, shownWin + Math.max(1, (winnings - shownWin) * dt * 6)); ui.win.textContent = fmt(shownWin); }
  if (popAcc > 0) { popT -= dt; if (popT <= 0) { popWin(popAcc); popAcc = 0; } }

  post.render(dt);
}
requestAnimationFrame(frame);

window.__cm = { sim, FULL, dropCoin, dropTower, get winnings() { return winnings; } };
