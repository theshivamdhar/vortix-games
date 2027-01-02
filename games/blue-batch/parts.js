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
  const N = Math.max(w, h, d) < 0.34 || r < 0.014 ? 3 : 5, g = new THREE.BoxGeometry(1, 1, 1, N, N, N), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), i = new THREE.Vector3();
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
export const tube = (r, h, m, x, y, z, parent, top = r, rx = 0, rz = 0, n = Math.max(r, top) < 0.02 ? 8 : Math.max(r, top) < 0.06 ? 12 : 20) => add(shape(`t${r},${h},${top},${n}`, () => new THREE.CylinderGeometry(top, r, h, n)), m, x, y, z, parent, rx, 0, rz);
export const ball = (r, m, x, y, z, parent) => add(shape(`s${r}`, () => new THREE.SphereGeometry(r, r < 0.035 ? 9 : r < 0.1 ? 14 : 20, r < 0.035 ? 6 : r < 0.1 ? 10 : 14)), m, x, y, z, parent);
export const ring = (r, t, m, x, y, z, parent, rx = 0, ry = 0) => add(shape(`o${r},${t}`, () => new THREE.TorusGeometry(r, t, t < 0.02 ? 6 : t < 0.05 ? 9 : 12, r < 0.09 ? 16 : 28)), m, x, y, z, parent, rx, ry);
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

