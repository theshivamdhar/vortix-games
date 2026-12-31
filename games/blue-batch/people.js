// People: rounded bodies in lab overalls, faces with eyes that look and blink, hands with fingers, and feet that stay where they are put.
import * as THREE from 'three';
import { box, tube, ball, ring, group, mat, add, bake, gasMask, STEEL, GLOW } from './parts.js';

export const SUITS = [0xffc928, 0xff5a8a, 0x3ddc84, 0xa66bff, 0xff7b2e, 0x39b8ff, 0xf2f2f2, 0xe23b3b, 0x23262d, 0x2f4d3a, 0xd9a520], SKINS = [0xf0c39a, 0xd99c68, 0xa86a3e, 0x70432a, 0xffdf6b, 0x8fd18a];
export const HATS = ['chef', 'cowboy', 'beanie', 'cap', 'helmet', 'bucket', 'none', 'hood', 'porkpie', 'phones', 'crown'], FACES = ['smile', 'cool', 'shock', 'angry', 'prof'];
export const cleanLook = (l = {}) => ({ suit: (l.suit | 0) % SUITS.length, skin: (l.skin | 0) % SKINS.length, hat: (l.hat | 0) % HATS.length, face: (l.face | 0) % FACES.length });

// a soft body: rings of [height, width, depth, forward], joined from bottom to top
const lofts = new Map();
export function loft(key, rings, seg = 18, pow = 2.5) {
  if (lofts.has(key)) return lofts.get(key); const pos = [], uv = [], idx = [], n = seg + 1, last = rings.length - 1;
  rings.forEach(([y, w, d, z = 0], r) => { for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push((Math.sign(c) * Math.abs(c) ** (2 / pow) * w) / 2, y, (Math.sign(s) * Math.abs(s) ** (2 / pow) * d) / 2 + z); uv.push(i / seg, r / last); } });
  for (let r = 0; r < last; r++) for (let i = 0; i < seg; i++) { const a = r * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  for (const r of [0, last]) { const [y, , , z = 0] = rings[r], m = pos.length / 3; pos.push(0, y, z); uv.push(0.5, 0.5); for (let i = 0; i < seg; i++) { const a = r * n + i; r ? idx.push(a, m, a + 1) : idx.push(a, a + 1, m); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let r = 0; r <= last; r++) { const a = r * n, b = a + seg, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  lofts.set(key, g); return g;
}
// a limb that hangs down from 0 to -len, round at both ends
const limbGeo = (a, b, len, mid = 1) => loft(`l${a},${b},${len},${mid}`, [[0.45 * a, a * 0.55, a * 0.55], [0.3 * a, a * 0.86, a * 0.86], [0, a, a], [-len * 0.35, (a * 0.65 + b * 0.35) * mid, (a * 0.65 + b * 0.35) * mid], [-len * 0.7, (a * 0.3 + b * 0.7) * mid, (a * 0.3 + b * 0.7) * mid], [-len, b, b], [-len - 0.3 * b, b * 0.86, b * 0.86], [-len - 0.45 * b, b * 0.55, b * 0.55]].reverse(), 14, 2.15);

// cloth: folds and a fine weave, as a height map
let weave = null; const cloth = (color) => { weave ||= (() => { const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S) * 6.2832, v = (y / S) * 6.2832; const f = Math.sin(v * 3 + Math.sin(u * 2 + v) * 1.6) * 0.5 + Math.sin(u * 3 - v * 4 + Math.sin(v * 2) * 2) * 0.32 + Math.sin(u * 5 + v * 7) * 0.12, k = 128 + f * 88 + ((x + y) % 4 < 2 ? 5 : -5), i = (y * S + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })(); if (!cloth.all.has(color)) cloth.all.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.78, bumpMap: weave, bumpScale: 1.6 })); return cloth.all.get(color); }; cloth.all = new Map();
export { cloth };
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();

