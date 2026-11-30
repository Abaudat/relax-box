// Relax Box — hub: the rainy-evening room and its shelf of games.
import { GAMES } from '../shared/games.js';
import { getOrder, isMuted, setMuted, onMuteChange, getLang, setLang, onLangChange, LANGS, t, pick } from '../shared/relaxbox.js';
import { Live } from './live.js';
import { Sound } from './sound.js';

const $ = s => document.querySelector(s);
const room = $('#room'), stage = $('#stage'), img = $('#plate img'), shelf = $('#shelf');
const catBtn = $('#cat'), catImg = $('#cat img'), card = $('#card'), fade = $('#fade');
const muteBtn = $('#mute'), langSel = $('#lang');
const portraitMQ = matchMedia('(max-aspect-ratio: 9/10)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const sound = new Sound(isMuted());
const live = new Live($('#live'), reduced);
let layout = null, F = null, key = portraitMQ.matches ? 'portrait' : 'landscape';
let stylised = false;

// ---------- layout ----------
// Built-in stand-in used if assets/room/layout.json is missing or malformed.
function defaultFrame(portrait) {
  const grid = (x0, dx, ys, n, w, h) => ys.flatMap(y => Array.from({ length: n }, (_, i) => ({ x: x0 + i * dx, y, w, h })));
  return portrait ? {
    w: 1080, h: 1920, window: [[.22, .07], [.78, .065], [.79, .30], [.21, .305]],
    lamp: { x: .86, y: .7, r: .34 }, steam: { x: .25, y: .8 }, cat: { x: .4, y: .73, w: .32, h: .12, frames: [] },
    slots: grid(.17, .17, [.385, .525], 4, .145, .1), fillers: [],
  } : {
    w: 1920, h: 1080, window: [[.08, .1], [.29, .09], [.3, .56], [.07, .57]],
    lamp: { x: .8, y: .36, r: .22 }, steam: { x: .7, y: .73 }, cat: { x: .75, y: .7, w: .15, h: .15, frames: [] },
    slots: grid(.36, .06, [.25, .52], 5, .052, .17), fillers: [],
  };
}
const validFrame = f => f && f.w > 0 && f.h > 0 && Array.isArray(f.slots);

async function loadLayout() {
  try {
    const r = await fetch('assets/room/layout.json', { cache: 'no-cache' });
    if (r.ok) {
      const j = await r.json();
      if (validFrame(j.portrait) && validFrame(j.landscape)) return j;
    }
  } catch (_) { /* fall through */ }
  return { portrait: defaultFrame(true), landscape: defaultFrame(false), fallback: true };
}

// Cover transform: the stage is the plate scaled by s = max(W/w, H/h) and centred, so every
// normalised (u, v) image coordinate lands at screen (dx + u*w*s, dy + v*h*s). Everything on the
// stage (slots, cat, live canvas) is positioned in % of the stage, so it stays glued to the art.
function fit() {
  if (!F) return;
  const W = room.clientWidth, H = room.clientHeight;
  // Fit the diorama itself (not the whole plate) inside the screen; the plate's dark margins
  // match the page background, so any leftover space blends in seamlessly.
  const c = F.content || (F.h > F.w ? { w: 1, h: 0.8 } : { w: 0.74, h: 1 });
  const s = Math.min(W / (F.w * c.w), H / (F.h * c.h));
  const sw = Math.round(F.w * s), sh = Math.round(F.h * s);
  stage.style.width = sw + 'px'; stage.style.height = sh + 'px';
  live.resize(sw, sh);
  if (stylised) drawDecorNow();
  if (cardFor) placeCard();
}
const place = (el, r) => {
  el.style.left = r.x * 100 + '%'; el.style.top = r.y * 100 + '%';
  el.style.width = r.w * 100 + '%'; el.style.height = r.h * 100 + '%';
};

function applyFraming() {
  F = layout[key];
  if (F.placeholder) stage.style.backgroundImage = `url("${F.placeholder}")`;
  syncPlateSources();
  fit();
  live.setFrame(F);
  buildShelf();
  buildCat();
}

// ---------- plate ----------
// index.html ships <source>s with the default paths so the plate starts downloading before
// layout.json arrives; if a framing lists other paths ("plate": {avif, webp}), switch to them.
function syncPlateSources() {
  const pic = $('#plate');
  let changed = false;
  for (const k of ['portrait', 'landscape']) {
    const want = layout[k].plate, isP = k === 'portrait';
    if (!want || !(want.avif || want.webp)) continue;
    for (const t of isP ? ['avif', 'webp'] : ['avif']) { // landscape WebP is the <img> itself
      const url = want[t];
      let s = pic.querySelector(`source[type="image/${t}"]${isP ? '[media]' : ':not([media])'}`);
      if (!url) { if (s) s.remove(); continue; }
      if (!s) { s = document.createElement('source'); s.type = 'image/' + t; if (isP) s.media = '(max-aspect-ratio: 9/10)'; pic.insertBefore(s, isP ? (pic.querySelector('source:not([media])') || img) : img); }
      if (s.getAttribute('srcset') !== url) { s.setAttribute('srcset', url); changed = true; }
    }
    if (!isP && want.webp && img.getAttribute('src') !== want.webp) { img.setAttribute('src', want.webp); changed = true; }
  }
  // the default paths may have failed already: give the layout's paths a chance
  if (changed && stylised) {
    stylised = false; stage.classList.remove('stylised');
    setTimeout(() => { if (img.complete) { if (img.naturalWidth) onPlate(); else onPlateError(); } }, 60);
  }
}
function onPlate() { stage.classList.add('plate-ok'); setStylised(false); }
function onPlateError() {
  // AVIF missing (or undecodable)? drop those sources and let <picture> fall back to WebP
  const avif = document.querySelectorAll('#plate source[type="image/avif"]');
  if (avif.length) { avif.forEach(s => s.remove()); return; }
  setStylised(true);
}
img.addEventListener('load', onPlate);
img.addEventListener('error', onPlateError);

let decorMod = null;
function setStylised(on) {
  stylised = on;
  stage.classList.toggle('stylised', on);
  if (on) {
    import('./decor.js').then(m => { decorMod = m; drawDecorNow(); });
    if (F) buildShelf();
  }
}
function drawDecorNow() { if (decorMod && F) decorMod.drawDecor($('#decor'), F); }

// ---------- shelf ----------
let fillerList = null;
function probeFillers() { // only used when layout.json doesn't list its fillers
  if (fillerList) return fillerList;
  return (fillerList = (async () => {
    const out = [];
    for (let n = 0; n < 16; n++) {
      const src = `assets/room/filler-${n}.webp`;
      const ok = await new Promise(res => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = src; });
      if (!ok) break;
      out.push(src);
    }
    return out;
  })());
}

