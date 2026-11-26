// Purrdozer — tuning & layout constants

export const ZONE_LEN = 86; // distance (in "s", north) between zone origins

// Layout of a zone in local coordinates: x (east), s (north, world z = -(k*ZONE_LEN + s))
export const LAYOUT = {
  F: { x0: -18, x1: 18, s0: 0, s1: 44 },      // field island
  field: { cs: 13.5, maxRx: 16.2, maxRs: 11.2 }, // gem blob
  crusher: { x0: -4, x1: 4, s0: 28.3, s1: 29.7, pillarW: 1.2 },
  bridge: { s0: 44, s1: 54 },                  // internal bridge
  P: { x0: -15, x1: 15, s0: 54, s1: 74 },       // pad island
  nz: { s0: 74, s1: 86, w: 6 },                 // bridge to next zone
  belt: { x0: 8.4, x1: 11.6, s0: 34, s1: 58 },  // conveyor lane (crosses the chasm)
};

// Zone colours are toned to sit in the Relax Box palette (deep brown, wood, amber, teal, rose)
// while keeping each zone's identity.
export const ZONES = [
  { id: 'quarry', value: 1, gemR: 0.26, gemCount: 1400, gem: 'marble', gemColor: 0x2f78c8, gemEmissive: 0x061a38,
    ground: 0x8e6a52, ground2: 0x806048, side: 0x5a3b2a, rim: 0x9c6c52, rocks: true, abyss: 0x24150e, fog: 0x3a281e,
    pillar: 0xc97b6b, decor: 'quarry' },
  { id: 'lava', value: 10, gemR: 0.31, gemCount: 1300, gem: 'crystal', gemColor: 0xe0506a, gemEmissive: 0x6a1226,
    ground: 0x4c3c35, ground2: 0x43352e, side: 0x281d18, rim: 0x5e4a40, rocks: true, abyss: 0xf2662a, lava: true, fog: 0x45251b,
    smoke: 0xf5dcc8, pillar: 0xf2894a, decor: 'lava' },
  { id: 'ice', value: 100, gemR: 0.36, gemCount: 1200, gem: 'orb', gemColor: 0xf2f2ee, gemEmissive: 0x000000,
    ground: 0x4d6c6b, ground2: 0x45625f, side: 0x273c3c, rim: 0x86aaa5, rocks: true, abyss: 0x10282a, fog: 0x2a4442,
    smoke: 0xbcd8d2, pillar: 0x6fb3ab, decor: 'ice' },
  { id: 'jungle', value: 1000, gemR: 0.42, gemCount: 1100, gem: 'emerald', gemColor: 0x2fae6a, gemEmissive: 0x064a26,
    ground: 0x6f7650, ground2: 0x636a46, side: 0x404530, rim: 0x8f8f78, rocks: true, abyss: 0x16281a, fog: 0x354531,
    smoke: 0xdcecd0, pillar: 0xd6b16a, decor: 'jungle' },
  { id: 'vault', value: 10000, gemR: 0.5, gemCount: 1000, gem: 'nugget', gemColor: 0xffc23a, gemEmissive: 0x3a2000,
    ground: 0x6a3a2e, ground2: 0x5e3327, side: 0x2e1b14, rim: 0xe0b043, abyss: 0x1a0f0a, fog: 0x2b1d16,
    pillar: 0xe0b043, decor: 'vault' },
];

export const COIN_R = 0.24;

// Upgrade tables (global levels)
export const BLADE_W = [2.6, 3.5, 4.4, 5.3, 6.2, 7.1];
export const SPEEDS = [5.6, 6.6, 7.6, 8.6];
export const MULTS = [10, 20, 30, 50];
export const BRIDGE_W = [3.2, 4.6, 6.0, 7.4];

export const UPG = {
  blade: { max: 5, base: 120, growth: 1.55 },
  speed: { max: 3, base: 100, growth: 1.9 },
  crusher: { max: 3, base: 450, growth: 2.0 },
  bridge: { max: 3, base: 160, growth: 1.7 },
};

// Coins are worth one zone-value unit each and a trip hauls a few dozen of them,
// so prices are scaled to "trips", rounded to friendly numbers.
const PRICE_SCALE = 1 / 6;
function nice(n) {
  if (n < 20) return Math.max(1, Math.round(n));
  const p = Math.pow(10, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p / 5) * 5 * p;
}

export function upgradeCost(type, level, zone) {
  const v = ZONES[zone].value;
  let c;
  if (type === 'conveyor') c = 500;
  else if (type === 'next') c = 2500 + 1500 * zone;
  else if (type === 'statue') c = 14000;
  else { const u = UPG[type]; c = u.base * Math.pow(u.growth, level); }
  return nice(c * PRICE_SCALE) * v;
}

// Pads on the pad island (local coords)
export const PADS = [
  { type: 'blade', x: -10.5, s: 60.5, size: 4.4, color: '#e8893a' },
  { type: 'speed', x: -10.5, s: 67.8, size: 4.4, color: '#4f9c98' },
  { type: 'bridge', x: -4.2, s: 69.6, size: 4.4, color: '#a8703f' },
  { type: 'next', x: 4.6, s: 69.4, size: 5.0, color: '#6aa35a' },
  { type: 'crusher', x: 10.6, s: 68.0, size: 4.4, color: '#c4646e' },
  { type: 'conveyor', x: 10.4, s: 61.2, size: 4.4, color: '#6b7f8a' },
];

export const MASK_GEM = 1, MASK_COIN = 2, MASK_DOZER = 4, MASK_ALL = 7;

export function zw(k, s) { return -(k * ZONE_LEN + s); }

export function fmt(n) {
  n = Math.max(0, Math.ceil(n));
  if (n < 1000) return String(n);
  const units = ['K', 'M', 'B', 'T'];
  let u = -1;
  while (n >= 1000 && u < units.length - 1) { n /= 1000; u++; }
  return (n >= 100 ? Math.floor(n) : n >= 10 ? Math.floor(n * 10) / 10 : Math.floor(n * 100) / 100) + units[u];
}
