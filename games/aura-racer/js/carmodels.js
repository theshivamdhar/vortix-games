// The cars. Models by artists on Sketchfab (CC BY, see CREDITS.md), prepared for the game: every file has a "body"
// and four wheels, and the parts are named by what they are: paint, glass, light, tail, metal, trim, tex_...
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { reflective } from './reflect.js';
import { addWheel } from './wheels.js';

// rank = class of the car, price = in aura, best = what it is good at. tail = [height, half distance] of the rear lights, pipes = [height, half distance] of the exhausts.
export const CARS = [
  { id: 'kumo', name: 'Kaido 86', style: 'JDM drift coupe', rank: 'D', price: 0, paint: 0xe9e7e0, stats: { top: 74, accel: 17, grip: 36, nitro: 1.0 }, best: 'Grips like glue, slow on the straights', length: 4.2, wheels: { rim: 'eight', color: 0x17181b, caliper: 0xb3201c }, tail: [0.62, 0.55], pipes: [0.3, 0.5] },
  { id: 'colby', name: 'Cheese 80', style: 'Tiny kei hatch', rank: 'D', price: 14000, paint: 0xe0a91b, stats: { top: 73, accel: 20, grip: 38, nitro: 1 }, best: 'Tiny, light and hard to hit', length: 3.1, wheels: { rim: 'six', color: 0xf2f2ee, lip: 0xf2f2ee, caliper: 0x2a2b2e }, tail: [0.74, 0.52], pipes: [0.3, 0.2] },
  { id: 'kiri', name: 'Kiri 86', style: 'JDM touge coupe', rank: 'D', price: 22000, paint: 0xa31a1c, stats: { top: 76, accel: 18, grip: 37, nitro: 1.05 }, best: 'Drifts at the slightest touch', length: 4.35, wheels: { rim: 'six', color: 0x1a1b1e, caliper: 0xb3201c }, tail: [0.72, 0.55], pipes: [0.32, 0.41] },
  { id: 'brute', name: 'Brute 71', style: 'American muscle', rank: 'D', price: 30000, paint: 0x6d0d12, stats: { top: 78, accel: 22, grip: 29, nitro: 1.0 }, best: 'Launches hard, hates corners', length: 4.85, wheels: { rim: 'muscle', color: 0xc9ccd0, caliper: 0x2a2b2e }, tail: [0.68, 0.58], pipes: [0.28, 0.55] },
  { id: 'sialia', name: 'Wagon 72', style: 'Lowered street wagon', rank: 'D', price: 40000, paint: 0xc8551b, stats: { top: 77, accel: 18, grip: 34, nitro: 1.14 }, best: 'Long nitro, easy to drive', length: 4.2, wheels: { rim: 'mesh', color: 0xb8923f, caliper: 0x2a2b2e }, tail: [0.66, 0.58], pipes: [0.28, 0.45] },
  { id: 'shvan', name: 'Big Van', style: 'Delivery legend', rank: 'D', price: 50000, paint: 0xe6e6e2, stats: { top: 80, accel: 21, grip: 30, nitro: 1.12 }, best: 'A van. Overtake people with a van.', length: 5, wheels: { rim: 'fan', color: 0xc9ccd0, caliper: 0x2a2b2e }, tail: [1, 0.76], pipes: [0.4, 0.3] },
  { id: 'kaze', name: 'Kaze B4', style: 'Group B rally', rank: 'C', price: 65000, paint: 0xe8e8e4, stats: { top: 82, accel: 24, grip: 41, nitro: 1.05 }, best: 'Rally grip, quick out of corners', length: 4.1, wheels: { rim: 'fan', color: 0xf2f2ee, lip: 0xf2f2ee, caliper: 0xb3201c }, tail: [0.72, 0.66], pipes: [0.3, 0.2] },
  { id: 'asti', name: 'Tornado 89', style: 'Group A hot hatch', rank: 'C', price: 80000, paint: 0x8f1218, stats: { top: 84, accel: 21, grip: 43, nitro: 1.1 }, best: 'Corner king of class C', length: 3.9, wheels: { rim: 'six', color: 0xf2f2ee, lip: 0xf2f2ee, caliper: 0xb3201c }, tail: [0.74, 0.58], pipes: [0.3, 0.4] },
  { id: 'lct', name: 'Boxer 3000', style: 'Box truck', rank: 'C', price: 95000, paint: 0x27557f, stats: { top: 85, accel: 26, grip: 33, nitro: 1.08 }, best: 'A truck that nobody pushes around', length: 5.3, wheels: { rim: 'muscle', color: 0xc9ccd0, caliper: 0x2a2b2e }, tail: [0.54, 0.65], pipes: [0.35, 0.4] },
  { id: 'hotrod', name: 'Rod 33', style: 'Flame hot rod', rank: 'C', price: 110000, paint: 0x15161a, stats: { top: 86, accel: 31, grip: 31, nitro: 1.1 }, best: 'Fastest launch in class C', length: 4.2, wheels: { rim: 'muscle', color: 0xc9ccd0, caliper: 0xb3201c }, tail: [0.55, 0.68], pipes: [0.3, 0.42] },
  { id: 'sanremo', name: 'Stradale 70', style: 'Classic coupe', rank: 'C', price: 125000, paint: 0x1f4a38, stats: { top: 89, accel: 20, grip: 35, nitro: 1.15 }, best: 'Highest top speed in class C', length: 4.5, wheels: { rim: 'eight', color: 0x9a6b34, caliper: 0x2a2b2e }, tail: [0.64, 0.56], pipes: [0.28, 0.5] },
  { id: 'duntov', name: 'Duke 57', style: 'Fifties roadster', rank: 'B', price: 150000, paint: 0x8f1218, stats: { top: 92, accel: 25, grip: 37, nitro: 1.16 }, best: 'Classic lines, long legs', length: 4.5, wheels: { rim: 'eight', color: 0xc9ccd0, caliper: 0x2a2b2e }, tail: [0.72, 0.74], pipes: [0.27, 0.1] },
  { id: 'kitsune', name: 'Mohawk GT', style: 'Race muscle', rank: 'B', price: 175000, paint: 0xb80f12, stats: { top: 90, accel: 24, grip: 41, nitro: 1.14 }, best: 'Good at everything', length: 4.7, wheels: { rim: 'split', color: 0x1a1b1e, lip: 0x1a1b1e, caliper: 0xc9a016 }, tail: [0.92, 0.62], pipes: [0.32, 0.5] },
  { id: 'hazer', name: 'Hazer 81', style: 'Turbo wedge', rank: 'B', price: 200000, paint: 0xd8dadc, stats: { top: 91, accel: 26, grip: 43, nitro: 1.18 }, best: 'Turbo wedge that loves corners', length: 4.25, wheels: { rim: 'fan', color: 0xb8923f, caliper: 0xb3201c }, tail: [0.76, 0.47], pipes: [0.36, 0.5] },
  { id: 'oni', name: 'Oni Interceptor', style: 'Retro future', rank: 'B', price: 225000, paint: 0x1b1c20, stats: { top: 91, accel: 22, grip: 38, nitro: 1.28 }, best: 'The strongest nitro in class B', length: 4.7, wheels: { rim: 'mesh', color: 0xb9bdc2, caliper: 0xb3201c }, tail: [0.72, 0.62], pipes: [0.38, 0.5] },
  { id: 'baron', name: 'Baron V12', style: 'Long coupe', rank: 'B', price: 255000, paint: 0x1c2f5c, stats: { top: 96, accel: 24, grip: 37, nitro: 1.18 }, best: 'Highest top speed in class B', length: 4.95, wheels: { rim: 'eight', color: 0xb9bdc2, caliper: 0x2a2b2e }, tail: [0.8, 0.75], pipes: [0.27, 0.75] },
  { id: 'ronin', name: 'Bandit SS', style: 'Restomod muscle', rank: 'B', price: 285000, paint: 0x0f5a2a, stats: { top: 94, accel: 30, grip: 34, nitro: 1.15 }, best: 'Brutal launch, heavy in corners', length: 4.8, wheels: { rim: 'muscle', color: 0x26282c, caliper: 0xb3201c }, tail: [0.56, 0.62], pipes: [0.24, 0.62] },
  { id: 'punk', name: 'Neon Punk', style: 'Street art widebody', rank: 'B', price: 310000, paint: 0xe9e4f0, fixed: true, stats: { top: 94, accel: 29, grip: 43, nitro: 1.22 }, best: 'Loud, wide and never boring', length: 4.4, wheels: { rim: 'split', color: 0xe8e6ee, lip: 0xe8e6ee, caliper: 0xe0379a }, tail: [0.72, 0.6], pipes: [0.4, 0.25] },
  { id: 'roadster', name: 'Zephyr 220', style: 'Open roadster', rank: 'A', price: 330000, paint: 0xc9c21e, stats: { top: 95, accel: 31, grip: 44, nitro: 1.18 }, best: 'Light: brakes late, leaves early', length: 3.95, wheels: { rim: 'split', color: 0x1a1b1e, lip: 0x1a1b1e, caliper: 0xb3201c }, tail: [0.75, 0.65], pipes: [0.38, 0.04] },
  { id: 'outlaw', name: 'Agunta R', style: 'Track supercar', rank: 'A', price: 370000, paint: 0xd8dadc, stats: { top: 96, accel: 27, grip: 46, nitro: 1.2 }, best: 'Made for corners', length: 4.6, wheels: { rim: 'split', color: 0xa87b45, caliper: 0x2a2b2e }, tail: [0.74, 0.62], pipes: [0.36, 0.25] },
  { id: 'square', name: 'Squarebird F', style: 'Fan car', rank: 'A', price: 410000, paint: 0xd2d5d9, stats: { top: 95, accel: 26, grip: 53, nitro: 1.14 }, best: 'The fan sucks it to the road', length: 4.3, wheels: { rim: 'mesh', color: 0xb8923f, caliper: 0x2a2b2e }, tail: [0.67, 0.58], pipes: [0.3, 0.04] },
  { id: 'shiro', name: 'Saba V12', style: '90s supercar', rank: 'A', price: 460000, paint: 0xe0a800, stats: { top: 101, accel: 25, grip: 38, nitro: 1.2 }, best: 'Flies on long straights', length: 4.6, wheels: { rim: 'split', color: 0xc4c7cc, caliper: 0x2a2b2e }, tail: [0.78, 0.6], pipes: [0.42, 0.25] },
  { id: 'jade', name: 'Goblin V12', style: 'Supercar', rank: 'A', price: 520000, paint: 0x0d5a2c, stats: { top: 99, accel: 30, grip: 41, nitro: 1.27 }, best: 'Fast everywhere, big nitro', length: 4.7, wheels: { rim: 'blade', color: 0x1a1b1e, lip: 0x1a1b1e, caliper: 0xc9d02a }, tail: [0.74, 0.66], pipes: [0.4, 0.2] },
  { id: 'serpe', name: 'Serpente GT', style: 'Concept coupe', rank: 'A', price: 570000, paint: 0x7d0f14, stats: { top: 101, accel: 30, grip: 47, nitro: 1.24 }, best: 'A concept car that got loose', length: 4.6, wheels: { rim: 'blade', color: 0xb9bdc2, lip: 0x26282c, caliper: 0xb3201c }, tail: [0.66, 0.74], pipes: [0.34, 0.2] },
  { id: 'lmp', name: 'Endura LM', style: '24-hour prototype', rank: 'S', price: 600000, paint: 0x173a8f, stats: { top: 104, accel: 31, grip: 54, nitro: 1.2 }, best: 'The most grip money cannot buy', length: 4.75, wheels: { rim: 'blade', color: 0x26282c, lip: 0x26282c, caliper: 0xc9a016 }, tail: [0.62, 0.78], pipes: [0.3, 0.2] },
  { id: 'apex', name: 'Yamaki GTX-R', style: 'Track weapon', rank: 'S', price: 680000, paint: 0x35106b, stats: { top: 102, accel: 31, grip: 51, nitro: 1.28 }, best: 'Track weapon: corners flat out', length: 4.75, wheels: { rim: 'six', color: 0x9a6b34, caliper: 0xb3201c }, tail: [0.74, 0.62], pipes: [0.34, 0.2] },
  { id: 'volt', name: 'Volt Zero', style: 'Electric hypercar', rank: 'S', price: 770000, paint: 0x14161c, stats: { top: 103, accel: 40, grip: 43, nitro: 1.22 }, best: 'Electric: nothing launches faster', length: 4.6, wheels: { rim: 'blade', color: 0x8f969e, lip: 0x2a2c30, caliper: 0x1f7fd0 }, tail: [0.76, 0.6], pipes: [0.36, 0.4] },
  { id: 'vacum', name: 'Vacuum GT', style: 'Concept hypercar', rank: 'S', price: 880000, paint: 0xb8411a, stats: { top: 107, accel: 36, grip: 45, nitro: 1.3 }, best: 'Second fastest, first in style', length: 4.6, wheels: { rim: 'blade', color: 0x8f969e, lip: 0x2a2c30, caliper: 0xb3201c }, tail: [0.7, 0.45], pipes: [0.35, 0.4] },
  { id: 'vanta', name: 'Selva One', style: 'Hypercar', rank: 'S', price: 1000000, paint: 0xe9ebee, stats: { top: 110, accel: 33, grip: 46, nitro: 1.36 }, best: 'Beautiful at 400 km/h', length: 4.75, wheels: { rim: 'blade', color: 0x202226, lip: 0x202226, caliper: 0xd05a16 }, tail: [0.82, 0.62], pipes: [0.48, 0.42] },
  { id: 'hornet', name: 'Hornet X', style: 'Open-wheel prototype', rank: 'S', price: 1400000, paint: 0xd98a16, fixed: true, stats: { top: 108, accel: 41, grip: 57, nitro: 1.28 }, best: 'From a future with better corners', length: 4.7, wheels: { rim: 'blade', color: 0x202226, lip: 0x202226, caliper: 0xd98a16 }, tail: [0.78, 0.34], pipes: [0.72, 0.3] },
  { id: 'devil', name: 'Lucifer V16', style: 'Five thousand horsepower', rank: 'S', price: 2400000, paint: 0x8a0a0e, stats: { top: 119, accel: 44, grip: 46, nitro: 1.46 }, best: 'The fastest car in the game. It wants you dead', length: 4.85, wheels: { rim: 'blade', color: 0x15161a, lip: 0x8a0a0e, caliper: 0xd9b400 }, tail: [0.66, 0.78], pipes: [0.5, 0.16] },
  // Formula cars: they only race each other, on the Formula circuits. second = colour of the wings, band = the coloured ring on the tyres
  { id: 'corsa', name: 'Corsa V10', style: 'Formula, nineties needle nose', rank: 'F', formula: true, price: 0, paint: 0xb3121a, second: 0x15161a, band: 0xf2f2ee, stats: { top: 104, accel: 38, grip: 60, nitro: 1.1 }, best: 'Yours for free on the Formula circuits', length: 5, wheels: { rim: 'blade', color: 0x9aa0a8, lip: 0x26282c, caliper: 0x2a2b2e }, tail: [0.42, 0.06], pipes: [0.5, 0.14] },
  { id: 'falcon', name: 'Falcon Aero', style: 'Formula, wide front wing', rank: 'F', formula: true, price: 240000, paint: 0xd9541a, second: 0x14224a, band: 0xf0c419, stats: { top: 107, accel: 40, grip: 63, nitro: 1.14 }, best: 'Leaves corners like a rocket', length: 5.2, wheels: { rim: 'blade', color: 0x26282c, lip: 0x26282c, caliper: 0x2a2b2e }, tail: [0.4, 0.06], pipes: [0.48, 0.06] },
  { id: 'monarch', name: 'Monarch GP', style: 'Formula, long wheelbase', rank: 'F', formula: true, price: 480000, paint: 0x0e4a3c, second: 0xc9a24a, band: 0xf0c419, stats: { top: 110, accel: 41, grip: 66, nitro: 1.2 }, best: 'Grip that bends your neck', length: 5.2, wheels: { rim: 'blade', color: 0xc9a24a, lip: 0x26282c, caliper: 0x2a2b2e }, tail: [0.4, 0.06], pipes: [0.5, 0.06] },
  { id: 'zenith', name: 'Zenith One', style: 'Formula, turbo hybrid', rank: 'F', formula: true, price: 800000, paint: 0x35106b, second: 0xe9e6dc, band: 0xd0201c, stats: { top: 114, accel: 43, grip: 68, nitro: 1.3 }, best: 'The fastest thing on four wheels', length: 5.3, wheels: { rim: 'blade', color: 0x26282c, lip: 0x1a1b1e, caliper: 0x2a2b2e }, tail: [0.42, 0.06], pipes: [0.5, 0.06] },
];

