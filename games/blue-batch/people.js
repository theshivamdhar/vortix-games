// People: block bodies in lab overalls, a big square head with a simple face, and arms and legs that bend in two places.
import * as THREE from 'three';
import { box, tube, ball, group, mat, add, bake, gasMask, STEEL, GLOW } from './parts.js';

export const SUITS = [0xffc928, 0xff5a8a, 0x3ddc84, 0xa66bff, 0xff7b2e, 0x39b8ff, 0xf2f2f2, 0xe23b3b, 0x23262d, 0x2f4d3a, 0xd9a520, 0x8d939c], SKINS = [0xf3c89f, 0xdca06c, 0xa86a3e, 0x70432a, 0xffdf45, 0x8fd18a];
export const HATS = ['chef', 'cowboy', 'beanie', 'cap', 'helmet', 'bucket', 'none', 'hood', 'porkpie', 'phones', 'crown', 'bald', 'slick', 'short'], FACES = ['smile', 'cool', 'shock', 'angry', 'prof', 'grin', 'old', 'calm', 'gold'], WEARS = ['overalls', 'hoodie', 'shirt', 'suit', 'jacket'];
export const cleanLook = (l = {}) => ({ suit: (l.suit | 0) % SUITS.length, skin: (l.skin | 0) % SKINS.length, hat: (l.hat | 0) % HATS.length, face: (l.face | 0) % FACES.length, wear: (l.wear | 0) % WEARS.length });
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();

