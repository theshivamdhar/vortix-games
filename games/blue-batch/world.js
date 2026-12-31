// The land of one trip, made from one number so that everybody in a room gets the same one.
// It is real ground: you can drive or walk anywhere on it. No drawing in here.
export const ROAD = 6, CELL = 5, START = -120, STEP = 4;
// Fuel stops: metres along the road, and the plan of the yard. x goes away from the road, z along it, 0,0 is the middle of the road.
// The road ends twice. TRAILS: from .. to in metres along the way, where you drive on a mountain trail instead of asphalt. FORK: where the asphalt goes on, closed.
export const LENGTH = 2200, TRAILS = [[744, 1400], [1664, 2400]], FORK = 744, STUB = 64;
export const isDirt = (s) => TRAILS.some(([a, b]) => s >= a && s <= b);
export const STOPS = [600, 1500], LOT = { x0: ROAD, x1: 33, z: 25 }, LANE = 8.7, SHOP = { x0: 20, x1: 30, z: 8, tall: 3.6, door: 1.4 };
export const PUMPS = [[13, -3], [13, 3]];
const wall = (x0, x1, z0, z1, y1 = SHOP.tall, y0 = 0) => ({ x0, x1, z0, z1, y0, y1 });
export const YARD = [ // everything in the yard that stops you
  wall(29.8, 30, -8, 8), wall(20, 30, -8, -7.8), wall(20, 30, 7.8, 8), wall(20, 20.2, -8, -1.4), wall(20, 20.2, 1.4, 8), wall(20, 30, -8, 8, 3.9, SHOP.tall),
  ...PUMPS.map(([x, z]) => wall(x - 0.35, x + 0.35, z - 0.5, z + 0.5, 1.9)), wall(12.75, 13.25, -6.25, -5.75, 5.6), wall(12.75, 13.25, 5.75, 6.25, 5.6), wall(9, 17, -7.5, 7.5, 6.3, 5.6),
  wall(26.2, 27, 3.2, 7.8, 1.1), wall(23, 24.2, -6.4, -2.4, 1.5), wall(26.6, 27.8, -6.4, -2.4, 1.5), wall(28.9, 29.8, -7.6, 1.6, 2.2), wall(20.2, 20.8, 5.6, 6.6, 1.9), wall(20.2, 21, 2.2, 4.4, 1),
  wall(17.7, 18.7, -5.2, -4, 1.3), wall(18.8, 19.7, 5, 6.6, 1.9), wall(20.4, 21, -20.4, -19.8, 9),
];
// what the shop sells: where it lies, the price, what it does
export const GOODS = {
  energy: { at: [23.6, 1.25, -5.6], price: 30, name: 'Energy drink', does: 'run faster for 60 s' }, donuts: { at: [23.6, 1.25, -4.4], price: 25, name: 'Donuts', does: 'the next police check is cancelled' }, chicken: { at: [23.6, 1.25, -3.2], price: 15, name: 'Rubber chicken', does: 'throw it at friends' },
  sprinkles: { at: [27.2, 1.25, -5.6], price: 120, name: 'Crystal booster', does: 'the next slab gives 3 bags' }, chains: { at: [27.2, 1.25, -4.4], price: 80, name: 'Grip chains', does: 'hold the road on ice, oil and trails' }, bobble: { at: [27.2, 1.25, -3.2], price: 40, name: 'Bobblehead', does: 'dances on your dashboard' },
  disco: { at: [26.6, 1.4, 6.9], price: 90, name: 'Disco ball', does: 'party lights, and the pot cooks faster' },
};
export const ATM = [20.6, 1.3, 6.1], CLERK = [28.2, 0, 5.2];
export const BIOMES = {
  desert: { glow: [1.75, 1.45, 1.15], name: 'Burning Desert', sky: 'desert', ground: 'sand', tint: 0xffffff, road: 0xa89a90, grip: 1, wall: 0, hill: 1, bend: [0.011, 0.021], sway: [0.6, 1.2], hairpin: 0.12, patch: 'sand', cars: 5, wood: [['cactus', 2.5, 6, 0.6], ['joshua', 3.5, 6, 0.28], ['sandrock', 1.5, 6, 0.12]], houses: ['saloon', 'pumpjack', 'watertower', 'pumpjack'] },
  forest: { glow: [1.7, 2.3, 1.05], name: 'Pine Forest', sky: 'day', ground: 'grass', tint: 0xb9c79a, road: 0xa8a8ac, grip: 0.95, wall: 0, hill: 1.3, bend: [0.017, 0.028], sway: [0.7, 1.3], hairpin: 0.2, patch: 'puddle', cars: 4, wood: [['snowpine', 7, 13, 0.55, 0x7f9a6a], ['linden', 5, 9, 0.45]], houses: ['chalet', 'watertower', 'chalet'] },
  mountain: { glow: [1.7, 2.2, 1.1], name: "Devil's Switchbacks", sky: 'day', ground: 'grass', tint: 0xa9ad8c, road: 0x9c9ca2, grip: 1, wall: 0, hill: 0.7, mount: 0.04, cliff: 17, bend: [0.024, 0.036], sway: [1.05, 1.5], hairpin: 0.75, patch: 'puddle', sheds: 2, cars: 3, wood: [['snowpine', 7, 14, 0.8, 0x7f9a6a], ['sandrock', 1.5, 5, 0.2]], houses: ['chalet', 'watertower', 'chalet'] },
  snow: { glow: [1.15, 1.17, 1.22], name: 'Frozen Pass', sky: 'day', ground: 'snow', tint: 0xf2f6ff, road: 0x9aa6b4, grip: 0.62, wall: 4, hill: 1.1, mount: 0.025, cliff: 11, bend: [0.014, 0.024], sway: [0.7, 1.35], hairpin: 0.3, patch: 'ice', sheds: 1, cars: 3, wood: [['snowpine', 6, 14, 1]], houses: ['chalet', 'igloo', 'igloo'] },
  canyon: { glow: [1.5, 1.2, 1.05], name: 'Sunset Canyon', sky: 'sunset', ground: 'sand', tint: 0xd9825a, road: 0x9a8a84, grip: 0.95, wall: 20, hill: 0.8, bend: [0.019, 0.032], sway: [0.8, 1.4], hairpin: 0.4, patch: 'sand', cars: 3, wood: [['sandrock', 2, 9, 0.5], ['joshua', 3, 6, 0.3], ['cactus', 3, 6, 0.2]], houses: ['saloon', 'moai', 'watertower'] },
  night: { glow: [1.2, 1.25, 1.5], name: 'Area 52, Midnight', sky: 'night', ground: 'sand', tint: 0x9aa2c4, road: 0x9a9aa6, grip: 0.9, wall: 0, hill: 1, bend: [0.012, 0.024], sway: [0.6, 1.25], hairpin: 0.2, patch: 'oil', cars: 6, dark: true, wood: [['joshua', 3, 6, 0.5], ['cactus', 3, 6, 0.3], ['basalt', 2, 6, 0.2]], houses: ['ufo', 'watertower', 'ufo', 'pumpjack'] },
};
const HOUSE = { saloon: [11, 13], pumpjack: [9, 9], watertower: [14, 8], chalet: [11, 14], moai: [10, 6], igloo: [3.5, 7], ufo: [6, 12] }; // metres high, metres wide