let selected = null, lastPointer = '';
function buildShelf() {
  hideCard(true);
  shelf.textContent = '';
  shelf.classList.toggle('exact', !!F.box);
  const games = getOrder(GAMES);
  if (games.length > F.slots.length) console.warn('Relax Box: more games than shelf slots');
  shelf.style.setProperty('--n', games.length);
  const empties = [], tagLayer = [];
  F.slots.forEach((s, i) => {
    if (i < games.length) { const b = makeBox(games[i], s, F.box ? F.box.replace('{id}', games[i].id) : games[i].box); b.style.setProperty('--i', i); shelf.appendChild(b); tagLayer.push(b._tagSlot); if (i === 0) addHint(b); return; }
    const el = document.createElement('div');
    el.className = 'slot'; el.setAttribute('aria-hidden', 'true'); place(el, s);
    shelf.appendChild(el); empties.push([el, i]);
  });
  for (const t of tagLayer) shelf.appendChild(t); // name tags above every box
  const fill = list => {
    for (const [el, i] of empties) {
      if (list.length) {
        const im = new Image(); im.alt = ''; im.draggable = false; im.decoding = 'async';
        im.onerror = () => { im.remove(); if (stylised) stylisedFiller(el, i); };
        im.src = list[i % list.length]; el.appendChild(im);
      } else if (stylised) stylisedFiller(el, i);
    }
  };
  if (Array.isArray(F.fillers)) fill(F.fillers); else probeFillers().then(fill);
}
function stylisedFiller(el, i) { el.classList.add('books', ['a', 'alt', 'plant'][i % 3]); }

