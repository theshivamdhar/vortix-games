// The RV, inside and outside. Sizes come from layout.js, so what you see is what you bump into.
import * as THREE from 'three';
import { add, box, tube, ball, ring, group, mat, sign, drawn, bake, wheel, PAINT, STEEL, GLOW } from './parts.js';
import { WHEELS, SEAT, SPOT, WINCH, HOME } from './layout.js';

export function makeVan() {
  const g = group(), fix = group(g), S = (c) => mat(c, STEEL), T = {}, tex = (k, more = {}) => (T[k + JSON.stringify(more)] ||= new THREE.MeshStandardMaterial({ map: PAINT[k](), roughness: 0.65, ...more }));
  const skin = tex('body', { roughness: 0.4, metalness: 0.1 }), wall = tex('wall', { roughness: 0.9 }), wood = tex('wood', { roughness: 0.55 }), dark = mat(0x23262d), teal = mat(0x1d9fc4, { roughness: 0.35 }), orange = mat(0xff7a2f, { roughness: 0.35 }), chrome = S(0xd4d9df), glass = new THREE.MeshStandardMaterial({ color: 0xbfe6f5, transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.3, depthWrite: false });
  const cube = (w, h, d, m, x, y, z, p = fix) => box(w, h, d, m, x, y, z, p, 0);
  const pane = (w, h, d, x, y, z, p = fix) => { const o = cube(w, h, d, glass, x, y, z, p); o.castShadow = false; o.receiveShadow = false; return o; };

  // ----- shell -----
  cube(4.1, 0.2, 10.92, dark, 0, -0.2, -0.34); { const f = cube(3.8, 0.02, 10.8, tex('floor'), 0, -0.005, -0.35); f.castShadow = false; }
  cube(4.1, 0.42, 10.92, skin, 0, -0.32, -0.34); cube(3.5, 0.25, 10.4, dark, 0, -0.6, -0.4);
  cube(4.1, 0.12, 10.1, skin, 0, 2.56, 0.06); { const c = cube(3.8, 0.02, 10, mat(0xe8dcc4, { roughness: 0.95 }), 0, 2.49, 0.05); c.castShadow = false; }
  cube(4.1, 0.12, 1.1, skin, 0, 2.56, -5.4);
  // side walls with holes for windows: [from z, to z, from y, to y]
  const side = (x, holes, doorAt) => {
    const zs = [-5.8, 5.12], cuts = [...new Set([...zs, ...holes.flatMap((h) => [h[0], h[1]]), ...(doorAt || [])])].sort((a, b) => a - b), inner = -Math.sign(x);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, d = b - a, hole = holes.find((h) => m > h[0] && m < h[1]), door = doorAt && m > doorAt[0] && m < doorAt[1];
      const piece = (y0, y1) => { cube(0.13, y1 - y0, d, skin, x + Math.sign(x) * 0.012, (y0 + y1) / 2, m); const l = cube(0.02, y1 - y0, d, wall, x + inner * 0.068, (y0 + y1) / 2, m); l.castShadow = false; };
      if (door) piece(2.1, 2.5); else if (hole) { piece(0, hole[2]); piece(hole[3], 2.5); pane(0.03, hole[3] - hole[2], d, x, (hole[2] + hole[3]) / 2, m); for (const y of [hole[2], hole[3]]) cube(0.2, 0.06, d + 0.1, chrome, x, y, m); for (const z of [a, b]) cube(0.2, hole[3] - hole[2], 0.05, chrome, x, (hole[2] + hole[3]) / 2, z); } else piece(0, 2.5);
    }
    const out = x + Math.sign(x) * 0.085, runs = doorAt ? [[-5.8, doorAt[0]], [doorAt[1], 5.12]] : [[-5.8, 5.12]];
    for (const [a, b] of runs) { cube(0.02, 0.2, b - a, teal, out, 0.72, (a + b) / 2); cube(0.02, 0.09, b - a, orange, out, 0.52, (a + b) / 2); cube(0.02, 0.05, b - a, teal, out, 0.42, (a + b) / 2); }
  };
  side(-1.975, [[-5.45, -4.05, 1.05, 2], [-2.95, -0.85, 1.35, 2.05], [-0.25, 1.2, 1.35, 2.05], [3.55, 4.6, 1.3, 2]]);
  side(1.975, [[-5.45, -4.05, 1.05, 2], [-0.4, 0.65, 1.35, 2.05], [3.45, 4.65, 1.1, 2]], [-3.55, -2.45]);
  for (const s of [-1, 1]) { cube(1.25, 2.5, 0.12, skin, s * 1.275, 1.25, 5.06); cube(1.22, 2.5, 0.02, wall, s * 1.27, 1.25, 4.985); for (const [y, c] of [[-0.05, 0xff2a1a], [0.12, 0xffa01a]]) box(0.3, 0.13, 0.06, mat(c, GLOW(c, 0.7)), s * 1.7, y - 0.15, 5.14, fix, 0.02); }
  cube(1.3, 0.4, 0.12, skin, 0, 2.3, 5.06); add(new THREE.PlaneGeometry(1.1, 0.26), sign('HOME SWEET HOME', 4.2, 1, '#7a3b1c', '#ffe2a8', 48), 0, 2.32, 5.13, fix);
  // front: windshield, dash, nose
  { const f = group(fix, 0, 1.74, -5.72); f.rotation.x = 0.1; pane(3.74, 1.42, 0.03, 0, 0, 0, f); for (const x of [-1.9, 1.9]) cube(0.14, 1.55, 0.14, skin, x, 0, 0, f); cube(3.9, 0.12, 0.14, skin, 0, 0.74, 0, f); cube(0.05, 1.42, 0.05, dark, 0, 0, 0, f); for (const x of [-0.9, 0.8]) { const w = cube(0.03, 0.75, 0.02, dark, x, -0.38, -0.03, f); w.rotation.z = 1.15; } }
  box(3.8, 0.34, 0.75, mat(0x3a2d26, { roughness: 0.85 }), 0, 0.86, -5.42, fix, 0.1); cube(3.8, 0.75, 0.5, mat(0x2b2320), 0, 0.37, -5.5); box(0.95, 0.24, 0.2, mat(0x3a2d26, { roughness: 0.85 }), -1, 1.03, -5.2, fix, 0.07);
  box(3.9, 1.05, 1.4, skin, 0, 0.36, -6.5, fix, 0.2); box(3.92, 0.2, 1.2, teal, 0, 0.52, -6.5, fix, 0.06); box(3.7, 0.1, 1.2, skin, 0, 0.92, -6.5, fix, 0.05); box(4.05, 0.26, 0.22, chrome, 0, -0.28, -7.2, fix, 0.08);
  box(1.9, 0.42, 0.08, dark, 0, 0.32, -7.19, fix, 0.03); for (let i = 0; i < 6; i++) cube(1.8, 0.022, 0.05, chrome, 0, 0.16 + i * 0.065, -7.23);
  for (const s of [-1, 1]) { tube(0.2, 0.1, chrome, s * 1.45, 0.34, -7.2, fix, 0.2, Math.PI / 2); tube(0.165, 0.12, mat(0xfff6d8, GLOW(0xfff0c0, 2)), s * 1.45, 0.34, -7.21, fix, 0.165, Math.PI / 2); box(0.22, 0.1, 0.06, mat(0xff9a1a, GLOW(0xff8a0a, 0.5)), s * 1.45, 0.07, -7.19, fix, 0.02); const m = group(fix, s * 2.32, 1.35, -5.6); box(0.1, 0.42, 0.26, dark, 0, 0, 0, m, 0.04); cube(0.02, 0.34, 0.2, mat(0x9fc3d8, { metalness: 1, roughness: 0.05 }), 0, 0, 0.125, m).rotation.y = Math.PI / 2; box(0.34, 0.04, 0.04, chrome, -s * 0.18, -0.1, 0, m, 0.01); }
  for (const [x, z] of WHEELS) { const a = add(new THREE.TorusGeometry(0.68, 0.075, 8, 18, Math.PI), dark, Math.sign(x) * 2.05, -0.72, z, fix, 0, Math.PI / 2); a.castShadow = false; cube(0.12, 0.72, 1.36, mat(0x0b0b0d), Math.sign(x) * 2.0, -0.38, z); }
  // steps, ladder, roof
  const tread = tex('tread', { metalness: 0.6, roughness: 0.4 }); for (const [w, d, x, y, z] of [[3.8, 0.5, 0, -0.45, 5.37], [1.3, 0.36, 0, -0.85, 5.77], [0.35, 1.1, 2.22, -0.45, -3], [0.36, 1.1, 2.57, -0.85, -3]]) cube(w, 0.05, d, tread, x, y + 0.02, z);
  for (const x of [1.05, 1.5]) tube(0.025, 3.5, chrome, x, 0.85, 5.3, fix); for (let i = 0; i < 9; i++) tube(0.02, 0.45, chrome, 1.275, -0.7 + i * 0.38, 5.3, fix, 0.02, 0, Math.PI / 2);
  for (const s of [-1, 1]) { cube(0.05, 0.05, 9.4, chrome, s * 1.95, 2.86, 0.1); for (let z = -4.4; z < 5; z += 1.5) cube(0.04, 0.24, 0.04, chrome, s * 1.95, 2.74, z); }
  box(0.9, 0.22, 1.2, mat(0xd7dbe0, { roughness: 0.5 }), -0.8, 2.73, -2.8, fix, 0.06); for (let i = 0; i < 5; i++) cube(0.7, 0.02, 0.05, dark, -0.8, 2.85, -3.2 + i * 0.2);
  tube(0.24, 0.3, S(0x8f969e), 0.5, 2.76, 0.6, fix); box(1.1, 0.04, 1.5, mat(0x14233f, { roughness: 0.15, metalness: 0.4 }), -0.8, 2.72, 2, fix, 0.01); { const d = group(fix, 1.2, 2.95, 3.4); tube(0.03, 0.5, chrome, 0, -0.1, 0, d); add(new THREE.SphereGeometry(0.42, 20, 8, 0, 6.3, 0, 0.9), mat(0xe8ebee, { side: THREE.DoubleSide }), 0, 0.3, 0, d, 2.2, 0.5); }
  box(1.6, 0.42, 0.5, mat(0x9a5b2c), 0.5, 2.86, -4, fix, 0.06); for (const x of [0, 1]) cube(0.06, 0.44, 0.52, dark, x, 2.86, -4);
  // winch, fuel cap
  tube(0.14, 0.5, S(0x6d747c), WINCH[0], WINCH[1], WINCH[2] - 0.05, fix, 0.14, 0, Math.PI / 2); tube(0.17, 0.3, mat(0xf2b705, STEEL), WINCH[0], WINCH[1], WINCH[2] - 0.05, fix, 0.17, 0, Math.PI / 2); box(0.75, 0.08, 0.3, dark, 0, WINCH[1] - 0.17, WINCH[2], fix, 0.02);
  box(0.03, 0.26, 0.26, mat(0xd8322a), -2.065, 0.3, 1.2, fix, 0.01); tube(0.075, 0.06, chrome, -2.09, 0.3, 1.2, fix, 0.075, 0, Math.PI / 2);

  // ----- inside -----
  const seat = mat(0x9b3b2f, { roughness: 0.8 }), counter = (w, h, d, x, z, top) => { cube(w - 0.04, h - 0.06, d - 0.04, wood, x, (h - 0.06) / 2, z); box(w + 0.03, 0.06, d + 0.03, top, x, h - 0.03, z, fix, 0.015); const f = x > 0 ? -1 : 1, n = Math.max(1, Math.round(d / 0.65)); for (let i = 0; i < n; i++) { const c = z - d / 2 + (i + 0.5) * (d / n); box(0.02, h - 0.26, d / n - 0.07, mat(0xc98a4d, { roughness: 0.6 }), x + f * (w / 2 - 0.015), h / 2 - 0.02, c, fix, 0.008); box(0.03, 0.03, 0.14, chrome, x + f * (w / 2 + 0.01), h - 0.26, c, fix, 0.012); } };
  for (const x of [-1, 1]) { box(0.8, 0.2, 0.75, seat, x, 0.42, -4.15, fix, 0.08); box(0.8, 0.95, 0.17, seat, x, 0.9, -3.87, fix, 0.08); box(0.44, 0.24, 0.13, seat, x, 1.46, -3.86, fix, 0.06); tube(0.12, 0.34, dark, x, 0.17, -4.15, fix, 0.12); for (let i = -1; i < 2; i++) cube(0.012, 0.6, 0.01, mat(0x6f251c), x + i * 0.2, 0.95, -3.96); }
  box(0.36, 0.62, 0.8, mat(0x3a2d26), 0, 0.3, -4.9, fix, 0.06); tube(0.02, 0.4, chrome, -0.05, 0.75, -4.75, fix, 0.02, 0.25); ball(0.05, 0x111111, -0.05, 0.95, -4.7, fix);
  // ingredient bins
  counter(0.65, 0.85, 2.3, -1.575, -1.9, mat(0xefe6d2, { roughness: 0.3 }));
  for (const [k, c, z, t] of [['sugar', 0xffffff, -2.65, 'SUGAR'], ['syrup', 0xe07a1a, -1.9, 'SYRUP'], ['dye', 0x149bff, -1.15, 'BLUE DYE']]) {
    const b = group(fix, -1.6, 0.85, z); for (const [w, d, x, y] of [[0.52, 0.03, 0, -0.32], [0.52, 0.03, 0, 0.32], [0.03, 0.64, -0.25, 0], [0.03, 0.64, 0.25, 0]]) cube(w, 0.24, d, wood, x, 0.12, y, b);
    if (k === 'sugar') for (let i = 0; i < 4; i++) box(0.2, 0.3, 0.13, 0xfaf6ee, (i % 2 ? 0.11 : -0.11), 0.2, (i > 1 ? 0.15 : -0.13), b, 0.05); if (k === 'syrup') for (let i = 0; i < 6; i++) { const x = (i % 2) * 0.22 - 0.11, y = Math.floor(i / 2) * 0.2 - 0.2; tube(0.08, 0.32, mat(c, { roughness: 0.12 }), x, 0.17, y, b); tube(0.035, 0.1, 0xffffff, x, 0.37, y, b); } if (k === 'dye') for (let i = 0; i < 6; i++) ball(0.1, mat(c, { roughness: 0.08, ...GLOW(0x0058c0, 0.7) }), (i % 2) * 0.22 - 0.11, 0.2, Math.floor(i / 2) * 0.2 - 0.2, b);
    const l = add(new THREE.PlaneGeometry(0.56, 0.17), sign(t, 3.3, 1, '#17171a', '#ffd23f', 88), -1.232, 0.72, z, fix, 0, Math.PI / 2); l.castShadow = false;
  }
  cube(0.4, 0.04, 2.2, wood, -1.7, 2.2, -1.9); for (let i = 0; i < 7; i++) tube(0.07, 0.16 + (i % 3) * 0.03, mat([0xd94f3d, 0x4c9a52, 0xe8b23a, 0x4f7bd0][i % 4], { roughness: 0.4 }), -1.7, 2.3, -2.8 + i * 0.3, fix);
  // smashing table
  counter(0.75, 0.88, 1.7, -1.525, 0.5, S(0xc4cad1)); add(new THREE.PlaneGeometry(0.9, 0.2), sign('SMASH TABLE', 4.5, 1, '#d8322a', '#fff', 62), -1.905, 1.18, 0.5, fix, 0, Math.PI / 2); box(0.46, 0.03, 0.7, mat(0x3c6e48), -1.5, 0.9, 0.5, fix, 0.01);
  // tool board
  cube(0.03, 1.2, 1.75, mat(0x8a6a44), -1.89, 1.35, 2.4); for (let i = 0; i < 10; i++) for (let j = 0; j < 7; j++) cube(0.005, 0.02, 0.02, dark, -1.873, 0.85 + j * 0.165, 1.62 + i * 0.17); add(new THREE.PlaneGeometry(1.1, 0.17), sign('TOOLS (BRING THEM BACK!)', 6.5, 1, '#f2b705', '#17171a', 34), -1.87, 2.06, 2.4, fix, 0, Math.PI / 2);
  for (const k of ['wrench', 'ext', 'saw']) { const h = HOME[k]; tube(0.012, 0.12, chrome, h[0] - 0.02, h[1] + 0.12, h[2], fix, 0.012, 0, Math.PI / 2); }
  cube(1.1, 0.1, 1.2, wood, -1.34, 0.05, 4); add(new THREE.PlaneGeometry(0.8, 0.16), sign('SPARE TYRE', 5, 1, '#17171a', '#fff', 60), -1.9, 1.12, 4, fix, 0, Math.PI / 2);
  // stove
  counter(0.7, 0.9, 1.35, 1.55, -1.425, S(0x8f969e)); cube(0.02, 0.9, 1.4, tex('tile', { roughness: 0.2 }), 1.888, 1.36, -1.42); box(0.52, 0.03, 0.52, mat(0x17171a), 1.55, 0.92, -1.6, fix, 0.01); ring(0.19, 0.018, mat(0x333333), 1.55, 0.945, -1.6, fix, Math.PI / 2);
  { const h = group(fix, 1.62, 2.12, -1.5); tube(0.62, 0.35, S(0xb9c0c8), 0, 0, 0, h, 0.2, 0, 0, 4).rotation.y = Math.PI / 4; cube(0.3, 0.3, 0.3, S(0xb9c0c8), 0, 0.25, 0, h); }
  // freezer
  box(0.7, 1, 1.2, mat(0xeef3f6, { roughness: 0.25 }), 1.55, 0.5, 0.1, fix, 0.06); for (const z of [-0.2, 0.4]) box(0.56, 0.05, 0.5, mat(0x9fdcf5, { roughness: 0.1, ...GLOW(0x2a9ad0, 0.35) }), 1.53, 0.985, z, fix, 0.02); add(new THREE.PlaneGeometry(0.8, 0.24), sign('FREEZER', 3.4, 1, '#1c78b8', '#fff', 90), 1.195, 0.62, 0.1, fix, 0, -Math.PI / 2);
  // rack
  for (const y of [0.32, 0.8, 1.28, 1.86]) cube(0.58, 0.04, 1.86, wood, 1.61, y, 2.1); for (const z of [1.18, 3.02]) for (const x of [1.34, 1.88]) cube(0.05, 1.9, 0.05, S(0x6d747c), x, 0.95, z); add(new THREE.PlaneGeometry(1.2, 0.2), sign('PACK BOXES HERE', 6, 1, '#1b7a3c', '#fff', 52), 1.32, 2.03, 2.1, fix, 0, -Math.PI / 2);
  // odds and ends that make it a home
  add(new THREE.PlaneGeometry(0.5, 0.65), new THREE.MeshStandardMaterial({ map: drawn(256, 332, (c) => { c.fillStyle = '#1d6fa5'; c.fillRect(0, 0, 256, 332); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(128, 120, 62, 0, 7); c.fill(); c.fillStyle = '#d9733a'; c.beginPath(); c.moveTo(0, 230); c.lineTo(80, 130); c.lineTo(140, 210); c.lineTo(200, 150); c.lineTo(256, 230); c.lineTo(256, 332); c.lineTo(0, 332); c.fill(); c.fillStyle = '#fff'; c.font = '900 34px system-ui'; c.textAlign = 'center'; c.fillText('SEE THE', 128, 268); c.fillText('DESERT', 128, 306); }) }), -1.9, 1.62, 1.42, fix, 0, Math.PI / 2);
  { const r = cube(1.3, 0.012, 2.4, new THREE.MeshStandardMaterial({ roughness: 1, map: drawn(256, 512, (c) => { c.fillStyle = '#8e2f2a'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 9; i++) { c.strokeStyle = ['#e8b23a', '#1d6f7a', '#f1e3c4'][i % 3]; c.lineWidth = 10; c.strokeRect(16 + i * 12, 16 + i * 24, 224 - i * 24, 480 - i * 48); } }) }), 0, 0.012, 1.4); r.castShadow = false; }
  for (let i = 0; i < 12; i++) ball(0.028, mat([0xff5a5a, 0xffd23f, 0x4ade80, 0x35c8ff][i % 4], GLOW([0xff3a3a, 0xffc21f, 0x2ade60, 0x15a8ff][i % 4], 1.6)), -1.8, 2.36 - Math.abs(Math.sin(i * 0.9)) * 0.09, -3.2 + i * 0.62, fix);
  for (const z of [-1.6, 2.4]) { box(0.5, 0.05, 0.22, mat(0xfff3d6, GLOW(0xffe0a8, 2.2)), 0, 2.46, z, fix, 0.02); }
  box(0.07, 0.42, 0.3, mat(0x6f7a86, STEEL), 1.88, 1.45, 3.22, fix, 0.02); for (let i = 0; i < 4; i++) box(0.03, 0.05, 0.1, 0x17171a, 1.835, 1.58 - i * 0.085, 3.22, fix, 0.005); add(new THREE.PlaneGeometry(0.26, 0.09), sign('FUSES', 2.9, 1, '#f2b705', '#17171a', 110), 1.885, 1.74, 3.22, fix, 0, -Math.PI / 2);
  bake(fix);

  // ----- moving parts -----
  const lamps = [-1.6, 2.4].map((z) => { const l = new THREE.PointLight(0xffdcae, 5, 7, 1.6); l.position.set(0, 2.2, z); g.add(l); return l; });
  const door = (w, x, z, ry) => { const h = group(g, x, 0, z); h.rotation.y = ry; box(w - 0.03, 2.08, 0.08, skin, w / 2, 1.05, 0, h, 0.02); box(w * 0.6, 0.7, 0.09, glass, w / 2, 1.55, 0, h, 0.02).castShadow = false; box(w * 0.7, 0.14, 0.085, teal, w / 2, 0.72, 0, h, 0.01); box(0.05, 0.16, 0.16, chrome, w - 0.14, 1.02, 0, h, 0.02); return h; };
  const back = door(1.3, -0.65, 5.06, 0), sideD = door(1.1, 1.975, -3.55, -Math.PI / 2);
  const wheels = WHEELS.map(([x, z], i) => { const h = group(g, x, -0.75, z), s = group(h), w = bake(wheel()), f = bake(wheel(true)); s.add(w, f); return { h, s, w, f, x, z, i }; });
  const column = group(g, SEAT[0], 1.02, -4.93); column.rotation.x = -1.05; const steer = group(column); ring(0.21, 0.025, 0x141416, 0, 0, 0, steer); for (const a of [0.4, 2.7, 4.71]) { const s = box(0.2, 0.035, 0.02, chrome, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0, steer, 0.008); s.rotation.z = a; } tube(0.05, 0.04, 0x141416, 0, 0, 0.01, steer, 0.05, Math.PI / 2); tube(0.03, 0.5, 0x141416, 0, 0, -0.25, column, 0.03, Math.PI / 2);
  // the instruments are a small screen
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const cg = c.getContext('2d'), dial = new THREE.CanvasTexture(c); dial.colorSpace = THREE.SRGBColorSpace;
  const face = add(new THREE.PlaneGeometry(0.58, 0.18), new THREE.MeshBasicMaterial({ map: dial }), SEAT[0], 1.2, -5.13, g, -0.35); face.castShadow = false; let drawnAt = 0;
  const radio = group(g, SPOT.radio[0], SPOT.radio[1], SPOT.radio[2]); box(0.4, 0.17, 0.16, 0x1d1f25, 0, 0, 0, radio, 0.02); const glowR = box(0.17, 0.06, 0.01, mat(0x0a2a18), 0, 0.02, 0.083, radio, 0); for (const x of [-0.14, 0.14]) tube(0.03, 0.03, chrome, x, 0, 0.09, radio, 0.03, Math.PI / 2);
  // stove: pot, soup, knob, thermometer
  const pot = group(g, SPOT.pot[0], 0.95, SPOT.pot[2]); add(new THREE.CylinderGeometry(0.29, 0.26, 0.36, 28, 1, true), Object.assign(S(0xb4bbc4).clone(), { side: THREE.DoubleSide }), 0, 0.18, 0, pot); tube(0.26, 0.02, S(0xb4bbc4), 0, 0.01, 0, pot); ring(0.29, 0.015, chrome, 0, 0.36, 0, pot, Math.PI / 2); for (const s of [-1, 1]) box(0.05, 0.04, 0.14, dark, 0, 0.29, s * 0.33, pot, 0.015);
  const soupM = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.08, emissive: 0x000000 }), soup = add(new THREE.CylinderGeometry(0.275, 0.265, 0.02, 28), soupM, 0, 0.1, 0, pot), bubbles = Array.from({ length: 9 }, () => ball(0.035, soupM, 0, 0, 0, pot)), coil = ring(0.2, 0.02, mat(0x333333).clone(), SPOT.pot[0], 0.945, SPOT.pot[2], g, Math.PI / 2);
  const knob = group(g, 1.185, SPOT.knob[1], SPOT.knob[2]); tube(0.07, 0.04, 0x17171a, 0, 0, 0, knob, 0.06, 0, Math.PI / 2); box(0.02, 0.1, 0.02, 0xff5a2a, -0.022, 0.0, 0, knob, 0);
  const gauge = group(g, 1.872, 1.5, -1.6); gauge.rotation.y = -Math.PI / 2; add(new THREE.PlaneGeometry(0.92, 0.3), new THREE.MeshBasicMaterial({ map: drawn(512, 166, (q) => { q.fillStyle = '#101216'; q.fillRect(0, 0, 512, 166); const X = (t) => 20 + ((t - 20) / 170) * 472; for (const [a, b, col] of [[20, 95, '#3a78c8'], [95, 135, '#35d06a'], [135, 162, '#f2a01a'], [162, 190, '#e0301e']]) { q.fillStyle = col; q.fillRect(X(a), 66, X(b) - X(a) - 3, 48); } q.font = '900 30px system-ui'; q.textAlign = 'center'; q.fillStyle = '#fff'; q.fillText('COLD', X(57), 48); q.fillText('COOK', X(115), 48); q.fillText('FIRE', X(170), 48); }) }), 0, 0, 0, gauge).castShadow = false; const needle = box(0.022, 0.17, 0.02, mat(0xffffff, GLOW(0xffffff, 0.8)), 0, -0.02, 0.012, gauge, 0.004);
  const bar = (x, y, z, ry, w) => { const h = group(g, x, y, z); h.rotation.y = ry; add(new THREE.PlaneGeometry(w + 0.04, 0.1), new THREE.MeshBasicMaterial({ color: 0x101216 }), 0, 0, -0.004, h).castShadow = false; const f = add(new THREE.PlaneGeometry(w, 0.065).translate(w / 2, 0, 0), new THREE.MeshBasicMaterial({ color: 0x35c8ff }), -w / 2, 0, 0, h); f.castShadow = false; return { h, f }; };
  const cookBar = bar(1.87, 1.28, -1.6, -Math.PI / 2, 0.8), iceBars = [-0.2, 0.4].map((z) => bar(1.19, 0.86, z + 0.0, -Math.PI / 2, 0.42));
  const slabs = [-0.2, 0.4].map((z) => box(0.4, 0.04, 0.36, mat(0x25b4ff, GLOW(0x0a70d0, 0.6)), 1.53, 1.02, z, g, 0.01));
  const table = group(g, -1.5, 0.94, 0.5), slab = box(0.38, 0.05, 0.58, mat(0x25b4ff, { roughness: 0.06, transparent: true, opacity: 0.86, ...GLOW(0x0a70d0, 0.5) }), 0, 0, 0, table, 0.015), bits = Array.from({ length: 26 }, (_, i) => { const b = add(new THREE.OctahedronGeometry(0.035 + (i % 4) * 0.012), mat(0x2fc4ff, { roughness: 0.05, flatShading: true, ...GLOW(0x0a70d0, 0.7) }), Math.sin(i * 7.1) * 0.19, 0, Math.sin(i * 3.7) * 0.3, table, i, i * 2, i); return b; });
  const hammer = group(g, -1.32, 0.95, 1.12); tube(0.022, 0.36, 0x9a6a3a, 0, 0.0, 0.02, hammer, 0.022, Math.PI / 2); box(0.09, 0.1, 0.2, S(0x8d949c), 0, 0.02, -0.17, hammer, 0.02).rotation.y = Math.PI / 2;
  const boxes = Array.from({ length: 12 }, (_, i) => { const b = group(g, 1.6, 0.98 + Math.floor(i / 4) * 0.48 - (i > 7 ? 1.44 : 0), 1.42 + (i % 4) * 0.45); if (i > 7) b.position.y = 0.5; b.add(boxShape()); return b; });
  const nest = group(g, 0.5, 2.98, 0.6); for (let i = 0; i < 26; i++) { const t = tube(0.014, 0.6, mat([0x7a5a2c, 0x9a7a42, 0x5e4422][i % 3]), Math.sin(i * 5) * 0.14, (i % 5) * 0.045, Math.cos(i * 3) * 0.14, nest, 0.014, 1.57 + Math.sin(i) * 0.4, i, 5); t.rotation.y = i; } for (const x of [-0.07, 0.07]) ball(0.07, 0xf3f0e2, x, 0.16, 0, nest);
  const steamAt = [0, 0.95, -6.5], hood = group(g, 0, 0.98, -5.95); box(3.5, 0.06, 1.15, skin, 0, 0, -0.55, hood, 0.03); box(0.7, 0.03, 1.1, orange, 0, 0.03, -0.55, hood, 0.01);
  function boxShape() { const b = group(); box(0.4, 0.3, 0.4, mat(0xc79356, { roughness: 0.9 }), 0, 0, 0, b, 0.015); box(0.09, 0.305, 0.405, 0xe9d7a6, 0, 0, 0, b, 0.01); return bake(b); }

  const fuseLamp = box(0.03, 0.05, 0.05, mat(0x35d06a, GLOW(0x35d06a, 1.5)), 1.835, 1.27, 3.22, g, 0.01);
  // small things inside the RV need no shadow of their own
  for (const o of g.children) if (o !== fix && o !== back && o !== sideD && !wheels.some((w) => w.h === o)) o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  const near = (a, b, k) => a + (b - a) * k; let swing = 0, wasHits = 0;
  return { group: g, lamps, steamAt, update(S, dt, time) {
    const { rv, pot: P, trouble: t } = S, k = Math.min(1, dt * 8), flat = t?.kind === 'tire';
    back.rotation.y = near(back.rotation.y, S.doors.back ? -1.95 : 0, k); sideD.rotation.y = near(sideD.rotation.y, -Math.PI / 2 + (S.doors.side ? 1.9 : 0), k);
    for (const w of wheels) { const bad = flat && w.i === 2; w.h.position.y = -0.3 - rv.susp[w.i] + (bad ? -0.07 : 0); w.h.rotation.y = w.i < 2 ? -rv.steer * 0.5 : 0; w.s.rotation.x = -rv.spin - (t?.kind === 'mud' && t.spin && w.i > 1 ? time * 22 : 0); w.h.visible = !(bad && t.step === 1); w.w.visible = !(bad && t.step === 0); w.f.visible = !w.w.visible; }
    steer.rotation.z = near(steer.rotation.z, -rv.steer * 2, k); hood.rotation.x = near(hood.rotation.x, t?.kind === 'engine' ? 0.95 : 0, k);
    if (time - drawnAt > 0.09) { drawnAt = time; const kmh = Math.abs(rv.speed) * 3.6, G = (x, v, name, warn) => { cg.lineWidth = 9; cg.strokeStyle = '#2c3038'; cg.beginPath(); cg.arc(x, 88, 54, 2.4, 7.02); cg.stroke(); cg.strokeStyle = warn ? '#ff3a22' : '#35c8ff'; cg.beginPath(); cg.arc(x, 88, 54, 2.4, 2.4 + 4.62 * Math.min(1, v)); cg.stroke(); cg.fillStyle = warn ? '#ff3a22' : '#9fb0c0'; cg.font = '700 20px system-ui'; cg.fillText(name, x, 140); };
      cg.fillStyle = '#0c0e12'; cg.fillRect(0, 0, 512, 160); cg.textAlign = 'center'; const dry = t?.kind === 'fuel', hot = t?.kind === 'engine'; G(256, kmh / 90, 'km/h'); G(90, dry ? 0.02 : 1 - S.progress * 0.6, 'FUEL', dry && time % 0.6 < 0.3); G(422, hot ? 1 : 0.35 + Math.abs(rv.gas) * 0.15, 'HEAT', hot && time % 0.6 < 0.3); cg.fillStyle = '#fff'; cg.font = '900 44px system-ui'; cg.fillText(Math.round(kmh), 256, 102); cg.font = '26px system-ui'; cg.fillText('⛽', 90, 98); cg.fillText('🌡', 422, 98); dial.needsUpdate = true; }
    fuseLamp.material = S.fuse ? mat(0xff3a22, GLOW(0xff3a22, time % 0.5 < 0.25 ? 3 : 0.3)) : mat(0x35d06a, GLOW(0x35d06a, 1.5));
    glowR.material = S.radio ? mat(0x2aff8a, GLOW(0x2aff8a, 1.5)) : mat(0x0a2a18);
    const n = P.has.length; soup.visible = n > 0; soup.position.y = 0.05 + n * 0.075; soupM.color.set(P.done || P.cook > 0.6 ? 0x1fb4ff : n === 3 ? 0x4a86d8 : P.has.includes('dye') ? 0x2a7ae0 : P.has.includes('syrup') ? 0xc87a2a : 0xf0ece0); soupM.emissive.set(P.done ? 0x0a70d0 : 0x000000);
    const boil = n && P.temp > 80 ? Math.min(1, (P.temp - 80) / 50) : 0; bubbles.forEach((b, i) => { const c = (time * (1.2 + (i % 3) * 0.4) + i * 0.37) % 1; b.visible = boil > 0 && i < 2 + boil * 7; b.position.set(Math.sin(i * 2.4 + Math.floor(time * 1.4 + i)) * 0.17, soup.position.y + 0.005, Math.cos(i * 4.1 + Math.floor(time * 1.4 + i)) * 0.17); b.scale.setScalar(0.4 + c * 1.1); });
    coil.material.color.setRGB(0.15 + P.heat * 0.28, 0.12, 0.1); coil.material.emissive.setRGB(P.heat * 0.5, P.heat * 0.09, 0); knob.rotation.x = near(knob.rotation.x, P.heat * 1.3, k); needle.position.x = near(needle.position.x, -0.424 + ((Math.min(190, P.temp) - 20) / 170) * 0.848, k);
    cookBar.h.visible = n === 3 && !P.fire; cookBar.f.scale.x = Math.max(0.001, P.cook); cookBar.f.material.color.set(P.done ? 0x35d06a : 0x35c8ff);
    S.cool.forEach((c, i) => { slabs[i].visible = iceBars[i].h.visible = !!c; if (c) { iceBars[i].f.scale.x = Math.max(0.001, Math.min(1, c.t)); iceBars[i].f.material.color.set(c.t >= 1 ? 0x35d06a : 0x9fdcf5); } });
    const hits = S.table?.hits ?? 0; if (S.table && hits > wasHits) swing = 1; wasHits = hits; swing = Math.max(0, swing - dt * 5);
    table.visible = !!S.table; slab.visible = hits < 2; slab.scale.x = 1 - hits * 0.12; bits.forEach((b, i) => { b.visible = hits > 0 && i < hits * 6; b.position.y = Math.abs(Math.sin(swing * 3.1)) * 0.12 * ((i % 5) / 4); });
    if (S.table) { hammer.position.set(-1.25, 1.02 + Math.sin(swing * Math.PI) * 0.28, 0.72); hammer.rotation.set(0.5 + Math.sin(swing * Math.PI) * 0.7, 0.3, 0); } else { hammer.position.set(-1.32, 0.93, 1.12); hammer.rotation.set(0, 1.2, 0); }
    boxes.forEach((b, i) => (b.visible = i < S.rack.length)); nest.visible = !!S.vent; nest.scale.setScalar(S.vent ? 1 - Math.min(0.6, S.vent * 0.6) : 1); nest.rotation.y = S.vent > 0.01 ? Math.sin(time * 30) * 0.2 : 0;
  } };
}