export function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function makeWorld(seed, wanted) {
  const r = random(seed), names = Object.keys(BIOMES), roll = r(), id = wanted || names[Math.floor(roll * names.length)], biome = BIOMES[id];
  const length = LENGTH, pts = [];
  const hash = (i, j) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ seed; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) - 0.5; };
  let zEnd = -1; // how far north the road goes: a mountain has its top halfway
  const base = (x, z) => biome.hill * (noise(x / 170, z / 170) * 34 + noise(x / 62 + 9, z / 62) * 9) + (biome.mount ? biome.mount * -zEnd * Math.sin(clamp(z / zEnd) * Math.PI) ** 2 : 0);

  // the line of the road
  // Bend after bend, with a short straight in between. It always keeps going north (|h| < 1.55), so it can never cross itself.
  let x = 0, z = 0, h = 0, curve = 0, want = 0, left = 0, aim = 0, turning = false, side = r() < 0.5 ? -1 : 1;
  const bends = [];
  for (let s = START; s <= length + 200; s += STEP) {
    if (s === FORK) { const dir = h > 0 ? -1 : 1; if (turning) bends[bends.length - 1].end = s; aim = h + dir * 0.95; want = dir * 0.033; side = dir; turning = true; bends.push({ s, dir, hard: 0.033, end: s }); } // the way leaves the road here
    else if (s > FORK - 60 && s < FORK) { if (turning) bends[bends.length - 1].end = s; want = 0; turning = false; left = 8; }
    else if (s > length - 70 || STOPS.some((q) => s > q - 75 && s < q + 55)) { if (turning) bends[bends.length - 1].end = s; want = 0; turning = false; left = 8; } // straight to the buyer, and along a fuel stop
    else if (turning) { if ((aim - h) * Math.sign(want) <= Math.abs(curve) * 12) { turning = false; want = 0; bends[bends.length - 1].end = s; left = s < FORK + 70 && s > FORK ? 48 : 8 + r() * (r() < 0.25 ? 90 : 34); } }
    else if (s > 25 && (left -= STEP) <= 0) {
      const sharp = r() < biome.hairpin, lo = biome.bend[0], hi = biome.bend[1];
      side = r() < 0.85 ? -side : side; aim = clamp(side * (sharp ? 1.45 : biome.sway[0] + r() * (biome.sway[1] - biome.sway[0])), -1.48, 1.48);
      if (Math.abs(aim - h) < 0.35) { side = -side; aim = -aim; }
      want = Math.sign(aim - h) * (sharp ? hi : lo + r() * (hi - lo) * 0.8); turning = true; bends.push({ s, dir: Math.sign(want), hard: Math.abs(want), end: s });
    }
    curve += (want - curve) * 0.25; if (Math.abs(h) > 1.5 && curve * h > 0) curve = 0;
    pts.push({ x, y: 0, z, h, curve });
    h += curve * STEP; x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
  }
  zEnd = pts[pts.length - 1].z; for (const p of pts) p.y = base(p.x, p.z);
  for (let k = 0; k < 3; k++) { const y = pts.map((p) => p.y); pts.forEach((p, i) => { let sum = 0, n = 0; for (let j = Math.max(0, i - 9); j <= Math.min(pts.length - 1, i + 9); j++) { sum += y[j]; n++; } p.y = sum / n; }); }
  // big hills on the trails, never steeper than the engine can climb
  const inside = (s, soft, end = length - 60) => Math.max(...TRAILS.map(([a, b]) => { b = Math.min(b, end); return smooth(a + 6, a + 6 + soft, s) * (1 - smooth(b - 6 - soft, b - 6, s)); }));
  { const a = r() * 6.28, b = r() * 6.28; pts.forEach((p, i) => { const s = START + i * STEP; p.y += inside(s, 90) * (5 * Math.sin(s / 27 + a) + 1.1 * Math.sin(s / 11 + b)); }); }
  // level along a fuel stop, where the asphalt ends and at the buyer; softer again where that made it too steep
  const level = [[FORK, 36, 110], ...STOPS.map((q) => [q, 32, 125]), [length + 10, 45, 140]].map(([q, a, b]) => [Math.round((q - START) / STEP), a, b]);
  for (let k = 0; k < 14; k++) {
    for (const [i0, near, far] of level) { const y = pts[i0].y; pts.forEach((p, i) => { const d = Math.abs(i - i0) * STEP, m = d < near ? 1 : k ? 0 : 1 - smooth(near, far, d); if (m > 0) p.y = mix(p.y, y, m); }); }
    const max = 0.185 * STEP, a = pts.map((p) => p.y), b = [...a]; for (let i = 1; i < a.length; i++) a[i] = clamp(a[i], a[i - 1] - max, a[i - 1] + max); for (let i = b.length - 2; i >= 0; i--) b[i] = clamp(b[i], b[i + 1] - max, b[i + 1] + max); pts.forEach((p, i) => { p.y = (a[i] + b[i]) / 2; });
    if (k < 3) { const y = pts.map((p) => p.y); pts.forEach((p, i) => { p.y = (y[Math.max(0, i - 1)] + 2 * y[i] + y[Math.min(y.length - 1, i + 1)]) / 4; }); }
  }
  const at = (s) => {
    const f = clamp((s - START) / STEP, 0, pts.length - 1.001), i = Math.floor(f), t = f - i, a = pts[i], b = pts[i + 1];
    return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), h: mix(a.h, b.h, t), curve: mix(a.curve, b.curve, t), slope: (b.y - a.y) / STEP };
  };
  const beside = (s, n) => { const p = at(s); return { x: p.x + Math.cos(p.h) * n, z: p.z + Math.sin(p.h) * n, y: p.y, h: p.h }; };

  // a trail is never flat: slow waves, one side higher than the other, small bumps, and a bank of earth on the outside of a bend
  const rough = (s, n) => {
    const k = inside(s, 24, length - 24); if (!k) return 0; const a = Math.abs(n), c = at(s).curve, out = -Math.sign(c) * n;
    return k * ((1 - smooth(5, 9, a)) * (0.44 * noise(s / 12, 7.3) + 0.34 * noise(s / 6.5 + 40, n / 5) + 0.09 * noise(s / 2.4, n / 1.7 + 90)) + (out > 0 ? 0.6 * Math.exp(-(((a - 7.2) / 0.95) ** 2)) * Math.min(1, Math.abs(c) / 0.014) : 0));
  };
  const trailY = (s, n) => { const a = Math.abs(n); return at(s).y + rough(s, n) - (a > ROAD ? (0.45 * (a - ROAD)) / 3.5 : 0); };
  // the closed road: straight on where the way turns off
  const stub = (() => { const p = at(FORK); return { x: p.x, y: p.y, z: p.z, h: p.h, long: STUB, into: (px, pz) => { const dx = px - p.x, dz = pz - p.z; return [dx * Math.sin(p.h) - dz * Math.cos(p.h), dx * Math.cos(p.h) + dz * Math.sin(p.h)]; }, out: (m, n) => ({ x: p.x + Math.sin(p.h) * m + Math.cos(p.h) * n, z: p.z - Math.cos(p.h) * m + Math.sin(p.h) * n, y: p.y }) }; })();
  // where the deal happens
  const deal = (() => { const p = at(length + 11); return { ...p, s: length + 11, wide: 21 }; })();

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

  // the yards of the fuel stops, on the side with the most room
  const room = (s, side) => { let low = 1e9; for (const n of [16, 26, 38]) for (const k of [-24, 0, 24]) { const p = beside(s + k, side * n); low = Math.min(low, nearest(p.x, p.z).d - n); } return low; };
  const stops = STOPS.map((s, i) => {
    const p = at(s), a = room(s, 1), side = a > -6 || a >= room(s, -1) ? 1 : -1, yaw = side > 0 ? -p.h : Math.PI - p.h, c = Math.cos(yaw), n = Math.sin(yaw), o = { i, s, side, x: p.x, y: p.y, z: p.z, yaw };
    o.out = (x, y, z) => [o.x + x * c + z * n, o.y + y, o.z - x * n + z * c]; o.into = (px, pz) => { const dx = px - o.x, dz = pz - o.z; return [dx * c - dz * n, dx * n + dz * c]; };
    return o;
  });
  const yardOf = (px, pz) => stops.find((o) => (o.x - px) ** 2 + (o.z - pz) ** 2 < 4000);
  const onYard = (px, pz, more = 0) => { const o = yardOf(px, pz); if (!o) return null; const [x, z] = o.into(px, pz); return x > LOT.x0 - more && x < LOT.x1 + more && Math.abs(z) < LOT.z + more ? o : null; };

  // the ground: a net of points, 5 metres apart, around the road
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  // between two parts of the road the ground slopes softly from one to the other; a mountain rises on one side and drops on the other
  const soft = (px, pz) => {
    const ci = Math.floor(px / B), cj = Math.floor(pz / B), up = -Math.cos(clamp(pz / zEnd) * Math.PI); let sum = 0, y = 0, g = 0;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of buckets.get(`${ci + i},${cj + j}`) || []) { const p = pts[k], dx = px - p.x, dz = pz - p.z, d2 = dx * dx + dz * dz + 1, w = 1 / (d2 * d2); sum += w; y += w * p.y; g += (w * dz * up) / Math.sqrt(d2); }
    return sum ? { y: y / sum, g: g / sum } : null;
  };
  const land = (px, pz, q = nearest(px, pz)) => {
    const o = yardOf(px, pz); let y = wild(px, pz, q);
    if (Math.abs(q.s - FORK) < 130) { const [m, n] = stub.into(px, pz), far = Math.hypot(Math.max(0, -m, m - stub.long), Math.max(0, Math.abs(n) - ROAD)); y = mix(y, stub.y - 0.28, (1 - smooth(3, 20, far)) * smooth(8, 14, q.d)); }
    { const far = Math.hypot(px - deal.x, pz - deal.z); if (far < 44) y = mix(y, deal.y - 0.12, 1 - smooth(deal.wide, 44, far)); }
    if (!o) return y;
    const [x, z] = o.into(px, pz), far = Math.hypot(Math.max(0, 4 - x, x - LOT.x1 - 4), Math.max(0, Math.abs(z) - LOT.z - 4)), k = q.d < 10 && Math.abs(q.s - o.s) > 60 ? 0 : 1 - smooth(0, 17, far);
    return mix(y, o.y - 0.32, k);
  };
  const wild = (px, pz, q) => {
    const t = smooth(12, 70, q.d), m = q.d > 10 && q.d < 82 ? soft(px, pz) : null, k = m ? smooth(10, 20, q.d) : 0;
    const roadY = (m ? mix(q.y, m.y, k) : q.y) - (isDirt(q.s) ? 0.45 * (1 - smooth(6, 9.5, q.d)) : 0), cliff = m && biome.cliff ? biome.cliff * m.g * smooth(10, 34, q.d) * (1 - smooth(48, 80, q.d)) : 0;
    return cliff + mix(roadY - 0.3 * (1 - smooth(9, 13, q.d)), base(px, pz), t) + biome.wall * smooth(26, 62, q.d + noise(px / 23, pz / 23) * 16) * (0.8 + noise(px / 40, pz / 40)) + noise(px / 9, pz / 9) * 0.7 * smooth(11, 26, q.d);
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
    const yard = onYard(px, pz); if (yard) return yard.y;
    const q = nearest(px, pz), y = net(px, pz), a = Math.abs(q.n);
    if (Math.abs(q.s - FORK) < 90 && q.d > 8) { const [m, n] = stub.into(px, pz); if (m > 0 && m < stub.long && Math.abs(n) < ROAD) return Math.max(y, stub.y - 0.015); }
    if (q.d > 10.5) return y; if (isDirt(q.s)) return a > 9.5 ? y : Math.max(y, trailY(q.s, q.n));
    return Math.max(y, a <= ROAD ? q.y : q.y - (0.4 * (a - ROAD)) / 3.5);
  };
  // the trails as a fine net, every point knows how far it is along and beside the way
  const trails = (() => {
    const pos = [], idx = [], sn = [], N = 19;
    for (const [a, b] of TRAILS) { const first = pos.length / 3, rows = (b - a) / 2; for (let i = 0; i <= rows; i++) for (let j = 0; j <= N; j++) { const s = Math.min(a + i * 2, length + 199.9), n = -9.5 + j, p = beside(s, n); pos.push(p.x, trailY(s, n), p.z); sn.push(s, n); if (i && j) { const k = first + i * (N + 1) + j; idx.push(k - N - 2, k - N - 1, k - 1, k - N - 1, k, k - 1); } } }
    return { pos, idx, sn };
  })();
  const closed = (() => { // the asphalt that leads nowhere
    const pos = [], uv = [], idx = []; for (let i = 0; i <= 16; i++) for (let j = 0; j <= 6; j++) { const m = (i * stub.long) / 16, n = -ROAD + j * 2, p = stub.out(m, n); pos.push(p.x, p.y - 0.015, p.z); uv.push(n / 6, m / 6); if (i && j) { const c = stub.out(m - 2, n - 1); if (nearest(c.x, c.z).d < 7.2) continue; const k = i * 7 + j; idx.push(k - 8, k - 7, k - 1, k - 7, k, k - 1); } } return { pos, uv, idx };
  })();
  // the road as strips, left to right: [metres from the middle, how much lower]
  const strip = (from, to, dropA = 0, dropB = 0, lift = 0) => {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], c = Math.cos(p.h), s = Math.sin(p.h);
      pos.push(p.x + c * from, p.y - dropA + lift, p.z + s * from, p.x + c * to, p.y - dropB + lift, p.z + s * to);
      uv.push(from / 6, (i * STEP) / 6, to / 6, (i * STEP) / 6);
      if (i && !(isDirt(START + i * STEP - 2))) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    return { pos, uv, idx };
  };

  // breakdowns, in a different order each time
  const kinds = [r() < 0.5 ? 'tire' : 'engine']; // only one: the story is in the back of the RV
  // on the straightest bit nearby, so that nobody meets a tree behind a blind corner
  const straight = (s, far = 60) => { let best = s, low = 9; for (let k = -far; k <= far; k += 4) { let c = 0; for (let j = -16; j <= 20; j += 4) c = Math.max(c, Math.abs(at(s + k + j).curve)); c += Math.abs(k) * 1e-5; if (c < low) { low = c; best = s + k; } } return best; };
  const troubles = kinds.map((kind) => ({ kind, s: straight(1040 + r() * 140) }));
  const calm = (s, gap) => !troubles.some((t) => Math.abs(t.s - s) < gap) && !STOPS.some((q) => Math.abs(q - s) < gap + 25);

  // houses, trees and everything that stands still
  const houses = [], trees = [], solid = new Map();
  const addSolid = (o) => { const k = `${Math.floor(o.x / 12)},${Math.floor(o.z / 12)}`; solid.has(k) ? solid.get(k).push(o) : solid.set(k, [o]); };
  for (let i = 0; i < 8; i++) {
    const name = biome.houses[i % biome.houses.length], [tall, wide] = HOUSE[name], s = 150 + i * 265 + r() * 90, side = r() < 0.5 ? -1 : 1, p = beside(s, side * (13 + wide * 0.75 + r() * 6));
    if (nearest(p.x, p.z).d < 11 + wide * 0.6 || onYard(p.x, p.z, 14) || Math.hypot(p.x - deal.x, p.z - deal.z) < 34 || Math.abs(s - FORK) < 80) continue;
    const o = { name, x: p.x, z: p.z, y: ground(p.x, p.z) - 0.15, tall, r: wide * 0.42, yaw: -p.h - side * Math.PI / 2 };
    if (name === 'ufo') { o.y += 11; o.float = true; }
    houses.push(o);
    if (!o.float) addSolid({ x: o.x, z: o.z, r: o.r });
  }
  // life beside the road: villages, farms, camps, billboards, power lines. r = how wide it is for feet and bumpers, 0 = you go through it
  const decor = [], loose = [], snowy = id === 'snow', dry = id === 'desert' || id === 'canyon' || id === 'night';
  const drop = (kind, s, n) => { const p = beside(s, n), y = ground(p.x, p.z); loose.push({ kind, x: p.x, y, z: p.z, yaw: r() * 6.28, h: p.h, s, n }); };
  const free = (x, z, wide) => nearest(x, z).d > 10.5 + wide && !onStub(x, z, wide + 2) && Math.hypot(x - deal.x, z - deal.z) > 26 + wide && !onYard(x, z, wide + 2) && !houses.some((o) => Math.hypot(o.x - x, o.z - z) < o.r * 1.6 + wide) && !decor.some((o) => o.r && Math.hypot(o.x - x, o.z - z) < o.r + wide + 0.6);
  const onStub = (x, z, more = 4) => { const [m, n] = stub.into(x, z); return m > -20 && m < stub.long + more && Math.abs(n) < ROAD + more; };
  // the asphalt ends here: barriers, a big sign, and an arrow to the trail
  { const dir = bends.find((q) => q.s === FORK).dir, put = (kind, m, n, wide, v = 0, yaw = 0) => { const p = stub.out(m, n), o = { kind, v, x: p.x, y: stub.y - 0.02, z: p.z, yaw: -stub.h + yaw, size: 1, r: wide, s: FORK + m, n }; decor.push(o); if (wide) addSolid({ x: o.x, z: o.z, r: wide, y: o.y, thing: true }); };
    for (const n of [-4, 0, 4]) put('barrier', 30, n, 1.2); for (const n of [-2, 2]) put('barrier', 52, n, 1.2); put('closed', 33, 0, 1); put('detour', 13, -dir * 8.2, 0.5, dir > 0 ? 1 : 0); }
  const flatness = (x, z, w) => { const a = [ground(x + w, z), ground(x - w, z), ground(x, z + w), ground(x, z - w)]; return Math.max(...a) - Math.min(...a); };
  const place = (kind, s, n, { wide = 0, yaw, size = 1, steep = 9, v = 0, deep = 0.05 } = {}) => { // yaw 0 = the front looks at the road
    const p = beside(s, n), side = Math.sign(n) || 1; if (wide && !free(p.x, p.z, wide)) return null; if (flatness(p.x, p.z, Math.max(1, wide)) > steep) return null;
    const low = wide > 2 ? Math.min(ground(p.x, p.z), ground(p.x + wide * 0.7, p.z), ground(p.x - wide * 0.7, p.z), ground(p.x, p.z + wide * 0.7), ground(p.x, p.z - wide * 0.7)) : ground(p.x, p.z);
    const o = { kind, v, x: p.x, y: low - deep, z: p.z, yaw: -p.h - side * Math.PI / 2 + (yaw || 0), size, r: wide, s, n }; decor.push(o); if (wide) addSolid({ x: o.x, z: o.z, r: wide, y: o.y, thing: true }); return o;
  };
  const village = (s, many) => { for (let i = 0; i < many; i++) for (const side of [-1, 1]) { const q = s + i * 17 + r() * 4, n = side * (18 + r() * 5), o = place('house', q, n, { wide: 4.4, v: Math.floor(r() * 4), steep: 4.5, yaw: (r() - 0.5) * 0.25, size: 0.95 + r() * 0.2 }); if (!o) continue; if (r() < 0.6) drop('mailbox', q + 4, side * (ROAD + 2.6)); if (r() < 0.6) drop('bin', q - 4.5, side * (ROAD + 3)); if (r() < 0.55) place('car', q + 7.5, side * (14 + r() * 2), { wide: 1.6, v: Math.floor(r() * 3), yaw: r() * 0.4, steep: 1.6 }); place('lamp', q - 7, side * (ROAD + 2.4), {}); for (let k = 0; k < 4; k++) place('bush', q - 5 + k * 3 + r(), n - side * 5.5, { size: 0.6 + r() * 0.5 }); if (r() < 0.4) place('house', q + 5, side * (33 + r() * 8), { wide: 4.4, v: Math.floor(r() * 4), steep: 5, yaw: r() * 6 }); } };
  village(645, 3); village(1545, 3); village(70, 2);
  for (let i = 0, s = 190 + r() * 60; s < length - 160; s += 120 + r() * 70, i++) {
    const side = r() < 0.5 ? -1 : 1, k = (i + Math.floor(roll * 5)) % 5; if (!calm(s, 20) || Math.abs(s - FORK) < 75) continue;
    if (isDirt(s)) { // far from everybody: an old camp, a wreck, a lonely caravan
      if (k % 3 === 0) { place('tent', s, side * 17, { wide: 1.9, v: k % 2, steep: 4 }); place('fire', s + 5, side * 15.5, { wide: 0.7 }); }
      else if (k % 3 === 1) place('car', s, side * 15, { wide: 1.8, v: k % 3, yaw: r() * 6.28, steep: 3, deep: 0.35 }); else place('caravan', s, side * 18, { wide: 2.5, steep: 4, yaw: r() - 0.5 });
      continue;
    }
    if (k === 0) { // a farm
      place('barn', s, side * (25 + r() * 6), { wide: 6, steep: 6 }); place('windmill', s + 16, side * (22 + r() * 5), { wide: 1.4 });
      for (let j = 0; j < 4; j++) drop('hay', s + 4 + j * 2.1, side * (12.4 + (j % 2) * 1.6)); for (let j = -5; j < 6; j++) place('fence', s + j * 4, side * 12, {});
    } else if (k === 1) { place('tent', s, side * 17, { wide: 1.9, v: 0, steep: 3 }); place('tent', s + 7, side * 19, { wide: 1.9, v: 1, steep: 3, yaw: 0.5 }); place('fire', s + 4, side * 14.5, { wide: 0.7 }); place('caravan', s - 8, side * 17.5, { wide: 2.5, steep: 3, yaw: 0.2 }); place('picnic', s + 12, side * 15.5, { wide: 1.2, steep: 3 }); drop('bin', s - 2, side * 12); }
    else if (k === 2) { const o = place('barn', s, side * (27 + r() * 5), { wide: 6, v: 1, steep: 6 }); if (o) { place('silo', s + 11, side * 27, { wide: 2.1 }); place('car', s - 9, side * 16, { wide: 1.6, v: 1, steep: 2 }); } for (let j = 0; j < 5; j++) drop('hay', s - 6 + j * 2.4, side * (12.5 + r() * 2)); }
    else if (k === 3) { place('caravan', s + 9, side * 19, { wide: 2.5, steep: 4, yaw: 0.3 }); for (let j = -5; j < 6; j++) place('fence', s + j * 4, side * 12, {}); place('trough', s, side * 14.5, { wide: 1.1 }); }
    else { village(s, 1); place('picnic', s - 9, side * 15, { wide: 1.2, steep: 3 }); }
  }
  for (let s = 130, i = Math.floor(roll * 6); s < length - 60; s += 150 + r() * 60, i++) if (calm(s, 5) && !isDirt(s) && Math.abs(s - FORK) > 40) { const side = r() < 0.6 ? 1 : -1; place('board', s, side * 13.8, { wide: 1, v: i % 6, yaw: side * 1.32, steep: 5 }); }
  for (const s of STOPS) place('board', s - 125, 13.8, { wide: 1, v: 6, yaw: 1.32, steep: 9 });
  { const side = roll < 0.5 ? -1 : 1; let last = null; for (let s = -60; s < FORK - 10; s += 34) { const o = place('pole', s, side * 11.4, { deep: 0.2 }); if (o) { const p = beside(s, side * 11.4); if (onYard(p.x, p.z, 1) || nearest(p.x, p.z).d < 10) { decor.pop(); last = null; continue; } o.wide = true; o.yaw = -p.h; addSolid({ x: o.x, z: o.z, r: 0.25, y: o.y }); o.last = last; last = o; } } }
  for (let s = -80; s < length + 60; s += 5) for (const side of [-1, 1]) { const k = r(), n = side * (10.8 + r() ** 1.6 * 36), q = s + r() * 4; if (k < 0.5) place('bush', q, n, { size: 0.5 + r() * 0.9, yaw: r() * 6 }); else if (k < 0.78 && !snowy) for (let j = 0; j < 3; j++) place('flower', q + r() * 2.4, n + r() * 2.4, { size: 0.7 + r() * 0.7, v: Math.floor(r() * 4), yaw: r() * 6 }); else if (k < 0.86) place(dry ? 'skull' : 'mush', q, n, { size: 0.8 + r() * 0.8, yaw: r() * 6 }); }
  for (let i = decor.length - 1; i >= 0; i--) { const o = decor[i]; if (!o.r && (nearest(o.x, o.z).d < (o.kind === 'lamp' ? 7.8 : 9.8) || onYard(o.x, o.z, 0.5))) decor.splice(i, 1); }
  // peaks at the edge of the map, balloons over it
  const peaks = [], balloons = [];
  for (let s = -100; s < length + 300; s += 62) for (const side of [-1, 1]) { const p = beside(s, side * (270 + r() * 240)), d = nearest(p.x, p.z).d; if (d < 200) { r(); continue; } peaks.push({ x: p.x, z: p.z, y: base(p.x, p.z) - 12, wide: 80 + r() * 90, tall: (biome.mount ? 1.5 : 1) * (45 + r() * 75), yaw: r() * 6 }); }
  for (let i = 0; i < 5; i++) { const p = beside(260 + i * 430 + r() * 150, (r() < 0.5 ? -1 : 1) * (60 + r() * 60)); balloons.push({ x: p.x, y: Math.max(ground(p.x, p.z), p.y) + 34 + r() * 26, z: p.z, v: i % 3 }); }
  for (let s = -100; s < length + 180; s += 4.5) for (const side of [-1, 1]) {
    if (r() < 0.12) continue;
    const p = beside(s, side * (13 + r() ** 1.7 * 98));
    if (nearest(p.x, p.z).d < 12 || houses.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r * 1.5 + 5) || onYard(p.x, p.z, 4) || Math.hypot(p.x - deal.x, p.z - deal.z) < 27 || onStub(p.x, p.z) || decor.some((o) => o.r && Math.hypot(o.x - p.x, o.z - p.z) < o.r + 3.2)) continue;
    let pick = r(), k = 0; while (pick > biome.wood[k][3] && k < biome.wood.length - 1) pick -= biome.wood[k++][3];
    const [name, lo, hi, , color] = biome.wood[k], tall = lo + r() * (hi - lo), rock = name === 'sandrock' || name === 'basalt';
    const o = { name, x: p.x, z: p.z, y: ground(p.x, p.z) - 0.12 * (rock ? tall : 1), tall, yaw: r() * 6.28, color, r: rock ? tall * 0.42 : 0.35 };
    trees.push(o); addSolid(o);
  }
  // slippery spots, roofs over the road and guard rails, all on the asphalt
  const patches = [], sheds = [], rails = [];
  for (let s = 170; s < length - 80; s += 95 + r() * 120) if (calm(s, 40) && !isDirt(s) && !isDirt(s + 25)) patches.push({ s, n: (r() - 0.5) * 5, long: 7 + r() * 8, wide: 2.6 + r() * 1.8 });
  for (let i = 0; i < (biome.sheds || 0); i++) { const s = straight(400 + i * 950 + r() * 300, 90); if (calm(s, 55) && !isDirt(s) && !isDirt(s + 60)) sheds.push({ s, long: 44 }); }
  for (let i = 30; i < pts.length - 50; i++) { const a = pts[i], b = pts[i + 1], c = a.curve; if (Math.abs(c) < 0.0135 || isDirt(START + i * STEP)) continue; const n = -Math.sign(c) * (ROAD + 0.75), p = [a.x + Math.cos(a.h) * n, a.z + Math.sin(a.h) * n], q = [b.x + Math.cos(b.h) * n, b.z + Math.sin(b.h) * n]; rails.push({ x: (p[0] + q[0]) / 2, y: (a.y + b.y) / 2, z: (p[1] + q[1]) / 2, long: Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.12, yaw: Math.atan2(-(q[0] - p[0]), -(q[1] - p[1])), tilt: Math.atan2(b.y - a.y, STEP), side: -Math.sign(c), s: START + i * STEP }); }
  for (const o of rails) for (const k of [-0.33, 0, 0.33]) addSolid({ x: o.x - Math.sin(o.yaw) * o.long * k, z: o.z - Math.cos(o.yaw) * o.long * k, y: o.y - 0.6, r: 0.5, top: o.y + 0.75 });
  for (const o of sheds) for (let k = 0; k <= 5; k++) for (const side of [-1, 1]) { const p = beside(o.s + (k / 5) * o.long, side * (ROAD + 1.6)); addSolid({ x: p.x, z: p.z, y: p.y - 1, r: 0.45, pillar: true }); }
  const around = (px, pz) => { const i = Math.floor(px / 12), j = Math.floor(pz / 12), list = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = solid.get(`${i + a},${j + b}`); if (l) list.push(...l); } return list; };
  around.all = () => [...solid.values()].flat();
  return { stub, closed, deal, trails, trailY, rough, stops, yardOf, onYard, decor, peaks, balloons, seed, id, biome, length, pts, at, beside, nearest, ground, land, base, cells, strip, bends, patches, sheds, rails, troubles, houses, trees, loose, around };
}
