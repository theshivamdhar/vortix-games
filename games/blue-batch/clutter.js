// Life inside the RV: cans that roll around in every bend, things on hooks that swing, and the numbers 1 to 5 of the kitchen.
// Only for the eyes. Every computer does this for itself, nothing of it is sent to friends.
import * as THREE from 'three';
import { add, box, tube, ball, ring, group, mat, drawn, bake, STEEL, GLOW } from './parts.js';
import { SOLIDS } from './layout.js';
import { back } from './sim.js';

const LOW = SOLIDS.filter((o) => o.y0 < 0.2 && o.y1 > 0.05 && o.tag !== 'floor'), rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const label = (a, b, t) => drawn(128, 64, (c) => { c.fillStyle = a; c.fillRect(0, 0, 128, 64); c.fillStyle = b; c.fillRect(0, 22, 128, 20); c.fillStyle = '#fff'; c.font = '900 17px system-ui'; c.textAlign = 'center'; c.fillText(t, 32, 38); c.fillText(t, 96, 38); });

export function makeClutter(van) {
  const g = group(van), things = [], hooks = [], tin = mat(0xcfd5da, STEEL);
  const roll = (o, r, x, z, can) => { g.add(o); things.push({ o, r, can, p: [x, r, z], v: [0, 0, 0], h: rand(0, 6), spin: 0, hit: 0 }); };
  const cans = [['#c8342b', '#f2b93b', 'FIZZ'], ['#137f97', '#f6eedb', 'BEANS'], ['#3c8a4a', '#f0762a', 'PEAS']].map(([a, b, t]) => new THREE.MeshStandardMaterial({ map: label(a, b, t), roughness: 0.4, metalness: 0.3 }));
  for (let i = 0; i < 8; i++) { const o = group(null), q = group(o), m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 14, 1, true), cans[i % 3]); q.add(m); for (const s of [-1, 1]) { tube(0.045, 0.012, tin, 0, s * 0.072, 0, q, 0.041); } q.rotation.z = Math.PI / 2; o.userData.q = q; roll(o, 0.045, rand(-0.6, 0.6), rand(-3, 4.3), true); }
  { const o = group(null), q = group(o); ball(0.12, mat(0xf0762a, { roughness: 0.7 }), 0, 0, 0, q); for (const a of [0, Math.PI / 2]) ring(0.12, 0.006, mat(0x1b1c20), 0, 0, 0, q).rotation.y = a; o.userData.q = q; roll(o, 0.12, 0.3, 3, false); }
  { const o = group(null), q = group(o); ball(0.042, mat(0xffa01a, { roughness: 0.6 }), 0, 0, 0, q); o.userData.q = q; roll(o, 0.042, -0.3, 1.5, false); }
  // on hooks: [x, y, z, how long, what]
  const hang = (x, y, z, long, make) => { const o = group(g, x, y, z); make(o, long); hooks.push({ o, long, a: [0, 0], w: [0, 0] }); }, cord = mat(0x2a2622);
  const mug = (c) => (o, l) => { tube(0.004, l, tin, 0, -l / 2, 0, o); tube(0.045, 0.085, mat(c, { roughness: 0.4 }), 0, -l - 0.045, 0, o, 0.04); const r = ring(0.026, 0.007, mat(c), 0.055, -l - 0.045, 0, o); r.rotation.y = 0; };
  [0xf2b93b, 0xd8322a, 0xfbf8f0, 0x137f97].forEach((c, i) => hang(-1.56, 2.07, -0.15 + i * 0.3, 0.05, mug(c)));
  const pan = (r) => (o, l) => { box(0.02, l, 0.012, cord, 0, -l / 2, 0, o, 0.004); const p = tube(r, 0.04, tin, 0, -l - r * 0.9, 0, o, r * 0.86); p.rotation.x = Math.PI / 2; };
  hang(1.5, 2.08, 0.45, 0.16, pan(0.11)); hang(1.5, 2.08, 0.75, 0.13, pan(0.085));
  hang(0, 2.47, 3.55, 0.2, (o, l) => { tube(0.006, l, cord, 0, -l / 2, 0, o); tube(0.06, 0.05, 0x3a9a5a, 0, -l - 0.02, 0, o, 0.1); ball(0.05, mat(0xfff0c0, GLOW(0xffd890, 2.4)), 0, -l - 0.07, 0, o); });
  hang(0.02, 2.2, -5.2, 0.17, (o, l) => { for (const s of [-1, 1]) { tube(0.003, l, cord, s * 0.035, -l / 2, 0, o); const d = box(0.075, 0.075, 0.075, 0xfbf8f0, s * 0.045, -l - 0.03, s * 0.01, o, 0.014); d.rotation.set(0.3 * s, 0.5, 0.2); for (const [x, y] of [[-0.02, 0.02], [0.02, -0.02], [0, 0]]) { const p = ball(0.007, mat(0x17171a), x, y, 0.037, d); p.castShadow = false; } } });
  for (const t of things) bake(t.o.userData.q); for (const h of hooks) bake(h.o); // few pieces to draw
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  let was = 0;
  // the numbers of the kitchen line. The next place for you is big and blue
  const face = (n, on) => new THREE.SpriteMaterial({ transparent: true, map: drawn(128, 128, (c) => { c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fillStyle = on ? '#35c8ff' : '#14181ecc'; c.fill(); c.lineWidth = 7; c.strokeStyle = on ? '#fff' : '#ffffff90'; c.stroke(); c.fillStyle = on ? '#06141d' : '#ffffffb0'; c.font = '900 78px "Arial Black", system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 64, 69); }), depthWrite: false, toneMapped: false });
  const marks = [[-1.42, 1.84, -1.9], [1.3, 1.86, -1.5], [1.34, 1.8, 0.1], [-1.42, 1.84, 0.5], [1.24, 2.08, 2.1]].map(([x, y, z], i) => { const s = new THREE.Sprite(face(i + 1, false)); s.userData = { off: s.material, on: face(i + 1, true), y }; s.position.set(x, y, z); g.add(s); return s; });
  return { update(S, dt, time, hear, show) {
    const rv = S.rv, G = back(rv.q, [0, -12, 0]), ax = G[0] - rv.a[0] * 1.15, az = G[2] - rv.a[2] * 1.15, jolt = rv.a[1] - was; was = rv.a[1];
    for (const t of things) {
      const [x, , z] = t.p, v = t.v, low = t.p[1] <= t.r + 0.002, fast = Math.hypot(v[0], v[2]);
      if (low) { const push = Math.hypot(ax, az), k = push > 0.55 || fast > 0.05 ? 1 : 0; v[0] += ax * 0.62 * k * dt; v[2] += az * 0.62 * k * dt; const slow = Math.max(0, 1 - dt * (0.55 + 0.35 / (fast + 0.15))); v[0] *= slow; v[2] *= slow; if (Math.abs(jolt) > 1.1 && Math.random() < 0.5) { v[1] = Math.min(2.2, Math.abs(jolt) * rand(0.35, 0.8)); v[0] += rand(-0.4, 0.4); v[2] += rand(-0.4, 0.4); } }
      else v[1] -= 11 * dt;
      for (const p of S.players) if (p.f) { const dx = x - p.p[0], dz = z - p.p[2], d = Math.hypot(dx, dz); if (d < 0.27 && p.p[1] < 0.5 && d > 0.001) { const q = 0.5 + (p.move || 0) * 0.55; v[0] += (dx / d) * q; v[2] += (dz / d) * q; if (p.move > 1 && time > t.hit) { t.hit = time + 0.3; hear('can', 0.5); } } }
      const top = 5; v[0] = clamp(v[0], -top, top); v[2] = clamp(v[2], -top, top);
      for (const i of [0, 2]) { // one direction after the other, so that it can bounce off what is in the way
        const old = t.p[i]; t.p[i] += v[i] * dt; const r = t.r + (t.can ? 0.03 : 0), lim = i ? [-4.95, 4.9] : [-1.85, 1.85];
        const bang = t.p[i] < lim[0] + r || t.p[i] > lim[1] - r || LOW.some((o) => t.p[0] > o.x0 - r && t.p[0] < o.x1 + r && t.p[2] > o.z0 - r && t.p[2] < o.z1 + r && t.p[1] < o.y1);
        if (bang) { if (Math.abs(v[i]) > 0.9 && time > t.hit) { t.hit = time + 0.25; hear('can', Math.min(1, Math.abs(v[i]) * 0.25)); } t.p[i] = clamp(old, lim[0] + r, lim[1] - r); v[i] *= -0.38; }
      }
      t.p[1] += v[1] * dt; if (t.p[1] < t.r) { t.p[1] = t.r; if (v[1] < -0.9) { v[1] *= -0.3; if (time > t.hit) { t.hit = time + 0.25; hear('can', 0.4); } } else v[1] = 0; }
      const now = Math.hypot(v[0], v[2]); if (now > 0.08) { const a = Math.atan2(-v[0], -v[2]); let d = Math.atan2(Math.sin(a - t.h), Math.cos(a - t.h)), way = 1; if (t.can && Math.abs(d) > Math.PI / 2) { d -= Math.sign(d) * Math.PI; way = -1; } t.h += d * Math.min(1, dt * 7 * now); t.spin -= (way * now * dt) / t.r; }
      t.o.position.fromArray(t.p); t.o.rotation.set(0, t.h, 0); t.o.userData.q.rotation.set(t.spin, 0, t.can ? Math.PI / 2 : 0, 'XYZ');
    }
    for (const h of hooks) { const L = h.long + 0.12, n = Math.max(1, Math.ceil(dt / 0.012)), e = dt / n; for (let i = 0; i < n; i++) for (const [j, a] of [[0, ax], [1, az]]) { h.w[j] += ((a - 12 * h.a[j]) / L - h.w[j] * 1.1) * e; h.a[j] = clamp(h.a[j] + h.w[j] * e, -0.75, 0.75); } h.o.rotation.set(-h.a[1], 0, h.a[0]); }
    marks.forEach((m, i) => { const on = S.cookStep === i + 1; m.visible = show; m.material = on ? m.userData.on : m.userData.off; m.scale.setScalar(on ? 0.3 + Math.sin(time * 5) * 0.025 : 0.17); m.position.y = m.userData.y + (on ? 0.04 : 0); });
  } };
}