let fine = false;
const SMALL = matchMedia('(pointer: coarse)').matches;
export const setFine = (on) => { fine = on && !SMALL; };

// ---------- materials ----------

const glass = [0, 1].map((clear) => reflective(new THREE.MeshStandardMaterial({ color: 0x050709, metalness: 0.1, roughness: 0.04, envMapIntensity: 1.5, transparent: !!clear, opacity: clear ? 0.86 : 1 })));
const headlight = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, emissive: 0xdcecff, emissiveIntensity: 1.4, roughness: 0.15 });

function paintMaterial(source, color, glowing, second) {
  const masked = !!source.map, options = {
    color: masked ? 0xffffff : color, map: source.map, normalMap: source.normalMap, side: source.side,
    metalness: 0.3, roughness: 0.4, roughnessMap: null, emissiveMap: source.emissiveMap, emissive: source.emissiveMap ? 0xffffff : 0x000000,
  };
  const material = fine ? new THREE.MeshPhysicalMaterial({ ...options, clearcoat: 1, clearcoatRoughness: 0.06 }) : new THREE.MeshStandardMaterial({ ...options, metalness: 0.45, roughness: 0.2 });
  // Formula cars wear a livery: a line along the nose, two along the side, and the tail in the second colour
  if (second !== undefined) return reflective(material, {
    key: 'livery', glow: true, own: true, uniforms: { glowing, second: { value: new THREE.Color(second) } }, head: `uniform vec3 second;
      float line(float d, float wide) { float e = fwidth(d) + 0.0015; return smoothstep(wide + e, wide - e, abs(d)); }`,
    map: `float rise = vOwn.y - 0.24 - 0.085 * vOwn.z, tailward = vOwn.z + vOwn.y * 1.1, sides = step(0.2, abs(vOwn.x));
      float mark = max(line(abs(vOwn.x) - 0.075, 0.016) * step(vOwn.z, -0.55), max(line(rise, 0.035), line(rise + 0.075, 0.01)) * sides);
      mark = max(mark, max(smoothstep(-0.01, 0.01, tailward - 1.95), line(tailward - 1.84, 0.025)));
      diffuseColor.rgb = mix(diffuseColor.rgb, second, mark);`,
  });
  return reflective(material, !masked ? { key: 'plain', glow: true, uniforms: { glowing } } : {
    key: 'masked', glow: true, uniforms: { glowing, paint: { value: new THREE.Color(color) } }, head: 'uniform vec3 paint;',
    // in these textures the see-through value marks what may be repainted
    map: 'diffuseColor.rgb *= mix(vec3(1.0), paint, smoothstep(0.85, 0.5, texture2D(map, vMapUv).a)); diffuseColor.a = 1.0;',
  });
}

