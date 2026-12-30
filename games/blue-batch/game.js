import * as THREE from 'three';
import { createSim, SPOTS, W, L, GROUND, DOOR, WHEEL, HOOD, LOG_Z } from './sim.js';
import { makeRoad, beside, BIOMES, ROAD_HALF } from './road.js';
import { hostRoom, joinRoom } from './net.js';

const $ = (id) => document.getElementById(id);
const SHIRTS = [0xffd23f, 0xff4d8d, 0x4ade80, 0xa855f7];

// ---------- the picture ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 60, 230);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
const hemi = new THREE.HemisphereLight(0xfff3e0, 0x6a4a3a, 1.5);
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
sun.shadow.bias = -0.002;
scene.add(hemi, sun, sun.target);

const materials = new Map();
const mat = (color, extra) => { const key = color + JSON.stringify(extra || ''); if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...extra })); return materials.get(key); };
const mesh = (geometry, color, x = 0, y = 0, z = 0, parent = scene, extra) => { const m = new THREE.Mesh(geometry, mat(color, extra)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
const box = (w, h, d, color, x, y, z, parent, extra) => mesh(new THREE.BoxGeometry(w, h, d), color, x, y, z, parent, extra);
const ball = (r, color, x, y, z, parent, extra) => mesh(new THREE.SphereGeometry(r, 18, 12), color, x, y, z, parent, extra);
const tube = (r, h, color, x, y, z, parent, extra) => mesh(new THREE.CylinderGeometry(r, r, h, 18), color, x, y, z, parent, extra);
const group = (parent = scene, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
function label(text, size = 1.7) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 64;
  const g = c.getContext('2d');
  g.font = '900 34px system-ui'; g.textAlign = 'center'; g.lineWidth = 8; g.strokeStyle = '#000'; g.strokeText(text, 160, 44); g.fillStyle = '#fff'; g.fillText(text, 160, 44);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(size, size / 5, 1); s.renderOrder = 2;
  return s;
}

// ----- the land, built again for every trip -----
let land = null, way = null, animals = [];
function ribbon(road, inner, outer, color, lift, drop = 0) {
  const pos = [], idx = [];
  let i = 0;
  for (let s = -60; s <= road.length + 160; s += 4, i++) {
    const p = road.at(s), a = beside(p, inner), b = beside(p, outer);
    pos.push(a.x, p.y + lift, a.z, b.x, p.y + lift - drop, b.z);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(color, { side: THREE.DoubleSide }));
  m.receiveShadow = true;
  land.add(m);
}
function plant(kind, size) {
  const g = group(land);
  if (kind === 'cactus') { tube(0.35, 3, 0x3f8a4a, 0, 1.5, 0, g); tube(0.22, 1.2, 0x3f8a4a, 0.7, 2.1, 0, g); box(0.7, 0.28, 0.28, 0x3f8a4a, 0.4, 1.6, 0, g); tube(0.2, 0.9, 0x3f8a4a, -0.65, 1.7, 0, g); box(0.6, 0.26, 0.26, 0x3f8a4a, -0.35, 1.3, 0, g); }
  if (kind === 'pine' || kind === 'snowpine') { tube(0.3, 1.4, 0x6b4a2f, 0, 0.7, 0, g); for (let i = 0; i < 3; i++) mesh(new THREE.ConeGeometry(2 - i * 0.45, 2.2, 9), kind === 'pine' ? 0x2f6b3a : i === 2 ? 0xf4f8ff : 0x4d7a6a, 0, 2.2 + i * 1.15, 0, g); }
  if (kind === 'rock') mesh(new THREE.DodecahedronGeometry(1.6), 0x9a5038, 0, 0.8, 0, g).scale.y = 2.2;
  g.scale.setScalar(size);
  return g;
}
function cow(parent) {
  const g = group(parent);
  box(2.2, 1.1, 1.1, 0xf5f5f0, 0, 1.25, 0, g); box(0.75, 0.75, 0.75, 0xf5f5f0, 1.35, 1.75, 0, g); box(0.35, 0.3, 0.6, 0xf3a7b0, 1.8, 1.55, 0, g); box(0.7, 0.5, 1.14, 0x222222, -0.3, 1.45, 0, g);
  for (const x of [-0.8, 0.8]) for (const z of [-0.35, 0.35]) box(0.25, 0.8, 0.25, 0x333333, x, 0.4, z, g);
  return g;
}
function build(seed) {
  if (way?.seed === seed) return;
  if (land) { scene.remove(land); land.traverse((o) => o.geometry?.dispose()); }
  way = makeRoad(seed); land = group(); animals = [];
  const b = way.biome, r = way.r;
  scene.background = new THREE.Color(b.sky); scene.fog.color.set(b.sky);
  sun.color.set(b.sun); sun.intensity = b === BIOMES.canyon ? 1.2 : 2;
  ribbon(way, -ROAD_HALF, ROAD_HALF, b.road, 0.02);
  for (const side of [-1, 1]) {
    ribbon(way, side * ROAD_HALF, side * 24, b.ground, 0);
    ribbon(way, side * 24, side * 75, b.ground, 0, -9);
    ribbon(way, side * (ROAD_HALF - 0.5), side * (ROAD_HALF - 0.25), 0xffffff, 0.05);
  }
  for (let s = 0; s < way.length + 100; s += 9) { const p = way.at(s), m = box(0.22, 0.04, 3, 0xffe9a8, p.x, p.y + 0.05, p.z, land); m.rotation.y = -p.h; m.castShadow = false; }
  for (let s = -40; s < way.length + 120; s += 7) for (const side of [-1, 1]) {
    if (r() < 0.25) continue;
    const n = side * (ROAD_HALF + 4 + r() * 30), p = way.at(s), at = beside(p, n), g = plant(b.plant, 0.7 + r() * 0.9);
    g.position.set(at.x, p.y - 0.1 + Math.max(0, (Math.abs(n) - 24) / 51) * 9, at.z); g.rotation.y = r() * 6;
    g.traverse((o) => (o.castShadow = Math.abs(n) < 16));
  }
  way.rocks.forEach((o) => {
    const p = way.at(o.s), at = beside(p, o.n), g = o.kind === 'cow' ? cow(land) : group(land);
    if (o.kind !== 'cow') mesh(new THREE.DodecahedronGeometry(1.1), 0x6d5648, 0, 0.6, 0, g);
    g.position.set(at.x, p.y, at.z); g.rotation.y = -p.h + (o.kind === 'cow' ? 0.2 : o.s);
    animals.push(g);
  });
  for (const t of way.troubles) {
    const p = way.at(t.s), g = group(land, p.x, p.y, p.z); g.rotation.y = -p.h;
    const warn = label('⚠', 4); warn.position.set(ROAD_HALF, 3.4, 22); g.add(warn); box(0.2, 3, 0.2, 0x555555, ROAD_HALF, 1.5, 22, g);
    if (t.kind === 'mud') { const m = tube(6.5, 0.08, 0x4a2f1c, 0, 0.06, 0, g, { roughness: 0.25 }); m.scale.z = 1.6; }
  }
  const p = way.at(way.length), finish = group(land, p.x, p.y, p.z); finish.rotation.y = -p.h;
  for (const x of [-ROAD_HALF, ROAD_HALF]) tube(0.3, 8, 0x222222, x, 4, 0, finish);
  box(ROAD_HALF * 2, 1.6, 0.3, 0x35c8ff, 0, 7.4, 0, finish);
  const l = label('BUYER 💰', 9); l.position.y = 8.8; finish.add(l);
}

// ----- the RV -----
const rv = group(), body = group(rv);
const CREAM = 0xf3ead2, TEAL = 0x2aa7c9, DARK = 0x222228;
box(W * 2 + 0.4, 0.3, L * 2 + 0.3, 0xb98a5c, 0, -0.15, 0, body);
for (let x = -2; x <= 2; x += 0.8) box(0.03, 0.02, L * 2, 0x8d6540, x, 0.01, 0, body);
box(W * 2 + 0.3, 0.7, L * 2 + 0.2, CREAM, 0, -0.65, 0, body);
for (const side of [-1, 1]) {
  box(0.22, 1.1, L * 2 + 0.3, CREAM, side * (W + 0.1), 0.55, 0, body);
  box(0.26, 0.28, L * 2 + 0.34, TEAL, side * (W + 0.11), 0.6, 0, body);
  box(0.28, 0.1, L * 2 + 0.36, 0xff7a2f, side * (W + 0.11), 0.34, 0, body);
  for (const z of [-L, -1.6, 1.6, L]) box(0.16, 1.5, 0.16, CREAM, side * (W + 0.1), 1.6, z, body);
  box(0.18, 0.14, L * 2 + 0.2, CREAM, side * (W + 0.1), 2.38, 0, body);
  box(W - DOOR, 1.1, 0.22, CREAM, side * (DOOR + (W - DOOR) / 2), 0.55, L + 0.1, body);
  box(0.3, 0.3, 0.1, 0xff3030, side * 2.1, -0.45, L + 0.14, body, { emissive: 0x881010 });
}
const step = box(DOOR * 2, 0.15, 0.7, DARK, 0, -0.8, L + 0.5, body);
// the cab
box(W * 2 + 0.3, 0.9, 2, CREAM, 0, -0.45, -L - 1, body);
box(W * 2 + 0.34, 0.25, 2.04, TEAL, 0, -0.2, -L - 1, body);
box(W * 2, 0.5, 0.5, DARK, 0, -0.85, -L - 2.1, body);
for (const s of [-1, 1]) { box(0.55, 0.3, 0.1, 0xfff3b0, s * 1.8, -0.35, -L - 2.03, body, { emissive: 0xaa8820 }); box(0.14, 1.4, 0.14, CREAM, s * (W + 0.05), 0.7, -L - 0.1, body); }
box(W * 2 + 0.3, 1.2, 0.08, 0xaee6ff, 0, 0.75, -L - 0.12, body, { transparent: true, opacity: 0.25 }).castShadow = false;
box(W * 2 + 0.3, 0.14, 0.16, CREAM, 0, 1.4, -L - 0.12, body);
const wheels = [];
for (const s of [-1, 1]) for (const z of [-L - 0.7, 3.3]) {
  const g = group(rv, s * (W + 0.15), -0.8, z), spin = group(g);
  const tyre = tube(0.68, 0.55, 0x17171a, 0, 0, 0, spin); tyre.rotation.z = Math.PI / 2;
  const hub = tube(0.32, 0.58, 0xc9ced6, 0, 0, 0, spin, { metalness: 0.6, roughness: 0.3 }); hub.rotation.z = Math.PI / 2;
  box(0.6, 0.5, 0.1, 0xc9ced6, 0, 0, 0, spin);
  wheels.push({ g, spin, front: z < 0, flat: s < 0 && z > 0 });
}
box(1, 0.45, 0.9, 0x7a3b2e, SPOTS.seat[0], 0.22, SPOTS.seat[1], body); box(1, 0.9, 0.18, 0x7a3b2e, SPOTS.seat[0], 0.7, SPOTS.seat[1] + 0.5, body);
box(W * 2, 0.45, 0.4, DARK, 0, 0.55, -L + 0.2, body);
const steering = mesh(new THREE.TorusGeometry(0.4, 0.07, 10, 24), DARK, SPOTS.seat[0], 0.95, SPOTS.seat[1] - 0.55, body);
steering.rotation.x = -0.9;
const put = (name, y = 0) => group(body, SPOTS[name][0], y, SPOTS[name][1]);
const tag = (g, text, y, size) => { const l = label(text, size); l.position.y = y; g.add(l); return l; };
for (const [name, color, text] of [['sugar', 0xffffff, 'SUGAR'], ['syrup', 0xe8842c, 'SYRUP'], ['dye', 0x1fa8ff, 'BLUE DYE']]) {
  const g = put(name);
  box(0.9, 0.75, 1.1, 0x8a5a33, 0, 0.37, 0, g); box(0.95, 0.1, 1.15, 0x6b4327, 0, 0.78, 0, g);
  for (let i = 0; i < 3; i++) ball(0.18, color, -0.25 + i * 0.25, 0.92, (i % 2) * 0.25 - 0.12, g);
  tag(g, text, 1.5);
}
const pot = put('pot');
box(1.3, 0.6, 1.3, 0x555b66, 0, 0.3, 0, pot); tube(0.55, 0.7, 0x9aa3b2, 0, 0.95, 0, pot, { metalness: 0.7, roughness: 0.3 });
const soup = tube(0.49, 0.05, 0x333a44, 0, 1.31, 0, pot);
const potDots = [0xffffff, 0xe8842c, 0x1fa8ff].map((c, i) => ball(0.14, c, -0.35 + i * 0.35, 1.9, 0, pot));
const cookBar = box(1.3, 0.12, 0.12, 0x4ade80, 0, 2.25, 0, pot);
const flames = Array.from({ length: 7 }, (_, i) => mesh(new THREE.ConeGeometry(0.26, 1, 8), i % 2 ? 0xffc02e : 0xff4a1c, Math.sin(i * 0.9) * 0.4, 1.7, Math.cos(i * 1.7) * 0.4, pot, { emissive: 0xaa3300 }));
const fireLight = new THREE.PointLight(0xff7020, 0, 12); fireLight.position.y = 2; pot.add(fireLight);
const rack = put('rack');
box(1.3, 0.12, 1.5, TEAL, 0, 0.07, 0, rack); tag(rack, 'PACK HERE', 1.9);
const stack = Array.from({ length: 8 }, (_, i) => box(0.55, 0.4, 0.6, 0x2fc4ff, -0.32 + (i % 2) * 0.64, 0.33 + Math.floor(i / 4) * 0.42, -0.34 + (Math.floor(i / 2) % 2) * 0.68, rack, { emissive: 0x0a3a55 }));
const windowPane = box(0.08, 0.8, 1.5, 0xaee6ff, W + 0.02, 1.6, SPOTS.window[1], body, { transparent: true, opacity: 0.5 });
const windowLabel = label('OPEN WINDOW'); windowLabel.position.set(W - 0.3, 2.3, SPOTS.window[1]); body.add(windowLabel);
const spareMark = put('tire'); tube(0.55, 0.2, 0x17171a, 0, 0.1, 0, spareMark); const spareLabel = tag(spareMark, 'SPARE TYRE', 1.2);
const waterMark = put('water'); tube(0.3, 0.6, 0x2b6fd6, 0, 0.3, 0, waterMark); const waterLabel = tag(waterMark, 'WATER', 1.2);
const marker = group(rv), arrow = mesh(new THREE.ConeGeometry(0.45, 0.9, 4), 0xffd23f, 0, 0, 0, marker, { emissive: 0x886600 }); arrow.rotation.x = Math.PI;
const steam = Array.from({ length: 6 }, () => ball(0.4, 0xffffff, 0, 0, 0, rv, { transparent: true, opacity: 0.55 }));
const log = group(rv); { const t = tube(0.7, 11, 0x6b4a2f, 0, 0, 0, log); t.rotation.z = Math.PI / 2; for (const x of [-4, -1, 3]) { const br = tube(0.14, 1.6, 0x5a3d26, x, 0.8, 0, log); br.rotation.z = x * 0.2; ball(0.7, 0x3f7a3a, x + 0.1, 1.7, 0, log); } }
const cop = group(rv);
box(2.4, 0.8, 4, 0x20242e, 0, -0.75, 0, cop); box(2.2, 0.7, 2, 0xffffff, 0, 0, 0, cop);
for (const s of [-1, 1]) for (const z of [-1.3, 1.3]) { const w = tube(0.45, 0.35, DARK, s * 1.2, -1.05, z, cop); w.rotation.z = Math.PI / 2; }
const lights = [box(0.7, 0.22, 0.4, 0xff2020, -0.5, 0.48, 0, cop, { emissive: 0xcc0000 }), box(0.7, 0.22, 0.4, 0x2060ff, 0.5, 0.48, 0, cop, { emissive: 0x0040cc })];
cop.position.set(-7, 0, 20);

function person(color) {
  const g = group(rv), b = group(g);
  mesh(new THREE.CapsuleGeometry(0.34, 0.4, 6, 14), color, 0, 0.82, 0, b);
  const head = group(b, 0, 1.55, 0);
  ball(0.36, 0xf1c49a, 0, 0, 0, head);
  for (const s of [-1, 1]) { ball(0.11, 0xffffff, s * 0.13, 0.05, 0.3, head); ball(0.055, 0x111111, s * 0.13, 0.05, 0.4, head); }
  box(0.2, 0.05, 0.06, 0x7a2f2f, 0, -0.14, 0.34, head);
  tube(0.26, 0.24, DARK, 0, 0.38, 0, head); tube(0.45, 0.05, DARK, 0, 0.27, 0, head);
  const limb = (x, y, len, c) => { const pivot = group(b, x, y, 0); mesh(new THREE.CapsuleGeometry(0.11, len, 4, 8), c, 0, -len / 2 - 0.05, 0, pivot); return pivot; };
  g.userData = { b, arms: [limb(-0.46, 1.12, 0.4, color), limb(0.46, 1.12, 0.4, color)], legs: [limb(-0.18, 0.5, 0.3, 0x2b3a55), limb(0.18, 0.5, 0.3, 0x2b3a55)], walk: 0 };
  return g;
}
function thing(kind) {
  const g = group(rv);
  if (kind === 'sugar') { box(0.45, 0.55, 0.32, 0xffffff, 0, 0, 0, g); box(0.47, 0.18, 0.34, 0xff4d8d, 0, 0, 0, g); }
  if (kind === 'syrup') { tube(0.22, 0.55, 0xe8842c, 0, 0, 0, g); tube(0.08, 0.2, 0x7a3b12, 0, 0.35, 0, g); }
  if (kind === 'dye') ball(0.3, 0x1fa8ff, 0, 0, 0, g, { emissive: 0x06406a });
  if (kind === 'box') { box(0.55, 0.45, 0.55, 0x2fc4ff, 0, 0, 0, g, { emissive: 0x0a3a55 }); box(0.57, 0.1, 0.57, 0xffd23f, 0, 0, 0, g); }
  if (kind === 'ext') { tube(0.2, 0.7, 0xd81e1e, 0, 0.1, 0, g); box(0.3, 0.1, 0.1, DARK, 0.1, 0.5, 0, g); tag(g, 'EXTINGUISHER', 1, 2); }
  if (kind === 'tire') { const t = mesh(new THREE.TorusGeometry(0.42, 0.2, 10, 20), 0x17171a, 0, 0.3, 0, g); t.rotation.x = 0.2; }
  if (kind === 'water') { tube(0.3, 0.6, 0x2b6fd6, 0, 0.05, 0, g); box(0.2, 0.15, 0.2, 0xffffff, 0, 0.42, 0, g); }
  if (kind === 'goat') { box(0.5, 0.45, 0.85, 0xeeeae0, 0, 0.1, 0, g); box(0.34, 0.34, 0.4, 0xeeeae0, 0, 0.5, 0.5, g); for (const s of [-1, 1]) { mesh(new THREE.ConeGeometry(0.06, 0.3, 6), 0x7a6a50, s * 0.11, 0.8, 0.45, g); ball(0.05, 0x111111, s * 0.1, 0.56, 0.71, g); for (const z of [-0.3, 0.3]) box(0.1, 0.35, 0.1, 0x6a5a48, s * 0.18, -0.25, z, g); } }
  return g;
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- sound ----------
let audio;
function play(name) {
  if (!audio) return;
  const tone = (f, to, time, type = 'square', delay = 0, vol = 0.07) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + time);
  };
  ({ grab: () => tone(400, 600, 0.08), throw: () => tone(300, 900, 0.15, 'sine'), plop: () => tone(500, 120, 0.2, 'sine', 0, 0.15), bonk: () => tone(220, 70, 0.18, 'triangle', 0, 0.2), crash: () => { tone(160, 30, 0.45, 'sawtooth', 0, 0.2); tone(90, 25, 0.5, 'square'); },
    ding: () => { tone(880, 880, 0.15, 'sine'); tone(1320, 1320, 0.3, 'sine', 0.1); }, horn: () => { tone(330, 330, 0.3); tone(415, 415, 0.3); }, siren: () => { for (let i = 0; i < 4; i++) tone(600, 1000, 0.5, 'sine', i * 0.55); }, goat: () => { for (let i = 0; i < 5; i++) tone(520 - i * 15, 420, 0.09, 'sawtooth', i * 0.09); } })[name]?.();
}

// ---------- buttons ----------
// ix, iz are the keys as pressed (the driver uses them); mx, mz are the same turned to where the camera looks
const me = { ix: 0, iz: 0, mx: 0, mz: 0, act: false, grabs: 0, acts: 0, jumps: 0 };
const keys = new Set();
const cam = { yaw: 0, pitch: 0.55, dist: 9 };
const fromKeys = () => {
  const k = (...c) => (c.some((x) => keys.has(x)) ? 1 : 0);
  me.ix = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
  me.iz = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
};
const turnToCamera = () => {
  const n = Math.max(1, Math.hypot(me.ix, me.iz)), c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  me.mx = (me.ix * c + me.iz * s) / n; me.mz = (me.iz * c - me.ix * s) / n;
};
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code); fromKeys();
  if (e.repeat) return;
  if (e.code === 'KeyE') me.grabs++;
  if (e.code === 'Space') me.jumps++;
  if (e.code === 'KeyF') { me.acts++; me.act = true; }
});
addEventListener('keyup', (e) => { keys.delete(e.code); fromKeys(); if (e.code === 'KeyF') me.act = false; });
addEventListener('blur', () => { keys.clear(); fromKeys(); me.act = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
// drag to look around, wheel to move closer, click to throw
let look = null;
$('game').addEventListener('pointerdown', (e) => { look = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; $('game').setPointerCapture(e.pointerId); });
$('game').addEventListener('pointermove', (e) => {
  if (e.pointerId !== look?.id) return;
  const dx = e.clientX - look.x, dy = e.clientY - look.y;
  look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy);
  cam.yaw -= dx * 0.006; cam.pitch = Math.max(0.15, Math.min(1.35, cam.pitch + dy * 0.004));
});
$('game').addEventListener('pointerup', (e) => { if (e.pointerId === look?.id && look.moved < 8 && e.pointerType === 'mouse') { me.acts++; } look = null; });
addEventListener('wheel', (e) => (cam.dist = Math.max(5, Math.min(18, cam.dist + Math.sign(e.deltaY)))), { passive: true });
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
let finger = null;
const pad = $('pad'), nub = pad.firstElementChild;
const stick = (e) => {
  if (e.pointerId !== finger) return;
  const r = pad.getBoundingClientRect(), x = e.clientX - r.x - r.width / 2, z = e.clientY - r.y - r.height / 2, d = Math.hypot(x, z), k = d > 45 ? 45 / d : 1;
  me.ix = d > 12 ? (x * k) / 45 : 0; me.iz = d > 12 ? (z * k) / 45 : 0;
  nub.style.translate = `${x * k}px ${z * k}px`;
};
pad.onpointerdown = (e) => { finger = e.pointerId; pad.setPointerCapture(finger); stick(e); };
pad.onpointermove = stick;
pad.onpointerup = pad.onpointercancel = () => { finger = null; me.ix = me.iz = 0; nub.style.translate = '0 0'; };
$('bGrab').onpointerdown = () => me.grabs++;
$('bJump').onpointerdown = () => me.jumps++;
$('bAct').onpointerdown = () => { me.acts++; me.act = true; };
$('bAct').onpointerup = $('bAct').onpointercancel = () => (me.act = false);

// ---------- the room ----------
let sim = null, room = null, host = true, myId = 0, snap = null, lobby = [], running = false;
const inputs = new Map();
const myName = () => $('name').value.trim() || `Player ${myId + 1}`;
const show = (id) => { for (const p of ['menu', 'lobby', 'end']) $(p).hidden = p !== id; $('hud').hidden = !running; };
const sound0 = () => { audio ||= new AudioContext(); audio.resume(); };
function roster() {
  $('players').replaceChildren(...lobby.map((p) => Object.assign(document.createElement('li'), { textContent: p.name })));
}
function start() {
  if (room) room.open = false;
  inputs.clear();
  me.grabs = me.acts = me.jumps = 0;
  sim = createSim(lobby.map((p) => ({ ...p })));
  running = true; show(null);
}
const state = () => ({ type: 'state', seed: sim.seed, rv: sim.rv, left: sim.left, shake: sim.shake, racked: sim.racked, goal: sim.goal, msg: sim.msgT > 0 ? sim.msg : '', driver: sim.driver, swapIn: sim.swapIn, pot: sim.pot, cops: sim.cops, leak: sim.leak, over: sim.over, events: sim.events, trouble: sim.trouble, hit: sim.hit,
  players: sim.players.map(({ id, name, color, x, y, z, vx, vz, dir, stun }) => ({ id, name, color, x, y, z, vx, vz, dir, stun })), items: sim.items.map(({ id, kind, x, y, z, vx, vz, held }) => ({ id, kind, x, y, z, vx, vz, held })) });
function fail(text) { room = null; sim = null; running = false; host = true; myId = 0; $('note').textContent = text; show('menu'); }

$('solo').onclick = () => { sound0(); host = true; myId = 0; room = null; lobby = [{ id: 0, name: myName() }]; $('again').hidden = false; $('endWait').hidden = true; start(); };
$('host').onclick = () => {
  sound0(); host = true; myId = 0; $('note').textContent = 'Opening a room…';
  room = hostRoom({
    ready: (code) => { lobby = [{ id: 0, name: myName() }]; $('roomCode').textContent = code; $('start').hidden = false; $('wait').hidden = true; $('again').hidden = false; $('endWait').hidden = true; $('note').textContent = ''; roster(); show('lobby'); },
    fail,
    join: (id, name) => { lobby.push({ id, name }); roster(); room.send({ type: 'lobby', players: lobby }); },
    leave: (id) => { lobby = lobby.filter((p) => p.id !== id); inputs.delete(id); sim?.leave(id); roster(); room.send({ type: 'lobby', players: lobby }); },
    data: (id, m, join) => {
      if (m.type === 'hello' && !lobby.some((p) => p.id === id)) join(id, String(m.name || `Player ${id + 1}`).slice(0, 10));
      if (m.type === 'input') { const n = (v) => Math.max(-1, Math.min(1, Number(v) || 0)); inputs.set(id, { ix: n(m.ix), iz: n(m.iz), mx: n(m.mx), mz: n(m.mz), act: !!m.act, grabs: m.grabs | 0, acts: m.acts | 0, jumps: m.jumps | 0 }); }
    },
  });
};
$('joinForm').onsubmit = (e) => {
  e.preventDefault();
  if ($('code').value.trim().length !== 5) return ($('note').textContent = 'A room code has 5 letters.');
  sound0(); host = false; $('note').textContent = 'Joining…';
  room = joinRoom($('code').value.trim(), {
    fail, gone: () => fail('The room owner left.'),
    data: (m) => {
      if (m.type === 'welcome') { myId = m.id; room.send({ type: 'hello', name: myName() }); $('roomCode').textContent = $('code').value.toUpperCase(); $('start').hidden = true; $('wait').hidden = false; $('again').hidden = true; $('endWait').hidden = false; $('note').textContent = ''; show('lobby'); }
      if (m.type === 'lobby') { lobby = m.players; roster(); }
      if (m.type === 'state') {
        if (!running && !m.over) { running = true; show(null); }
        snap = m;
        for (const n of m.events) play(n);
        if (m.over && running) finish(m.over);
      }
    },
  });
};
$('start').onclick = $('again').onclick = () => start();
function finish(o) {
  running = false;
  $('endTitle').textContent = o.won ? 'PAID! 💰' : 'THE BUYER IS ANGRY';
  $('endText').textContent = `${o.late ? 'Too slow. ' : ''}You delivered ${o.boxes} of ${o.goal} boxes.`;
  show('end');
}

// ---------- every frame ----------
const people = new Map(), things = new Map();
let last = performance.now(), sent = 0, rolled = 0, camYaw = 0, built = 0;
const target = new THREE.Vector3(), wantAt = new THREE.Vector3();
const NOBODY = { ix: 0, iz: 0, mx: 0, mz: 0, act: false, grabs: 0, acts: 0, jumps: 0 };
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (obj, x, y, z, k) => { obj.position.x = lerp(obj.position.x, x, k); obj.position.y = lerp(obj.position.y, y, k); obj.position.z = lerp(obj.position.z, z, k); };

function draw(s, dt) {
  build(s.seed);
  const k = host ? 1 : Math.min(1, dt * 16), time = performance.now() / 1000, driving = s.driver === myId;
  const mine = s.players.find((p) => p.id === myId);
  // the RV on the road
  const here = way.at(s.rv.s), at = beside(here, s.rv.n), heading = here.h + s.rv.yaw, t = s.trouble;
  rv.position.set(at.x, here.y + 1.48, at.z);
  rv.rotation.set(Math.atan(here.slope), -heading, 0, 'YXZ');
  body.rotation.set(0, 0, lerp(body.rotation.z, -s.rv.steer * s.rv.v * 0.004 + (t?.kind === 'tire' ? 0.07 : 0), Math.min(1, dt * 6)));
  body.position.y = Math.sin(time * 17) * 0.004 * s.rv.v + s.shake * Math.abs(Math.sin(time * 30)) * 0.35 - (t?.kind === 'mud' ? 0.3 : 0);
  rolled += (s.rv.v * dt) / 0.68;
  for (const w of wheels) { w.spin.rotation.x = -(t?.kind === 'mud' ? time * 12 : rolled); w.g.rotation.y = w.front ? -s.rv.steer * 0.45 : 0; w.g.scale.y = w.flat && t?.kind === 'tire' ? 0.6 : 1; }
  steering.rotation.z = -s.rv.steer * 2;
  sun.position.set(rv.position.x + 12, rv.position.y + 24, rv.position.z + 9); sun.target.position.copy(rv.position);
  animals.forEach((g, i) => (g.visible = !s.hit.includes(i)));

  for (const [id, g] of people) if (!s.players.some((p) => p.id === id)) { rv.remove(g); people.delete(id); }
  for (const p of s.players) {
    let g = people.get(p.id);
    if (!g || g.userData.name !== p.name) {
      if (g) rv.remove(g);
      g = person(SHIRTS[p.color]); g.userData.name = p.name;
      const l = label(p.id === myId ? `▼ ${p.name}` : p.name); l.position.y = 2.55; g.add(l);
      g.position.set(p.x, p.y, p.z);
      people.set(p.id, g);
    }
    ease(g, p.x, p.y + (p.id === s.driver ? 0.15 : 0), p.z, k);
    g.rotation.y = p.dir;
    const u = g.userData, speed = p.stun > 0 ? 0 : Math.hypot(p.vx, p.vz), carrying = s.items.some((i) => i.held === p.id), sitting = p.id === s.driver;
    u.walk += speed * dt * 2.6;
    const swing = Math.sin(u.walk) * Math.min(1, speed / 3), flail = p.stun > 0 ? Math.sin(time * 18) : 0;
    u.legs.forEach((leg, i) => (leg.rotation.x = sitting ? -1.5 : (i ? swing : -swing) + flail * (i ? 1 : -1)));
    u.arms.forEach((arm, i) => { arm.rotation.x = carrying || sitting ? -1.4 : (i ? -swing : swing) + flail * 2; arm.rotation.z = p.stun > 0 ? (i ? 2 : -2) : (i ? 0.12 : -0.12); });
    u.b.rotation.x = p.stun > 0 ? -1.4 : speed * 0.04;
    u.b.position.y = p.stun > 0 ? 0.3 : Math.abs(Math.cos(u.walk)) * 0.07 * Math.min(1, speed);
  }
  for (const [id, g] of things) if (!s.items.some((i) => i.id === id)) { rv.remove(g); things.delete(id); }
  for (const it of s.items) {
    let g = things.get(it.id);
    if (!g) { g = thing(it.kind); g.position.set(it.x, it.y, it.z); things.set(it.id, g); }
    ease(g, it.x, it.y, it.z, k);
    const speed = Math.hypot(it.vx, it.vz);
    if (it.kind === 'goat') g.rotation.y = Math.atan2(it.vx, it.vz);
    else if (it.kind !== 'ext') { if (it.held === null && speed > 0.6) g.rotation.x += dt * speed * 2; else g.rotation.x = lerp(g.rotation.x, 0, k); }
  }

  potDots.forEach((d, i) => { d.visible = !s.pot.has.includes(['sugar', 'syrup', 'dye'][i]) && !s.pot.fire && !s.pot.ready; d.position.y = 1.9 + Math.sin(time * 3 + i) * 0.1; });
  soup.material = mat(s.pot.ready ? 0x2fc4ff : s.pot.has.length ? 0x8a6ad0 : 0x333a44);
  cookBar.visible = !s.pot.fire && (s.pot.cook > 0 || s.pot.ready > 0);
  cookBar.scale.x = s.pot.ready ? s.pot.ready / 10 : s.pot.cook;
  cookBar.material = mat(s.pot.ready ? (s.pot.ready < 3.5 ? 0xff3020 : 0x4ade80) : 0x35c8ff);
  flames.forEach((f, i) => { f.visible = !!s.pot.fire; f.scale.y = 1 + Math.sin(time * 12 + i * 2) * 0.4; });
  fireLight.intensity = s.pot.fire ? 30 + Math.sin(time * 20) * 10 : 0;
  stack.forEach((b, i) => (b.visible = i < s.racked));
  windowPane.material = mat(s.leak ? 0xff5030 : 0xaee6ff, { transparent: true, opacity: 0.5 });
  windowLabel.visible = !!s.leak;
  spareLabel.visible = t?.kind === 'tire'; waterLabel.visible = t?.kind === 'engine';
  step.visible = s.rv.v < 3;
  cop.visible = s.cops > 0;
  cop.position.z = lerp(cop.position.z, s.cops > 0 ? 1 : 25, Math.min(1, dt * 2));
  lights.forEach((l, i) => (l.visible = Math.floor(time * 6) % 2 === i));
  // where the trouble is
  log.visible = t?.kind === 'tree';
  if (log.visible) log.position.set(t.work * 13, GROUND + 0.7, -(t.s - s.rv.s) + LOG_Z + 9);
  const spot = !t || s.rv.v > 4 ? null : { tire: WHEEL, engine: HOOD, mud: [0, L + 1], tree: [0, LOG_Z] }[t.kind];
  marker.visible = !!spot;
  if (spot) marker.position.set(spot[0], 1.6 + Math.sin(time * 5) * 0.25, spot[1]);
  steam.forEach((p, i) => { const a = (time * 0.8 + i / 6) % 1; p.visible = t?.kind === 'engine'; p.position.set(Math.sin(i * 7) * 0.8, a * 3, -L - 1.2 + a); p.scale.setScalar(0.4 + a * 1.4); });

  // the camera: behind your own cook, or behind the whole RV when you drive
  const f = driving ? null : people.get(myId);
  if (driving || !f) wantAt.set(0, 0.8, -1); else wantAt.copy(f.position).add({ x: 0, y: 1.2, z: 0 });
  rv.updateMatrixWorld();
  rv.localToWorld(wantAt);
  if (built !== s.seed) { built = s.seed; camYaw = -heading; target.copy(wantAt); cam.yaw = 0; }
  target.x = lerp(target.x, wantAt.x, Math.min(1, dt * 20)); target.y = lerp(target.y, wantAt.y, Math.min(1, dt * 8)); target.z = lerp(target.z, wantAt.z, Math.min(1, dt * 20));
  camYaw += Math.atan2(Math.sin(-heading - camYaw), Math.cos(-heading - camYaw)) * Math.min(1, dt * 4);
  if (driving && !look) cam.yaw = lerp(cam.yaw, 0, Math.min(1, dt * 2));
  const a = camYaw + cam.yaw, dist = (driving ? cam.dist * 1.7 : cam.dist) * Math.max(1, 1.1 / camera.aspect), pitch = driving ? Math.min(cam.pitch, 0.5) : cam.pitch;
  const shake = s.shake * 0.35;
  camera.position.set(target.x + Math.sin(a) * Math.cos(pitch) * dist + (Math.random() - 0.5) * shake, target.y + Math.sin(pitch) * dist + (Math.random() - 0.5) * shake, target.z + Math.cos(a) * Math.cos(pitch) * dist);
  camera.lookAt(target);
  camera.rotation.z += s.leak ? Math.sin(time * 2.2) * 0.1 : 0;

  const holding = s.items.find((i) => i.held === myId), out = mine && (Math.abs(mine.x) > W || mine.z > L || mine.z < -L);
  const mins = `${Math.floor(Math.max(0, s.left) / 60)}:${String(Math.floor(Math.max(0, s.left) % 60)).padStart(2, '0')}`;
  $('boxes').textContent = `📦 ${s.racked}/${s.goal}`;
  const share = Math.min(100, (s.rv.s / way.length) * 100);
  $('road').firstElementChild.style.width = `${share}%`;
  $('road').children[1].style.left = `${share}%`;
  $('swap').textContent = `⏱ ${mins}${s.players.length > 1 ? `  🔀 ${Math.ceil(s.swapIn)}` : ''}`;
  $('role').textContent = driving ? `🚗 You are DRIVING · ${Math.round(s.rv.v * 3.6)} km/h` : '🧪 You are CREW';
  $('msg').textContent = s.msg;
  const fix = t && { tire: holding?.kind === 'tire' ? 'Carry it to the arrow (left back wheel)' : 'E at SPARE TYRE, then go out the back door', engine: holding?.kind === 'water' ? 'Carry the water to the arrow (front)' : 'E at WATER, then go out the back door', mud: 'Go out the back and walk INTO the RV to push', tree: 'Go out and walk into the tree to push it' }[t.kind];
  $('tip').textContent = driving ? (t ? 'Stop (S) and let your crew fix it' : 'W gas · S brake · A D steer around rocks and cows')
    : t && s.rv.v < 3 ? fix
    : s.pot.fire ? (holding?.kind === 'ext' ? 'Get close and HOLD F' : 'FIRE! Get the extinguisher')
    : s.pot.ready ? 'E at the pot to take the box' : holding?.kind === 'box' ? 'Put it (E) on PACK HERE' : holding?.kind === 'goat' ? 'Throw it (F) out the back door'
    : holding ? 'Drop (E) or throw (F) it into the pot' : mine?.stun > 0 ? 'Ouch…' : out ? 'Back door to get in' : 'E grab · Space jump · F shove · drag to look';
  if (document.body.classList.contains('touch')) $('tip').textContent = $('tip').textContent
    .replace('W gas · S brake · A D steer', 'Stick up gas · down brake · left right steer').replace('Stop (S)', 'Stop (stick down)')
    .replace('E grab · Space jump · F shove', 'GRAB · JUMP · THROW to shove').replace(/\bHOLD F\b/, 'HOLD THROW').replace(/\(E\)/, '(GRAB)').replace(/\(F\)/, '(THROW)').replace(/^E at/, 'GRAB at');
  $('bGrab').hidden = $('bAct').hidden = $('bJump').hidden = driving;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  turnToCamera();
  if (host && sim && running) {
    sim.step(dt, (id) => (id === myId ? me : inputs.get(id) || NOBODY));
    for (const n of sim.events) play(n);
    snap = state();
    sent += dt;
    if (room && (sent > 0.05 || sim.events.length || sim.over)) { sent = 0; room.send(snap); }
    if (sim.over) finish(sim.over);
  } else if (!host && running) {
    sent += dt;
    if (sent > 0.04) { sent = 0; room.send({ type: 'input', ...me }); }
  }
  if (snap) draw(snap, dt);
  renderer.render(scene, camera);
}
// an RV waits behind the menu
lobby = [{ id: 0, name: 'You' }];
sim = createSim(lobby); sim.msgT = 0; snap = state(); sim = null;
requestAnimationFrame(frame);
window.debug = { get sim() { return sim; }, get snap() { return snap; }, me, cam };
