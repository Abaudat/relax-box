// Cozy Knit — yarn palette, projects and charts.
// Grids use display coordinates: x left→right, y top→bottom (the piece as it sits in the room).

export const YARN = [
  { id: 'cream', hex: '#f5e9d7' }, { id: 'oat', hex: '#d9c4a0' }, { id: 'butter', hex: '#ecc76e' },
  { id: 'amber', hex: '#f2a65a' }, { id: 'rose', hex: '#c97b6b' }, { id: 'plum', hex: '#8a5873' },
  { id: 'sage', hex: '#8fa882' }, { id: 'teal', hex: '#4f7c7a' }, { id: 'blue', hex: '#7f9db8' },
  { id: 'wood', hex: '#6b4630' }, { id: 'charcoal', hex: '#4a3b33' }, { id: 'night', hex: '#2b1d16' },
];
const Y = Object.fromEntries(YARN.map((y, i) => [y.id, i]));

const rows = (...r) => (x, y) => r[y][x];
const P = (cx, cy, r, x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

// ---------------------------------------------------------------- bunting geometry: 5 pennants of 8, tapering to 1
export const PENNANTS = 5, PEN_W = 8, PEN_H = 8;
export function pennantCell(x, y) {
  const lx = x % PEN_W, s = Math.floor(y / 2);
  return lx >= s && lx < s + PEN_W - y;
}

// ---------------------------------------------------------------- charts
// cell(x, y) -> slot letter ('A'..'D'); slots: default yarn per slot
export const PROJECTS = [
  {
    id: 'mugcozy', w: 14, h: 8, minutes: 2,
    charts: [
      { id: 'paw', slots: [Y.cream, Y.rose], cell: rows(
        'AAAAAAAAAAAAAA',
        'AAAAABABABAAAA',
        'AAAAABABABAAAA',
        'AAAAAAAAAAAAAA',
        'AAAAAABBBAAAAA',
        'AAAAABBBBBAAAA',
        'AAAAABBBBBAAAA',
        'AAAAAAAAAAAAAA') },
      { id: 'raindrop', slots: [Y.blue, Y.cream, Y.teal], cell: (x, y) => {
        if (y === 0 || y === 7) return 'C';
        const k = Math.floor(x / 7), lx = x % 7, cx = 3, oy = k % 2 ? 2 : 1, dy = y - oy;
        if (dy === 0 && lx === cx) return 'B';
        if ((dy === 1 || dy === 2) && Math.abs(lx - cx) <= 1) return 'B';
        if (dy === 3 && lx === cx) return 'B';
        return 'A';
      } },
      { id: 'stripes', slots: [Y.oat, Y.teal, Y.amber], cell: (x, y) => (y === 1 || y === 6) ? 'B' : (y === 3 || y === 4) ? 'C' : 'A' },
    ],
  },
  {
    id: 'coaster', w: 12, h: 12, minutes: 3,
    charts: [
      { id: 'heart', slots: [Y.cream, Y.rose, Y.wood], cell: (x, y) => (x === 0 || y === 0 || x === 11 || y === 11) ? 'C' : rows(
        'AAAAAAAAAAAA',
        'AAAAAAAAAAAA',
        'AABBAAAABBAA',
        'AABBBAABBBAA',
        'ABBBBBBBBBBA',
        'ABBBBBBBBBBA',
        'ABBBBBBBBBBA',
        'AABBBBBBBBAA',
        'AAABBBBBBAAA',
        'AAAABBBBAAAA',
        'AAAAABBAAAAA',
        'AAAAAAAAAAAA')(x, y) },
      { id: 'checker', slots: [Y.oat, Y.sage], cell: (x, y) => (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 'B' : 'A' },
      { id: 'star', slots: [Y.teal, Y.butter], cell: rows(
        'AAAAAAAAAAAA',
        'AAAAABBAAAAA',
        'AAAAABBAAAAA',
        'AAAABBBBAAAA',
        'ABBBBBBBBBBA',
        'AABBBBBBBBAA',
        'AAABBBBBBAAA',
        'AAABBBBBBAAA',
        'AABBBAABBBAA',
        'AABBAAAABBAA',
        'ABAAAAAAAABA',
        'AAAAAAAAAAAA') },
    ],
  },
  {
    id: 'bunting', w: PENNANTS * PEN_W, h: PEN_H, minutes: 4, shape: 'bunting',
    charts: [
      { id: 'alternating', slots: [Y.rose, Y.butter, Y.teal], cell: (x, y) => { const k = Math.floor(x / PEN_W); return k % 3 === 0 ? 'A' : k % 3 === 1 ? 'B' : 'C'; } },
      { id: 'ombre', slots: [Y.cream, Y.amber, Y.rose], cell: (x, y) => y < 3 ? 'A' : y < 6 ? 'B' : 'C' },
      { id: 'dots', slots: [Y.sage, Y.blue, Y.cream], cell: (x, y) => {
        const k = Math.floor(x / PEN_W), lx = x % PEN_W;
        if ((y === 1 || y === 2) && (lx === 3 || lx === 4)) return 'C';
        return k % 2 ? 'B' : 'A';
      } },
    ],
  },
  {
    id: 'scarf', w: 10, h: 44, minutes: 8,
    charts: [
      { id: 'fairisle', slots: [Y.cream, Y.teal, Y.rose], cell: (x, y) => {
        const band = y < 10 ? y : y >= 34 ? 43 - y : -1;
        if (band < 0) return (y - 10) % 6 === 2 ? 'B' : 'A';
        if (band === 0 || band === 8) return 'C';
        if (band === 1 || band === 7 || band === 9) return 'A';
        const d = ['AABAA', 'ABABA', 'BAAAB', 'ABABA', 'AABAA'][band - 2];
        return d[x % 5];
      } },
      { id: 'stripes', slots: [Y.amber, Y.cream, Y.rose, Y.cream], cell: (x, y) => 'ABCD'[Math.floor(y / 4) % 4] },
      { id: 'cats', slots: [Y.sage, Y.amber, Y.night], cell: (x, y) => {
        const k = y % 11 - 2;
        if (k < 0 || k > 7) return 'A';
        return ['ABAAAAAABA', 'ABBAAAABBA', 'ABBBBBBBBA', 'ABCBBBBCBA', 'ABBBCCBBBA', 'ABBBBBBBBA', 'AABBBBBBAA', 'AAAAAAAAAA'][k][x];
      } },
    ],
  },
  {
    id: 'blanket', w: 22, h: 22, minutes: 9,
    charts: [
      { id: 'fish', slots: [Y.blue, Y.amber, Y.cream], cell: (x, y) => {
        if (x === 0 || y === 0 || x === 21 || y === 21) return 'C';
        const F = ['B..BBBB..', 'BBBBBBBB.', '.BBBBBCBB', 'BBBBBBBB.', 'B..BBBB..'];
        for (const [fx, fy] of [[1, 2], [12, 2], [6, 9], [1, 15], [12, 15]]) {
          const lx = x - fx, ly = y - fy;
          if (lx >= 0 && lx < 9 && ly >= 0 && ly < 5 && F[ly][lx] !== '.') return F[ly][lx];
        }
        if ((x === 11 && y === 1) || (x === 20 && y === 8) || (x === 3 && y === 9) || (x === 10 && y === 20)) return 'C';
        return 'A';
      } },
      { id: 'patchwork', slots: [Y.rose, Y.oat, Y.sage, Y.butter], cell: (x, y) => {
        const px = Math.min(2, Math.floor(x * 3 / 22)), py = Math.min(2, Math.floor(y * 3 / 22));
        return 'ABCDCADBA'[px + py * 3] || 'A';
      } },
      { id: 'moon', slots: [Y.teal, Y.butter, Y.cream], cell: (x, y) => {
        if (P(9, 10, 6.2, x, y) && !P(11.5, 8, 5.6, x, y)) return 'B';
        for (const [sx, sy, big] of [[16, 4, 1], [18, 13, 0], [4, 18, 1], [14, 18, 0], [19, 19, 0], [3, 3, 0], [13, 15, 0], [19, 8, 0]]) {
          if (x === sx && y === sy) return 'C';
          if (big && Math.abs(x - sx) + Math.abs(y - sy) === 1) return 'C';
        }
        return 'A';
      } },
    ],
  },
];
export const PROJECT = Object.fromEntries(PROJECTS.map(p => [p.id, p]));

/** Does this project have a stitch at (x, y)? */
export function hasCell(p, x, y) { return p.shape === 'bunting' ? pennantCell(x, y) : true; }

/**
 * Knitting order: list of segments (one per cast-on piece). Each segment is a list of rows; each row a list of [x, y].
 * Rectangles are knitted from the bottom edge up; pennants from their wide top edge down to the tip.
 */
export function knitOrder(p) {
  if (p.shape === 'bunting') {
    const segs = [];
    for (let k = 0; k < PENNANTS; k++) {
      const rs = [];
      for (let y = 0; y < PEN_H; y++) {
        const r = [];
        for (let lx = 0; lx < PEN_W; lx++) if (pennantCell(k * PEN_W + lx, y)) r.push([k * PEN_W + lx, y]);
        rs.push(r);
      }
      segs.push(rs);
    }
    return segs;
  }
  const rs = [];
  for (let y = p.h - 1; y >= 0; y--) rs.push(Array.from({ length: p.w }, (_, x) => [x, y]));
  return [rs];
}
export function stitchCount(p) { return knitOrder(p).reduce((n, s) => n + s.reduce((m, r) => m + r.length, 0), 0); }