// hats sit on the head: 0 is just below its top. The head is 0.46 wide and 0.43 deep
function hat(kind, suit, g) {
  const B = (w, h, d, m, x, y, z, r = 0.025) => box(w, h, d, m, x, y, z, g, r);
  if (kind === 'chef') { B(0.48, 0.14, 0.45, 0xffffff, 0, 0.06, 0); B(0.56, 0.2, 0.53, 0xffffff, 0, 0.21, 0, 0.08); }
  if (kind === 'cowboy') { const l = mat(0x7a4a24, { roughness: 0.85 }); B(0.84, 0.035, 0.78, l, 0, 0.02, 0, 0.015); for (const s of [-1, 1]) B(0.05, 0.085, 0.7, l, s * 0.41, 0.055, 0, 0.02); B(0.48, 0.2, 0.46, l, 0, 0.13, 0, 0.05); B(0.49, 0.045, 0.47, 0x2b1a0f, 0, 0.06, 0, 0.01); B(0.12, 0.03, 0.4, mat(0x643b1c, { roughness: 0.9 }), 0, 0.225, 0, 0.01); }
  if (kind === 'beanie') { B(0.49, 0.17, 0.46, suit, 0, 0.07, 0, 0.07); B(0.505, 0.085, 0.475, mat(0xf3f3f3, { roughness: 0.9 }), 0, -0.03, 0, 0.025); B(0.1, 0.1, 0.1, mat(0xf3f3f3, { roughness: 1 }), 0, 0.19, 0, 0.035); }
  if (kind === 'cap') { const c = mat(0x23283a, { roughness: 0.85 }); B(0.485, 0.14, 0.455, c, 0, 0.045, 0, 0.05); B(0.44, 0.03, 0.22, c, 0, -0.01, -0.31, 0.012); B(0.15, 0.075, 0.02, suit, 0, 0.05, -0.232, 0.01); }
  if (kind === 'cop') { const c = mat(0x141c33, { roughness: 0.7 }); B(0.485, 0.09, 0.455, c, 0, 0.01, 0, 0.02); B(0.58, 0.075, 0.54, c, 0, 0.09, 0, 0.03); B(0.44, 0.022, 0.15, mat(0x08090c, { roughness: 0.2 }), 0, -0.03, -0.28, 0.01); B(0.49, 0.022, 0.46, mat(0xd8a531, STEEL), 0, -0.02, 0, 0.005); B(0.09, 0.09, 0.02, mat(0xf2c14a, STEEL), 0, 0.055, -0.245, 0.02).rotation.z = 0.785; }
  if (kind === 'helmet') { const y = mat(0xf2b705, { roughness: 0.35 }); B(0.51, 0.17, 0.48, y, 0, 0.06, 0, 0.07); B(0.55, 0.03, 0.62, y, 0, -0.03, -0.03, 0.012); B(0.07, 0.04, 0.44, y, 0, 0.15, 0, 0.015); }
  if (kind === 'bucket') { const s = mat(0xaab2ba, STEEL); tube(0.33, 0.26, s, 0, 0.08, 0, g, 0.25, 0, 0, 4).rotation.y = Math.PI / 4; tube(0.345, 0.02, s, 0, -0.045, 0, g, 0.345, 0, 0, 4).rotation.y = Math.PI / 4; }
  if (kind === 'hood') { B(0.52, 0.08, 0.5, suit, 0, 0.06, 0, 0.035); for (const s of [-1, 1]) B(0.045, 0.45, 0.48, suit, s * 0.245, -0.155, 0.005, 0.02); B(0.52, 0.45, 0.05, suit, 0, -0.155, 0.225, 0.02); B(0.5, 0.075, 0.04, suit, 0, 0.0, -0.225, 0.015); B(0.5, 0.06, 0.05, suit, 0, -0.355, -0.222, 0.015); }
  if (kind === 'porkpie') { const k = mat(0x17181c, { roughness: 0.9 }); B(0.62, 0.03, 0.59, k, 0, 0.02, 0, 0.012); B(0.48, 0.14, 0.45, k, 0, 0.1, 0, 0.03); B(0.49, 0.04, 0.46, 0x4a4038, 0, 0.055, 0, 0.008); }
  if (kind === 'phones') { const k = mat(0x17181c, { roughness: 0.4 }); B(0.56, 0.035, 0.07, k, 0, 0.085, 0, 0.012); for (const s of [-1, 1]) { B(0.035, 0.24, 0.07, k, s * 0.265, -0.03, 0, 0.012); B(0.07, 0.17, 0.17, k, s * 0.265, -0.18, 0, 0.03); B(0.02, 0.1, 0.1, suit, s * 0.305, -0.18, 0, 0.008); } }
  if (kind === 'crown') { const y = mat(0xf2c02e, { metalness: 0.9, roughness: 0.22 }), c = mat(0x2fc4ff, GLOW(0x0a70d0, 0.8)); for (const s of [-1, 1]) { B(0.5, 0.09, 0.03, y, 0, 0.05, s * 0.225, 0.008); B(0.03, 0.09, 0.48, y, s * 0.235, 0.05, 0, 0.008); for (const x of [-0.19, 0, 0.19]) { B(0.085, 0.1, 0.03, y, x, 0.12, s * 0.225, 0.008); B(0.04, 0.04, 0.02, c, x, 0.06, s * 0.245, 0.008); } B(0.03, 0.1, 0.085, y, s * 0.235, 0.12, 0, 0.008); } }
}
const half = new THREE.CircleGeometry(1, 20, Math.PI, Math.PI), disc = new THREE.CircleGeometry(1, 20);
const EYE = 0.235, L1 = 0.37, L2 = 0.34, HIP = 0.79, SHOULDER = 0.35; // the legs: thigh, shin, and how high the hips are
export function person(l, ghost) { // the face looks to -z. l.cop: a police uniform
  const look = cleanLook(l), cop = !!l?.cop, wear = cop ? 'cop' : WEARS[look.wear], work = wear === 'overalls', color = cop ? 0x26386b : SUITS[look.suit], suit = mat(color, { roughness: 0.62 }), trim = mat(shade(color, 0.7), { roughness: 0.66 }), dark = mat(0x23262d, { roughness: 0.6 }), S = SKINS[look.skin], skin = mat(S, { roughness: 0.5 }), glove = cop ? dark : work ? mat(0x3f97dc, { roughness: 0.42 }) : skin, legsM = cop || work || wear === 'suit' ? suit : mat(wear === 'hoodie' ? 0x3b4f74 : wear === 'jacket' ? 0x2a2622 : 0xb7a27c, { roughness: 0.85 }), ink = mat(0x15161a, { roughness: 0.35 }), hair = mat([0x2a1a12, 0x5a3418, 0x17120f, 0x0f0c0b, 0xb5803a, 0x3a5a3a][look.skin], { roughness: 0.85 });
  const face = FACES[look.face], cap = cop ? 'cop' : HATS[look.hat], g = group(), hips = group(g, 0, HIP, 0), torso = group(hips);
  // body: two blocks, a belt, a zip, a pocket
  box(0.5, 0.2, 0.27, legsM, 0, 0.005, 0, hips, 0.035);
  box(0.52, 0.54, 0.29, suit, 0, 0.325, 0, torso, 0.045); box(0.53, 0.06, 0.3, dark, 0, 0.075, 0, torso, 0.012); box(0.09, 0.07, 0.02, mat(0xd8a531, STEEL), 0, 0.075, -0.155, torso, 0.01);
  if (!cop && !work) { // normal clothes: a hood, buttons, or a jacket with a tie
    const shirt = mat(wear === 'jacket' ? 0xe9e2d0 : look.suit === 4 ? 0xffe14a : 0xf4f5f7, { roughness: 0.8 }), B = (w, h, d, m, x, y, z, r = 0.01, turn = 0) => { box(w, h, d, m, x, y, z, torso, r).rotation.z = turn; };
    if (wear === 'hoodie') { B(0.54, 0.14, 0.14, trim, 0, 0.58, 0.14, 0.05); B(0.34, 0.14, 0.03, trim, 0, 0.2, -0.15, 0.015); for (const s of [-1, 1]) B(0.014, 0.16, 0.012, shirt, s * 0.06, 0.48, -0.155, 0.004); B(0.2, 0.1, 0.012, mat(0x17181c), 0, 0.38, -0.149, 0.004); }
    if (wear === 'shirt') { for (const s of [-1, 1]) B(0.15, 0.05, 0.03, trim, s * 0.08, 0.575, -0.145, 0.01, s * 0.5); for (let i = 0; i < 5; i++) B(0.018, 0.018, 0.012, shirt, 0, 0.5 - i * 0.09, -0.15, 0.004); B(0.12, 0.1, 0.012, trim, 0.14, 0.42, -0.149, 0.006); B(0.012, 0.07, 0.012, 0x2b5fd0, 0.16, 0.46, -0.157, 0.003); }
    if (wear === 'suit' || wear === 'jacket') { B(0.17, 0.4, 0.014, shirt, 0, 0.39, -0.147, 0.004); for (const s of [-1, 1]) { B(0.09, 0.36, 0.03, trim, s * 0.1, 0.42, -0.15, 0.008, -s * 0.2); B(0.03, 0.03, 0.014, dark, s * 0.05, 0.17, -0.152, 0.006); } if (wear === 'suit') { B(0.065, 0.34, 0.014, mat(look.suit === 4 ? 0x2f7fd0 : 0x1a1c22, { roughness: 0.5 }), 0, 0.37, -0.157, 0.006); B(0.08, 0.06, 0.02, mat(look.suit === 4 ? 0x2f7fd0 : 0x1a1c22, { roughness: 0.5 }), 0, 0.56, -0.157, 0.01); } }
  } else {
  box(0.028, 0.42, 0.012, mat(0xe9edf0, { roughness: 0.35, metalness: 0.5 }), 0, 0.33, -0.148, torso, 0.004); for (const s of [-1, 1]) { const q = box(0.15, 0.05, 0.02, trim, s * 0.08, 0.57, -0.145, torso, 0.01); q.rotation.z = s * 0.5; }
  box(0.15, 0.13, 0.014, trim, 0.145, 0.4, -0.147, torso, 0.008); if (cop) { box(0.085, 0.085, 0.02, mat(0xf2c14a, STEEL), 0.145, 0.42, -0.157, torso, 0.015).rotation.z = 0.785; box(0.07, 0.11, 0.06, dark, -0.2, 0.47, -0.16, torso, 0.012); } else { box(0.07, 0.04, 0.012, mat(0x1fa8ff, GLOW(0x0a6ab0, 0.6)), 0.145, 0.42, -0.157, torso, 0.006); box(0.014, 0.1, 0.012, mat(0xe8b23a), 0.2, 0.44, -0.157, torso, 0.003); }
  }
  const pack = group(torso); { box(0.28, 0.3, 0.07, trim, 0, 0.36, 0.17, pack, 0.025); for (const s of [-1, 1]) box(0.05, 0.4, 0.02, dark, s * 0.18, 0.35, 0.15, pack, 0.006); } pack.visible = !cop && work;
  // head
  const head = group(torso, 0, 0.6, 0); box(0.46, 0.41, 0.43, skin, 0, 0.205, 0, head, 0.075);
  if (cap === 'bald') for (const s of [-1, 1]) box(0.03, 0.06, 0.16, mat(shade(S, 0.82), { roughness: 0.8 }), s * 0.226, 0.24, 0.06, head, 0.012); else if (cap === 'slick') { box(0.475, 0.1, 0.45, hair, 0, 0.385, 0.01, head, 0.045); box(0.47, 0.26, 0.11, hair, 0, 0.27, 0.178, head, 0.04); box(0.43, 0.05, 0.1, hair, 0, 0.42, -0.14, head, 0.02); for (const s of [-1, 1]) box(0.028, 0.16, 0.2, hair, s * 0.226, 0.3, 0.06, head, 0.012); } else if (cap === 'short') { box(0.468, 0.055, 0.436, hair, 0, 0.395, 0.004, head, 0.025); box(0.468, 0.2, 0.06, hair, 0, 0.3, 0.19, head, 0.025); for (const s of [-1, 1]) box(0.022, 0.1, 0.24, hair, s * 0.228, 0.335, 0.05, head, 0.01); } else if (cap !== 'hood') { box(0.475, 0.1, 0.445, hair, 0, 0.37, 0.004, head, 0.045); box(0.475, 0.24, 0.1, hair, 0, 0.27, 0.178, head, 0.035); for (const s of [-1, 1]) box(0.03, 0.15, 0.2, hair, s * 0.225, 0.3, 0.06, head, 0.012); if (cap === 'none' || cap === 'phones') { box(0.3, 0.07, 0.06, hair, -0.06, 0.385, -0.2, head, 0.025); box(0.12, 0.055, 0.05, hair, 0.14, 0.39, -0.2, head, 0.02); } }
  // the face: two eyes that look around, brows, and a mouth drawn with a few flat shapes
  const Z = -0.2165, eyes = group(head, 0, EYE, Z), big = face === 'shock' ? 1.25 : 1; eyes.userData.live = true;
  const balls = [-1, 1].map((s) => { const e = group(eyes, s * 0.095, 0, 0); if (face === 'shock') box(0.1, 0.125, 0.008, 0xffffff, 0, 0, 0.001, e, 0.004); box(0.052 * big, 0.092 * big, 0.012, ink, 0, 0, -0.002, e, 0.006); box(0.019, 0.026, 0.006, mat(0xffffff, GLOW(0xffffff, 0.5)), 0.01, 0.022, -0.01, e, 0.002); return e; });
  const lids = group(head, 0, EYE, Z - 0.008); lids.userData.live = true; lids.visible = false; for (const s of [-1, 1]) { box(0.12, 0.135, 0.016, skin, s * 0.095, 0, 0, lids, 0.006); box(0.08, 0.014, 0.008, ink, s * 0.095, -0.012, -0.009, lids, 0.003); }
  for (const s of [-1, 1]) { const b = box(0.1, 0.026, 0.02, hair, s * 0.098, EYE + 0.085 + (face === 'shock' ? 0.025 : 0), Z - 0.003, head, 0.006); b.rotation.z = s * (face === 'angry' ? 0.42 : face === 'shock' ? -0.2 : -0.08); if (face === 'angry') b.position.y -= 0.018; }
  const flat = (geo, m, x, y, z, w, h, turn = 0) => { const o = add(geo, m, x, y, Z + z, head, 0, Math.PI, turn); o.scale.set(w, h, 1); return o; }, mouth = mat(0x6b1f24, { roughness: 0.6 }), white = mat(0xffffff, { roughness: 0.35 });
  if (face === 'smile') { flat(half, mouth, 0, 0.125, -0.002, 0.075, 0.062); box(0.11, 0.018, 0.006, white, 0, 0.114, Z - 0.003, head, 0.002); flat(half, mat(0xe8707a), 0, 0.085, -0.004, 0.035, 0.02); }
  else if (face === 'shock') flat(disc, mouth, 0, 0.085, -0.002, 0.04, 0.052); else if (face === 'angry') { box(0.13, 0.05, 0.008, mouth, 0, 0.09, Z, head, 0.004); box(0.115, 0.016, 0.01, white, 0, 0.1, Z - 0.002, head, 0.002); }
  else if (face !== 'grin' && face !== 'gold') { const q = box(0.12, 0.018, 0.01, mouth, 0.01, 0.095, Z, head, 0.004); q.rotation.z = -0.14; box(0.022, 0.03, 0.01, mouth, -0.05, 0.1, Z, head, 0.004); }
  if (face === 'cool') { const k = mat(0x0c0d10, { roughness: 0.06, metalness: 0.6 }); for (const s of [-1, 1]) { box(0.17, 0.105, 0.03, k, s * 0.1, EYE + 0.002, Z - 0.02, head, 0.014); box(0.012, 0.022, 0.24, k, s * 0.237, EYE + 0.03, -0.11, head, 0.004); } box(0.06, 0.02, 0.022, k, 0, EYE + 0.03, Z - 0.02, head, 0.005); }
  if (face === 'prof') { const k = mat(0x2b2f36, STEEL); for (const s of [-1, 1]) { for (const y of [-0.062, 0.062]) box(0.14, 0.014, 0.014, k, s * 0.1, EYE + y, Z - 0.02, head, 0.004); for (const x of [-0.066, 0.066]) box(0.014, 0.13, 0.014, k, s * 0.1 + x, EYE, Z - 0.02, head, 0.004); box(0.01, 0.014, 0.23, k, s * 0.237, EYE + 0.03, -0.11, head, 0.003); } box(0.05, 0.012, 0.012, k, 0, EYE + 0.01, Z - 0.02, head, 0.003); box(0.2, 0.035, 0.03, hair, 0, 0.13, Z - 0.008, head, 0.01); box(0.17, 0.085, 0.05, hair, 0, 0.022, Z + 0.006, head, 0.02); }
  if (face === 'grin') { box(0.19, 0.06, 0.008, mouth, 0, 0.1, Z - 0.001, head, 0.004); box(0.175, 0.03, 0.01, white, 0, 0.113, Z - 0.003, head, 0.003); }
  if (face === 'gold') { box(0.17, 0.07, 0.008, mouth, 0, 0.095, Z - 0.001, head, 0.004); box(0.15, 0.03, 0.01, mat(0xf2c02e, { metalness: 0.9, roughness: 0.2, emissive: 0x6a4a00, emissiveIntensity: 0.5 }), 0, 0.108, Z - 0.003, head, 0.003); box(0.26, 0.05, 0.03, hair, 0, 0.02, Z + 0.008, head, 0.012); for (const s of [-1, 1]) box(0.03, 0.12, 0.03, hair, s * 0.13, 0.065, Z + 0.008, head, 0.01); }
  if (face === 'old') { for (const s of [-1, 1]) { box(0.1, 0.012, 0.01, mat(shade(S, 0.72)), s * 0.1, EYE - 0.075, Z - 0.001, head, 0.003); box(0.012, 0.08, 0.01, mat(shade(S, 0.72)), s * 0.11, 0.11, Z - 0.001, head, 0.003).rotation.z = s * 0.3; } box(0.3, 0.05, 0.02, mat(shade(S, 0.86), { roughness: 0.9 }), 0, 0.03, Z + 0.004, head, 0.012); }
  if (face === 'calm') { const k = mat(0x8a8f98, STEEL); for (const s of [-1, 1]) { for (const y of [-0.055, 0.055]) box(0.13, 0.01, 0.012, k, s * 0.1, EYE + y, Z - 0.02, head, 0.003); for (const x of [-0.062, 0.062]) box(0.01, 0.116, 0.012, k, s * 0.1 + x, EYE, Z - 0.02, head, 0.003); box(0.008, 0.012, 0.23, k, s * 0.237, EYE + 0.03, -0.11, head, 0.003); } box(0.05, 0.01, 0.012, k, 0, EYE + 0.01, Z - 0.02, head, 0.003); }
  if (l?.beard) { box(0.2, 0.03, 0.03, hair, 0, 0.13, Z - 0.006, head, 0.01); box(0.17, 0.07, 0.04, hair, 0, 0.03, Z + 0.004, head, 0.02); for (const s of [-1, 1]) box(0.03, 0.12, 0.03, hair, s * 0.095, 0.08, Z + 0.002, head, 0.01); }
  const lips = group(head, 0, 0.1, Z - 0.008); box(0.13, 0.085, 0.012, mat(0x3c0f14, { roughness: 0.7 }), 0, 0, 0, lips, 0.005); box(0.1, 0.02, 0.008, mat(0xffffff, { roughness: 0.35 }), 0, 0.026, -0.006, lips, 0.002); lips.userData.live = true; lips.visible = false; // only while talking
  const mask = group(head, 0, 0.095, -0.215); { gasMask(mask, 0.9); const k = mat(0x17191e, { roughness: 0.9 }); for (const y of [0.05, 0.2]) { for (const s of [-1, 1]) box(0.016, 0.035, 0.46, k, s * 0.238, y, 0.215, mask, 0.004); box(0.48, 0.035, 0.016, k, 0, y, 0.445, mask, 0.004); } } mask.userData.live = true; mask.visible = false;
  hat(cap, suit, group(head, 0, 0.365, 0));
  // arms and legs: two blocks each, with a block hand and a boot
  const arms = [-1, 1].map((s) => {
    const a = group(torso, s * SHOULDER, 0.49, 0); box(0.185, 0.35, 0.205, suit, 0, -0.085, 0, a, 0.04); box(0.19, 0.045, 0.21, trim, 0, 0.0, 0, a, 0.01); const b = group(a, 0, -0.27, 0); box(0.176, 0.28, 0.196, suit, 0, -0.085, 0, b, 0.035);
    const h = group(b, 0, -0.245, 0); box(0.19, 0.04, 0.21, dark, 0, 0.03, 0, h, 0.01); box(0.172, 0.13, 0.19, glove, 0, -0.045, 0, h, 0.035); box(0.05, 0.085, 0.05, glove, -s * 0.07, -0.035, -0.105, h, 0.015);
    return { a, b, h, s };
  });
  const legs = [-1, 1].map((s) => {
    const a = group(hips, s * 0.128, 0, 0); box(0.238, L1 + 0.07, 0.258, legsM, 0, -L1 / 2 + 0.015, 0, a, 0.04); const b = group(a, 0, -L1, 0); box(0.228, L2 + 0.03, 0.246, legsM, 0, -L2 / 2 + 0.03, 0, b, 0.035); if (work || cop) box(0.16, 0.13, 0.03, trim, 0, -0.01, -0.122, b, 0.012);
    const c = group(b, 0, -L2, 0); box(0.245, 0.15, 0.27, dark, 0, 0.005, 0, c, 0.03); box(0.245, 0.1, 0.16, dark, 0, -0.03, -0.17, c, 0.035); box(0.252, 0.03, 0.385, mat(0x0f1013, { roughness: 0.95 }), 0, -0.075, -0.06, c, 0.01);
    return { a, b, c, s };
  });
  const hand = group(torso, 0, 0.24, -0.46);
  for (const o of [torso, head, ...arms.flatMap((q) => [q.a, q.b])]) o.userData.sv = [0, 0, 0]; // these swing a little past where they want to be
  g.userData = { lips, down: 0, hurt: 0, duck: 0, vo: 0, acc: 0, mask, pack, hips, torso, head, arms, legs, hand, lids, eyes: balls, wink: Math.random() * 4, drop: 0, lean: 0, was: 0, walk: 0, act: 0, swing: 0, t: Math.random() * 9, at: null, vf: 0, vs: 0, step: 0, look: [0, 0], lookT: 0 };
  if (ghost) { const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); g.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = true; } }); }
  g.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < 0.08 || o.geometry === half || o.geometry === disc) o.castShadow = false; } });
  const joints = [hips, torso, head, hand, pack, ...balls, ...arms.flatMap((q) => [q.a, q.b, q.h]), ...legs.flatMap((q) => [q.a, q.b, q.c])];
  for (const j of joints) j.userData.live = true; for (const j of joints) if (j !== hand) bake(j); if (!ghost) { bake(mask); bake(lids); bake(lips); }
  return g;
}