function hat(kind, suit, g) {
  if (kind === 'chef') { tube(0.21, 0.16, 0xffffff, 0, 0.05, 0, g, 0.2); for (let i = 0; i < 7; i++) ball(0.12, 0xffffff, Math.cos(i * 0.9) * 0.12, 0.19, Math.sin(i * 0.9) * 0.12, g); ball(0.16, 0xffffff, 0, 0.23, 0, g); }
  if (kind === 'cowboy') { const l = mat(0x7a4a24, { roughness: 0.85 }); const b = add(loft('brim', [[-0.012, 0.6, 0.8], [0.004, 0.68, 0.88], [0.02, 0.6, 0.8]], 28, 2), l, 0, 0, 0, g); b.rotation.z = 0; add(loft('crown', [[0, 0.44, 0.46], [0.1, 0.41, 0.43], [0.19, 0.35, 0.4], [0.225, 0.22, 0.3]], 22, 2.2), l, 0, 0, 0, g); tube(0.226, 0.04, 0x2b1a0f, 0, 0.03, 0, g, 0.222); for (const s of [-1, 1]) { const q = add(loft('curl', [[-0.03, 0.02, 0.5], [0, 0.05, 0.62], [0.05, 0.03, 0.56], [0.06, 0.012, 0.5]], 16, 2), l, s * 0.315, 0.012, 0, g); q.rotation.z = s * -0.35; } }
  if (kind === 'beanie') { add(loft('beanie', [[-0.08, 0.42, 0.44], [0.02, 0.44, 0.46], [0.12, 0.38, 0.4], [0.2, 0.22, 0.24], [0.225, 0.06, 0.06]], 20, 2.2), suit, 0, 0, 0, g); tube(0.226, 0.08, mat(0xf3f3f3, { roughness: 0.9 }), 0, -0.05, 0, g, 0.224); ball(0.06, mat(0xf3f3f3, { roughness: 1 }), 0, 0.25, 0, g); }
  if (kind === 'cap') { const c = mat(0x23283a, { roughness: 0.85 }); add(loft('cap', [[-0.05, 0.42, 0.44], [0.05, 0.42, 0.44], [0.13, 0.34, 0.36], [0.17, 0.14, 0.14]], 20, 2.2), c, 0, 0, 0, g); add(loft('peak', [[-0.055, 0.34, 0.24], [-0.035, 0.36, 0.26]], 18, 2.6), c, 0, 0, -0.29, g); box(0.14, 0.08, 0.02, suit, 0, 0.04, -0.215, g, 0.008); }
  if (kind === 'helmet') { const y = mat(0xf2b705, { roughness: 0.35 }); add(loft('helm', [[-0.06, 0.47, 0.5], [0.05, 0.46, 0.49], [0.14, 0.36, 0.4], [0.19, 0.16, 0.2]], 22, 2.2), y, 0, 0, 0, g); add(loft('helmb', [[-0.07, 0.52, 0.62], [-0.05, 0.52, 0.62]], 22, 2.2), y, 0, 0, -0.03, g); box(0.05, 0.04, 0.44, y, 0, 0.165, 0, g, 0.015); }
  if (kind === 'bucket') { tube(0.24, 0.24, mat(0xaab2ba, STEEL), 0, 0.06, 0, g, 0.18); ring(0.24, 0.013, mat(0xaab2ba, STEEL), 0, -0.06, 0, g, Math.PI / 2); }
  if (kind === 'hood') { add(loft('hood', [[-0.5, 0.36, 0.36, 0.03], [-0.42, 0.47, 0.46, 0.035], [-0.25, 0.48, 0.46, 0.055], [-0.08, 0.47, 0.47, 0.04], [0.02, 0.38, 0.4, 0.03], [0.06, 0.18, 0.2, 0.03]], 22, 2.3), suit, 0, 0, 0.05, g); }
  if (kind === 'porkpie') { const k = mat(0x17181c, { roughness: 0.9 }); add(loft('ppb', [[-0.01, 0.54, 0.6], [0.0, 0.58, 0.64], [0.012, 0.54, 0.6]], 26, 2), k, 0, 0, 0, g); add(loft('ppc', [[0, 0.42, 0.45], [0.12, 0.4, 0.43], [0.13, 0.34, 0.37], [0.115, 0.3, 0.33]], 24, 2), k, 0, 0, 0, g); tube(0.217, 0.035, 0x4a4038, 0, 0.03, 0, g, 0.215); }
  if (kind === 'phones') { const k = mat(0x17181c, { roughness: 0.4 }); const r = add(new THREE.TorusGeometry(0.23, 0.016, 8, 24, Math.PI), k, 0, -0.16, 0, g); void r; for (const s of [-1, 1]) { tube(0.075, 0.06, k, s * 0.225, -0.19, 0, g, 0.075, 0, Math.PI / 2); tube(0.06, 0.03, suit, s * 0.262, -0.19, 0, g, 0.06, 0, Math.PI / 2); } }
  if (kind === 'crown') { const y = mat(0xf2c02e, { metalness: 0.9, roughness: 0.22 }); tube(0.22, 0.08, y, 0, 0, 0, g, 0.215); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; add(new THREE.ConeGeometry(0.045, 0.11, 6), y, Math.cos(a) * 0.205, 0.08, Math.sin(a) * 0.205, g); ball(0.018, mat(0x2fc4ff, GLOW(0x0a70d0, 0.8)), Math.cos(a) * 0.222, 0.0, Math.sin(a) * 0.222, g); } }
}
const SKULL = [[0, 0.17, 0.18, 0.02], [0.03, 0.25, 0.27, 0], [0.09, 0.33, 0.35, -0.005], [0.17, 0.375, 0.39, 0], [0.26, 0.385, 0.405, 0.008], [0.34, 0.35, 0.375, 0.015], [0.4, 0.25, 0.28, 0.02], [0.425, 0.11, 0.13, 0.02]];
const EYE = 0.225, L1 = 0.37, L2 = 0.34, HIP = 0.79; // the legs: thigh, shin, and how high the hips are
export function person(l, ghost) { // the face looks to -z
  const look = cleanLook(l), color = SUITS[look.suit], suit = cloth(color), trim = cloth(shade(color, 0.72)), dark = mat(0x23262d, { roughness: 0.6 }), S = SKINS[look.skin], skin = mat(S, { roughness: 0.52 }), glove = mat(0x3f97dc, { roughness: 0.42 }), tape = mat(0xaab2ba, { roughness: 0.38, metalness: 0.35 }), hair = mat([0x2a1a12, 0x5a3418, 0x17120f, 0x0f0c0b, 0xb5803a, 0x3a5a3a][look.skin], { roughness: 0.85 });
  const face = FACES[look.face], cap = HATS[look.hat], g = group(), hips = group(g, 0, HIP, 0), torso = group(hips);
  // body
  add(loft('pelvis', [[-0.11, 0.2, 0.2], [-0.07, 0.34, 0.27], [0.02, 0.41, 0.3], [0.12, 0.4, 0.285]], 20, 2.6), suit, 0, 0, 0, hips);
  add(loft('chest', [[0.0, 0.39, 0.28], [0.12, 0.4, 0.29], [0.28, 0.46, 0.32], [0.42, 0.5, 0.32], [0.5, 0.46, 0.29], [0.555, 0.3, 0.22], [0.58, 0.19, 0.18]], 22, 2.7), suit, 0, 0, 0, torso);
  add(loft('collar', [[0.54, 0.25, 0.235], [0.6, 0.235, 0.235], [0.62, 0.2, 0.2]], 18, 2.1), trim, 0, 0, 0, torso); tube(0.075, 0.12, skin, 0, 0.6, 0, torso, 0.08);
  box(0.022, 0.5, 0.02, mat(0xe9edf0, { roughness: 0.35, metalness: 0.5 }), 0, 0.29, -0.153, torso, 0.006); box(0.05, 0.5, 0.014, trim, 0, 0.29, -0.148, torso, 0.005);
  add(loft('belt', [[0.02, 0.41, 0.3], [0.03, 0.425, 0.315], [0.075, 0.425, 0.315], [0.085, 0.41, 0.3]], 20, 2.6), dark, 0, 0, 0, torso); box(0.08, 0.055, 0.02, mat(0xd8a531, STEEL), 0, 0.053, -0.16, torso, 0.01); box(0.09, 0.1, 0.06, dark, 0.19, 0.03, -0.07, torso, 0.02);
  box(0.13, 0.12, 0.02, trim, 0.125, 0.4, -0.153, torso, 0.012); box(0.06, 0.035, 0.012, mat(0x1fa8ff, GLOW(0x0a6ab0, 0.6)), 0.125, 0.42, -0.166, torso, 0.006); box(0.012, 0.09, 0.012, mat(0xe8b23a), 0.17, 0.44, -0.165, torso, 0.003);
  const pack = group(torso); { box(0.2, 0.24, 0.05, trim, 0, 0.36, 0.155, pack, 0.02); for (const s of [-1, 1]) box(0.045, 0.34, 0.02, dark, s * 0.13, 0.35, 0.155, pack, 0.008); }
  // head: skull, ears, nose, hair
  const head = group(torso, 0, 0.605, 0); add(loft('skull', SKULL, 24, 2.35), skin, 0, 0, 0, head);
  for (const s of [-1, 1]) if (cap !== 'hood') { const e = add(loft('ear', [[-0.045, 0.02, 0.035], [-0.02, 0.035, 0.06], [0.025, 0.035, 0.07], [0.045, 0.02, 0.04]], 10, 2), skin, s * 0.195, 0.2, 0.015, head); e.rotation.z = s * -0.12; }
  add(loft('nose', [[-0.03, 0.045, 0.03], [-0.02, 0.062, 0.062], [0.01, 0.045, 0.05], [0.06, 0.028, 0.02]], 10, 2), mat(shade(S, 0.95), { roughness: 0.5 }), 0, 0.17, -0.2, head);
  if (cap !== 'hood') add(loft('hair', [[0.07, 0.24, 0.12, 0.13], [0.15, 0.37, 0.2, 0.115], [0.27, 0.4, 0.33, 0.055], [0.34, 0.375, 0.37, 0.03], [0.41, 0.29, 0.31, 0.025], [0.445, 0.13, 0.15, 0.025]], 22, 2.3), hair, 0, 0, 0, head);
  // eyes that can look around
  const eyes = group(head, 0, EYE, -0.178), big = face === 'shock' ? 1.22 : 1; eyes.userData.live = true;
  const balls = [-1, 1].map((s) => { const e = group(eyes, s * 0.078, 0, 0); ball(0.043 * big, mat(0xffffff, { roughness: 0.18 }), 0, 0, 0, e).scale.z = 0.62; ball(0.021, mat([0x3a6a8a, 0x4a7a3a, 0x5a3a1e, 0x2a1a10, 0x17120f, 0x7a2a2a][look.skin], { roughness: 0.15 }), 0, 0, -0.0215 * big, e).scale.z = 0.45; ball(0.0115, mat(0x0a0a0c, { roughness: 0.08 }), 0, 0, -0.0285 * big, e).scale.z = 0.4; ball(0.0045, mat(0xffffff, GLOW(0xffffff, 0.7)), 0.008, 0.009, -0.032 * big, e); return e; });
  const lids = group(head, 0, EYE, -0.18); lids.userData.live = true; lids.visible = false; for (const s of [-1, 1]) ball(0.047 * big, mat(shade(S, 0.93), { roughness: 0.55 }), s * 0.078, 0, 0, lids).scale.z = 0.66;
  const brows = [-1, 1].map((s) => { const b = box(0.082, 0.02, 0.022, hair, s * 0.08, EYE + 0.066 + (face === 'shock' ? 0.02 : 0), -0.193, head, 0.008); b.rotation.z = s * (face === 'angry' ? 0.42 : face === 'shock' ? -0.24 : -0.1); return b; }); void brows;
  const lip = mat(0x7a2f2a, { roughness: 0.5 });
  if (face === 'shock') ball(0.03, mat(0x3a1210), 0, 0.085, -0.172, head).scale.set(0.8, 1.15, 0.4); else if (face === 'angry') { const m = add(new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI), lip, 0, 0.068, -0.172, head); void m; } else { const m = add(new THREE.TorusGeometry(0.055, 0.0085, 6, 14, Math.PI * 0.8), lip, 0, 0.125, -0.178, head); m.rotation.z = Math.PI + Math.PI * 0.1; if (face === 'smile') box(0.06, 0.016, 0.01, 0xffffff, 0, 0.082, -0.174, head, 0.004); }
  if (face === 'cool') { const k = mat(0x0c0d10, { roughness: 0.06, metalness: 0.6 }); for (const s of [-1, 1]) { box(0.125, 0.082, 0.024, k, s * 0.082, EYE + 0.002, -0.216, head, 0.022); box(0.012, 0.014, 0.2, k, s * 0.186, EYE + 0.02, -0.11, head, 0.004); } box(0.05, 0.014, 0.018, k, 0, EYE + 0.018, -0.222, head, 0.005); }
  if (face === 'prof') { const k = mat(0x2b2f36, STEEL); for (const s of [-1, 1]) { ring(0.055, 0.006, k, s * 0.079, EYE, -0.216, head); box(0.008, 0.01, 0.2, k, s * 0.188, EYE + 0.008, -0.11, head, 0.003); } box(0.045, 0.008, 0.01, k, 0, EYE + 0.01, -0.22, head, 0.003); add(loft('goat', [[-0.02, 0.07, 0.05, 0.02], [0.02, 0.13, 0.07, 0], [0.07, 0.14, 0.05, 0], [0.075, 0.1, 0.02, 0]], 12, 2.2), hair, 0, 0.0, -0.155, head); box(0.13, 0.026, 0.026, hair, 0, 0.125, -0.192, head, 0.01); }
  const mask = group(head, 0, 0.085, -0.2); { gasMask(mask, 0.84); const k = mat(0x17191e, { roughness: 0.9 }); for (const y of [0.05, 0.19]) add(loft('strap', [[-0.018, 0.4, 0.42], [0.018, 0.4, 0.42]], 20, 2.3), k, 0, y, 0.205, mask); } mask.userData.live = true; mask.visible = false;
  { const h = group(head, 0, cap === 'hood' ? 0.42 : 0.365, 0.012); hat(cap, suit, h); }
  // arms and legs: two bones each, a hand with fingers, a boot that can bend at the ankle
  const arms = [-1, 1].map((s) => {
    const a = group(torso, s * 0.262, 0.475, 0); add(limbGeo(0.165, 0.128, 0.27, 1.02), suit, 0, 0, 0, a); const b = group(a, 0, -0.27, 0); add(limbGeo(0.13, 0.098, 0.21, 1.03), suit, 0, 0, 0, b); tube(0.054, 0.045, tape, 0, -0.205, 0, b, 0.052);
    const h = group(b, 0, -0.245, 0); add(loft('palm', [[-0.085, 0.045, 0.085], [-0.06, 0.055, 0.1], [0, 0.056, 0.094], [0.035, 0.066, 0.08]], 12, 2.8), glove, 0, 0, 0, h);
    const fingers = [0, 1, 2, 3].map((i) => { const f = group(h, 0, -0.078, (i - 1.5) * 0.0245), q = [0.05, 0.055, 0.052, 0.043][i]; add(limbGeo(0.026, 0.023, q * 0.8), glove, 0, 0, 0, f); const f2 = group(f, 0, -q * 0.8, 0); add(limbGeo(0.023, 0.019, q * 0.62), glove, 0, 0, 0, f2); return [f, f2]; }); { const t = group(h, 0, -0.02, -0.045); t.rotation.x = 0.65; add(limbGeo(0.03, 0.024, 0.055), glove, 0, 0, 0, t); }
    return { a, b, h, fingers, s, curl: -1 };
  });
  const legs = [-1, 1].map((s) => {
    const a = group(hips, s * 0.108, 0, 0); add(limbGeo(0.215, 0.152, L1, 1.02), suit, 0, 0, 0, a); const b = group(a, 0, -L1, 0); add(limbGeo(0.158, 0.118, L2 - 0.05, 1.05), suit, 0, 0, 0, b); add(loft('knee', [[-0.06, 0.08, 0.03], [0, 0.11, 0.05], [0.06, 0.08, 0.03]], 12, 2.6), trim, 0, -0.01, -0.062, b); tube(0.068, 0.04, tape, 0, -L2 + 0.075, 0, b, 0.066);
    const c = group(b, 0, -L2, 0); add(loft('boot', [[-0.075, 0.115, 0.27, -0.055], [-0.055, 0.125, 0.285, -0.055], [-0.02, 0.12, 0.265, -0.045], [0.015, 0.118, 0.17, -0.002], [0.075, 0.125, 0.135, 0], [0.085, 0.11, 0.12, 0]], 16, 2.7), dark, 0, 0, 0, c); add(loft('sole', [[-0.09, 0.122, 0.28, -0.055], [-0.07, 0.13, 0.295, -0.055]], 16, 2.7), mat(0x0f1013, { roughness: 0.95 }), 0, 0, 0, c);
    return { a, b, c, s };
  });
  const hand = group(torso, 0, 0.24, -0.46);
  g.userData = { mask, pack, hips, torso, head, arms, legs, hand, lids, eyes: balls, wink: Math.random() * 4, drop: 0, lean: 0, was: 0, walk: 0, act: 0, swing: 0, t: Math.random() * 9, at: null, vf: 0, vs: 0, step: 0, look: [0, 0], lookT: 0 };
  if (ghost) { const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); g.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = true; } }); }
  g.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < 0.07) o.castShadow = false; } });
  const joints = [hips, torso, head, hand, pack, ...balls, ...arms.flatMap((q) => [q.a, q.b, q.h, ...q.fingers.flat()]), ...legs.flatMap((q) => [q.a, q.b, q.c])];
  for (const j of joints) j.userData.live = true; for (const j of joints) if (j !== hand) bake(j); if (!ghost) { bake(mask); bake(lids); }
  return g;
}