// ---------- loading ----------

const loader = new GLTFLoader(), cache = new Map(), sharp = new Map();
export const arrived = new Set(); // cars that are ready to be shown
export function loadCar(id) {
  if (!cache.has(id)) cache.set(id, prepare(id));
  return cache.get(id);
}
// the same car with every detail, for the car you look at (and for all of them on strong computers)
export function loadSharp(id) {
  if (!sharp.has(id)) sharp.set(id, prepare(id, 'hd/').catch(() => loadCar(id)));
  return sharp.get(id);
}
async function prepare(id, folder = '') {
  const { scene } = await loader.loadAsync(`assets/cars/${folder}${id}.glb`), parts = [];
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const node = /^(body|wheel\d)/.test(o.name) ? o.name : o.parent.name, name = o.material.name, wheel = /^wheel(\d)/.exec(node);
    for (const t of [o.material.map, o.material.normalMap]) if (t) t.anisotropy = 16;
    if (/light|taill/i.test(name) && name.startsWith('tex_')) { o.material.emissive.set(0xffffff); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.55; }
    o.geometry.computeBoundingSphere();
    parts.push({ geometry: o.geometry, material: o.material, name, wheel: wheel ? +wheel[1] : -1 });
  });
  const nodes = [0, 1, 2, 3].map((i) => scene.getObjectByName(`wheel${i}`)), centres = nodes.map((n) => n.position.clone()), box = new THREE.Box3().setFromObject(scene);
  const sizes = nodes.map((n) => { const b = new THREE.Box3().setFromObject(n), out = Math.sign(n.position.x) || 1; return { radius: (b.max.y - b.min.y) / 2, y: (b.max.y + b.min.y) / 2, z: (b.max.z + b.min.z) / 2, edge: out > 0 ? b.max.x : -b.min.x, wide: b.max.x - b.min.x, out }; });
  // where the headlights are: the middle of everything called a light in the front part of the car
  let count = 0, x = 0, y = 0, z = 0;
  for (const p of parts) if (p.wheel < 0 && /light/i.test(p.name) && !/tail|fog/i.test(p.name)) { const a = p.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (a.getZ(i) < box.min.z * 0.6 && Math.abs(a.getX(i)) > 0.3) { count++; x += Math.abs(a.getX(i)); y += a.getY(i); z += a.getZ(i); } }
  const front = count > 8 ? [x / count, y / count, z / count - 0.08] : [0.62, 0.62, box.min.z + 0.22];
  arrived.add(id);
  return { parts, centres, box, sizes, front };
}

