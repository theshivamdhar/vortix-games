// The land of one trip, made from one number so that everybody in a room gets the same one.
// It is real ground: you can drive or walk anywhere on it. No drawing in here.
export const ROAD = 6, CELL = 5, START = -120, STEP = 4;
// Fuel stops: metres along the road, and the plan of the yard. x goes away from the road, z along it, 0,0 is the middle of the road.
// It starts in a city. At FORK the way splits in two and comes together again at JOIN: route 0 is the mountain trail (gorge, waterfall, falling rocks, a place to hide), route 1 is the highway.
// Both are measured with the same metres, FORK to JOIN, so that everything else only needs one number. TRAILS: where you drive on earth instead of asphalt.
export const LENGTH = 2200, TRAILS = [[744, 1400], [1664, 2400]], FORK = 744, JOIN = 1400, CITY = 285;
export const isDirt = (s) => TRAILS.some(([a, b]) => s >= a && s <= b);
export const STOPS = [600, 1500], LOT = { x0: ROAD, x1: 33, z: 25 }, LANE = 8.7, SHOP = { x0: 20, x1: 30, z: 8, tall: 3.6, door: 1.4 };
export const PUMPS = [[13, -3], [13, 3]];
const wall = (x0, x1, z0, z1, y1 = SHOP.tall, y0 = 0) => ({ x0, x1, z0, z1, y0, y1 });
export const YARD = [ // everything in the yard that stops you
  wall(29.8, 30, -8, 8), wall(20, 30, -8, -7.8), wall(20, 30, 7.8, 8), wall(20, 20.2, -8, -1.4), wall(20, 20.2, 1.4, 8), wall(20, 30, -8, 8, 3.9, SHOP.tall),
  ...PUMPS.map(([x, z]) => wall(x - 0.35, x + 0.35, z - 0.5, z + 0.5, 1.9)), wall(12.75, 13.25, -6.25, -5.75, 5.6), wall(12.75, 13.25, 5.75, 6.25, 5.6), wall(9, 17, -7.5, 7.5, 6.3, 5.6),
  wall(26.2, 27, 3.2, 7.8, 1.1), wall(23, 24.2, -6.4, -2.4, 1.5), wall(26.6, 27.8, -6.4, -2.4, 1.5), wall(28.9, 29.8, -7.6, 1.6, 2.2), wall(20.2, 20.8, 5.6, 6.6, 1.9), wall(20.2, 21, 2.2, 4.4, 1),
  wall(17.7, 18.7, -5.2, -4, 1.3), wall(18.8, 19.7, 5, 6.6, 1.9), wall(15.45, 17.35, 9.4, 14.6, 1.75), wall(20.4, 21, -20.4, -19.8, 9),
];
// what the shop sells: where it lies, the price, what it does
export const GOODS = {
  energy: { at: [23.6, 1.25, -5.6], price: 30, name: 'Energy drink', does: 'run faster for 60 s' }, donuts: { at: [23.6, 1.25, -4.4], price: 25, name: 'Donuts', does: 'the next police check is cancelled' }, chicken: { at: [23.6, 1.25, -3.2], price: 15, name: 'Rubber chicken', does: 'throw it at friends' },
  sprinkles: { at: [27.2, 1.25, -5.6], price: 120, name: 'Crystal booster', does: 'the next slab gives 3 bags' }, chains: { at: [27.2, 1.25, -4.4], price: 80, name: 'Grip chains', does: 'hold the road on ice, oil and trails' }, bobble: { at: [27.2, 1.25, -3.2], price: 40, name: 'Bobblehead', does: 'dances on your dashboard' },
  disco: { at: [26.6, 1.4, 6.9], price: 90, name: 'Disco ball', does: 'party lights, and the pot cooks faster' },
};
// the red pickup with the supplies: the crates lie on its bed, the contact stands beside it
export const PICKUP = { x: 16.4, z0: 9.4, z1: 14.6 }, BONES = [14.6, 0, 9.3], LOAD = Array.from({ length: 6 }, (_, i) => [15.85 + (i % 3) * 0.55, 0.92, 9.85 + Math.floor(i / 3) * 0.62]);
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
  const TURNS = [[44, 1.2], [128, -1.05], [212, 0]]; let forkDir = 1; // the corners of the city
  // Bend after bend, with a short straight in between. It always keeps going north (|h| < 1.55), so it can never cross itself.
  let x = 0, z = 0, h = 0, curve = 0, want = 0, left = 0, aim = 0, turning = false, side = r() < 0.5 ? -1 : 1;
  const bends = [], corner = side;
  for (let s = START; s <= length + 200; s += STEP) {
    const c = TURNS.find((q) => q[0] === s);
    if (c) { if (turning) bends[bends.length - 1].end = s; aim = c[1] * corner; want = Math.sign(aim - h) * 0.05; turning = true; bends.push({ s, dir: Math.sign(want), hard: 0.05, end: s }); }
    else if (s === FORK) { const dir = h > 0 ? -1 : 1; forkDir = dir; if (turning) bends[bends.length - 1].end = s; aim = h + dir * 0.95; want = dir * 0.033; side = dir; turning = true; bends.push({ s, dir, hard: 0.033, end: s }); } // the way leaves the road here
    else if (s > FORK - 60 && s < FORK) { if (turning) bends[bends.length - 1].end = s; want = 0; turning = false; left = 8; }
    else if (s > length - 70 || STOPS.some((q) => s > q - 75 && s < q + 55)) { if (turning) bends[bends.length - 1].end = s; want = 0; turning = false; left = 8; } // straight to the buyer, and along a fuel stop
    else if (turning) { if ((aim - h) * Math.sign(want) <= Math.abs(curve) * 12) { turning = false; want = 0; bends[bends.length - 1].end = s; left = s < FORK + 70 && s > FORK ? 48 : 8 + r() * (r() < 0.25 ? 90 : 34); } }
    else if (s > 296 && (left -= STEP) <= 0) {
      const sharp = r() < biome.hairpin, lo = biome.bend[0], hi = biome.bend[1];
      side = r() < 0.85 ? -side : side; aim = clamp(side * (sharp ? 1.45 : biome.sway[0] + r() * (biome.sway[1] - biome.sway[0])), -1.48, 1.48);
      if (Math.abs(aim - h) < 0.35) { side = -side; aim = -aim; }
      want = Math.sign(aim - h) * (sharp ? hi : lo + r() * (hi - lo) * 0.8); turning = true; bends.push({ s, dir: Math.sign(want), hard: Math.abs(want), end: s });
    }
    curve += (want - curve) * 0.25; if (Math.abs(h) > 1.5 && curve * h > 0) curve = 0;
    pts.push({ x, y: 0, z, h, curve });
    h += curve * STEP; x += Math.sin(h) * STEP; z -= Math.cos(h) * STEP;
  }
  pts.forEach((p, i) => { p.s = START + i * STEP; p.r = 0; });
  // ---------- two ways ----------
  let route = 0; const iA = (FORK - START) / STEP, iB = (JOIN - START) / STEP, partA = pts.slice(iA, iB + 1);
  const farFrom = (list, px, pz) => { let d = 1e9; for (const p of list) d = Math.min(d, (p.x - px) ** 2 + (p.z - pz) ** 2); return Math.sqrt(d); };
  const makeRoad2 = (bulge) => { // a wide curve on the other side of the trail
    const a = pts[iA], b = pts[iB], L = Math.hypot(b.x - a.x, b.z - a.z), H = Math.atan2(b.x - a.x, -(b.z - a.z)), m = { x: (a.x + b.x) / 2 + Math.cos(H) * bulge, z: (a.z + b.z) / 2 + Math.sin(H) * bulge, h: H }, raw = [];
    for (const [p, q] of [[a, m], [m, b]]) { const k = Math.hypot(q.x - p.x, q.z - p.z) * 1.15; for (let i = 0; i < 80; i++) { const t = i / 80, t2 = t * t, t3 = t2 * t, A = 2 * t3 - 3 * t2 + 1, B = t3 - 2 * t2 + t, C = -2 * t3 + 3 * t2, D = t3 - t2; raw.push([A * p.x + B * k * Math.sin(p.h) + C * q.x + D * k * Math.sin(q.h), A * p.z - B * k * Math.cos(p.h) + C * q.z - D * k * Math.cos(q.h)]); } } raw.push([b.x, b.z]); void L;
    const sum = [0]; for (let i = 1; i < raw.length; i++) sum.push(sum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const n = iB - iA, unit = sum[sum.length - 1] / n, list = []; for (let i = 0, j = 1; i <= n; i++) { const d = i * unit; while (j < sum.length - 1 && sum[j] < d) j++; const t = (d - sum[j - 1]) / (sum[j] - sum[j - 1]); list.push({ x: mix(raw[j - 1][0], raw[j][0], t), z: mix(raw[j - 1][1], raw[j][1], t), y: 0, h: 0, curve: 0, s: FORK + i * STEP, r: 1 }); }
    list.forEach((p, i) => { const c = list[Math.max(0, i - 1)], d = list[Math.min(n, i + 1)]; p.h = Math.atan2(d.x - c.x, -(d.z - c.z)); }); list[0].h = a.h; list[n].h = b.h; list.forEach((p, i) => { p.curve = (list[Math.min(n, i + 1)].h - list[Math.max(0, i - 1)].h) / (2 * unit); });
    const near = Math.min(...list.filter((p, i) => i * unit > 110 && (n - i) * unit > 110).map((p) => farFrom(pts, p.x, p.z))), wild = Math.max(...list.map((p) => Math.abs(p.curve))); return { list, unit, score: Math.min(near, 58) - Math.max(0, wild - 0.026) * 2500 - Math.abs(bulge) * 0.03 };
  };
  let other = null; for (const way of [-forkDir, forkDir]) for (let m = 0; m <= 380; m += 38) { const o = makeRoad2(way * m); if (!other || o.score > other.score + 0.5) other = o; }
  const road2 = other.list, UNIT2 = other.unit, all = [...pts, ...road2.slice(1, -1)];
  // the river: a straight gorge across the trail, with a waterfall upstream; if it meets the highway too, that gets a bridge as well
  const river = (() => {
    let best = null; for (let g = 884; g <= 1012; g += 8) for (const off of [-0.45, -0.2, 0, 0.2, 0.45]) for (const way of [-1, 1]) {
      const p = pts[(g - START) / STEP], H = p.h + (way * Math.PI) / 2 + off, ux = Math.sin(H), uz = -Math.cos(H), on = (q) => { const dx = q.x - p.x, dz = q.z - p.z; return [dx * ux + dz * uz, dx * -uz + dz * ux]; };
      let end = 110, cross = 0, bad = 0; for (let i = 1; i < road2.length; i++) { const a = on(road2[i - 1]), b = on(road2[i]); if (a[1] * b[1] <= 0 && b[0] > 34 && b[0] < 400) { cross = Math.abs(Math.sin(road2[i].h - H)) > 0.72 ? road2[i].s : 0; end = cross ? b[0] + 60 : Math.max(20, b[0] - 75); if (!cross) bad += 3; } }
      for (const q of all) { if (q.r ? Math.abs(q.s - cross) < 60 : Math.abs(q.s - g) < 40) continue; const [t, d] = on(q); if (t > -112 && t < end + 45 && Math.abs(d) < 40) bad++; }
      const score = -bad * 10 + (cross ? 40 : 0) - (cross && (cross < FORK + 130 || cross > JOIN - 130) ? 90 : 0) - Math.abs(off) * 6 - Math.max(0, end - 160) * 0.12; if (!best || score > best.score) best = { score, s: g, cross, x: p.x, z: p.z, ux, uz, end, h: H, y: 0, top: 0, fall: -64 };
    } return best;
  })();
  const stream = (px, pz) => { const dx = px - river.x, dz = pz - river.z, t = dx * river.ux + dz * river.uz, d = Math.abs(dx * -river.uz + dz * river.ux + 4 * Math.sin(t / 17) * smooth(16, 40, Math.abs(t))); return [t, d, d > 20 ? 0 : (1 - smooth(7, 19, d)) * smooth(river.fall - 2, river.fall + 4, t) * (1 - smooth(river.end, river.end + 45, t))]; };
  // a slope where the rocks come down, and a clearing between the trees where nobody looks
  const sideRoom = (s, far) => { const p = pts[Math.round((s - START) / STEP)], d = (k) => farFrom(all.filter((q) => q.r || Math.abs(q.s - s) > 60), p.x + Math.cos(p.h) * k * far, p.z + Math.sin(p.h) * k * far); return d(1) > d(-1) ? 1 : -1; };
  const calmest = (from, to) => { let b = from, low = 9; for (let s = from; s <= to; s += STEP) { let c = 0; for (let j = -5; j <= 5; j++) c = Math.max(c, Math.abs(pts[(s - START) / STEP + j].curve)); if (c < low) { low = c; b = s; } } return b; };
  const slide = { s: calmest(1088, 1140), side: 1 }, hide = { s: calmest(1228, 1300), side: 1 }; slide.side = sideRoom(slide.s, 36); hide.side = sideRoom(hide.s, 24);
  { const p = pts[(hide.s - START) / STEP]; Object.assign(hide, { x: p.x + Math.cos(p.h) * hide.side * 15, z: p.z + Math.sin(p.h) * hide.side * 15, y: 0, h: p.h }); }
  zEnd = pts[pts.length - 1].z; for (const p of pts) p.y = base(p.x, p.z);
  for (let k = 0; k < 3; k++) { const y = pts.map((p) => p.y); pts.forEach((p, i) => { let sum = 0, n = 0; for (let j = Math.max(0, i - 9); j <= Math.min(pts.length - 1, i + 9); j++) { sum += y[j]; n++; } p.y = sum / n; }); }
  // big hills on the trails, never steeper than the engine can climb
  const inside = (s, soft, end = length - 60) => Math.max(...TRAILS.map(([a, b]) => { b = Math.min(b, end); return smooth(a + 6, a + 6 + soft, s) * (1 - smooth(b - 6 - soft, b - 6, s)); }));
  { const a = r() * 6.28, b = r() * 6.28; pts.forEach((p, i) => { const s = START + i * STEP; p.y += inside(s, 90) * (5 * Math.sin(s / 27 + a) + 1.1 * Math.sin(s / 11 + b)); }); }
  // level along a fuel stop, where the asphalt ends and at the buyer; softer again where that made it too steep
  const level = [[80, 200, 330], [river.s, 24, 80], [hide.s, 20, 60], [FORK, 36, 110], ...STOPS.map((q) => [q, 32, 125]), [length + 10, 45, 140]].map(([q, a, b]) => [Math.round((q - START) / STEP), a, b]);
  for (let k = 0; k < 14; k++) {
    for (const [i0, near, far] of level) { const y = pts[i0].y; pts.forEach((p, i) => { const d = Math.abs(i - i0) * STEP, m = d < near ? 1 : k ? 0 : 1 - smooth(near, far, d); if (m > 0) p.y = mix(p.y, y, m); }); }
    const max = 0.185 * STEP, a = pts.map((p) => p.y), b = [...a]; for (let i = 1; i < a.length; i++) a[i] = clamp(a[i], a[i - 1] - max, a[i - 1] + max); for (let i = b.length - 2; i >= 0; i--) b[i] = clamp(b[i], b[i + 1] - max, b[i + 1] + max); pts.forEach((p, i) => { p.y = (a[i] + b[i]) / 2; });
    if (k < 3) { const y = pts.map((p) => p.y); pts.forEach((p, i) => { p.y = (y[Math.max(0, i - 1)] + 2 * y[i] + y[Math.min(y.length - 1, i + 1)]) / 4; }); }
  }
  { // how high the highway lies
    const n = road2.length - 1; for (const p of road2) p.y = base(p.x, p.z);
    for (let k = 0; k < 3; k++) { const y = road2.map((p) => p.y); road2.forEach((p, i) => { let sum = 0, c = 0; for (let j = Math.max(0, i - 10); j <= Math.min(n, i + 10); j++) { sum += y[j]; c++; } p.y = sum / c; }); }
    const twin = road2.map((p) => { let d = 1e9, y = 0; for (const q of partA) { const e = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (e < d) { d = e; y = q.y; } } return [1 - smooth(9, 30, Math.sqrt(d)), y]; }), ic = river.cross ? (river.cross - FORK) / STEP : -99, max = 0.085 * UNIT2;
    for (let k = 0; k < 16; k++) { const yc = road2[ic]?.y; road2.forEach((p, i) => { if (yc !== undefined) p.y = mix(yc, p.y, smooth(26, k > 12 ? 40 : 90, Math.abs(i - ic) * UNIT2)); p.y = mix(p.y, twin[i][1], twin[i][0]); }); if (k === 15) break; const a = road2.map((p) => p.y), b = [...a]; for (let i = 1; i <= n; i++) a[i] = clamp(a[i], a[i - 1] - max, a[i - 1] + max); for (let i = n - 1; i >= 0; i--) b[i] = clamp(b[i], b[i + 1] - max, b[i + 1] + max); road2.forEach((p, i) => { p.y = (a[i] + b[i]) / 2; }); }
    for (let k = 0; k < 14; k++) { const y = road2.map((p) => p.y); for (let i = 2; i < n - 1; i++) road2[i].y = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4; }
    river.y = Math.min(pts[(river.s - START) / STEP].y, ic > 0 ? road2[ic].y : 1e9) - 15; river.top = pts[(river.s - START) / STEP].y + 6; hide.y = pts[(hide.s - START) / STEP].y;
  }
  const two = (s, way) => way === 1 && s > FORK && s < JOIN, dirt = (s, way = route) => !two(s, way) && isDirt(s);
  const at = (s, way = route) => {
    const w = two(s, way), list = w ? road2 : pts, f = clamp((s - (w ? FORK : START)) / STEP, 0, list.length - 1.001), i = Math.floor(f), t = f - i, a = list[i], b = list[i + 1];
    return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), h: mix(a.h, b.h, t), curve: mix(a.curve, b.curve, t), slope: (b.y - a.y) / (w ? UNIT2 : STEP) };
  };
  const beside = (s, n, way = route) => { const p = at(s, way); return { x: p.x + Math.cos(p.h) * n, z: p.z + Math.sin(p.h) * n, y: p.y, h: p.h }; };

  // a trail is never flat: slow waves, one side higher than the other, small bumps, and a bank of earth on the outside of a bend
  const rough = (s, n) => {
    const k = inside(s, 24, length - 24) * smooth(20, 34, Math.abs(s - river.s)) * smooth(12, 30, Math.abs(s - hide.s)); if (!k) return 0; const a = Math.abs(n), c = at(s, 0).curve, out = -Math.sign(c) * n;
    return k * ((1 - smooth(5, 9, a)) * (0.44 * noise(s / 12, 7.3) + 0.34 * noise(s / 6.5 + 40, n / 5) + 0.09 * noise(s / 2.4, n / 1.7 + 90)) + (out > 0 ? 0.6 * Math.exp(-(((a - 7.2) / 0.95) ** 2)) * Math.min(1, Math.abs(c) / 0.014) : 0));
  };
  const trailY = (s, n) => { const a = Math.abs(n); return at(s, 0).y + rough(s, n) - (a > ROAD ? (0.45 * (a - ROAD)) / 3.5 : 0); };
  // where the road hangs in the air
  const bridges = []; for (const way of [0, 1]) { let from = null; for (let s = FORK + 20; s < JOIN; s += 2) { const p = at(s, way), over = stream(p.x, p.z)[2] > 0.1; if (over && from === null) from = s; if (!over && from !== null) { bridges.push({ way, a: from - 4, b: s + 2, half: way ? ROAD + 0.4 : 4.5 }); from = null; } } }
  const bridgeAt = (s, way, more = 0) => bridges.find((o) => o.way === way && s > o.a - more && s < o.b + more);
  // where the deal happens
  const deal = (() => { const p = at(length + 11); return { ...p, s: length + 11, wide: 21 }; })();

  // which part of the road is closest to a point: s metres along it, n metres to its right
  const B = 40, buckets = new Map();
  all.forEach((p, i) => { const k = `${Math.floor(p.x / B)},${Math.floor(p.z / B)}`; buckets.has(k) ? buckets.get(k).push(i) : buckets.set(k, [i]); });
  const nearest = (px, pz, keep) => { // keep: where the two roads cross, stay on the one you are on
    const other = (p) => (keep && p.r !== world.route && p.s > FORK + 60 && p.s < JOIN - 30 ? 196 : 0);
    const ci = Math.floor(px / B), cj = Math.floor(pz / B);
    let best = 1e18, at0 = -1;
    for (let ring = 0; ring < 6; ring++) {
      if (at0 >= 0 && (ring - 1) * B > Math.sqrt(best)) break;
      for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
        for (const k of buckets.get(`${ci + i},${cj + j}`) || []) { const d = (all[k].x - px) ** 2 + (all[k].z - pz) ** 2 + other(all[k]); if (d < best) { best = d; at0 = k; } }
      }
    }
    if (at0 < 0) return { s: 0, n: 1e4, d: 1e4, y: 0, r: 0 };
    best = Math.max(0, best - other(all[at0])); const p = all[at0], unit = p.r ? UNIT2 : STEP, along = (px - p.x) * Math.sin(p.h) - (pz - p.z) * Math.cos(p.h), s = p.s + (clamp(along, -unit, unit) / unit) * STEP, q = at(s, p.r);
    const n = (px - q.x) * Math.cos(q.h) + (pz - q.z) * Math.sin(q.h);
    return { s, n, d: Math.max(Math.abs(n), Math.sqrt(best) - unit), y: q.y, r: p.r };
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
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const k of buckets.get(`${ci + i},${cj + j}`) || []) { const p = all[k], dx = px - p.x, dz = pz - p.z, d2 = dx * dx + dz * dz + 1, w = 1 / (d2 * d2); sum += w; y += w * p.y; g += (w * dz * up) / Math.sqrt(d2); }
    return sum ? { y: y / sum, g: g / sum } : null;
  };
  const land = (px, pz, q = nearest(px, pz)) => {
    const o = yardOf(px, pz); let y = wild(px, pz, q);
    if (!q.r && Math.abs(q.s - slide.s) < 48) y += 17 * smooth(11, 30, q.n * slide.side) * (1 - smooth(18, 46, Math.abs(q.s - slide.s)));
    { const far = Math.hypot(px - hide.x, pz - hide.z); if (far < 32) y = mix(y, hide.y - 0.3, (1 - smooth(14, 31, far)) * smooth(5, 9, q.d)); }
    { const [t, d, cut] = stream(px, pz); if (t < river.fall + 4 && t > -140 && d < 60) y = mix(y, Math.max(y, river.top + 2 * noise(px / 8, pz / 8)), smooth(river.fall + 4, river.fall - 2, t) * (1 - smooth(16, 54, d)) * (1 - smooth(-95, -138, t)) * smooth(16, 40, q.d)); if (cut) y = mix(y, river.y - 1.6, cut); }
    { const far = Math.hypot(px - deal.x, pz - deal.z); if (far < 44) y = mix(y, deal.y - 0.12, 1 - smooth(deal.wide, 44, far)); }
    if (!o) return y;
    const [x, z] = o.into(px, pz), far = Math.hypot(Math.max(0, 4 - x, x - LOT.x1 - 4), Math.max(0, Math.abs(z) - LOT.z - 4)), k = q.d < 10 && Math.abs(q.s - o.s) > 60 ? 0 : 1 - smooth(0, 17, far);
    return mix(y, o.y - 0.32, k);
  };
  const wild = (px, pz, q) => {
    const t = q.s < CITY ? smooth(55, 110, q.d) : smooth(12, 70, q.d), m = q.d > 10 && q.d < 82 ? soft(px, pz) : null, k = m ? smooth(10, 20, q.d) : 0;
    const roadY = (m ? mix(q.y, m.y, k) : q.y) - (dirt(q.s, q.r) ? 0.45 * (1 - smooth(6, 9.5, q.d)) : 0), cliff = m && biome.cliff ? biome.cliff * m.g * smooth(10, 34, q.d) * (1 - smooth(48, 80, q.d)) : 0;
    return cliff + mix(roadY - 0.3 * (1 - smooth(9, 13, q.d)), base(px, pz), t) + biome.wall * smooth(26, 62, q.d + noise(px / 23, pz / 23) * 16) * (0.8 + noise(px / 40, pz / 40)) + noise(px / 9, pz / 9) * (q.s < CITY ? 0.1 : 0.7) * smooth(11, 26, q.d);
  };
  const REACH = 24;
  for (let k = 0; k < all.length; k += 4) {
    const ci = Math.round(all[k].x / CELL), cj = Math.round(all[k].z / CELL);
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
    if (q.d > 10.5) return y; const br = bridgeAt(q.s, q.r); if (br && a > br.half + 0.2) return y; if (dirt(q.s, q.r)) return a > 9.5 ? y : Math.max(y, trailY(q.s, q.n));
    return Math.max(y, a <= ROAD ? q.y : q.y - (q.s < CITY ? 0 : (0.4 * (a - ROAD)) / 3.5));
  };
  // the trails as a fine net, every point knows how far it is along and beside the way
  const trails = (() => {
    const pos = [], idx = [], sn = [], N = 19;
    for (const [a, b] of TRAILS) { const first = pos.length / 3, rows = (b - a) / 2; for (let i = 0; i <= rows; i++) for (let j = 0; j <= N; j++) { const s = Math.min(a + i * 2, length + 199.9), n = -9.5 + j, p = beside(s, n, 0); pos.push(p.x, trailY(s, n), p.z); sn.push(s, n); if (i && j) { if (bridgeAt(s - 1, 0) && Math.abs(n - 0.5) > 4.5) continue; if (s <= JOIN && farFrom(road2, p.x, p.z) < ROAD + 0.2) continue; const k = first + i * (N + 1) + j; idx.push(k - N - 2, k - N - 1, k - 1, k - N - 1, k, k - 1); } } }
    return { pos, idx, sn };
  })();
  // the road as strips, left to right: [metres from the middle, how much lower]
  const strip = (from, to, dropA = 0, dropB = 0, lift = 0) => {
    const pos = [], uv = [], idx = [];
    const edge = Math.max(Math.abs(from), Math.abs(to)) > ROAD + 0.1; let first = 0;
    for (const list of [pts, road2]) { list.forEach((p, i) => {
      const c = Math.cos(p.h), s = Math.sin(p.h), flat = p.s < CITY ? 0 : 1, m = (from + to) / 2;
      pos.push(p.x + c * from, p.y - dropA * flat + lift, p.z + s * from, p.x + c * to, p.y - dropB * flat + lift, p.z + s * to);
      uv.push(from / 6, (i * (p.r ? UNIT2 : STEP)) / 6, to / 6, (i * (p.r ? UNIT2 : STEP)) / 6);
      if (!i || dirt(p.s - 2, list === road2 ? 1 : 0) || (edge && ((list === road2 && (bridgeAt(p.s - 2, 1) || farFrom(partA, p.x + c * m, p.z + s * m) < 8))))) return; const k = first + i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }); first += list.length * 2; }
    return { pos, uv, idx };
  };

  // breakdowns, in a different order each time
  const kinds = [r() < 0.5 ? 'tire' : 'engine']; // only one: the story is in the back of the RV
  // on the straightest bit nearby, so that nobody meets a tree behind a blind corner
  const straight = (s, far = 60) => { let best = s, low = 9; for (let k = -far; k <= far; k += 4) { let c = 0; for (let j = -16; j <= 20; j += 4) c = Math.max(c, Math.abs(at(s + k + j).curve)); c += Math.abs(k) * 1e-5; if (c < low) { low = c; best = s + k; } } return best; };
  const troubles = kinds.map((kind) => ({ kind, s: straight(1750 + r() * 160, 40) }));
  const calm = (s, gap) => !troubles.some((t) => Math.abs(t.s - s) < gap) && !STOPS.some((q) => Math.abs(q - s) < gap + 25);

  // houses, trees and everything that stands still
  const houses = [], trees = [], solid = new Map();
  const addSolid = (o) => { const k = `${Math.floor(o.x / 12)},${Math.floor(o.z / 12)}`; solid.has(k) ? solid.get(k).push(o) : solid.set(k, [o]); };
  for (let i = 1; i < 8; i++) {
    const name = biome.houses[i % biome.houses.length], [tall, wide] = HOUSE[name], s = 150 + i * 265 + r() * 90, side = r() < 0.5 ? -1 : 1, p = beside(s, side * (13 + wide * 0.75 + r() * 6));
    if (nearest(p.x, p.z).d < 11 + wide * 0.6 || onYard(p.x, p.z, 14) || Math.hypot(p.x - deal.x, p.z - deal.z) < 34 || Math.abs(s - FORK) < 80 || Math.abs(s - hide.s) < 45 || stream(p.x, p.z)[1] < 34) continue;
    const o = { name, x: p.x, z: p.z, y: ground(p.x, p.z) - 0.15, tall, r: wide * 0.42, yaw: -p.h - side * Math.PI / 2 };
    if (name === 'ufo') { o.y += 11; o.float = true; }
    houses.push(o);
    if (!o.float) addSolid({ x: o.x, z: o.z, r: o.r });
  }
  // life beside the road: villages, farms, camps, billboards, power lines. r = how wide it is for feet and bumpers, 0 = you go through it
  const decor = [], loose = [], snowy = id === 'snow', dry = id === 'desert' || id === 'canyon' || id === 'night';
  const drop = (kind, s, n) => { const p = beside(s, n), y = ground(p.x, p.z); loose.push({ kind, x: p.x, y, z: p.z, yaw: r() * 6.28, h: p.h, s, n }); };
  const free = (x, z, wide) => nearest(x, z).d > 10.5 + wide && stream(x, z)[2] < 0.02 && Math.hypot(x - deal.x, z - deal.z) > 26 + wide && !onYard(x, z, wide + 2) && !houses.some((o) => Math.hypot(o.x - x, o.z - z) < o.r * 1.6 + wide) && !decor.some((o) => o.r && Math.hypot(o.x - x, o.z - z) < o.r + wide + 0.6);
  const on = (way, f) => { const old = route; route = way; f(); route = old; }, raw = (kind, s, n, v = 0, more = {}, yaw = 0) => { const p = beside(s, n), o = { kind, v, x: p.x, y: p.y, z: p.z, yaw: -p.h + yaw, size: 1, r: 0, keep: true, s, n, ...more }; decor.push(o); return o; };
  // the fork: a big sign over the road, and an arrow to the trail
  { const o = raw('gantry', FORK - 70, 0, forkDir > 0 ? 1 : 0); for (const n of [-8.4, 8.4]) { const p = beside(FORK - 70, n); addSolid({ x: p.x, z: p.z, r: 0.35, y: o.y - 0.5, thing: true }); } raw('detour', FORK + 30, forkDir * 8.4, forkDir > 0 ? 1 : 0); }
  // the city: shops and flats along the pavement, side streets, traffic lights
  const crossings = [14, 98, 184, 262].map((s) => ({ s }));
  const flatness = (x, z, w) => { const a = [ground(x + w, z), ground(x - w, z), ground(x, z + w), ground(x, z - w)]; return Math.max(...a) - Math.min(...a); };
  const place = (kind, s, n, { wide = 0, yaw, size = 1, steep = 9, v = 0, deep = 0.05 } = {}) => { // yaw 0 = the front looks at the road
    const p = beside(s, n), side = Math.sign(n) || 1; if (wide && !free(p.x, p.z, wide)) return null; if (flatness(p.x, p.z, Math.max(1, wide)) > steep) return null;
    const low = wide > 2 ? Math.min(ground(p.x, p.z), ground(p.x + wide * 0.7, p.z), ground(p.x - wide * 0.7, p.z), ground(p.x, p.z + wide * 0.7), ground(p.x, p.z - wide * 0.7)) : ground(p.x, p.z);
    const o = { kind, v, x: p.x, y: low - deep, z: p.z, yaw: -p.h - side * Math.PI / 2 + (yaw || 0), size, r: wide, s, n }; decor.push(o); if (wide) addSolid({ x: o.x, z: o.z, r: wide, y: o.y, thing: true }); return o;
  };
  const city = () => {
    for (const side of [-1, 1]) for (let s = -112, i = side > 0 ? 3 : 0; s < CITY - 6; s += 13.4, i++) { if (crossings.some((q) => Math.abs(q.s - s) < 10)) { if (i % 3 === 0) place('bush', s, side * 24, { size: 1 }); continue; } const o = place('tower', s, side * (17.2 + (i % 2) * 0.4), { wide: 5.6, v: Math.floor(r() * 8), steep: 6, deep: 0.35 }); if (!o) place('tower', s, side * (21 + r() * 4), { wide: 5.6, v: Math.floor(r() * 8), steep: 7, deep: 0.35 }); if (r() < 0.5) place('tower', s + 4, side * (34 + r() * 10), { wide: 5.6, v: Math.floor(r() * 8), steep: 9, deep: 0.8 }); if (i % 2) place('lamp', s + 6.7, side * (ROAD + 2.5), {}); if (r() < 0.35) drop('bin', s + 3, side * (ROAD + 3.1)); if (r() < 0.2) place('bush', s - 4, side * (ROAD + 3.6), { size: 0.6 }); }
    for (const q of crossings) for (const side of [-1, 1]) raw('light', q.s + side * 5.4, side * (ROAD + 1.1), 0, {}, side > 0 ? 0 : Math.PI);
  };
  const village = (s, many) => { for (let i = 0; i < many; i++) for (const side of [-1, 1]) { const q = s + i * 17 + r() * 4, n = side * (18 + r() * 5), o = place('house', q, n, { wide: 4.4, v: Math.floor(r() * 4), steep: 4.5, yaw: (r() - 0.5) * 0.25, size: 0.95 + r() * 0.2 }); if (!o) continue; if (r() < 0.6) drop('mailbox', q + 4, side * (ROAD + 2.6)); if (r() < 0.6) drop('bin', q - 4.5, side * (ROAD + 3)); if (r() < 0.55) place('car', q + 7.5, side * (14 + r() * 2), { wide: 1.6, v: Math.floor(r() * 3), yaw: r() * 0.4, steep: 1.6 }); place('lamp', q - 7, side * (ROAD + 2.4), {}); for (let k = 0; k < 4; k++) place('bush', q - 5 + k * 3 + r(), n - side * 5.5, { size: 0.6 + r() * 0.5 }); if (r() < 0.4) place('house', q + 5, side * (33 + r() * 8), { wide: 4.4, v: Math.floor(r() * 4), steep: 5, yaw: r() * 6 }); } };
  city(); village(645, 3); village(1545, 3);
  const scatter = (start, stop) => { for (let i = 0, s = start + r() * 60; s < stop; s += 120 + r() * 70, i++) {
    const side = r() < 0.5 ? -1 : 1, k = (i + Math.floor(roll * 5)) % 5; if (!calm(s, 20) || Math.abs(s - FORK) < 75 || (!route && (Math.abs(s - hide.s) < 50 || Math.abs(s - slide.s) < 45))) continue;
    if (dirt(s)) { // far from everybody: an old camp, a wreck, a lonely caravan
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
  } };
  { // the hideout: tents, a fire, nets between the trees, crates, and a car nobody misses
    const w = hide.side, put = (kind, ds, n, more) => { const p = beside(hide.s + ds, w * n), o = { kind, v: 0, x: p.x, y: hide.y - 0.32, z: p.z, yaw: -p.h - (w * Math.PI) / 2, size: 1, r: 0, keep: true, s: hide.s + ds, n: w * n, ...more }; o.yaw += more?.turn || 0; decor.push(o); if (o.r) addSolid({ x: o.x, z: o.z, r: o.r, y: o.y, thing: true }); return o; };
    put('net', 0, 13.5, {}); put('tent', -9, 21, { r: 1.9, v: 0, turn: 0.5 }); put('tent', 9, 22, { r: 1.9, v: 1, turn: -0.4 }); put('fire', 0, 20, { r: 0.7 }); put('car', 12, 13.5, { r: 1.6, v: 1, turn: 1.2 }); put('hideout', -14, 10.5, { r: 0.4 }); put('drums', -5, 24.5, { r: 1 });
    raw('danger', slide.s - 46, slide.side * 8.6, 0, {}); raw('danger', river.s - 40, -slide.side * 8.6, 1, {});
  }
  // deep mud on the trail, and a post to hook the winch to
  const mud = { s: hide.s + 72, gone: 7 }; { const p = beside(mud.s + 19, 4.7, 0), q = beside(mud.s, 0, 0); Object.assign(mud, { x: q.x, z: q.z, h: q.h, post: [p.x, ground(p.x, p.z), p.z] }); addSolid({ x: p.x, z: p.z, r: 0.2, y: mud.post[1], thing: true }); }
  scatter(330, length - 160); on(1, () => scatter(FORK + 60, JOIN - 130));
  const boards = (start, stop) => { for (let s = start, i = Math.floor(roll * 6); s < stop; s += 150 + r() * 60, i++) if (calm(s, 5) && !dirt(s) && Math.abs(s - FORK) > 40) { const side = r() < 0.6 ? 1 : -1; place('board', s, side * 13.8, { wide: 1, v: i % 6, yaw: side * 1.32, steep: 5 }); } };
  boards(330, length - 60); on(1, () => boards(FORK + 90, JOIN - 60));
  for (const s of STOPS) place('board', s - 125, 13.8, { wide: 1, v: 6, yaw: 1.32, steep: 9 });
  { const side = roll < 0.5 ? -1 : 1; let last = null; for (let s = 300; s < FORK - 10; s += 34) { const o = place('pole', s, side * 11.4, { deep: 0.2 }); if (o) { const p = beside(s, side * 11.4); if (onYard(p.x, p.z, 1) || nearest(p.x, p.z).d < 10) { decor.pop(); last = null; continue; } o.wide = true; o.yaw = -p.h; addSolid({ x: o.x, z: o.z, r: 0.25, y: o.y }); o.last = last; last = o; } } }
  const green = (start, stop) => { for (let s = start; s < stop; s += 5) for (const side of [-1, 1]) { const k = r(), n = side * (10.8 + r() ** 1.6 * 36), q = s + r() * 4; if (k < 0.5) place('bush', q, n, { size: 0.5 + r() * 0.9, yaw: r() * 6 }); else if (k < 0.78 && !snowy) for (let j = 0; j < 3; j++) place('flower', q + r() * 2.4, n + r() * 2.4, { size: 0.7 + r() * 0.7, v: Math.floor(r() * 4), yaw: r() * 6 }); else if (k < 0.86) place(dry ? 'skull' : 'mush', q, n, { size: 0.8 + r() * 0.8, yaw: r() * 6 }); } }; green(CITY, length + 60); on(1, () => green(FORK + 40, JOIN - 40));
  for (let i = decor.length - 1; i >= 0; i--) { const o = decor[i]; if (!o.r && !o.keep && (stream(o.x, o.z)[2] > 0.05 || Math.hypot(o.x - hide.x, o.z - hide.z) < 14 || nearest(o.x, o.z).d < (o.kind === 'lamp' ? 7.8 : 9.8) || onYard(o.x, o.z, 0.5))) decor.splice(i, 1); }
  // peaks at the edge of the map, balloons over it
  const peaks = [], balloons = [];
  for (let s = -100; s < length + 300; s += 62) for (const side of [-1, 1]) { const p = beside(s, side * (270 + r() * 240)), d = nearest(p.x, p.z).d; if (d < 200) { r(); continue; } peaks.push({ x: p.x, z: p.z, y: base(p.x, p.z) - 12, wide: 80 + r() * 90, tall: (biome.mount ? 1.5 : 1) * (45 + r() * 75), yaw: r() * 6 }); }
  for (let i = 0; i < 5; i++) { const p = beside(260 + i * 430 + r() * 150, (r() < 0.5 ? -1 : 1) * (60 + r() * 60)); balloons.push({ x: p.x, y: Math.max(ground(p.x, p.z), p.y) + 34 + r() * 26, z: p.z, v: i % 3 }); }
  const forest = (start, stop) => { for (let s = start; s < stop; s += 4.5) for (const side of [-1, 1]) {
    if (r() < (s < CITY ? 0.9 : 0.12)) continue;
    const p = beside(s, side * (13 + r() ** 1.7 * 98));
    if (nearest(p.x, p.z).d < 12 || houses.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r * 1.5 + 5) || onYard(p.x, p.z, 4) || Math.hypot(p.x - deal.x, p.z - deal.z) < 27 || Math.hypot(p.x - hide.x, p.z - hide.z) < 17 || stream(p.x, p.z)[2] > 0.02 || (!route && Math.abs(s - slide.s) < 26 && side === slide.side && r() < 0.8) || decor.some((o) => o.r && Math.hypot(o.x - p.x, o.z - p.z) < o.r + 3.2)) continue;
    let pick = r(), k = 0; while (pick > biome.wood[k][3] && k < biome.wood.length - 1) pick -= biome.wood[k++][3];
    const [name, lo, hi, , color] = biome.wood[k], tall = lo + r() * (hi - lo), rock = name === 'sandrock' || name === 'basalt';
    const o = { name, x: p.x, z: p.z, y: ground(p.x, p.z) - 0.12 * (rock ? tall : 1), tall, yaw: r() * 6.28, color, r: rock ? tall * 0.42 : 0.35 };
    trees.push(o); addSolid(o);
  } }; forest(-100, length + 180); on(1, () => forest(FORK + 30, JOIN - 30));
  // slippery spots, roofs over the road and guard rails, all on the asphalt
  const patches = [], sheds = [], rails = [];
  for (let s = 320; s < length - 80; s += 95 + r() * 120) if (calm(s, 40) && !isDirt(s) && !isDirt(s + 25)) patches.push({ s, n: (r() - 0.5) * 5, long: 7 + r() * 8, wide: 2.6 + r() * 1.8 });
  for (let i = 0; i < (biome.sheds || 0); i++) { const s = straight(400 + i * 950 + r() * 300, 90); if (calm(s, 55) && !isDirt(s) && !isDirt(s + 60)) sheds.push({ s, long: 44 }); }
  on(1, () => { const s = 1210; if (!bridgeAt(s + 22, 1, 60)) sheds.push({ s, long: 40, way: 1 }); });
  const fence = (list, i, n) => { const a = list[i], b = list[i + 1], c = 1, p = [a.x + Math.cos(a.h) * n, a.z + Math.sin(a.h) * n], q = [b.x + Math.cos(b.h) * n, b.z + Math.sin(b.h) * n]; rails.push({ x: (p[0] + q[0]) / 2, y: (a.y + b.y) / 2, z: (p[1] + q[1]) / 2, long: Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.12, yaw: Math.atan2(-(q[0] - p[0]), -(q[1] - p[1])), tilt: Math.atan2(b.y - a.y, STEP), side: Math.sign(n) * c, s: a.s, r: a.r }); };
  for (let i = 90; i < pts.length - 50; i++) if (Math.abs(pts[i].curve) >= 0.0135 && !isDirt(pts[i].s)) fence(pts, i, -Math.sign(pts[i].curve) * (ROAD + 0.75));
  for (let i = 12; i < road2.length - 14; i++) if (Math.abs(road2[i].curve) >= 0.011 && !bridgeAt(road2[i].s, 1, 4)) fence(road2, i, -Math.sign(road2[i].curve) * (ROAD + 0.75));
  for (const o of bridges) { const list = o.way ? road2 : pts; list.forEach((p, i) => { if (list[i + 1] && p.s > o.a - 6 && p.s < o.b + 2) for (const k of [-1, 1]) fence(list, i, k * (o.half + 0.12)); }); }
  for (const o of rails) for (const k of [-0.33, 0, 0.33]) addSolid({ x: o.x - Math.sin(o.yaw) * o.long * k, z: o.z - Math.cos(o.yaw) * o.long * k, y: o.y - 0.6, r: 0.5, top: o.y + 0.75 });
  for (const o of sheds) for (let k = 0; k <= 5; k++) for (const side of [-1, 1]) { const p = beside(o.s + (k / 5) * o.long, side * (ROAD + 1.6), o.way || 0); addSolid({ x: p.x, z: p.z, y: p.y - 1, r: 0.45, pillar: true }); }
  const around = (px, pz) => { const i = Math.floor(px / 12), j = Math.floor(pz / 12), list = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = solid.get(`${i + a},${j + b}`); if (l) list.push(...l); } return list; };
  around.all = () => [...solid.values()].flat();
  const world = { two, dirt, road2, river, stream, bridges, bridgeAt, slide, hide, mud, crossings, forkDir, deal, trails, trailY, rough, stops, yardOf, onYard, decor, peaks, balloons, seed, id, biome, length, pts, at, beside, nearest, ground, land, base, cells, strip, bends, patches, sheds, rails, troubles, houses, trees, loose, around };
  Object.defineProperty(world, 'route', { get: () => route, set: (v) => { route = v ? 1 : 0; } }); // the way that at() and beside() follow between FORK and JOIN
  return world;
}