export function gasMask(g, k = 1) { // a rubber face with two round windows and two filters; looks to -z
  const r = mat(0x2b3038, { roughness: 0.75 }), d = mat(0x15171b, { roughness: 0.8 }), f = mat(0x35c8ff, { roughness: 0.35 }), q = group(g); q.scale.setScalar(k);
  box(0.42, 0.4, 0.07, r, 0, 0.1, 0, q, 0.03); box(0.2, 0.17, 0.12, r, 0, 0, -0.06, q, 0.05); tube(0.05, 0.05, d, 0, -0.01, -0.13, q, 0.05, Math.PI / 2);
  for (const s of [-1, 1]) { ring(0.082, 0.02, d, s * 0.1, 0.165, -0.04, q); tube(0.08, 0.02, mat(0x9fe0ff, { roughness: 0.03, metalness: 0.4 }), s * 0.1, 0.165, -0.035, q, 0.08, Math.PI / 2); tube(0.072, 0.1, f, s * 0.17, -0.02, -0.08, q, 0.072, Math.PI / 2, s * -0.5); tube(0.05, 0.104, d, s * 0.17, -0.02, -0.083, q, 0.05, Math.PI / 2, s * -0.5); }
  return q;
}
// ---------- things to carry ----------
export function thing(kind) {
  const g = group(), S = (c) => mat(c, STEEL), RED = mat(0xd3222a, { roughness: 0.35 });
  if (kind === 'sugar') { box(0.32, 0.4, 0.22, 0xe9e6dc, 0, 0, 0, g, 0.07); box(0.33, 0.13, 0.225, 0xf2b705, 0, 0, 0, g, 0.04); box(0.2, 0.06, 0.12, 0xe9e6dc, 0, 0.21, 0, g, 0.03); add(new THREE.PlaneGeometry(0.28, 0.12), sign('POWDER', 2.3, 1, '#f2b705', '#17171a', 90), 0, 0, 0.115, g); }
  if (kind === 'rope') { ring(0.07, 0.02, mat(0xf2b705, STEEL), 0, 0.02, -0.06, g); box(0.05, 0.12, 0.06, mat(0xf2b705, STEEL), 0, 0, 0.03, g, 0.015); tube(0.018, 0.4, mat(0x9aa2aa, STEEL), 0, -0.12, 0.2, g, 0.018, 1.1); }
  if (kind.startsWith('sup')) { const n = +kind[3], [label, paint] = [['POWDER', '#f2b705'], ['SOLVENT', '#e07a1a'], ['CATALYST', '#35c8ff']][n]; for (const s of [-1, 1]) { const q = add(new THREE.PlaneGeometry(0.44, 0.13), sign(label, 3.4, 1, paint, '#17171a', 84), 0, 0.02, s * 0.219, g); if (s < 0) q.rotation.y = Math.PI; } box(0.3, 0.05, 0.24, mat(paint, { roughness: 0.5 }), 0, 0.19, 0, g, 0.01);
    const w = mat(0x9a7446, { roughness: 0.9 }), d = mat(0x6b4a28, { roughness: 0.9 }); box(0.54, 0.36, 0.4, w, 0, 0, 0, g, 0.01); for (const y of [-0.16, 0.16]) box(0.57, 0.05, 0.43, d, 0, y, 0, g, 0.008); for (const s of [-1, 1]) box(0.05, 0.38, 0.43, d, s * 0.26, 0, 0, g, 0.008); add(new THREE.PlaneGeometry(0.34, 0.16), sign('LAB', 2.1, 1, '#17171a', '#35c8ff', 150), 0, 0, 0.206, g); for (let i = 0; i < 3; i++) tube(0.045, 0.16, mat(0x35c8ff, { roughness: 0.1 }), -0.14 + i * 0.14, 0.24, 0, g); }
  if (kind === 'duffel') { const c = mat(0x23262d, { roughness: 0.9 }); const b = tube(0.18, 0.7, c, 0, 0, 0, g, 0.18, 0, Math.PI / 2, 18); b.scale.z = 1.05; for (const x of [-0.34, 0.34]) ball(0.17, c, x, 0, 0, g).scale.x = 0.35; for (const x of [-0.16, 0.16]) ring(0.185, 0.014, 0x4b515c, x, 0, 0, g, 0, Math.PI / 2); for (const s of [-1, 1]) { const h = add(new THREE.TorusGeometry(0.14, 0.014, 6, 14, Math.PI), 0x4b515c, 0, 0.15, s * 0.07, g); void h; } box(0.6, 0.012, 0.03, mat(0xc9d0d8, STEEL), 0, 0.182, 0, g, 0); }
  if (kind === 'money') { const c = mat(0x5c3a21, { roughness: 0.5 }), m = mat(0xd8a531, STEEL); box(0.56, 0.2, 0.4, c, 0, 0, 0, g, 0.03); box(0.57, 0.02, 0.41, 0x3a2414, 0, 0.01, 0, g, 0.004); for (const x of [-0.16, 0.16]) box(0.05, 0.06, 0.02, m, x, 0.02, 0.2, g, 0.006); box(0.18, 0.03, 0.04, 0x2a1a10, 0, 0.13, 0, g, 0.01); for (const x of [-0.08, 0.08]) box(0.03, 0.05, 0.04, 0x2a1a10, x, 0.11, 0, g, 0.008); for (let i = 0; i < 3; i++) { const b = box(0.13, 0.008, 0.07, 0x59b368, -0.14 + i * 0.15, -0.0 + i * 0.01, 0.235, g, 0); b.rotation.x = 0.5 + i * 0.2; b.rotation.y = i - 1; } }
  if (kind === 'syrup') { tube(0.11, 0.3, mat(0xc96a16, { roughness: 0.12, transparent: true, opacity: 0.88 }), 0, -0.04, 0, g); tube(0.11, 0.08, mat(0xc96a16, { roughness: 0.12 }), 0, 0.14, 0, g, 0.045); tube(0.05, 0.07, 0xffffff, 0, 0.21, 0, g); tube(0.113, 0.14, 0xfff2cf, 0, -0.03, 0, g); }
  if (kind === 'dye') { ball(0.14, mat(0x149bff, { roughness: 0.08, transparent: true, opacity: 0.85, ...GLOW(0x0058c0, 0.7) }), 0, -0.02, 0, g); tube(0.045, 0.12, mat(0xdff4ff, { roughness: 0.1, transparent: true, opacity: 0.6 }), 0, 0.14, 0, g); tube(0.05, 0.05, 0x8a5a33, 0, 0.21, 0, g); }
  if (kind === 'tray' || kind === 'slab') { if (kind === 'tray') { box(0.62, 0.04, 0.42, S(0xb9c0c8), 0, -0.03, 0, g, 0.015); for (const z of [-0.2, 0.2]) box(0.62, 0.09, 0.02, S(0xb9c0c8), 0, 0, z, g, 0.008); for (const x of [-0.3, 0.3]) box(0.02, 0.09, 0.42, S(0xb9c0c8), x, 0, 0, g, 0.008); } box(0.57, 0.05, 0.37, mat(0x25b4ff, { roughness: 0.06, transparent: true, opacity: 0.86, ...GLOW(0x0a70d0, kind === 'tray' ? 1 : 0.45) }), 0, 0.012, 0, g, 0.015); }
  if (kind === 'nozzle') { box(0.055, 0.07, 0.2, 0xd3222a, 0, 0.03, 0, g, 0.02); box(0.045, 0.17, 0.06, 0x24272e, 0, -0.06, 0.08, g, 0.02); tube(0.018, 0.24, S(0xc6ccd4), 0, 0.02, -0.2, g, 0.022, -Math.PI / 2 - 0.25); box(0.02, 0.02, 0.13, S(0x9aa2aa), 0, -0.05, 0.0, g, 0.006); }
  if (kind === 'chicken') { const y = mat(0xffd84a, { roughness: 0.35 }), r = mat(0xe2382d, { roughness: 0.4 }); ball(0.1, y, 0, -0.06, 0.01, g).scale.set(0.9, 1.25, 1); tube(0.05, 0.17, y, 0, 0.09, -0.02, g, 0.035); ball(0.055, y, 0, 0.18, -0.03, g); add(new THREE.ConeGeometry(0.025, 0.08, 6), 0xff8a1a, 0, 0.175, -0.1, g, -Math.PI / 2); for (let i = 0; i < 3; i++) ball(0.022, r, 0, 0.235 - i * 0.006, -0.055 + i * 0.028, g); ball(0.022, r, 0, 0.13, -0.085, g); for (const s of [-1, 1]) { ball(0.014, 0x17171a, s * 0.035, 0.195, -0.07, g); const w = ball(0.055, y, s * 0.09, -0.04, 0.02, g); w.scale.set(0.35, 1.2, 0.8); tube(0.012, 0.13, 0xff8a1a, s * 0.04, -0.22, 0, g, 0.012); box(0.05, 0.012, 0.08, 0xff8a1a, s * 0.04, -0.285, -0.02, g, 0.004); } }
  if (kind === 'box') { box(0.34, 0.24, 0.2, mat(0xe8f6ff, { roughness: 0.08, transparent: true, opacity: 0.35 }), 0, 0, 0, g, 0.06); for (let i = 0; i < 16; i++) add(shape('gem', () => new THREE.OctahedronGeometry(0.06)), mat(0x2fc4ff, { roughness: 0.05, flatShading: true, ...GLOW(0x0a70d0, 0.8) }), Math.sin(i * 2.4) * 0.11, -0.07 + (i % 4) * 0.04, Math.cos(i * 1.7) * 0.05, g, i, i * 2); box(0.34, 0.04, 0.05, 0xf4f8ff, 0, 0.13, 0, g, 0.01); box(0.36, 0.018, 0.06, 0xd3222a, 0, 0.155, 0, g, 0.005); }
  if (kind === 'pistol' || kind === 'revolver' || kind === 'shotgun') { // the barrel points to -z
    const d = mat(0x23262c, { metalness: 0.6, roughness: 0.35 }), l = S(0xb4bcc6), w = mat(0x7a4522, { roughness: 0.6 });
    if (kind === 'pistol') { box(0.05, 0.062, 0.27, d, 0, 0.045, -0.06, g, 0.01); box(0.054, 0.022, 0.1, l, 0, 0.066, 0.02, g, 0.004); box(0.046, 0.15, 0.072, d, 0, -0.05, 0.045, g, 0.012).rotation.x = -0.22; box(0.012, 0.018, 0.018, 0xffffff, 0, 0.084, -0.18, g, 0.002); tube(0.014, 0.02, 0x050505, 0, 0.045, -0.198, g, 0.014, Math.PI / 2); box(0.012, 0.012, 0.07, d, 0, -0.018, -0.025, g, 0.003); }
    if (kind === 'revolver') { tube(0.019, 0.25, l, 0, 0.055, -0.15, g, 0.019, Math.PI / 2); box(0.03, 0.03, 0.2, l, 0, 0.03, -0.12, g, 0.005); tube(0.044, 0.09, l, 0, 0.04, 0, g, 0.044, Math.PI / 2, 0, 8); box(0.036, 0.085, 0.09, l, 0, 0.03, 0.06, g, 0.01); box(0.046, 0.15, 0.066, w, 0, -0.06, 0.09, g, 0.016).rotation.x = -0.38; box(0.014, 0.04, 0.03, d, 0, 0.09, 0.1, g, 0.004); box(0.01, 0.018, 0.02, 0xff5a2a, 0, 0.083, -0.262, g, 0.002); }
    if (kind === 'shotgun') { for (const x of [-0.019, 0.019]) tube(0.019, 0.52, d, x, 0.05, -0.26, g, 0.019, Math.PI / 2); box(0.072, 0.045, 0.2, w, 0, 0.018, -0.2, g, 0.014); box(0.068, 0.085, 0.16, l, 0, 0.035, 0.05, g, 0.012); box(0.056, 0.1, 0.24, w, 0, -0.005, 0.24, g, 0.02).rotation.x = 0.2; box(0.06, 0.13, 0.025, d, 0, -0.03, 0.365, g, 0.006); }
  }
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
  if (kind.startsWith('car')) { const n = +kind[3], c = auto(['sedan', 'pickup', 'hatch'][n], [0xe2483d, 0x2f8f9e, 0xf0b52e][n]); c.g.position.y = -0.75; g.add(c.g); if (!n) { box(0.8, 0.28, 1, 0x7a4a24, 0, 0.84, 0.3, g, 0.05); box(0.5, 0.2, 0.7, 0x4c7a34, 0.1, 1.05, 0.3, g, 0.05); } if (n === 1) for (let i = 0; i < 3; i++) box(0.48, 0.4, 0.5, 0xb27b43, -0.5 + i * 0.5, 0.28, 1.15 + (i % 2) * 0.45, g, 0.02); }
  return bake(g);
}

