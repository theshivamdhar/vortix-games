// Building blocks for every picture: materials, rounded boxes, painted textures, people, tools and things.
import * as THREE from 'three';
import { mergeGeometries } from './vendor/addons.js';

const mats = new Map();
export const mat = (color, more = {}) => { const k = color + JSON.stringify(more); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, ...more })); return mats.get(k); };
export const STEEL = { metalness: 0.75, roughness: 0.32 }, GLOW = (c, k = 1) => ({ emissive: c, emissiveIntensity: k });
const shapes = new Map(), shape = (k, make) => { if (!shapes.has(k)) shapes.set(k, make()); return shapes.get(k); };
// a box with soft edges
export const round = (w, h, d, r = 0.04) => shape(`r${w},${h},${d},${r}`, () => {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), i = new THREE.Vector3();
  const at = (t, half) => { const s = Math.sign(t), a = Math.abs(t); return s * (a > 0.45 ? half : a > 0.2 ? half - r * 0.42 : half - r); };
  for (let k = 0; k < p.count; k++) {
    v.set(at(p.getX(k), w / 2), at(p.getY(k), h / 2), at(p.getZ(k), d / 2));
    i.set(THREE.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), THREE.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), THREE.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r));
    v.sub(i).normalize(); n.setXYZ(k, v.x, v.y, v.z); p.setXYZ(k, i.x + v.x * r, i.y + v.y * r, i.z + v.z * r);
  }
  return g;
});
const asMat = (m) => (m.isMaterial || Array.isArray(m) ? m : mat(m));
export const add = (geometry, m, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geometry, asMat(m)); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; parent?.add(o); return o; };
export const box = (w, h, d, m, x, y, z, parent, r = 0.03) => add(r ? round(w, h, d, r) : shape(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m, x, y, z, parent);
export const tube = (r, h, m, x, y, z, parent, top = r, rx = 0, rz = 0, n = 20) => add(shape(`t${r},${h},${top},${n}`, () => new THREE.CylinderGeometry(top, r, h, n)), m, x, y, z, parent, rx, 0, rz);
export const ball = (r, m, x, y, z, parent) => add(shape(`s${r}`, () => new THREE.SphereGeometry(r, 20, 14)), m, x, y, z, parent);
export const ring = (r, t, m, x, y, z, parent, rx = 0, ry = 0) => add(shape(`o${r},${t}`, () => new THREE.TorusGeometry(r, t, 12, 30)), m, x, y, z, parent, rx, ry);
export const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
export function drawn(w, h, paint, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
// everything that never moves becomes a few big pieces, which is much quicker to draw
export function bake(g) {
  g.updateMatrixWorld(true);
  const home = g.matrixWorld.clone().invert(), lots = new Map(), old = [];
  g.traverse((o) => { if (!o.isMesh || o.userData.live) return; for (let p = o.parent; p && p !== g; p = p.parent) if (p.userData.live) return; if (Array.isArray(o.material)) return; const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(home.clone().multiply(o.matrixWorld)); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); const key = o.material.uuid + o.castShadow; if (!lots.has(key)) lots.set(key, { m: o.material, cast: o.castShadow, list: [] }); lots.get(key).list.push(geo); old.push(o); });
  for (const o of old) o.removeFromParent();
  for (const { m, cast, list } of lots.values()) { const o = new THREE.Mesh(mergeGeometries(list), m); o.castShadow = cast; o.receiveShadow = true; g.add(o); }
  return g;
}
const noiseDots = (g, w, h, n, dark, light) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? dark : light; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } };
export const PAINT = {
  floor: () => drawn(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { const x = i * 64; for (let k = 0; k < 2; k++) { const y = ((i % 2) * 128 + k * 256) % 512; g.fillStyle = `hsl(${25 + Math.random() * 6} ${38 + Math.random() * 10}% ${30 + Math.random() * 9}%)`; g.fillRect(x, y, 63, 255); if (y + 255 > 512) g.fillRect(x, y - 512, 63, 255); } for (let l = 0; l < 26; l++) { g.strokeStyle = `rgba(30,14,4,${0.05 + Math.random() * 0.16})`; g.beginPath(); const a = x + 3 + Math.random() * 57; g.moveTo(a, 0); g.bezierCurveTo(a + 4, 170, a - 4, 340, a, 512); g.stroke(); } g.fillStyle = '#1c0f07'; g.fillRect(x + 62, 0, 2, 512); } noiseDots(g, w, h, 900, '#0002', '#fff1'); }, [2.4, 6]),
  wood: () => drawn(256, 256, (g, w, h) => { g.fillStyle = '#a8713f'; g.fillRect(0, 0, w, h); for (let l = 0; l < 90; l++) { g.strokeStyle = `rgba(70,35,10,${0.05 + Math.random() * 0.18})`; g.lineWidth = 0.6 + Math.random() * 2; g.beginPath(); const a = Math.random() * 256; g.moveTo(0, a); g.bezierCurveTo(80, a + 7, 170, a - 7, 256, a); g.stroke(); } }, [1, 1]),
  wall: () => drawn(256, 256, (g, w, h) => { g.fillStyle = '#e9d9b8'; g.fillRect(0, 0, w, h); for (let x = 0; x < 256; x += 32) { g.fillStyle = '#d9c59c'; g.fillRect(x, 0, 14, h); g.fillStyle = '#b99c6a'; g.fillRect(x + 30, 0, 1.5, h); } g.fillStyle = '#c9703a'; for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { g.save(); g.translate(x + 32, y + 32); g.rotate(0.785); g.fillRect(-5, -5, 10, 10); g.restore(); } noiseDots(g, w, h, 500, '#5c3b1522', '#fff3'); }, [6, 1.5]),
  tile: () => drawn(256, 256, (g, w, h) => { g.fillStyle = '#7d8a90'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(195 ${14 + Math.random() * 10}% ${78 + Math.random() * 12}%)`; g.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29); } }, [1, 1]),
  body: () => drawn(512, 256, (g, w, h) => { g.fillStyle = '#efe5cc'; g.fillRect(0, 0, w, h); noiseDots(g, w, h, 1500, '#8a6a4418', '#ffffff30'); for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, l = 10 + Math.random() * 50, c = g.createLinearGradient(0, y, 0, y + l); c.addColorStop(0, '#8a4a1c40'); c.addColorStop(1, '#8a4a1c00'); g.fillStyle = c; g.fillRect(x, y, 2 + Math.random() * 3, l); } }, [1, 1]),
  tread: () => drawn(128, 128, (g, w, h) => { g.fillStyle = '#8b9096'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0c5ca'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.save(); g.translate(x * 32 + 16, y * 32 + 16); g.rotate((x + y) % 2 ? 0.785 : -0.785); g.fillRect(-10, -2.5, 20, 5); g.restore(); } }, [3, 1]),
  hazard: () => drawn(128, 32, (g) => { g.fillStyle = '#f2b705'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#17171a'; for (let x = -32; x < 128; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 32, 0); g.lineTo(x + 48, 0); g.lineTo(x + 16, 32); g.fill(); } }, [2, 1]),
};
export const sign = (text, w, h, bg = '#17171a', fg = '#fff', font = 60) => new THREE.MeshStandardMaterial({ roughness: 0.6, map: drawn(1024, Math.round((1024 * h) / w), (g, a, b) => { g.scale(2, 2); a /= 2; b /= 2; g.fillStyle = bg; g.fillRect(0, 0, a, b); g.strokeStyle = fg; const e = b < 90 ? 3 : 10; g.lineWidth = b < 90 ? 2.5 : 8; g.strokeRect(e, e, a - e * 2, b - e * 2); font = Math.min(font, b * 0.62); g.fillStyle = fg; g.font = `900 ${font}px "Arial Black", system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; const lines = text.split('\n'); lines.forEach((l, i) => g.fillText(l, a / 2, b / 2 + (i - (lines.length - 1) / 2) * font * 1.1, a - 40)); }) });
export function tagSprite(text, color = '#fff') {
  const t = drawn(320, 64, (g) => { g.font = '900 34px system-ui'; g.textAlign = 'center'; g.lineWidth = 9; g.strokeStyle = '#000c'; g.lineJoin = 'round'; g.strokeText(text, 160, 44); g.fillStyle = color; g.fillText(text, 160, 44); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true })); s.scale.set(1.3, 0.26, 1); return s;
}