const spot = (stops) => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, color] of stops) g.addColorStop(at, color);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};
const glow = spot([[0, '#fff'], [0.25, '#ffffff90'], [1, '#fff0']]);
const shade = new THREE.MeshBasicMaterial({ map: spot([[0, '#000'], [0.55, '#000000d8'], [1, '#0000']]), transparent: true, opacity: 0.9, depthWrite: false });

// Returns at once; the model appears inside the group as soon as its file has arrived.
export function createCar(id, color, closeUp = false) {
  const d = CARS.find((c) => c.id === id) || CARS[0], car = new THREE.Group(), own = [], paint = color ?? d.paint;
  let shown = null;
  car.userData = { inner: [], wheels: [], radius: 0.33, length: d.length, width: 1.9, height: 1.3, tail: d.tail, pipes: d.pipes, glowing: { value: 0 }, paint: { dispose() { car.userData.gone = true; own.forEach((m) => m.dispose()); } }, brakes: [], beams: [] };
  const fill = ({ parts, box, sizes, front }) => {
    if (car.userData.gone) return;
    if (shown) { car.remove(shown); car.userData.inner.length = car.userData.wheels.length = car.userData.brakes.length = car.userData.beams.length = 0; }
    const all = (shown = new THREE.Group());
    car.add(all);
    const made = new Map(), tail = new THREE.MeshStandardMaterial({ color: 0x5a0000, emissive: 0xff1208, emissiveIntensity: 0.7, roughness: 0.3 });
    own.push(tail);
    car.userData.tailMaterial = tail;
    const pick = (p) => {
      if (p.name === 'glass') return glass[d.id === 'kaze' || d.id === 'jade' ? 0 : 1];
      if (p.name === 'light') return headlight;
      if (p.name === 'tail') return tail;
      if (!p.name.startsWith('paint')) return p.material;
      if (!made.has(p.material)) { const m = paintMaterial(p.material, p.name === 'paint2' ? d.second : paint, car.userData.glowing, d.formula && p.name === 'paint' ? d.second : undefined); made.set(p.material, m); own.push(m); }
      return made.get(p.material);
    };
    sizes.forEach((w, i) => {
      const steer = new THREE.Group(), spin = new THREE.Group(), width = Math.max(0.2, Math.min(d.formula ? 0.46 : 0.33, w.wide));
      steer.position.set(w.out * (w.edge - width / 2), w.y, w.z);
      steer.add(spin);
      all.add(steer);
      addWheel(spin, steer, { radius: w.radius, width, outer: w.out, look: d.wheels, band: d.band });
      car.userData.wheels.push({ steer, spin, front: i < 2, sign: 1 });
    });
    for (const p of parts) {
      if (p.wheel >= 0) continue;
      const mesh = new THREE.Mesh(p.geometry, pick(p));
      mesh.castShadow = p.name.startsWith('paint');
      mesh.receiveShadow = fine;
      all.add(mesh);
      if (/interior|bottom/i.test(p.material.name)) car.userData.inner.push(mesh);
    }
    car.userData.radius = sizes[2].radius;
    car.userData.height = box.max.y;
    for (const sign of [-1, 1]) {
      const light = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xff1a10, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
      light.position.set(sign * d.tail[1], d.tail[0], d.length / 2 + 0.03);
      light.scale.set(0.5, 0.26, 1);
      all.add(light);
      own.push(light.material);
      car.userData.brakes.push(light);
      const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xe8f1ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      beam.position.set(sign * front[0], front[1], front[2] - 0.04);
      beam.scale.set(0.62, 0.36, 1);
      beam.visible = !d.formula; // no headlights on these
      all.add(beam);
      own.push(beam.material);
      car.userData.beams.push(beam);
    }
    const under = new THREE.Mesh(new THREE.PlaneGeometry(2.9, d.length * 1.22).rotateX(-Math.PI / 2), shade);
    under.position.y = 0.03;
    under.renderOrder = 1;
    car.userData.under = under;
    all.add(under);
  };
  // the light version is there at once; the sharp one takes its place when it has arrived
  let done = false;
  if (SMALL) closeUp = false; // phones: the light model is sharp enough there, and saves memory and data
  if (closeUp || fine) loadSharp(d.id).then((model) => { done = true; fill(model); }).catch((error) => console.error(d.id, error));
  if (!(closeUp || fine) || cache.has(d.id)) loadCar(d.id).then((model) => { if (!done) fill(model); }).catch((error) => console.error(d.id, error));
  return car;
}