// ---------- cars ----------
// The side of a car is drawn as an outline and pulled to its width, so it has round edges and real wheel arches. It stands on the ground, the nose looks to -z.
export function auto(kind, paint, { glass, live } = {}) {
  const [w, l, zf, zr] = { sedan: [1.84, 4.5, -1.38, 1.36], pickup: [1.94, 4.9, -1.5, 1.5], hatch: [1.74, 3.8, -1.18, 1.14] }[kind], g = group(), body = group(g), A = 0.45, W = 0.37, F = -l / 2, B = l / 2;
  const coat = mat(paint, { metalness: 0.45, roughness: 0.24 }), trim = mat(0x1b1d22, { roughness: 0.7 }), pane = glass || mat(0x16212c, { roughness: 0.04, metalness: 0.5 }), chrome = mat(0xcfd6dd, { metalness: 0.9, roughness: 0.18 });
  const pull = (key, pts, wide, m, bevel, hull) => add(shape(key, () => {
    const s = new THREE.Shape(); pts.forEach((p, i) => (i ? (p.length > 2 ? s.quadraticCurveTo(...p) : s.lineTo(...p)) : s.moveTo(...p))); if (hull) { s.lineTo(zr + A, 0.3); s.absarc(zr, 0.36, A, -0.13, Math.PI + 0.13, false); s.lineTo(zf + A, 0.3); s.absarc(zf, 0.36, A, -0.13, Math.PI + 0.13, false); s.lineTo(F + 0.06, 0.3); }
    const q = new THREE.ExtrudeGeometry(s, { depth: wide - bevel * 2, bevelEnabled: true, bevelSize: bevel * 0.6, bevelThickness: bevel, bevelSegments: 3, curveSegments: 7 }); q.translate(0, 0, -(wide - bevel * 2) / 2); q.rotateY(-Math.PI / 2); return q;
  }), m, 0, 0, 0, body);
  const nose = kind === 'hatch' ? 0.84 : 0.8, deck = kind === 'pickup' ? 0.92 : 0.9, c0 = { sedan: -0.72, pickup: -0.95, hatch: -0.72 }[kind], r0 = { sedan: 0.02, pickup: -0.3, hatch: -0.02 }[kind], r1 = { sedan: 0.92, pickup: 0.42, hatch: 1.12 }[kind], c1 = { sedan: 1.62, pickup: 0.58, hatch: 1.66 }[kind], H = { sedan: 1.42, pickup: 1.56, hatch: 1.46 }[kind];
  pull(`hull${kind}`, [[F + 0.06, 0.3], [F, 0.48], [F + 0.01, 0.68, F + 0.2, 0.72], [c0, nose + 0.06], [c1, deck], [B - 0.1, deck - 0.03], [B + 0.01, deck - 0.05, B, 0.66], [B - 0.05, 0.3]], w, coat, 0.09, true);
  pull(`cab${kind}`, [[c0 - 0.02, nose], [r0, H - 0.05], [r1, H - 0.03], [c1, nose]], w - 0.3, pane, 0.07); pull(`roof${kind}`, [[r0 - 0.06, H - 0.09], [r0 + 0.08, H - 0.01, r0 + 0.4, H], [r1 - 0.1, H], [r1 + 0.06, H - 0.02, r1 + 0.08, H - 0.1]], w - 0.27, coat, 0.06);
  const bar = (z0, y0, z1, y1, t) => { for (const s of [-1, 1]) { const o = box(0.07, Math.hypot(z1 - z0, y1 - y0), t, coat, s * (w / 2 - 0.15), (y0 + y1) / 2, (z0 + z1) / 2, body, 0.02); o.rotation.x = Math.atan2(z1 - z0, y1 - y0); } };
  bar(c0, nose, r0, H - 0.05, 0.07); bar(c1, nose, r1, H - 0.05, 0.09); if (kind !== 'pickup') bar((r0 + r1) / 2 + 0.02, nose, (r0 + r1) / 2, H - 0.05, 0.08);
  box(w - 0.06, 0.16, 0.16, trim, 0, 0.4, F - 0.02, body, 0.05); box(w - 0.06, 0.16, 0.16, trim, 0, 0.4, B + 0.02, body, 0.05); box(w * 0.5, 0.14, 0.05, trim, 0, 0.6, F - 0.01, body, 0.02); box(w - 0.3, 0.1, l - 1.1, trim, 0, 0.27, 0, body, 0.03);
  for (const s of [-1, 1]) { box(0.36, 0.15, 0.07, mat(0xfff3c4, GLOW(0xffe9a0, 1.8)), s * (w / 2 - 0.28), 0.63, F - 0.01, body, 0.03); box(0.3, 0.14, 0.06, mat(0xff2a1a, GLOW(0xff2a1a, 1)), s * (w / 2 - 0.25), 0.7, B + 0.005, body, 0.025); box(0.16, 0.11, 0.08, coat, s * (w / 2 + 0.07), nose + 0.12, c0 + 0.26, body, 0.03); for (const z of kind === 'pickup' ? [0.3] : [-0.1, 0.85]) box(0.02, 0.03, 0.16, chrome, s * (w / 2 + 0.005), 0.74, z, body, 0.005); box(0.012, 0.36, 0.012, trim, s * (w / 2 + 0.001), 0.6, (r0 + r1) / 2 + 0.05, body, 0); }
  if (kind === 'pickup') { box(w - 0.3, 0.03, 1.6, trim, 0, 0.935, 1.5, body, 0); for (const s of [-1, 1]) box(0.1, 0.12, 1.8, coat, s * (w / 2 - 0.1), 0.95, 1.52, body, 0.03); box(w - 0.1, 0.12, 0.1, coat, 0, 0.95, B - 0.08, body, 0.03); }
  const wheels = [[-1, zf], [1, zf], [-1, zr], [1, zr]].map(([s, z]) => { const h = group(g, s * (w / 2 - 0.14), W, z), q = group(h); tube(W, 0.25, mat(0x161619, { roughness: 0.95 }), 0, 0, 0, q, W, 0, Math.PI / 2, 22); tube(0.235, 0.262, mat(0xb9c0c8, STEEL), 0, 0, 0, q, 0.235, 0, Math.PI / 2, 16); tube(0.07, 0.28, trim, 0, 0, 0, q, 0.07, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, o = box(0.27, 0.15, 0.045, trim, 0, Math.cos(a) * 0.13, Math.sin(a) * 0.13, q, 0.01); o.rotation.x = a; } return { h, q }; });
  if (live) { bake(body); for (const o of wheels) { o.h.userData.live = o.q.userData.live = true; bake(o.q); } body.userData.live = true; }
  return { g, body, wheels, w, l };
}