function makeBox(game, s, src) {
  const el = document.createElement('button');
  el.className = 'slot box'; el.type = 'button'; el.dataset.id = game.id;
  place(el, s);
  el.style.setProperty('--box', game.color || '');
  const im = new Image(); im.alt = ''; im.draggable = false; im.decoding = 'async';
  im.onerror = () => el.classList.add('noimg');
  im.src = src;
  const fb = document.createElement('span'); fb.className = 'fallback';
  el.append(im, fb);
  const ts = document.createElement('div'); ts.className = 'slot tagslot'; ts.setAttribute('aria-hidden', 'true'); place(ts, s); el._tagSlot = ts;
  labelBox(el, game);
  el.addEventListener('pointerdown', e => { lastPointer = e.pointerType; });
  el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !opening) showCard(el, game); });
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !selected) hideCardSoon(); });
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) showCard(el, game); });
  el.addEventListener('blur', () => { if (!selected) hideCardSoon(); });
  el.addEventListener('click', () => {
    sound.start();
    if ((lastPointer === 'touch' || lastPointer === 'pen') && selected !== game.id) { select(el, game); return; }
    open(el, game);
  });
  return el;
}
function labelBox(el, game) {
  const g = GAMES.find(x => x.id === game.id) || game;
  el.setAttribute('aria-label', `${pick(g.name)} — ${pick(g.desc)}`);
  el.querySelector('.fallback').textContent = pick(g.name);
  const host = el._tagSlot || el;
  let tag = host.querySelector('.tag');
  if (!tag) { tag = document.createElement('span'); tag.className = 'tag'; tag.setAttribute('aria-hidden', 'true'); host.appendChild(tag); }
  tag.textContent = pick(g.name);
}
const HINT_KEY = 'relaxbox.openedOnce';
const hintWanted = () => { try { return !localStorage.getItem(HINT_KEY); } catch (_) { return true; } };
function addHint(el) {
  if (!hintWanted() || shelf.querySelector('.hint')) return;
  const h = document.createElement('span'); h.className = 'hint'; h.setAttribute('aria-hidden', 'true');
  h.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  el.appendChild(h);
}

function select(el, game) {
  for (const b of shelf.querySelectorAll('.box.sel')) b.classList.remove('sel');
  selected = game.id; el.classList.add('sel');
  sound.tok(0.6);
  showCard(el, game);
}
function deselect() {
  selected = null;
  for (const b of shelf.querySelectorAll('.box.sel')) b.classList.remove('sel');
  hideCard();
}

// ---------- card ----------
let cardFor = null, hideTimer = 0;
const cardTitle = card.querySelector('h2'), cardText = card.querySelector('p'), cardPlay = card.querySelector('button');
function showCard(el, game) {
  clearTimeout(hideTimer);
  cardFor = { el, game };
  cardTitle.textContent = pick(game.name);
  cardText.textContent = pick(game.desc);
  cardPlay.textContent = t('play');
  card.hidden = false;
  placeCard();
  requestAnimationFrame(() => card.classList.add('show'));
}
function placeCard() {
  const r = cardFor.el.getBoundingClientRect();
  const W = innerWidth, H = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight, m = 12;
  const cx = r.left + r.width / 2;
  const x = Math.max(m, Math.min(W - cw - m, cx - cw / 2));
  let y = r.top - ch - 14, below = false;
  if (y < 64) { y = Math.min(H - ch - m, r.bottom + 14); below = true; }
  card.style.left = x + 'px'; card.style.top = y + 'px';
  card.style.setProperty('--ax', Math.max(18, Math.min(cw - 18, cx - x)) + 'px');
  card.classList.toggle('below', below);
}
function hideCard(now) {
  clearTimeout(hideTimer);
  cardFor = null;
  card.classList.remove('show');
  if (now) card.hidden = true;
  else hideTimer = setTimeout(() => { if (!cardFor) card.hidden = true; }, 220);
}
function hideCardSoon() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => { if (!card.matches(':hover') && !card.contains(document.activeElement)) hideCard(); }, 160);
}
card.addEventListener('pointerenter', () => clearTimeout(hideTimer));
card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !selected) hideCardSoon(); });
card.addEventListener('focusout', e => { if (!selected && !card.contains(e.relatedTarget) && e.relatedTarget !== cardFor?.el) hideCardSoon(); });
cardPlay.addEventListener('click', () => { if (cardFor) { sound.start(); open(cardFor.el, cardFor.game); } });

// tapping the room (not a box / the card / controls) clears the selection
room.addEventListener('pointerdown', e => { if (selected && !e.target.closest('.box')) deselect(); });
addEventListener('keydown', e => {
  lastPointer = '';
  if (e.key === 'Escape') deselect();
});