// ---------- people: blocky, with elbows and knees ----------
export const SUITS = [0xffc928, 0xff5a8a, 0x3ddc84, 0xa66bff, 0xff7b2e, 0x39b8ff, 0xf2f2f2, 0xe23b3b], SKINS = [0xf6cfa4, 0xe0a872, 0xb97a4a, 0x7d4a2a, 0xffdf6b, 0x8fd18a], HATS = ['chef', 'cowboy', 'beanie', 'cap', 'helmet', 'bucket', 'none'], FACES = ['smile', 'cool', 'shock', 'angry', 'dizzy'];
export const cleanLook = (l = {}) => ({ suit: (l.suit | 0) % SUITS.length, skin: (l.skin | 0) % SKINS.length, hat: (l.hat | 0) % HATS.length, face: (l.face | 0) % FACES.length });
const faces = new Map();
function faceMat(face, skin) {
  const k = `${face},${skin}`; if (faces.has(k)) return faces.get(k);
  const map = drawn(256, 256, (g) => {
    g.fillStyle = `#${skin.toString(16).padStart(6, '0')}`; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ff6a6a30'; for (const x of [48, 208]) { g.beginPath(); g.ellipse(x, 158, 24, 14, 0, 0, 7); g.fill(); }
    const eye = (x, r = 21) => { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, 112, r * 0.9, r * 1.15, 0, 0, 7); g.fill(); g.fillStyle = '#17131c'; g.beginPath(); g.ellipse(x + (x < 128 ? 3 : -3), 115, r * 0.5, r * 0.68, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + (x < 128 ? 7 : 1), 107, 4, 0, 7); g.fill(); };
    g.strokeStyle = '#2a1712'; g.lineCap = 'round'; g.lineWidth = 9;
    const line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); g.stroke(); };
    if (face === 'cool') { g.fillStyle = '#101014'; g.beginPath(); g.roundRect(44, 88, 76, 46, 14); g.roundRect(136, 88, 76, 46, 14); g.fill(); g.fillRect(112, 96, 32, 9); g.fillStyle = '#ffffff55'; g.fillRect(56, 96, 20, 7); g.fillRect(148, 96, 20, 7); line(92, 178, 140, 200, 170, 170); }
    else if (face === 'dizzy') { for (const x of [86, 170]) { line(x - 14, 98, x, 112, x + 14, 126); line(x + 14, 98, x, 112, x - 14, 126); } g.fillStyle = '#5a1c1c'; g.beginPath(); g.ellipse(128, 184, 24, 16, 0, 0, 7); g.fill(); g.fillStyle = '#ff7b8a'; g.fillRect(126, 186, 18, 24); }
    else { eye(86, face === 'shock' ? 27 : 21); eye(170, face === 'shock' ? 27 : 21);
      if (face === 'smile') { line(66, 78, 86, 68, 106, 78); line(150, 78, 170, 68, 190, 78); g.fillStyle = '#5a1c1c'; g.beginPath(); g.moveTo(88, 168); g.quadraticCurveTo(128, 226, 168, 168); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(98, 168, 60, 9); }
      if (face === 'shock') { line(64, 62, 86, 52, 108, 62); line(148, 62, 170, 52, 192, 62); g.fillStyle = '#5a1c1c'; g.beginPath(); g.ellipse(128, 190, 17, 23, 0, 0, 7); g.fill(); }
      if (face === 'angry') { g.lineWidth = 13; line(62, 74, 86, 82, 110, 94); line(194, 74, 170, 82, 146, 94); g.lineWidth = 9; line(90, 196, 128, 168, 166, 196); } }
  });
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.65 }); faces.set(k, m); return m;
}
function hat(kind, suit, g) {
  if (kind === 'chef') { tube(0.23, 0.16, 0xffffff, 0, 0.06, 0, g); for (let i = 0; i < 6; i++) ball(0.14, 0xffffff, Math.cos(i) * 0.12, 0.2, Math.sin(i) * 0.12, g); ball(0.17, 0xffffff, 0, 0.26, 0, g); }
  if (kind === 'cowboy') { tube(0.42, 0.035, 0x7a4a24, 0, 0, 0, g); tube(0.23, 0.22, 0x7a4a24, 0, 0.12, 0, g, 0.19); tube(0.235, 0.05, 0x2b1a0f, 0, 0.04, 0, g); }
  if (kind === 'beanie') { box(0.5, 0.2, 0.5, suit, 0, 0.05, 0, g, 0.09); box(0.52, 0.08, 0.52, 0xffffff, 0, -0.05, 0, g, 0.03); ball(0.08, 0xffffff, 0, 0.2, 0, g); }
  if (kind === 'cap') { box(0.5, 0.17, 0.5, 0x23283a, 0, 0.04, 0, g, 0.08); box(0.42, 0.04, 0.26, 0x23283a, 0, -0.03, -0.34, g, 0.02); box(0.16, 0.1, 0.03, suit, 0, 0.05, -0.25, g, 0.01); }
  if (kind === 'helmet') { ball(0.33, 0xf2b705, 0, -0.04, 0, g).scale.y = 0.8; tube(0.37, 0.03, 0xf2b705, 0, -0.06, -0.04, g); box(0.07, 0.05, 0.6, 0xffffff, 0, 0.21, 0, g, 0.02); }
  if (kind === 'bucket') { tube(0.27, 0.26, mat(0xaab2ba, STEEL), 0, 0.08, 0, g, 0.2); ring(0.27, 0.015, mat(0xaab2ba, STEEL), 0, -0.05, 0, g, Math.PI / 2); }
}
export function gasMask(g, k = 1) { // a rubber face with two round windows and two filters; looks to -z
  const r = mat(0x2b3038, { roughness: 0.75 }), d = mat(0x15171b, { roughness: 0.8 }), f = mat(0x35c8ff, { roughness: 0.35 }), q = group(g); q.scale.setScalar(k);
  box(0.42, 0.4, 0.07, r, 0, 0.1, 0, q, 0.03); box(0.2, 0.17, 0.12, r, 0, 0, -0.06, q, 0.05); tube(0.05, 0.05, d, 0, -0.01, -0.13, q, 0.05, Math.PI / 2);
  for (const s of [-1, 1]) { ring(0.082, 0.02, d, s * 0.1, 0.165, -0.04, q); tube(0.08, 0.02, mat(0x9fe0ff, { roughness: 0.03, metalness: 0.4 }), s * 0.1, 0.165, -0.035, q, 0.08, Math.PI / 2); tube(0.072, 0.1, f, s * 0.17, -0.02, -0.08, q, 0.072, Math.PI / 2, s * -0.5); tube(0.05, 0.104, d, s * 0.17, -0.02, -0.083, q, 0.05, Math.PI / 2, s * -0.5); }
  return q;
}
// what arms do when people talk to each other: [upper arm], [lower arm] for the left (0) and the right (1) side
const GEST = {
  five: (i) => i && [[2.35, 0, 0.05], [0.25]], wave: (i, t) => i && [[2.7, 0, 0.3 + Math.sin(t * 11) * 0.35], [0.35]], thumb: (i) => i && [[1.2, 0, -0.1], [0.85]], point: (i) => i && [[1.5, 0, 0], [0.03]], help: (i, t) => [[2.8, 0, (i ? 1 : -1) * (0.35 + Math.sin(t * 13) * 0.3)], [0.2]],
  give: (i) => [[1.3, 0, i ? -0.2 : 0.2], [0.15]], take: (i) => [[1.15, 0, i ? -0.16 : 0.16], [0.35]], offer: (i) => i && [[1.0, 0, -0.18], [0.32]], shake: (i, t, b) => i && [[1.12 + (b > 1.1 && b < 3.1 ? Math.sin(b * 12) * 0.16 : 0), 0, -0.2], [0.26]],
  arms: (i) => [[0.72, 0, i ? -0.72 : 0.72], [1.45]], think: (i, t) => (i ? [[1.0, 0, -0.45], [1.95 + Math.sin(t * 2) * 0.05]] : [[0.6, 0, 0.65], [1.4]]), no: (i) => [[0.55, 0, (i ? 1 : -1) * 0.7], [1.0]],
};
export function person(l, ghost) { // the face looks to -z
  const look = cleanLook(l), suit = mat(SUITS[look.suit], { roughness: 0.62 }), dark = mat(0x2a2d36), skin = SKINS[look.skin], glove = mat(0x4aa3e0, { roughness: 0.5 });
  const g = group(), hips = group(g, 0, 0.72, 0), torso = group(hips);
  box(0.56, 0.6, 0.32, suit, 0, 0.32, 0, torso, 0.07); box(0.57, 0.09, 0.335, dark, 0, 0.07, 0, torso, 0.03); box(0.1, 0.07, 0.35, mat(0xd8a531, STEEL), 0, 0.07, 0, torso, 0.02);
  box(0.025, 0.46, 0.33, mat(0xffffff, { roughness: 0.4 }), 0, 0.36, 0, torso, 0.01); box(0.15, 0.13, 0.03, mat(0xffffff), 0.15, 0.44, -0.165, torso, 0.01); box(0.09, 0.05, 0.035, mat(0x1fa8ff, GLOW(0x0a6ab0, 0.5)), 0.15, 0.44, -0.17, torso, 0.01);
  const pack = group(torso); box(0.34, 0.36, 0.14, mat(0x3b4252), 0, 0.36, 0.22, pack, 0.05); for (const x of [-0.08, 0.08]) tube(0.07, 0.34, mat(0x9aa3b2, STEEL), x, 0.38, 0.31, pack);
  const head = group(torso, 0, 0.64, 0), skull = box(0.48, 0.46, 0.46, skin, 0, 0.23, 0, head, 0.1);
  const front = add(shape('face', () => { const f = new THREE.PlaneGeometry(0.4, 0.4); f.rotateY(Math.PI); return f; }), faceMat(FACES[look.face], skin), 0, 0.23, -0.234, head); front.castShadow = false; front.userData.live = true;
  const lids = group(head, 0, 0.255, -0.236); lids.userData.live = true; lids.visible = false; if (!['cool', 'dizzy'].includes(FACES[look.face])) for (const s of [-1, 1]) { const m = new THREE.Color(skin).multiplyScalar(0.93).getHex(); box(0.085, 0.09, 0.012, m, s * 0.066, 0, 0, lids, 0.006); box(0.08, 0.012, 0.016, 0x2a1712, s * 0.066, -0.034, 0, lids, 0); }
  const mask = group(head, 0, 0.13, -0.25); { gasMask(mask); const k = mat(0x17191e, { roughness: 0.9 }); for (const y of [0.02, 0.2]) box(0.51, 0.045, 0.5, k, 0, y, 0.25, mask, 0.01); } mask.userData.live = true; mask.visible = false;
  tube(0.1, 0.08, skin, 0, 0, 0, head); hat(HATS[look.hat], suit, group(head, 0, 0.47, 0));
  const limb = (x, y, w, up, low, end, endMat, forward) => { const a = group(null, x, y, 0); box(w, up + 0.05, w, suit, 0, -up / 2, 0, a, 0.05); const b = group(a, 0, -up, 0); box(w * 0.94, low + 0.04, w * 0.94, suit, 0, -low / 2, 0, b, 0.045); box(w * 1.12, end, w * (forward ? 1.75 : 1.12), endMat, 0, -low - end / 2 + 0.03, forward ? -0.06 : 0, b, 0.045); return { a, b }; };
  const arms = [-1, 1].map((s) => { const l = limb(s * 0.37, 0.55, 0.17, 0.25, 0.2, 0.16, glove); torso.add(l.a); return l; });
  const legs = [-1, 1].map((s) => { const l = limb(s * 0.145, 0, 0.21, 0.32, 0.27, 0.14, dark, true); hips.add(l.a); return l; });
  const hand = group(torso, 0, 0.28, -0.52);
  g.userData = { mask, pack, hips, torso, head, arms, legs, hand, lids, wink: Math.random() * 4, drop: 0, lean: 0, was: 0, walk: 0, act: 0, swing: 0, t: Math.random() * 9 };
  if (ghost) { const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); g.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o !== front; } }); }
  void skull;
  // each stiff part of the body becomes a few pieces, and only the big ones throw a shadow
  const joints = [hips, torso, head, hand, pack, ...arms.flatMap((l) => [l.a, l.b]), ...legs.flatMap((l) => [l.a, l.b])];
  g.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < 0.17) o.castShadow = false; } });
  for (const j of joints) j.userData.live = true; for (const j of joints) if (j !== hand) bake(j); if (!ghost) bake(mask);
  return g;
}
const to = (o, k, x, y = 0, z = 0) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
export function pose(g, p, dt, { seat, hold, work, steer = 0, gest, beat = 0, lift = 0 } = {}) { gest ||= p.gest;
  const u = g.userData, k = Math.min(1, dt * 14), t = (u.t += dt), sp = Math.min(p.move || 0, 6);
  u.walk += sp * dt * 1.9 * 1; if (p.act !== u.act) { u.act = p.act; u.swing = 1; } u.swing = Math.max(0, u.swing - dt * 3.4);
  const s = Math.sin(u.walk), amp = Math.min(1, sp / 3.2), hit = Math.sin(u.swing * Math.PI);
  const { hips, torso, head, arms, legs } = u; u.pack.visible = !seat; u.mask.visible = !!p.mask;
  if ((u.wink -= dt) < 0) u.wink = 1.6 + Math.random() * 3.4; u.lids.visible = u.wink < 0.11 || p.stun > 0.3;
  // squash when landing, stretch in the air, lean into a turn, and a body that is never quite still
  if (u.air && !p.air) u.drop = 1; u.air = p.air; u.drop = Math.max(0, u.drop - dt * 4.5); const sq = Math.sin(u.drop * Math.PI) * 0.16 - (p.air ? 0.05 : 0) - Math.sin(t * 2.1) * 0.008; hips.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
  const yaw = p.yaw ?? 0, dy = Math.atan2(Math.sin(yaw - u.was), Math.cos(yaw - u.was)); u.was = yaw; u.lean += (THREE.MathUtils.clamp(dy / Math.max(dt, 0.004), -4, 4) * 0.06 - u.lean) * Math.min(1, dt * 7);
  let y = 0.72 + Math.abs(Math.cos(u.walk)) * 0.07 * amp + Math.sin(t * 2.1) * 0.007 - u.drop * 0.1, lean = -sp * 0.036;
  if (p.stun > 0) {
    const f = Math.sin(t * 19); y = 0.22 + (p.stun > 1 ? 0.4 : 0); to(hips, k, 1.45, 0, f * 0.15); to(torso, k, 0.1); to(head, k, 0.3, f * 0.4);
    arms.forEach((l, i) => { to(l.a, k, 2.4 + f * 0.7 * (i ? 1 : -1), 0, i ? 0.8 : -0.8); to(l.b, k, 0.5); }); legs.forEach((l, i) => { to(l.a, k, 0.5 + f * 0.8 * (i ? 1 : -1)); to(l.b, k, -0.9); });
  } else if (seat) {
    y = 0.16; to(hips, k, 0); to(torso, k, 0.06, 0, -steer * 0.06); to(head, k, p.pitch * 0.7, 0, 0);
    if (seat === 'crew') { to(torso, k, -0.08 + Math.sin(t * 1.7) * 0.01); arms.forEach((l, i) => { const G = gest && GEST[gest]?.(i, t, beat); if (G) { to(l.a, k, ...G[0]); to(l.b, k, ...G[1]); return; } to(l.a, k, hold ? 1 : 0.62, 0, (i ? -1 : 1) * 0.12); to(l.b, k, hold ? 0.55 : 0.5); }); } else arms.forEach((l, i) => { to(l.a, k, 1.15 + (i ? 1 : -1) * steer * 0.3, 0, (i ? -1 : 1) * 0.16); to(l.b, k, 0.35); }); legs.forEach((l) => { to(l.a, k, 1.5); to(l.b, k, -1.1); });
  } else {
    to(hips, k, lean + (work ? -0.3 : 0), s * 0.06 * amp, u.lean * amp - s * 0.035 * amp); to(torso, k, p.pitch * 0.2 + Math.sin(t * 2.1) * 0.012, -s * 0.17 * amp, s * 0.05 * amp); to(head, k, p.pitch * 0.65 + Math.abs(s) * 0.05 * amp, s * 0.1 * amp + (sp < 0.2 && !work ? Math.sin(t * 0.7) * 0.16 : 0), -u.lean * 0.5);
    legs.forEach((l, i) => { const w = i ? s : -s, lift = Math.max(0, Math.cos(u.walk + (i ? 0 : Math.PI))); if (p.air) { to(l.a, k, i ? 0.9 : 0.2); to(l.b, k, -1.1); } else { to(l.a, k, w * 0.85 * amp + (work ? (i ? 0.7 : -0.3) : 0)); to(l.b, k, -lift * 0.95 * amp - (work ? 0.35 : 0)); } });
    if (gest === 'no') to(head, k, 0, Math.sin(t * 8) * 0.45); if (gest === 'thumb') to(head, k, Math.sin(t * 7) * 0.16);
    arms.forEach((l, i) => { const w = i ? -s : s, G = gest && GEST[gest]?.(i, t, beat); if (G) { to(l.a, k, ...G[0]); to(l.b, k, ...G[1]); return; }
      if (work) { to(l.a, k, 1.35 + Math.sin(t * 13 + i) * 0.16, 0, i ? -0.2 : 0.2); to(l.b, k, 0.25); }
      else if (hold) { to(l.a, k, 1.0 + lift + hit * 0.9 + s * 0.05 * amp, 0, i ? -0.28 : 0.28); to(l.b, k, 0.55 - hit * 0.5); }
      else if (p.air) { to(l.a, k, 0.6, 0, i ? 1.7 : -1.7); to(l.b, k, 0.4); }
      else { to(l.a, k, w * 0.95 * amp + (i ? hit * 2.2 : 0) + Math.sin(t * 1.6 + i) * 0.03, 0, (i ? 1 : -1) * (0.1 + 0.06 * amp + Math.sin(t * 2.1) * 0.012)); to(l.b, k, 0.2 + 0.75 * amp - (i ? hit * 0.2 : 0)); } });
  }
  hips.position.y += (y - hips.position.y) * k;
}

