// The land of one trip, made from one number so that everybody in a room gets the same one.
// It is real ground: you can drive or walk anywhere on it. No drawing in here.
export const ROAD = 7, CELL = 5, START = -120, STEP = 4;
export const BIOMES = {
  desert: { name: 'Burning Desert', sky: 'desert', ground: 'sand', tint: 0xffffff, road: 0xa89a90, grip: 1, wall: 0, hill: 1, wood: [['cactus', 2.5, 6, 0.6], ['joshua', 3.5, 6, 0.28], ['sandrock', 1.5, 6, 0.12]], houses: ['gas', 'saloon', 'pumpjack', 'watertower'] },
  forest: { name: 'Pine Forest', sky: 'day', ground: 'grass', tint: 0xb9c79a, road: 0xa8a8ac, grip: 0.95, wall: 0, hill: 1.3, wood: [['snowpine', 7, 13, 0.55, 0x7f9a6a], ['linden', 5, 9, 0.45]], houses: ['chalet', 'gas', 'watertower', 'chalet'] },
  snow: { name: 'Frozen Pass', sky: 'day', ground: 'snow', tint: 0xf2f6ff, road: 0x9aa6b4, grip: 0.5, wall: 10, hill: 1.3, wood: [['snowpine', 6, 14, 1]], houses: ['chalet', 'igloo', 'gas', 'igloo'] },
  canyon: { name: 'Sunset Canyon', sky: 'sunset', ground: 'sand', tint: 0xd9825a, road: 0x9a8a84, grip: 0.95, wall: 20, hill: 0.8, wood: [['sandrock', 2, 9, 0.5], ['joshua', 3, 6, 0.3], ['cactus', 3, 6, 0.2]], houses: ['saloon', 'moai', 'watertower', 'gas'] },
  night: { name: 'Area 52, Midnight', sky: 'night', ground: 'sand', tint: 0x9aa2c4, road: 0x9a9aa6, grip: 0.9, wall: 0, hill: 1, dark: true, wood: [['joshua', 3, 6, 0.5], ['cactus', 3, 6, 0.3], ['basalt', 2, 6, 0.2]], houses: ['ufo', 'gas', 'ufo', 'watertower'] },
};
const HOUSE = { gas: [8, 26], saloon: [11, 13], pumpjack: [9, 9], watertower: [14, 8], chalet: [11, 14], moai: [10, 6], igloo: [3.5, 7], ufo: [6, 12] }; // metres high, metres wide