// what arms do when people talk to each other: [upper arm], [lower arm] for the left (0) and the right (1) side
const GEST = {
  five: (i) => i && [[2.35, 0, 0.05], [0.25], 0], wave: (i, t) => i && [[2.7, 0, 0.3 + Math.sin(t * 11) * 0.35], [0.35], 0], thumb: (i) => i && [[1.2, 0, -0.1], [0.85], 1.4], point: (i) => i && [[1.5, 0, 0], [0.03], 0.9], help: (i, t) => [[2.8, 0, (i ? 1 : -1) * (0.35 + Math.sin(t * 13) * 0.3)], [0.2], 0.1],
  give: (i) => [[1.3, 0, i ? -0.2 : 0.2], [0.15], 0.5], take: (i) => [[1.15, 0, i ? -0.16 : 0.16], [0.35], 0.5], offer: (i) => i && [[1.0, 0, -0.18], [0.32], 0.1], shake: (i, t, b) => i && [[1.12 + (b > 1.1 && b < 3.1 ? Math.sin(b * 12) * 0.16 : 0), 0, -0.2], [0.26], 0.8],
  arms: (i) => [[0.72, 0, i ? -0.72 : 0.72], [1.45], 0.6], think: (i, t) => (i ? [[1.0, 0, -0.45], [1.95 + Math.sin(t * 2) * 0.05], 1] : [[0.6, 0, 0.65], [1.4], 0.6]), no: (i) => [[0.55, 0, (i ? 1 : -1) * 0.7], [1.0], 0.2], up: (i, t) => [[2.75, 0, (i ? 1 : -1) * (0.22 + Math.sin(t * 9) * 0.03)], [0.25], 0],
};
// most joints follow smoothly; the upper body hangs on springs, so every stop, turn and gesture has a little weight
let H = 1 / 60; const AX = ['x', 'y', 'z'];
const to = (o, k, x, y = 0, z = 0) => { const s = o.userData.sv; if (s) { const t = [x, y, z], n = H > 0.02 ? 2 : 1, h = H / n; for (let j = 0; j < n; j++) for (let i = 0; i < 3; i++) { s[i] += ((t[i] - o.rotation[AX[i]]) * 230 - s[i] * 20) * h; o.rotation[AX[i]] += s[i] * h; } return; } o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// bend hip and knee so that the foot comes to a place: f metres forward, d metres below the hip, o metres outward
function reach(l, k, f, d, o, toe) { const r = clamp(Math.hypot(f, d), 0.2, L1 + L2 - 0.004), knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - r * r) / (2 * L1 * L2), -1, 1)), a = Math.atan2(f, d) + Math.acos(clamp((L1 * L1 + r * r - L2 * L2) / (2 * L1 * r), -1, 1)); to(l.a, k, a, 0, Math.atan2(o, d)); to(l.b, k, -knee); to(l.c, k, knee - a + toe, 0, -Math.atan2(o, d)); }
export function pose(g, p, dt, { seat, hold, work, steer = 0, gest, beat = 0, lift = 0, face, aim, talk, duck, load } = {}) { gest ||= p.gest; H = Math.min(dt, 0.04);
  const u = g.userData, k = 1 - Math.exp(-dt * 15), t = (u.t += dt), { hips, torso, head, arms, legs } = u;
  // which way the feet go, seen from the body itself: forward, backward and sideways are all different steps
  const pos = g.position, yaw = g.rotation.y; if (u.at && dt > 0 && u.at.p === g.parent && Math.hypot(pos.x - u.at.x, pos.z - u.at.z) < 1) { const dx = (pos.x - u.at.x) / dt, dz = (pos.z - u.at.z) / dt, s = Math.sin(yaw), c = Math.cos(yaw), q = 1 - Math.exp(-dt * 12); u.vf += (-dx * s - dz * c - u.vf) * q; u.vs += (dx * c - dz * s - u.vs) * q; } else u.vf = u.vs = 0; u.at = { x: pos.x, z: pos.z, p: g.parent };
  const said = Math.min(p.move || 0, 6); let vf = u.vf, vs = u.vs, sp = Math.hypot(vf, vs); if (sp > said * 1.3 + 0.2 || sp < said * 0.4) { const m = said / (sp || 1); if (sp < 0.3) { vf = said; vs = 0; } else { vf *= m; vs *= m; } sp = said; } if (p.stun > 0 || seat) sp = 0;
  const dy = wrap(yaw - u.was); u.was = yaw; const spin = clamp(dy / Math.max(dt, 0.004), -5, 5); u.lean += (spin * 0.05 - u.lean) * Math.min(1, dt * 7); u.step += ((sp < 0.4 && Math.abs(spin) > 0.8 ? 1 : 0) - u.step) * Math.min(1, dt * 6);
  const amp = Math.min(1, sp / 1.6), runs = clamp((sp - 3) / 2.4, 0, 1), beatHz = sp > 0.15 ? 0.95 + sp * 0.36 : 1.6 * u.step; u.walk = (u.walk + beatHz * dt * 6.2832) % 6.2832e3;
  const w = u.walk, s = Math.sin(w), stand = 0.6 - runs * 0.2, stride = clamp((sp * stand) / Math.max(0.6, beatHz) / 2, 0, 0.4), dirF = sp > 0.1 ? vf / (sp || 1) : 1, dirS = sp > 0.1 ? vs / (sp || 1) : 0;
  if (p.act !== u.act) { u.act = p.act; u.swing = 1; } u.swing = Math.max(0, u.swing - dt * 3); const hit = Math.sin(u.swing ** 1.4 * Math.PI);
  u.mask.visible = !!p.mask; if ((u.wink -= dt) < 0) u.wink = 1.6 + Math.random() * 3.4; u.lids.visible = u.wink < 0.11 || p.stun > 0.3 || !!p.dead; u.kick = Math.max(0, (u.kick || 0) - dt * 6); u.lips.visible = !!(talk ?? p.say) && !p.mask && !(p.stun > 0); if (u.lips.visible) u.lips.scale.y = 0.25 + Math.abs(Math.sin(t * 14) * 0.6 + Math.sin(t * 8.3) * 0.5); u.duck += ((duck ? 1 : 0) - u.duck) * Math.min(1, dt * 9); u.acc += ((vf - u.vo) / Math.max(dt, 0.004) - u.acc) * Math.min(1, dt * 9); u.vo = vf; const rush = clamp(u.acc, -14, 14) * 0.012; if (u.hurt) { const r = u.hurt; u.hurt = 0; torso.userData.sv[0] += 9 * r; torso.userData.sv[1] += (Math.random() - 0.5) * 16 * r; head.userData.sv[0] += 11 * r; for (const l of arms) l.a.userData.sv[2] += l.s * 9 * r; }
  { const q = u.hand.position, a = aim && !(p.stun > 0) ? 1 : 0, pit = p.pitch || 0; q.y += (0.24 + a * (0.27 + Math.sin(pit) * 0.55) - q.y) * k; q.z += (-0.46 - a * (0.2 - u.kick * 0.09) - q.z) * k; q.x += (a * 0.1 - q.x) * k; u.hand.rotation.x += ((a ? pit * 0.8 + u.kick * 0.25 : 0) - u.hand.rotation.x) * k; }
  if ((u.lookT -= dt) < 0) { u.lookT = 0.6 + Math.random() * 2.4; u.look = Math.random() < 0.5 ? [0, 0] : [(Math.random() - 0.5) * 0.028, (Math.random() - 0.5) * 0.012]; } for (const e of u.eyes) { e.position.x += ((e === u.eyes[0] ? -0.095 : 0.095) + u.look[0] - e.position.x) * Math.min(1, dt * 18) * 0.6; e.position.y += (u.look[1] - e.position.y) * Math.min(1, dt * 18); }
  if (u.air && !p.air) u.drop = 1; u.air = p.air; u.drop = Math.max(0, u.drop - dt * 3.6); const land = Math.sin(u.drop * Math.PI);
  let y = HIP - 0.018 - amp * 0.022 - land * 0.15 + Math.sin(t * 1.9) * 0.004, lean = -clamp(vf, -3, 6) * 0.03 * amp - runs * 0.1;
  const G = (i) => gest && GEST[gest]?.(i, t, beat);
  if (!(p.stun > 0) && u.down) { u.down = 0; hips.position.z = 0; } if (p.stun > 0) {
    u.down += dt; const go = Math.min(1, u.down / 0.42), hop = u.down > 0.42 ? Math.abs(Math.sin((u.down - 0.42) * 9)) * Math.exp(-(u.down - 0.42) * 6) : 0; if (u.down < 0.9 || p.dead) { // thrown off the feet: backwards, arms in the air, one bounce, then still
      hips.rotation.set(1.5 * go * go - hop * 0.12, 0, Math.sin(go * 3) * 0.14); hips.position.y = HIP + (0.19 - HIP) * go ** 1.7 + Math.sin(go * Math.PI) * 0.16 + hop * 0.13; hips.position.z = go * 0.55; to(torso, k, -0.25 * (1 - go) + hop * 0.3); to(head, k, -0.5 * (1 - go) + 0.12, 0.35 * go); arms.forEach((l) => { to(l.a, k, 1.9 + go * 0.7 - hop, 0, l.s * (0.5 + go * 0.75)); to(l.b, k, 0.5 - go * 0.3); }); legs.forEach((l, i) => { to(l.a, k, (1 - go) * (i ? 1.3 : 0.8) + hop * 0.4 + 0.06, 0, l.s * 0.16); to(l.b, k, -(1 - go) * 0.9 - hop * 0.5 - (i ? 0.35 : 0.04)); to(l.c, k, -0.3); }); return; }
    const f = p.dead ? 0 : Math.sin(t * 15) * Math.min(1, p.stun); y = 0.17 + (p.stun > 1 ? 0.25 : 0); to(hips, k, 1.42, 0, f * 0.08); to(torso, k, 0.14, f * 0.1); to(head, k, 0.3, f * 0.3);
    arms.forEach((l, i) => { to(l.a, k, 2.2 + f * 0.6 * (i ? 1 : -1), 0, (i ? 1 : -1) * 0.8); to(l.b, k, 0.7); }); legs.forEach((l, i) => { to(l.a, k, 0.3 + f * 0.5 * (i ? 1 : -1), 0, (i ? 1 : -1) * 0.15); to(l.b, k, -0.8); to(l.c, k, 0); });
  } else if (seat) {
    y = 0.17; to(hips, k, 0); to(torso, k, 0.05, -steer * 0.1, -steer * 0.05); to(head, k, (p.pitch || 0) * 0.7 + Math.sin(t * 0.9) * 0.02, face ?? clamp(-steer * 0.35 + Math.sin(t * 0.45) * 0.12, -0.8, 0.8), 0);
    if (seat === 'crew') to(torso, k, -0.08 + Math.sin(t * 1.7) * 0.012);
    arms.forEach((l, i) => { const q = G(i); if (q) { to(l.a, k, ...q[0]); to(l.b, k, ...q[1]); return; } if (seat === 'crew') { to(l.a, k, hold ? 0.95 : 0.55, 0, (i ? -1 : 1) * 0.1); to(l.b, k, hold ? 0.6 : 0.75); } else { to(l.a, k, 0.92 + (i ? 1 : -1) * steer * 0.32, 0, (i ? -1 : 1) * 0.18); to(l.b, k, 0.55 - (i ? 1 : -1) * steer * 0.12); } });
    legs.forEach((l, i) => { to(l.a, k, 1.46, 0, (i ? 1 : -1) * 0.09); to(l.b, k, -1.2 - (seat !== 'crew' && i ? Math.sin(t * 0.8) * 0.05 : 0)); to(l.c, k, -0.1); });
  } else {
    // the weight goes from foot to foot; hips and shoulders turn against each other
    y -= u.duck * 0.3; y += (Math.abs(Math.cos(w)) - 0.5) * (0.028 + runs * 0.035) * amp; hips.position.x += (s * 0.018 * amp + Math.sin(t * 0.55) * 0.012 * (1 - amp) - hips.position.x) * k;
    to(hips, k, lean - rush + (work ? -0.14 : 0) - land * 0.18 - u.duck * 0.3, s * 0.1 * amp * dirF, u.lean * amp - s * 0.03 * amp - dirS * 0.07 * amp); to(torso, k, (p.pitch || 0) * 0.22 - rush * 1.4 + (aim ? u.kick * 0.13 : 0) - u.duck * 0.22 + Math.sin(t * 1.9) * 0.014 + (hold ? 0.03 : 0), -s * 0.2 * amp * dirF, s * 0.03 * amp - Math.sin(t * 0.55) * 0.012);
    const idle = sp < 0.2 && !work && !gest; to(head, k, (p.pitch || 0) * 0.6 - lean * 0.8, s * 0.09 * amp + (idle ? Math.sin(t * 0.6) * 0.18 + Math.sin(t * 0.23) * 0.12 : 0) + clamp(spin * 0.06, -0.3, 0.3), -u.lean * 0.6); if (gest === 'no') to(head, k, 0, Math.sin(t * 8) * 0.45); if (gest === 'thumb') to(head, k, Math.sin(t * 7) * 0.16);
    legs.forEach((l, i) => {
      if (p.air) { to(l.a, k, i ? 0.75 : 0.15, 0, l.s * 0.06); to(l.b, k, i ? -1.05 : -0.5); to(l.c, k, -0.35); return; }
      const ph = (((w / 6.2832 + (i ? 0.5 : 0)) % 1) + 1) % 1, on = ph < stand, e = on ? 1 - 2 * (ph / stand) : -1 + 2 * ((q) => q * q * (3 - 2 * q))((ph - stand) / (1 - stand)), up = on ? 0 : Math.sin(((ph - stand) / (1 - stand)) * Math.PI), f = e * stride, high = up * (0.05 + 0.07 * amp + runs * 0.12) * Math.max(amp, u.step);
      // the hips lean, so what is forward and down for the leg is turned by the same angle
      const side = f * dirS + (work ? 0.03 : 0.012 * (1 - amp)) * l.s, fw = f * dirF + (work ? (i ? -0.1 : 0.12) : 0) + (idle ? l.s * 0.02 : 0), down = hips.position.y - 0.09 - high, tilt = -hips.rotation.x, ff = fw * Math.cos(tilt) - down * Math.sin(tilt), dd = down * Math.cos(tilt) + fw * Math.sin(tilt);
      reach(l, Math.min(1, dt * 26), ff, dd, side, -hips.rotation.x + (on ? Math.max(0, -e) * -0.35 * amp * dirF * (ph > stand * 0.8 ? 1 : 0) : (0.25 - up * 0.5) * amp)); });
    arms.forEach((l, i) => { const ws = (i ? -s : s) * dirF, q = G(i); if (q) { to(l.a, k, ...q[0]); to(l.b, k, ...q[1]); return; }
      if (aim) { if (load) { const r = Math.sin(t * 10); to(l.a, k, i ? 0.95 : 0.7 + r * 0.3, 0, i ? -0.2 : 0.45); to(l.b, k, i ? 0.9 : 1.1 + r * 0.35); return; } to(l.a, k, 1.5 + (p.pitch || 0) * 0.8 + u.kick * 0.4, 0, i ? -0.3 : 0.5); to(l.b, k, 0.06 + u.kick * 0.2); return; }
      if (work) { to(l.a, k, 1.15 + Math.sin(t * 9 + i * 2) * 0.2, 0, i ? -0.24 : 0.24); to(l.b, k, 0.55 + Math.sin(t * 9 + i * 2 + 1) * 0.2); }
      else if (hold) { to(l.a, k, 0.78 + lift + hit * 0.8 + s * 0.04 * amp, 0, i ? -0.2 : 0.2); to(l.b, k, 0.78 - hit * 0.5); }
      else if (p.air) { to(l.a, k, 0.5, 0, l.s * 1.1); to(l.b, k, 0.6); }
      else { to(l.a, k, ws * (0.62 + runs * 0.45) * amp + hit * (i ? 1.55 : 0.35) + Math.sin(t * 1.6 + i) * 0.02, 0, l.s * (0.11 + 0.04 * amp + Math.sin(t * 1.9) * 0.008)); to(l.b, k, 0.2 + (0.3 + runs * 0.95) * amp + Math.max(0, ws) * 0.35 * amp - hit * (i ? 0.1 : 0)); }
      });
  }
  hips.position.y += (y - hips.position.y) * Math.min(1, dt * 20);
}