// ---------- things to carry ----------
export function thing(kind) {
  const g = group(), S = (c) => mat(c, STEEL), RED = mat(0xd3222a, { roughness: 0.35 });
  if (kind === 'sugar') { box(0.32, 0.4, 0.22, 0xe9e6dc, 0, 0, 0, g, 0.07); box(0.33, 0.13, 0.225, 0xf2b705, 0, 0, 0, g, 0.04); box(0.2, 0.06, 0.12, 0xe9e6dc, 0, 0.21, 0, g, 0.03); add(new THREE.PlaneGeometry(0.28, 0.12), sign('POWDER', 2.3, 1, '#f2b705', '#17171a', 90), 0, 0, 0.115, g); }
  if (kind === 'supply') { const w = mat(0x9a7446, { roughness: 0.9 }), d = mat(0x6b4a28, { roughness: 0.9 }); box(0.54, 0.36, 0.4, w, 0, 0, 0, g, 0.01); for (const y of [-0.16, 0.16]) box(0.57, 0.05, 0.43, d, 0, y, 0, g, 0.008); for (const s of [-1, 1]) box(0.05, 0.38, 0.43, d, s * 0.26, 0, 0, g, 0.008); add(new THREE.PlaneGeometry(0.34, 0.16), sign('LAB', 2.1, 1, '#17171a', '#35c8ff', 150), 0, 0, 0.206, g); for (let i = 0; i < 3; i++) tube(0.045, 0.16, mat(0x35c8ff, { roughness: 0.1 }), -0.14 + i * 0.14, 0.24, 0, g); }
  if (kind === 'duffel') { const c = mat(0x23262d, { roughness: 0.9 }); const b = tube(0.18, 0.7, c, 0, 0, 0, g, 0.18, 0, Math.PI / 2, 18); b.scale.z = 1.05; for (const x of [-0.34, 0.34]) ball(0.17, c, x, 0, 0, g).scale.x = 0.35; for (const x of [-0.16, 0.16]) ring(0.185, 0.014, 0x4b515c, x, 0, 0, g, 0, Math.PI / 2); for (const s of [-1, 1]) { const h = add(new THREE.TorusGeometry(0.14, 0.014, 6, 14, Math.PI), 0x4b515c, 0, 0.15, s * 0.07, g); void h; } box(0.6, 0.012, 0.03, mat(0xc9d0d8, STEEL), 0, 0.182, 0, g, 0); }
  if (kind === 'syrup') { tube(0.11, 0.3, mat(0xc96a16, { roughness: 0.12, transparent: true, opacity: 0.88 }), 0, -0.04, 0, g); tube(0.11, 0.08, mat(0xc96a16, { roughness: 0.12 }), 0, 0.14, 0, g, 0.045); tube(0.05, 0.07, 0xffffff, 0, 0.21, 0, g); tube(0.113, 0.14, 0xfff2cf, 0, -0.03, 0, g); }
  if (kind === 'dye') { ball(0.14, mat(0x149bff, { roughness: 0.08, transparent: true, opacity: 0.85, ...GLOW(0x0058c0, 0.7) }), 0, -0.02, 0, g); tube(0.045, 0.12, mat(0xdff4ff, { roughness: 0.1, transparent: true, opacity: 0.6 }), 0, 0.14, 0, g); tube(0.05, 0.05, 0x8a5a33, 0, 0.21, 0, g); }
  if (kind === 'tray' || kind === 'slab') { if (kind === 'tray') { box(0.62, 0.04, 0.42, S(0xb9c0c8), 0, -0.03, 0, g, 0.015); for (const z of [-0.2, 0.2]) box(0.62, 0.09, 0.02, S(0xb9c0c8), 0, 0, z, g, 0.008); for (const x of [-0.3, 0.3]) box(0.02, 0.09, 0.42, S(0xb9c0c8), x, 0, 0, g, 0.008); } box(0.57, 0.05, 0.37, mat(0x25b4ff, { roughness: 0.06, transparent: true, opacity: 0.86, ...GLOW(0x0a70d0, kind === 'tray' ? 1 : 0.45) }), 0, 0.012, 0, g, 0.015); }
  if (kind === 'nozzle') { box(0.055, 0.07, 0.2, 0xd3222a, 0, 0.03, 0, g, 0.02); box(0.045, 0.17, 0.06, 0x24272e, 0, -0.06, 0.08, g, 0.02); tube(0.018, 0.24, S(0xc6ccd4), 0, 0.02, -0.2, g, 0.022, -Math.PI / 2 - 0.25); box(0.02, 0.02, 0.13, S(0x9aa2aa), 0, -0.05, 0.0, g, 0.006); }
  if (kind === 'chicken') { const y = mat(0xffd84a, { roughness: 0.35 }), r = mat(0xe2382d, { roughness: 0.4 }); ball(0.1, y, 0, -0.06, 0.01, g).scale.set(0.9, 1.25, 1); tube(0.05, 0.17, y, 0, 0.09, -0.02, g, 0.035); ball(0.055, y, 0, 0.18, -0.03, g); add(new THREE.ConeGeometry(0.025, 0.08, 6), 0xff8a1a, 0, 0.175, -0.1, g, -Math.PI / 2); for (let i = 0; i < 3; i++) ball(0.022, r, 0, 0.235 - i * 0.006, -0.055 + i * 0.028, g); ball(0.022, r, 0, 0.13, -0.085, g); for (const s of [-1, 1]) { ball(0.014, 0x17171a, s * 0.035, 0.195, -0.07, g); const w = ball(0.055, y, s * 0.09, -0.04, 0.02, g); w.scale.set(0.35, 1.2, 0.8); tube(0.012, 0.13, 0xff8a1a, s * 0.04, -0.22, 0, g, 0.012); box(0.05, 0.012, 0.08, 0xff8a1a, s * 0.04, -0.285, -0.02, g, 0.004); } }
  if (kind === 'box') { box(0.34, 0.24, 0.2, mat(0xe8f6ff, { roughness: 0.08, transparent: true, opacity: 0.35 }), 0, 0, 0, g, 0.06); for (let i = 0; i < 16; i++) add(shape('gem', () => new THREE.OctahedronGeometry(0.06)), mat(0x2fc4ff, { roughness: 0.05, flatShading: true, ...GLOW(0x0a70d0, 0.8) }), Math.sin(i * 2.4) * 0.11, -0.07 + (i % 4) * 0.04, Math.cos(i * 1.7) * 0.05, g, i, i * 2); box(0.34, 0.04, 0.05, 0xf4f8ff, 0, 0.13, 0, g, 0.01); box(0.36, 0.018, 0.06, 0xd3222a, 0, 0.155, 0, g, 0.005); }
  if (kind === 'wrench') { box(0.05, 0.03, 0.34, S(0xc6ccd4), 0, 0, 0.03, g, 0.012); box(0.13, 0.034, 0.1, S(0xc6ccd4), 0, 0, -0.18, g, 0.015); box(0.05, 0.04, 0.06, 0x111111, 0, 0, -0.215, g, 0); box(0.055, 0.036, 0.16, RED, 0, 0, 0.13, g, 0.015); }
  if (kind === 'ext') { tube(0.11, 0.42, RED, 0, -0.04, 0, g); ball(0.11, RED, 0, 0.17, 0, g).scale.y = 0.6; tube(0.035, 0.09, S(0x333333), 0, 0.25, 0, g); box(0.04, 0.03, 0.18, S(0x222222), 0, 0.3, 0.03, g, 0.01); tube(0.022, 0.3, 0x111111, 0.1, 0.1, -0.08, g, 0.03, 0.5); box(0.14, 0.13, 0.01, 0xffffff, 0, 0, -0.112, g, 0); }
  if (kind === 'tire' || kind === 'flat') { const w = wheel(kind === 'flat'); if (kind === 'flat') w.scale.setScalar(0.88); w.rotation.y = Math.PI / 2; g.add(w); }
  if (kind === 'water' || kind === 'gas') { const c = kind === 'water' ? 0x2f7fe0 : 0xd8322a; box(0.28, 0.38, 0.38, mat(c, { roughness: 0.45 }), 0, -0.03, 0, g, 0.05); box(0.05, 0.05, 0.22, mat(c, { roughness: 0.45 }), 0, 0.2, 0.04, g, 0.02); for (const z of [-0.05, 0.14]) box(0.05, 0.08, 0.04, mat(c, { roughness: 0.45 }), 0, 0.16, z, g, 0.01); tube(0.035, 0.16, 0xf2d21a, 0, 0.2, -0.17, g, 0.025, -0.7); add(new THREE.PlaneGeometry(0.28, 0.16), sign(kind === 'water' ? 'WATER' : 'FUEL', 1.75, 1, kind === 'water' ? '#1c57a6' : '#7d130e', '#fff', 120), 0.142, -0.02, 0, g, 0, Math.PI / 2); add(new THREE.PlaneGeometry(0.28, 0.16), sign(kind === 'water' ? 'WATER' : 'FUEL', 1.75, 1, kind === 'water' ? '#1c57a6' : '#7d130e', '#fff', 120), -0.142, -0.02, 0, g, 0, -Math.PI / 2); }
  return bake(g);
}
export function wheel(flat) {
  const g = group(), rubber = mat(0x1a1a1d, { roughness: 0.95 }); // the axle is x
  ring(0.4, 0.15, rubber, 0, 0, 0, g, 0, Math.PI / 2).scale.set(1, flat ? 0.88 : 1, 1.05);
  tube(0.42, 0.27, rubber, 0, 0, 0, g, 0.42, 0, Math.PI / 2, 26); tube(0.29, 0.3, mat(0xc3c9d0, STEEL), 0, 0, 0, g, 0.29, 0, Math.PI / 2, 24); tube(0.09, 0.34, mat(0x8d949c, STEEL), 0, 0, 0, g, 0.09, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; tube(0.03, 0.33, 0x2b2e33, 0, Math.cos(a) * 0.18, Math.sin(a) * 0.18, g, 0.03, 0, Math.PI / 2, 8); }
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, b = box(0.27, 0.035, 0.06, rubber, 0, Math.cos(a) * 0.532, Math.sin(a) * 0.532, g, 0); b.rotation.x = a; }
  return g;
}
// ---------- things on the road ----------
export function roadThing(kind) {
  const g = group();
  if (kind.startsWith('rock')) { const r = [0.55, 0.85, 1.2][+kind[4]], q = new THREE.IcosahedronGeometry(r * 1.06, 2), p = q.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.09 * Math.sin(v.x * 9 / r + r * 7) * Math.cos(v.y * 7 / r) + 0.07 * Math.sin(v.z * 8 / r + 2); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z); } q.computeVertexNormals(); add(q, mat([0x8a8078, 0x7a716a, 0x6d655f][+kind[4]], { roughness: 0.95, flatShading: true }), 0, 0, 0, g); }
  if (kind === 'hay') { const h = mat(0xe8c25a, { roughness: 1 }); box(1.24, 0.9, 1.24, h, 0, 0, 0, g, 0.07); for (const x of [-0.32, 0.32]) box(0.05, 0.92, 1.26, 0xb5803a, x, 0, 0, g, 0.01); for (let i = 0; i < 16; i++) { const s = box(0.03, 0.03, 0.34, i % 2 ? 0xf5dc8a : 0xcfa040, Math.sin(i * 3) * 0.5, (i % 2 ? 1 : -1) * 0.45, Math.cos(i * 5) * 0.45, g, 0); s.rotation.y = i; } }
  if (kind === 'mailbox') { box(0.1, 1, 0.1, 0x8a5a33, 0, -0.1, 0, g, 0.02); box(0.26, 0.18, 0.48, 0x35a4ff, 0, 0.42, 0, g, 0.03); tube(0.13, 0.48, 0x35a4ff, 0, 0.5, 0, g, 0.13, Math.PI / 2); box(0.02, 0.2, 0.06, 0xe2382d, 0.15, 0.62, 0.05, g, 0); }
  if (kind === 'bin') { tube(0.26, 0.76, mat(0x8a949e, STEEL), 0, -0.07, 0, g, 0.31); for (const y of [-0.25, 0.1]) ring(0.29, 0.015, mat(0x6c757e, STEEL), 0, y, 0, g, Math.PI / 2); tube(0.33, 0.06, mat(0xa3adb7, STEEL), 0, 0.34, 0, g); box(0.16, 0.05, 0.05, 0x3a4048, 0, 0.4, 0, g, 0.01); }
  if (kind.startsWith('car')) { // the nose looks to -z
    const n = +kind[3], paint = mat([0xe2483d, 0x2f8f9e, 0xf0b52e][n], { metalness: 0.35, roughness: 0.28 }), gl = mat(0x1b2936, { roughness: 0.05, metalness: 0.4 }), w = [1.86, 1.96, 1.76][n], l = [4.2, 4.7, 3.7][n];
    box(w, 0.52, l, paint, 0, -0.14, 0, g, 0.16); box(w + 0.04, 0.16, l + 0.06, 0x202329, 0, -0.36, 0, g, 0.06);
    if (n === 1) { box(w - 0.12, 0.62, 1.5, gl, 0, 0.42, -0.55, g, 0.14); box(w - 0.16, 0.08, 1.25, paint, 0, 0.74, -0.5, g, 0.04); for (const s of [-1, 1]) box(0.1, 0.34, 2, paint, s * (w / 2 - 0.05), 0.26, 1.3, g, 0.03); box(w, 0.34, 0.1, paint, 0, 0.26, 2.3, g, 0.03); for (let i = 0; i < 3; i++) box(0.5, 0.42, 0.5, 0xb27b43, -0.55 + i * 0.55, 0.3, 1.2 + (i % 2) * 0.5, g, 0.02); }
    else { box(w - 0.18, 0.56, l * 0.52, gl, 0, 0.38, 0.15, g, 0.17); box(w - 0.24, 0.08, l * 0.4, paint, 0, 0.67, 0.18, g, 0.04); if (!n) { box(0.7, 0.3, 1, 0x7a4a24, 0, 0.86, 0.2, g, 0.05); box(0.5, 0.2, 0.7, 0x4c7a34, 0.1, 1.08, 0.2, g, 0.05); } }
    for (const s of [-1, 1]) { box(0.36, 0.16, 0.06, mat(0xfff3c4, GLOW(0xffe9a0, 1.8)), s * w * 0.34, -0.06, -l / 2 - 0.01, g, 0.02); box(0.34, 0.14, 0.06, mat(0xff2a1a, GLOW(0xff2a1a, 1)), s * w * 0.35, -0.04, l / 2 + 0.01, g, 0.02); for (const z of [-0.31, 0.31]) { tube(0.35, 0.26, 0x141416, s * (w / 2 - 0.08), -0.4, z * l, g, 0.35, 0, Math.PI / 2); tube(0.19, 0.28, mat(0xd8dde3, STEEL), s * (w / 2 - 0.08), -0.4, z * l, g, 0.19, 0, Math.PI / 2); } }
  }
  return bake(g);
}
