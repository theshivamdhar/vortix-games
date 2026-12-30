// A new road for every trip, made from one number so that everybody in a room sees the same one.
export const BIOMES = {
  desert: { name: 'Burning Desert', sky: 0xf6a96b, ground: 0xd59255, road: 0x4b404a, sun: 0xfff0d8, plant: 'cactus', grip: 1 },
  forest: { name: 'Pine Forest', sky: 0x9fd3e8, ground: 0x4f8a4a, road: 0x45454d, sun: 0xffffff, plant: 'pine', grip: 1 },
  snow: { name: 'Frozen Pass', sky: 0xbfd2ee, ground: 0xe9f0fa, road: 0x75808f, sun: 0xdfe9ff, plant: 'snowpine', grip: 0.55 },
  canyon: { name: 'Night Canyon', sky: 0x241a4a, ground: 0x8a4a38, road: 0x35303f, sun: 0xaeb6ff, plant: 'rock', grip: 0.9 },
};
export const ROAD_HALF = 7, STEP = 4;
export function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function makeRoad(seed) {
  const r = random(seed), names = Object.keys(BIOMES), biome = BIOMES[names[Math.floor(r() * names.length)]];
  const length = 1700, pts = [];
  let h = 0, x = 0, z = 0, curve = 0, want = 0, left = 0;
  const hills = [[0.011 + r() * 0.006, r() * 7, 3 + r() * 4], [0.027 + r() * 0.01, r() * 7, 1 + r() * 1.5]];
  const height = (s) => hills.reduce((y, [f, p, a]) => y + Math.sin(s * f + p) * a, 0) * Math.min(1, Math.max(0, (s - 40) / 120));
  for (let s = -80; s <= length + 200; s += STEP) {
    if ((left -= STEP) <= 0) { left = 40 + r() * 90; want = s < 60 || r() < 0.25 ? 0 : (r() - 0.5) * 0.05; }
    curve += (want - curve) * 0.15;
    if (Math.abs(h) > 1.3) want = -Math.sign(h) * 0.02; // never back on itself
    pts.push({ x, y: height(s), z, h, curve });
    h += curve * STEP; x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
  }
  const at = (s) => {
    const f = Math.max(0, Math.min(pts.length - 1.001, (s + 80) / STEP)), i = Math.floor(f), t = f - i, a = pts[i], b = pts[i + 1];
    const mix = (k) => a[k] + (b[k] - a[k]) * t;
    return { x: mix('x'), y: mix('y'), z: mix('z'), h: mix('h'), curve: mix('curve'), slope: (b.y - a.y) / STEP };
  };
  // troubles along the way, in a different order each time
  const kinds = ['tire', 'tree', 'mud', 'engine'].sort(() => r() - 0.5);
  const troubles = kinds.slice(0, 3).map((kind, i) => ({ kind, s: 300 + i * 420 + r() * 120 }));
  const rocks = [];
  for (let s = 120; s < length - 60; s += 28 + r() * 40) if (!troubles.some((t) => Math.abs(t.s - s) < 45)) rocks.push({ s, n: (r() - 0.5) * 11, kind: r() < 0.2 ? 'cow' : 'rock' });
  return { seed, biome, length, at, troubles, rocks, r: random(seed + 1) };
}
// a point beside the road
export const beside = (p, n) => ({ x: p.x + Math.cos(p.h) * n, z: p.z + Math.sin(p.h) * n });