// what arms do when people talk to each other: [upper arm], [lower arm] for the left (0) and the right (1) side
const GEST = {
  five: (i) => i && [[2.35, 0, 0.05], [0.25], 0], wave: (i, t) => i && [[2.7, 0, 0.3 + Math.sin(t * 11) * 0.35], [0.35], 0], thumb: (i) => i && [[1.2, 0, -0.1], [0.85], 1.4], point: (i) => i && [[1.5, 0, 0], [0.03], 0.9], help: (i, t) => [[2.8, 0, (i ? 1 : -1) * (0.35 + Math.sin(t * 13) * 0.3)], [0.2], 0.1],
  give: (i) => [[1.3, 0, i ? -0.2 : 0.2], [0.15], 0.5], take: (i) => [[1.15, 0, i ? -0.16 : 0.16], [0.35], 0.5], offer: (i) => i && [[1.0, 0, -0.18], [0.32], 0.1], shake: (i, t, b) => i && [[1.12 + (b > 1.1 && b < 3.1 ? Math.sin(b * 12) * 0.16 : 0), 0, -0.2], [0.26], 0.8],
  arms: (i) => [[0.72, 0, i ? -0.72 : 0.72], [1.45], 0.6], think: (i, t) => (i ? [[1.0, 0, -0.45], [1.95 + Math.sin(t * 2) * 0.05], 1] : [[0.6, 0, 0.65], [1.4], 0.6]), no: (i) => [[0.55, 0, (i ? 1 : -1) * 0.7], [1.0], 0.2],
};
const to = (o, k, x, y = 0, z = 0) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// bend hip and knee so that the foot comes to a place: f metres forward, d metres below the hip, o metres outward
function reach(l, k, f, d, o, toe) { const r = clamp(Math.hypot(f, d), 0.2, L1 + L2 - 0.004), knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - r * r) / (2 * L1 * L2), -1, 1)), a = Math.atan2(f, d) + Math.acos(clamp((L1 * L1 + r * r - L2 * L2) / (2 * L1 * r), -1, 1)); to(l.a, k, a, 0, Math.atan2(o, d)); to(l.b, k, -knee); to(l.c, k, knee - a + toe, 0, -Math.atan2(o, d)); }
export function pose(g, p, dt, { seat, hold, work, steer = 0, gest, beat = 0, lift = 0, face } = {}) { gest ||= p.gest;
  const u = g.userData, k = 1 - Math.exp(-dt * 15), t = (u.t += dt), { hips, torso, head, arms, legs } = u;
  // which way the feet go, seen from the body itself: forward, backward and sideways are all different steps
  const pos = g.position, yaw = g.rotation.y; if (u.at && dt > 0 && u.at.p === g.parent && Math.hypot(pos.x - u.at.x, pos.z - u.at.z) < 1) { const dx = (pos.x - u.at.x) / dt, dz = (pos.z - u.at.z) / dt, s = Math.sin(yaw), c = Math.cos(yaw), q = 1 - Math.exp(-dt * 12); u.vf += (-dx * s - dz * c - u.vf) * q; u.vs += (dx * c - dz * s - u.vs) * q; } else u.vf = u.vs = 0; u.at = { x: pos.x, z: pos.z, p: g.parent };
  const said = Math.min(p.move || 0, 6); let vf = u.vf, vs = u.vs, sp = Math.hypot(vf, vs); if (sp > said * 1.3 + 0.2 || sp < said * 0.4) { const m = said / (sp || 1); if (sp < 0.3) { vf = said; vs = 0; } else { vf *= m; vs *= m; } sp = said; } if (p.stun > 0 || seat) sp = 0;
  const dy = wrap(yaw - u.was); u.was = yaw; const spin = clamp(dy / Math.max(dt, 0.004), -5, 5); u.lean += (spin * 0.05 - u.lean) * Math.min(1, dt * 7); u.step += ((sp < 0.4 && Math.abs(spin) > 0.8 ? 1 : 0) - u.step) * Math.min(1, dt * 6);
  const amp = Math.min(1, sp / 1.6), runs = clamp((sp - 3) / 2.4, 0, 1), beatHz = sp > 0.15 ? 0.95 + sp * 0.36 : 1.6 * u.step; u.walk = (u.walk + beatHz * dt * 6.2832) % 6.2832e3;
  const w = u.walk, s = Math.sin(w), stand = 0.6 - runs * 0.2, stride = clamp((sp * stand) / Math.max(0.6, beatHz) / 2, 0, 0.4), dirF = sp > 0.1 ? vf / (sp || 1) : 1, dirS = sp > 0.1 ? vs / (sp || 1) : 0;
  if (p.act !== u.act) { u.act = p.act; u.swing = 1; } u.swing = Math.max(0, u.swing - dt * 3); const hit = Math.sin(u.swing ** 1.4 * Math.PI);
  u.mask.visible = !!p.mask; if ((u.wink -= dt) < 0) u.wink = 1.6 + Math.random() * 3.4; u.lids.visible = u.wink < 0.11 || p.stun > 0.3;
  if ((u.lookT -= dt) < 0) { u.lookT = 0.6 + Math.random() * 2.4; u.look = Math.random() < 0.5 ? [0, 0] : [(Math.random() - 0.5) * 0.028, (Math.random() - 0.5) * 0.012]; } for (const e of u.eyes) { e.position.x += ((e === u.eyes[0] ? -0.078 : 0.078) + u.look[0] - e.position.x) * Math.min(1, dt * 18) * 0.6; e.position.y += (u.look[1] - e.position.y) * Math.min(1, dt * 18); }
  if (u.air && !p.air) u.drop = 1; u.air = p.air; u.drop = Math.max(0, u.drop - dt * 3.6); const land = Math.sin(u.drop * Math.PI);
  let y = HIP - 0.018 - amp * 0.022 - land * 0.15 + Math.sin(t * 1.9) * 0.004, lean = -clamp(vf, -3, 6) * 0.03 * amp - runs * 0.1; let curl = 0.35;
  const G = (i) => gest && GEST[gest]?.(i, t, beat), grip = (l, c) => { l.curl += (c - l.curl) * k; for (const [a, b] of l.fingers) { a.rotation.z = l.s * -l.curl * 0.75; b.rotation.z = l.s * -l.curl * 0.95; } };
  if (p.stun > 0) {
    const f = Math.sin(t * 15) * Math.min(1, p.stun); y = 0.17 + (p.stun > 1 ? 0.25 : 0); to(hips, k, 1.42, 0, f * 0.08); to(torso, k, 0.14, f * 0.1); to(head, k, 0.3, f * 0.3);
    arms.forEach((l, i) => { to(l.a, k, 2.2 + f * 0.6 * (i ? 1 : -1), 0, (i ? 1 : -1) * 0.8); to(l.b, k, 0.7); grip(l, 0.2); }); legs.forEach((l, i) => { to(l.a, k, 0.3 + f * 0.5 * (i ? 1 : -1), 0, (i ? 1 : -1) * 0.15); to(l.b, k, -0.8); to(l.c, k, 0); });
  } else if (seat) {
    y = 0.17; to(hips, k, 0); to(torso, k, 0.05, -steer * 0.1, -steer * 0.05); to(head, k, (p.pitch || 0) * 0.7 + Math.sin(t * 0.9) * 0.02, face ?? clamp(-steer * 0.35 + Math.sin(t * 0.45) * 0.12, -0.8, 0.8), 0);
    if (seat === 'crew') to(torso, k, -0.08 + Math.sin(t * 1.7) * 0.012);
    arms.forEach((l, i) => { const q = G(i); if (q) { to(l.a, k, ...q[0]); to(l.b, k, ...q[1]); return grip(l, q[2]); } if (seat === 'crew') { to(l.a, k, hold ? 0.95 : 0.55, 0, (i ? -1 : 1) * 0.1); to(l.b, k, hold ? 0.6 : 0.75); grip(l, hold ? 0.9 : 0.4); } else { to(l.a, k, 0.92 + (i ? 1 : -1) * steer * 0.32, 0, (i ? -1 : 1) * 0.18); to(l.b, k, 0.55 - (i ? 1 : -1) * steer * 0.12); grip(l, 1.25); } });
    legs.forEach((l, i) => { to(l.a, k, 1.46, 0, (i ? 1 : -1) * 0.09); to(l.b, k, -1.2 - (seat !== 'crew' && i ? Math.sin(t * 0.8) * 0.05 : 0)); to(l.c, k, -0.1); });
  } else {
    // the weight goes from foot to foot; hips and shoulders turn against each other
    y += (Math.abs(Math.cos(w)) - 0.5) * (0.028 + runs * 0.035) * amp; hips.position.x += (s * 0.018 * amp + Math.sin(t * 0.55) * 0.012 * (1 - amp) - hips.position.x) * k;
    to(hips, k, lean + (work ? -0.14 : 0) - land * 0.18, s * 0.1 * amp * dirF, u.lean * amp - s * 0.03 * amp - dirS * 0.07 * amp); to(torso, k, (p.pitch || 0) * 0.22 + Math.sin(t * 1.9) * 0.014 + (hold ? 0.03 : 0), -s * 0.2 * amp * dirF, s * 0.03 * amp - Math.sin(t * 0.55) * 0.012);
    const idle = sp < 0.2 && !work && !gest; to(head, k, (p.pitch || 0) * 0.6 - lean * 0.8, s * 0.09 * amp + (idle ? Math.sin(t * 0.6) * 0.18 + Math.sin(t * 0.23) * 0.12 : 0) + clamp(spin * 0.06, -0.3, 0.3), -u.lean * 0.6); if (gest === 'no') to(head, k, 0, Math.sin(t * 8) * 0.45); if (gest === 'thumb') to(head, k, Math.sin(t * 7) * 0.16);
    legs.forEach((l, i) => {
      if (p.air) { to(l.a, k, i ? 0.75 : 0.15, 0, l.s * 0.06); to(l.b, k, i ? -1.05 : -0.5); to(l.c, k, -0.35); return; }
      const ph = (((w / 6.2832 + (i ? 0.5 : 0)) % 1) + 1) % 1, on = ph < stand, e = on ? 1 - 2 * (ph / stand) : -1 + 2 * ((q) => q * q * (3 - 2 * q))((ph - stand) / (1 - stand)), up = on ? 0 : Math.sin(((ph - stand) / (1 - stand)) * Math.PI), f = e * stride, high = up * (0.05 + 0.07 * amp + runs * 0.12) * Math.max(amp, u.step);
      // the hips lean, so what is forward and down for the leg is turned by the same angle
      const side = f * dirS + (work ? 0.03 : 0.012 * (1 - amp)) * l.s, fw = f * dirF + (work ? (i ? -0.1 : 0.12) : 0) + (idle ? l.s * 0.02 : 0), down = hips.position.y - 0.09 - high, tilt = -hips.rotation.x, ff = fw * Math.cos(tilt) - down * Math.sin(tilt), dd = down * Math.cos(tilt) + fw * Math.sin(tilt);
      reach(l, Math.min(1, dt * 26), ff, dd, side, -hips.rotation.x + (on ? Math.max(0, -e) * -0.35 * amp * dirF * (ph > stand * 0.8 ? 1 : 0) : (0.25 - up * 0.5) * amp)); });
    arms.forEach((l, i) => { const ws = (i ? -s : s) * dirF, q = G(i); if (q) { to(l.a, k, ...q[0]); to(l.b, k, ...q[1]); return grip(l, q[2]); }
      if (work) { to(l.a, k, 1.15 + Math.sin(t * 9 + i * 2) * 0.2, 0, i ? -0.24 : 0.24); to(l.b, k, 0.55 + Math.sin(t * 9 + i * 2 + 1) * 0.2); curl = 1.1; }
      else if (hold) { to(l.a, k, 0.78 + lift + hit * 0.8 + s * 0.04 * amp, 0, i ? -0.2 : 0.2); to(l.b, k, 0.78 - hit * 0.5); curl = 0.95; }
      else if (p.air) { to(l.a, k, 0.5, 0, l.s * 1.1); to(l.b, k, 0.6); curl = 0.1; }
      else { to(l.a, k, ws * (0.5 + runs * 0.35) * amp + hit * (i ? 1.55 : 0.35) + Math.sin(t * 1.6 + i) * 0.02, 0, l.s * (0.11 + 0.04 * amp + Math.sin(t * 1.9) * 0.008)); to(l.b, k, 0.2 + (0.3 + runs * 0.95) * amp + Math.max(0, ws) * 0.35 * amp - hit * (i ? 0.1 : 0)); curl = 0.4 + runs * 0.6 - (i ? hit * 0.35 : 0); }
      grip(l, curl); });
  }
  hips.position.y += (y - hips.position.y) * Math.min(1, dt * 20);
}
