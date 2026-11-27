// Relax Box — shared module used by the hub and every game.
// Last-played order, shared mute, shared language, "Back to the room" button, shared strings.

const K_PLAYED = 'relaxbox.lastPlayed';
const K_MUTED = 'relaxbox.muted';
const K_LANG = 'relaxbox.lang';

// Site root (where index.html of the hub lives), derived from this file's own URL so it
// works at / locally and at /relax-box/ on GitHub Pages, from any depth.
export const ROOT_URL = new URL('../', import.meta.url).href;

// ---------- storage (never throws) ----------
function sget(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }
function sset(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* private mode etc. */ } }

// ---------- last played ----------
export function getLastPlayed() {
  try { const m = JSON.parse(sget(K_PLAYED) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (_) { return {}; }
}
export function recordPlayed(gameId) {
  const m = getLastPlayed();
  m[gameId] = Date.now();
  sset(K_PLAYED, JSON.stringify(m));
}
/** Most recently played first; never-played games follow in catalogue order. */
export function getOrder(catalogue) {
  const m = getLastPlayed();
  return catalogue
    .map((g, i) => ({ g, i, t: +m[g.id] || 0 }))
    .sort((a, b) => (b.t - a.t) || (a.i - b.i))
    .map(e => e.g);
}

// ---------- knitted pieces shown in the room (written by Cozy Knit, drawn by the hub) ----------
// piece: { w, h, cells: one char per cell, row-major from the top-left ('0'-'9','a'-'z' = palette index, '.' = none), palette: ['#hex', ...] }
const K_KNITS = 'relaxbox.roomKnits';
export function getRoomKnits() {
  try { const m = JSON.parse(sget(K_KNITS) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (_) { return {}; }
}
export function setRoomKnit(spot, piece) {
  const m = getRoomKnits();
  if (piece) m[spot] = piece; else delete m[spot];
  sset(K_KNITS, JSON.stringify(m));
}

// ---------- mute ----------
export const MUTE_EVENT = 'relaxbox:mute';
export function isMuted() { return sget(K_MUTED) === '1'; }
export function setMuted(muted) {
  muted = !!muted;
  sset(K_MUTED, muted ? '1' : '0');
  dispatchEvent(new CustomEvent(MUTE_EVENT, { detail: { muted } }));
}
export function onMuteChange(fn) {
  const h = e => fn(e.detail.muted);
  addEventListener(MUTE_EVENT, h);
  return () => removeEventListener(MUTE_EVENT, h);
}

// ---------- language ----------
export const LANG_EVENT = 'relaxbox:lang';
export const LANGS = [
  ['en', 'English'], ['es', 'Español'], ['fr', 'Français'],
  ['ja', '日本語'], ['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文'],
];
const CODES = LANGS.map(l => l[0]);

export function detectLang() {
  const list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
  for (const l of list) {
    const low = String(l).toLowerCase();
    if (low.startsWith('zh')) return /hant|tw|hk|mo/.test(low) ? 'zh-Hant' : 'zh-Hans';
    const p = low.slice(0, 2);
    if (CODES.includes(p)) return p;
  }
  return 'en';
}
export function getLang() {
  const s = sget(K_LANG);
  return CODES.includes(s) ? s : detectLang();
}
export function setLang(lang) {
  if (!CODES.includes(lang)) return;
  sset(K_LANG, lang);
  document.documentElement.lang = lang;
  dispatchEvent(new CustomEvent(LANG_EVENT, { detail: { lang } }));
}
export function onLangChange(fn) {
  const h = e => fn(e.detail.lang);
  addEventListener(LANG_EVENT, h);
  return () => removeEventListener(LANG_EVENT, h);
}
/** Pick the current language's value from a {en, es, ...} map. */
export function pick(map, lang = getLang()) { return map[lang] ?? map.en; }

// other tabs (e.g. hub open while a game toggles mute) stay in sync
addEventListener('storage', e => {
  if (e.key === K_MUTED) dispatchEvent(new CustomEvent(MUTE_EVENT, { detail: { muted: e.newValue === '1' } }));
  else if (e.key === K_LANG && CODES.includes(e.newValue)) dispatchEvent(new CustomEvent(LANG_EVENT, { detail: { lang: e.newValue } }));
});

// ---------- shared strings ----------
const S = {
  en: { back: 'Back to the room', play: 'Play', soundOn: 'Sound on', soundOff: 'Sound off', language: 'Language',
    shelf: 'Game shelf', cat: 'The cat — tap to pet', opening: 'Opening…', title: 'Relax Box',
    tagline: 'A rainy-evening room that’s always open.' },
  es: { back: 'Volver a la habitación', play: 'Jugar', soundOn: 'Sonido activado', soundOff: 'Sonido desactivado', language: 'Idioma',
    shelf: 'Estante de juegos', cat: 'El gato — tócalo para acariciarlo', opening: 'Abriendo…', title: 'Relax Box',
    tagline: 'Una habitación de tarde lluviosa, siempre abierta.' },
  fr: { back: 'Retour à la pièce', play: 'Jouer', soundOn: 'Son activé', soundOff: 'Son coupé', language: 'Langue',
    shelf: 'Étagère de jeux', cat: 'Le chat — touchez pour le caresser', opening: 'Ouverture…', title: 'Relax Box',
    tagline: 'Une pièce de soirée pluvieuse, toujours ouverte.' },
  ja: { back: 'お部屋にもどる', play: 'あそぶ', soundOn: 'サウンドオン', soundOff: 'サウンドオフ', language: '言語',
    shelf: 'ゲームの棚', cat: 'ねこ — タップしてなでる', opening: 'ひらいています…', title: 'Relax Box',
    tagline: 'いつでも開いている、雨の夜のお部屋。' },
  'zh-Hans': { back: '回到房间', play: '开始', soundOn: '声音已开', soundOff: '声音已关', language: '语言',
    shelf: '游戏架', cat: '小猫——点一下摸摸它', opening: '正在打开…', title: 'Relax Box',
    tagline: '一间永远开着门的雨夜小屋。' },
  'zh-Hant': { back: '回到房間', play: '開始', soundOn: '聲音已開', soundOff: '聲音已關', language: '語言',
    shelf: '遊戲架', cat: '小貓——點一下摸摸牠', opening: '正在開啟…', title: 'Relax Box',
    tagline: '一間永遠開著門的雨夜小屋。' },
};
export function t(key, lang = getLang()) { return (S[lang] && S[lang][key]) ?? S.en[key] ?? key; }

// ---------- "Back to the room" ----------
const BACK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Adds a cozy "Back to the room" link (top-left, safe-area aware). Needs shared/theme.css. */
export function injectBackButton({ parent = document.body } = {}) {
  let a = document.querySelector('a.rb-back');
  if (!a) {
    a = document.createElement('a');
    a.className = 'rb-btn rb-back';
    a.href = ROOT_URL;
    a.innerHTML = BACK_ICON + '<span></span>';
    // don't let game input handlers (joysticks, drag) swallow the tap
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) a.addEventListener(ev, e => e.stopPropagation(), { passive: true });
    parent.appendChild(a);
  }
  const label = () => { a.lastChild.textContent = t('back'); };
  label();
  onLangChange(label);
  return a;
}