export function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function makeWorld(seed, wanted) {
  const r = random(seed), names = Object.keys(BIOMES), roll = r(), id = wanted || names[Math.floor(roll * names.length)], biome = BIOMES[id];
  const length = 2200, pts = [];
  const hash = (i, j) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ seed; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) - 0.5; };
  const base = (x, z) => biome.hill * (noise(x / 170, z / 170) * 34 + noise(x / 62 + 9, z / 62) * 9);

  // the line of the road
  let x = 0, z = 0, h = 0, curve = 0, want = 0, left = 0;
  for (let s = START; s <= length + 200; s += STEP) {
    if ((left -= STEP) <= 0) { left = 50 + r() * 110; want = s < 40 || r() < 0.2 ? 0 : (r() - 0.5) * 0.036; }
    if (Math.abs(h) > 1.35) want = -Math.sign(h) * 0.014; // never back on itself
    curve += (want - curve) * 0.12;
    pts.push({ x, y: base(x, z), z, h, curve });
    h += curve * STEP; x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
  }
  for (let k = 0; k < 3; k++) { const y = pts.map((p) => p.y); pts.forEach((p, i) => { let sum = 0, n = 0; for (let j = Math.max(0, i - 9); j <= Math.min(pts.length - 1, i + 9); j++) { sum += y[j]; n++; } p.y = sum / n; }); }
  const at = (s) => {
    const f = clamp((s - START) / STEP, 0, pts.length - 1.001), i = Math.floor(f), t = f - i, a = pts[i], b = pts[i + 1];
    return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), h: mix(a.h, b.h, t), curve: mix(a.curve, b.curve, t), slope: (b.y - a.y) / STEP };
  };
  const beside = (s, n) => { const p = at(s); return { x: p.x + Math.cos(p.h) * n, z: p.z + Math.sin(p.h) * n, y: p.y, h: p.h }; };

  // which part of the road is closest to a point: s metres along it, n metres to its right
  const B = 40, buckets = new Map();
  pts.forEach((p, i) => { const k = `${Math.floor(p.x / B)},${Math.floor(p.z / B)}`; buckets.has(k) ? buckets.get(k).push(i) : buckets.set(k, [i]); });
  const nearest = (px, pz) => {
    const ci = Math.floor(px / B), cj = Math.floor(pz / B);
    let best = 1e18, at0 = -1;
    for (let ring = 0; ring < 6; ring++) {
      if (at0 >= 0 && (ring - 1) * B > Math.sqrt(best)) break;
      for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
        for (const k of buckets.get(`${ci + i},${cj + j}`) || []) { const d = (pts[k].x - px) ** 2 + (pts[k].z - pz) ** 2; if (d < best) { best = d; at0 = k; } }
      }
    }
    if (at0 < 0) return { s: 0, n: 1e4, d: 1e4, y: 0 };
    const p = pts[at0], along = (px - p.x) * Math.sin(p.h) - (pz - p.z) * Math.cos(p.h), s = START + at0 * STEP + clamp(along, -STEP, STEP), q = at(s);
    const n = (px - q.x) * Math.cos(q.h) + (pz - q.z) * Math.sin(q.h);
    return { s, n, d: Math.max(Math.abs(n), Math.sqrt(best) - STEP), y: q.y };
  };

  // the ground: a net of points, 5 metres apart, around the road
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  const land = (px, pz, q = nearest(px, pz)) => {
    const t = smooth(12, 70, q.d);
    return mix(q.y - 0.3 * (1 - smooth(9, 13, q.d)), base(px, pz), t) + biome.wall * smooth(26, 62, q.d + noise(px / 23, pz / 23) * 16) * (0.8 + noise(px / 40, pz / 40)) + noise(px / 9, pz / 9) * 0.7 * smooth(11, 26, q.d);
  };
  const REACH = 24;
  for (let k = 0; k < pts.length; k += 4) {
    const ci = Math.round(pts[k].x / CELL), cj = Math.round(pts[k].z / CELL);
    for (let i = -REACH; i <= REACH; i++) for (let j = -REACH; j <= REACH; j++) if (i * i + j * j <= REACH * REACH) grid.set(key(ci + i, cj + j), 0);
  }
  for (const k of grid.keys()) { let j = k % 100003; let i = (k - j) / 100003; if (j > 50000) { j -= 100003; i++; } else if (j < -50000) { j += 100003; i--; } grid.set(k, land(i * CELL, j * CELL)); }
  const cells = (() => { // three.js and Rapier both take these
    const pos = [], idx = [], number = new Map();
    for (const [k, y] of grid) { let j = k % 100003, i = (k - j) / 100003; if (j > 50000) { j -= 100003; i++; } else if (j < -50000) { j += 100003; i--; } number.set(k, pos.length / 3); pos.push(i * CELL, y, j * CELL); }
    for (const [k, a] of number) { const b = number.get(k + 100003), c = number.get(k + 1), d = number.get(k + 100004); if (b !== undefined && c !== undefined && d !== undefined) idx.push(a, c, b, b, c, d); }
    return { pos, idx };
  })();
  const net = (px, pz) => {
    const i = Math.floor(px / CELL), j = Math.floor(pz / CELL), u = px / CELL - i, v = pz / CELL - j;
    const a = grid.get(key(i, j)), b = grid.get(key(i + 1, j)), c = grid.get(key(i, j + 1)), d = grid.get(key(i + 1, j + 1));
    if (a === undefined || b === undefined || c === undefined || d === undefined) return land(px, pz);
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
  const ground = (px, pz) => {
    const q = nearest(px, pz), y = net(px, pz), a = Math.abs(q.n);
    return q.d > 10.5 ? y : Math.max(y, a <= ROAD ? q.y : q.y - (0.4 * (a - ROAD)) / 3.5);
  };
  // the road as strips, left to right: [metres from the middle, how much lower]
  const strip = (from, to, dropA = 0, dropB = 0, lift = 0) => {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], c = Math.cos(p.h), s = Math.sin(p.h);
      pos.push(p.x + c * from, p.y - dropA + lift, p.z + s * from, p.x + c * to, p.y - dropB + lift, p.z + s * to);
      uv.push(from / 6, (i * STEP) / 6, to / 6, (i * STEP) / 6);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    return { pos, uv, idx };
  };

  // breakdowns, in a different order each time
  const kinds = ['tire', 'tree', 'mud', 'engine', 'fuel'].map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((p) => p[1]);
  const troubles = kinds.map((kind, i) => ({ kind, s: 330 + i * 440 + r() * 130 }));
  const calm = (s, gap) => !troubles.some((t) => Math.abs(t.s - s) < gap);

  // houses, trees and everything that stands still
  const houses = [], trees = [], solid = new Map();
  const addSolid = (o) => { const k = `${Math.floor(o.x / 12)},${Math.floor(o.z / 12)}`; solid.has(k) ? solid.get(k).push(o) : solid.set(k, [o]); };
  for (let i = 0; i < 8; i++) {
    const name = biome.houses[i % biome.houses.length], [tall, wide] = HOUSE[name], s = 150 + i * 265 + r() * 90, side = r() < 0.5 ? -1 : 1, p = beside(s, side * (13 + wide * 0.75 + r() * 6));
    if (nearest(p.x, p.z).d < 11 + wide * 0.6) continue;
    const o = { name, x: p.x, z: p.z, y: ground(p.x, p.z) - 0.15, tall, r: wide * 0.42, yaw: -p.h - side * Math.PI / 2 };
    if (name === 'ufo') { o.y += 11; o.float = true; }
    houses.push(o);
    if (!o.float && name !== 'gas') addSolid({ x: o.x, z: o.z, r: o.r });
  }
  for (let s = -100; s < length + 180; s += 4.5) for (const side of [-1, 1]) {
    if (r() < 0.12) continue;
    const p = beside(s, side * (13 + r() ** 1.7 * 98));
    if (nearest(p.x, p.z).d < 12 || houses.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r * 1.5 + 5)) continue;
    let pick = r(), k = 0; while (pick > biome.wood[k][3] && k < biome.wood.length - 1) pick -= biome.wood[k++][3];
    const [name, lo, hi, , color] = biome.wood[k], tall = lo + r() * (hi - lo), rock = name === 'sandrock' || name === 'basalt';
    const o = { name, x: p.x, z: p.z, y: ground(p.x, p.z) - 0.12 * (rock ? tall : 1), tall, yaw: r() * 6.28, color, r: rock ? tall * 0.42 : 0.35 };
    trees.push(o); addSolid(o);
  }
  // everything that can be hit and flies away
  const loose = [];
  const drop = (kind, s, n) => { const p = beside(s, n), y = ground(p.x, p.z); loose.push({ kind, x: p.x, y, z: p.z, yaw: r() * 6.28, h: p.h, s, n }); };
  for (let s = 110; s < length - 40; s += 30 + r() * 42) {
    if (!calm(s, 45)) continue;
    const k = r(), n = (r() - 0.5) * 11;
    if (k < 0.3) drop('boulder', s, n); else if (k < 0.5) drop('cow', s, n);
    else if (k < 0.65) for (let i = 0; i < 4; i++) drop('cone', s + i * 2.2, n + i * 0.5);
    else if (k < 0.82) for (let i = 0; i < 3; i++) drop('barrel', s + (i % 2) * 1.1, n + i * 0.8);
    else for (let i = 0; i < 4; i++) drop('crate', s + (i % 2) * 1.2, n + (i > 1 ? 1.2 : 0));
  }
  for (const t of troubles) { drop('sign', t.s - 40, ROAD + 1.2); if (t.kind === 'mud') drop('stump', t.s + 15, 3.4); if (t.kind === 'tree') drop('log', t.s, 0); }
  const cash = [];
  for (const t of troubles) for (let i = 0; i < 2; i++) { const p = beside(t.s - 6 + r() * 16, (r() < 0.5 ? -1 : 1) * (9.5 + r() * 7)); cash.push({ x: p.x, z: p.z, y: ground(p.x, p.z) }); }

  const around = (px, pz) => { const i = Math.floor(px / 12), j = Math.floor(pz / 12), list = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = solid.get(`${i + a},${j + b}`); if (l) list.push(...l); } return list; };
  return { seed, id, biome, length, pts, at, beside, nearest, ground, land, base, cells, strip, troubles, houses, trees, loose, cash, around };
}