// ---------- open a game ----------
let opening = false;
function open(el, game) {
  try { localStorage.setItem(HINT_KEY, '1'); } catch (_) {}
  if (opening) return;
  opening = true;
  hideCard();
  sound.tok(1);
  el.classList.add('pull');
  const link = document.createElement('link'); link.rel = 'prefetch'; link.href = `games/${game.id}/`; document.head.appendChild(link);
  setTimeout(() => { fade.classList.add('on'); sound.fadeOut(0.7); }, reduced ? 0 : 340);
  setTimeout(() => { location.href = `games/${game.id}/`; }, reduced ? 380 : 1050);
}
// coming back through the browser's back/forward cache: reset and re-sort the shelf
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  opening = false; selected = null;
  fade.classList.remove('on');
  if (F) buildShelf();
  sound.resume();
});

// ---------- cat ----------
let catFrames = [], catTimer = 0, purrUntil = 0, catPurrImg = null;
function buildCat() {
  clearInterval(catTimer);
  const c = F.cat;
  if (!c) { catBtn.hidden = true; return; }
  catBtn.hidden = false; place(catBtn, c);
  catFrames = Array.isArray(c.frames) ? c.frames.slice() : [];
  catPurrImg = c.purr || null;
  catBtn.classList.toggle('noart', !catFrames.length);
  catImg.hidden = !catFrames.length;
  if (!catFrames.length) return;
  for (const src of [...catFrames, catPurrImg].filter(Boolean)) { const p = new Image(); p.src = src; }
  catImg.onerror = () => { catImg.hidden = true; catBtn.classList.add('noart'); clearInterval(catTimer); };
  // slow ping-pong through the sleeping frames
  const seq = catFrames.length > 2 ? [...catFrames.keys(), ...[...catFrames.keys()].slice(1, -1).reverse()] : [...catFrames.keys()];
  let k = 0;
  const tick = () => {
    const purring = performance.now() < purrUntil;
    const src = purring && catPurrImg ? catPurrImg : catFrames[seq[k++ % seq.length]];
    if (catImg.getAttribute('src') !== src) catImg.src = src;
  };
  tick();
  catTimer = setInterval(tick, reduced ? 900 : 500);
}
catBtn.addEventListener('click', () => {
  sound.start();
  sound.purr(2.5);
  purrUntil = performance.now() + 2500;
  if (catPurrImg && !catImg.hidden) catImg.src = catPurrImg;
  catBtn.classList.add('purr');
  setTimeout(() => { if (performance.now() >= purrUntil - 20) catBtn.classList.remove('purr'); }, 2500);
});

// ---------- controls ----------
for (const [code, name] of LANGS) langSel.add(new Option(name, code));
langSel.value = getLang();
langSel.addEventListener('change', () => setLang(langSel.value));
onLangChange(() => { langSel.value = getLang(); refreshTexts(); });

function setMuteUI(m) {
  muteBtn.classList.toggle('muted', m);
  muteBtn.setAttribute('aria-pressed', String(m));
  muteBtn.setAttribute('aria-label', m ? t('soundOff') : t('soundOn'));
  muteBtn.title = muteBtn.getAttribute('aria-label');
}
muteBtn.addEventListener('click', () => { setMuted(!isMuted()); sound.start(); });
onMuteChange(m => { sound.setMuted(m); setMuteUI(m); });

function refreshTexts() {
  document.documentElement.lang = getLang();
  langSel.parentElement.title = t('language');
  langSel.setAttribute('aria-label', t('language'));
  setMuteUI(isMuted());
  shelf.setAttribute('role', 'group');
  shelf.setAttribute('aria-label', t('shelf'));
  catBtn.setAttribute('aria-label', t('cat'));
  for (const el of shelf.querySelectorAll('.box')) labelBox(el, { id: el.dataset.id });
  if (cardFor) showCard(cardFor.el, cardFor.game);
}

// first interaction anywhere starts the ambience (browser autoplay rule)
const kick = () => sound.start();
addEventListener('pointerdown', kick, { once: true, capture: true });
addEventListener('keydown', kick, { once: true, capture: true });

// ---------- boot ----------
refreshTexts();
if (img.complete) { if (img.naturalWidth) onPlate(); else onPlateError(); }
layout = await loadLayout();
applyFraming();
live.start();
addEventListener('resize', fit);
portraitMQ.addEventListener('change', () => { key = portraitMQ.matches ? 'portrait' : 'landscape'; applyFraming(); });
if (/[?&]debug/.test(location.search)) { live.debug = true; window.__rb = { layout, get F() { return F; }, live, sound }; }
