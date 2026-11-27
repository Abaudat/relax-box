// Cozy Knit — save data (local storage, never throws).
// { wip: { [project]: { chart, slots, cells, pos, free } }, done: [{ id, project, chart, cells, t }], shown: { [project]: id }, music, seenCeremony }
import { PROJECT, YARN } from './data.js';
import { setRoomKnit } from '../../../shared/relaxbox.js';

const KEY = 'cozyknit.v1';
let S = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') return { wip: {}, done: [], shown: {}, music: false, seenCeremony: false, ...s };
  } catch (_) { /* fall through */ }
  return { wip: {}, done: [], shown: {}, music: false, seenCeremony: false };
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) { /* private mode */ } }
export const state = () => S;

// cells: Int8Array-ish plain array of yarn indices (-1 = empty) <-> compact string
const CH = '0123456789abcdefghijklmnopqrstuvwxyz';
export const packCells = cells => cells.map(c => c < 0 ? '.' : CH[c]).join('');
export const unpackCells = s => [...s].map(c => c === '.' ? -1 : CH.indexOf(c));

export function wip(project) {
  const w = S.wip[project];
  return w ? { ...w, cells: unpackCells(w.cells) } : null;
}
export function setWip(project, w) {
  if (w) S.wip[project] = { ...w, cells: packCells(w.cells) }; else delete S.wip[project];
  save();
}
export function finishedFor(project) { return S.done.filter(d => d.project === project); }
export function shownFor(project) { return S.done.find(d => d.id === S.shown[project]) || null; }

export function addFinished(project, chart, cells) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  S.done.push({ id, project, chart, cells: packCells(cells), t: Date.now() });
  delete S.wip[project];
  showInRoom(project, id);
  return id;
}
export function showInRoom(project, id) {
  const d = S.done.find(x => x.id === id);
  if (!d) return;
  S.shown[project] = id; save();
  const p = PROJECT[project];
  setRoomKnit(project, { w: p.w, h: p.h, cells: d.cells, palette: YARN.map(y => y.hex) });
}
export function setMusic(on) { S.music = !!on; save(); }
export function setSeenCeremony() { S.seenCeremony = true; save(); }
