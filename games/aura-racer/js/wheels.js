// Wheels made by hand, so every rim, tyre and brake is sharp from close by.
// Built once per design at size 1 (x = along the axle, +1 is the outside), then scaled to fit each car.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cache = new Map(), lathe = (points, around) => new THREE.LatheGeometry(points.map(([along, r]) => new THREE.Vector2(r, along)), around).rotateZ(-Math.PI / 2);

const rubber = {};
function tyreMaterial(slick) {
  if (rubber[slick]) return rubber[slick];
  const draw = (raised) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), W = (c.width = 2048), H = (c.height = 512);
    g.fillStyle = raised ? '#777' : '#19191b'; g.fillRect(0, 0, W, H);
    // tread: ribs, grooves around, cuts across
    g.fillStyle = raised ? '#000' : '#050506';
    if (!slick) for (const y of [0.4, 0.5, 0.6]) g.fillRect(0, H * y - 5, W, 10);
    if (!slick) for (let x = 0; x < W; x += 32) for (const [a, b, lean] of [[0.31, 0.395, 22], [0.415, 0.485, -14], [0.515, 0.585, 14], [0.605, 0.69, -22]]) { g.beginPath(); g.moveTo(x, H * a); g.lineTo(x + 7, H * a); g.lineTo(x + 7 + lean, H * b); g.lineTo(x + lean, H * b); g.fill(); }
    // sidewalls: fine rings and raised letters
    for (const [from, to] of [[0, 0.28], [0.72, 1]]) for (let y = from + 0.02; y < to; y += 0.026) { g.fillStyle = raised ? '#8c8c8c' : '#202023'; g.fillRect(0, H * y, W, 2); }
    g.fillStyle = raised ? '#fff' : '#a9a9a6';
    g.font = 'italic 900 58px Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const y of [0.15, 0.85]) for (let i = 0; i < 4; i++) { g.save(); g.translate((i + 0.5) * W / 4, H * y); if (y < 0.5) g.scale(1, 1); g.fillText(i % 2 ? 'GOAT TYRES' : 'AURA SPORT', 0, 0, 380); g.restore(); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (!raised) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return (rubber[slick] = new THREE.MeshStandardMaterial({ map: draw(false), bumpMap: draw(true), bumpScale: 1.4, roughness: 0.82, metalness: 0 }));
}

// One spoke with cut edges. Along it (t 0..1): r = distance from the hub, side = sideways, wide, face = how far out, deep = how thick
function spoke(shape, steps = 7) {
  const p = [], rows = [];
  for (let i = 0; i <= steps; i++) {
    const { r, side = 0, wide, face, deep } = shape(i / steps), h = wide / 2, b = Math.min(0.022, h * 0.5);
    rows.push([[face - deep, side - h], [face - b * 2.2, side - h], [face, side - h + b], [face, side + h - b], [face - b * 2.2, side + h], [face - deep, side + h]].map(([x, z]) => [x, r, z]));
  }
  for (let i = 0; i < steps; i++) for (let k = 0; k < 5; k++) { const a = rows[i][k], b = rows[i][k + 1], c = rows[i + 1][k], d = rows[i + 1][k + 1]; p.push(...a, ...c, ...b, ...b, ...c, ...d); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
const ring = (count, make) => Array.from({ length: count }, (_, i) => [].concat(make(i)).map((g) => g.rotateX((i / count) * Math.PI * 2))).flat();
const ease = (t) => t * t * (3 - 2 * t);
// R = rim radius. Every design gives its spokes; dish = how far the face of the hub sits inside the lip
const DESIGNS = {
  eight: { R: 0.68, dish: 0.35, make: (R) => ring(8, () => spoke((t) => ({ r: 0.13 + (R - 0.14) * t, wide: 0.15 - 0.055 * Math.sin(t * 3.1) + 0.03 * t, face: 0.5 + 0.22 * ease(t), deep: 0.35 }))) },
  six: { R: 0.72, dish: 0.3, make: (R) => ring(6, () => spoke((t) => ({ r: 0.13 + (R - 0.14) * t, wide: 0.21 - 0.07 * Math.sin(t * 3.1) + 0.05 * t, face: 0.55 + 0.3 * t ** 1.6, deep: 0.45 }))) },
  muscle: { R: 0.66, dish: 0.25, make: (R) => ring(5, () => spoke((t) => ({ r: 0.12 + (R - 0.13) * t, wide: 0.17 + 0.2 * t ** 1.5, face: 0.62 - 0.1 * Math.sin(t * 3.1), deep: 0.5 }))) },
  split: { R: 0.75, dish: 0.35, make: (R) => ring(5, () => [-1, 1].map((s) => spoke((t) => ({ r: 0.13 + (R - 0.14) * t, side: s * (0.045 + 0.1 * t ** 0.8), wide: 0.085 - 0.02 * t, face: 0.5 + 0.38 * t ** 1.7, deep: 0.35 })))) },
  mesh: { R: 0.7, dish: 0.45, make: (R) => ring(14, () => [-1, 1].map((s) => spoke((t) => ({ r: 0.17 + (R * 0.94 - 0.17) * t, side: s * 0.105 * (t - 0.35), wide: 0.034, face: 0.42 + 0.2 * ease(t) + s * 0.012, deep: 0.16 }), 4))) },
  blade: { R: 0.78, dish: 0.35, make: (R) => ring(10, (i) => spoke((t) => ({ r: 0.13 + (R - 0.14) * t, side: 0.13 * t * t, wide: (i % 2 ? 0.085 : 0.06) + 0.03 * t, face: 0.45 + 0.45 * t ** 1.8, deep: 0.3 }))) },
  fan: { R: 0.72, dish: 0.1, make: (R) => [lathe([[0.72, 0.1], [0.82, R * 0.5], [0.86, R * 0.86], [0.8, R * 0.93]], 48), ...ring(24, () => spoke((t) => ({ r: R * (0.62 + 0.27 * t), side: 0.05 * t, wide: 0.022, face: 0.93, deep: 0.12 }), 3))] },
};

function parts(design) {
  if (cache.has(design)) return cache.get(design);
  const { R, make } = DESIGNS[design], h = 1 - R;
  const clean = (list) => mergeGeometries(list.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; }));
  const made = {
    tyre: lathe([[-0.9, R], [-1, R + h * 0.3], [-1, R + h * 0.62], [-0.9, R + h * 0.88], [-0.62, R + h * 0.985], [0, 1], [0.62, R + h * 0.985], [0.9, R + h * 0.88], [1, R + h * 0.62], [1, R + h * 0.3], [0.9, R]], 56),
    band: lathe([[1.004, R + h * 0.5], [1.004, R + h * 0.64]], 56),
    lip: lathe([[0.9, R * 1.015], [0.97, R * 1.0], [0.95, R * 0.965], [0.84, R * 0.945], [0.72, R * 0.93], [-0.3, R * 0.9], [-0.9, R * 0.95]], 56),
    face: clean([...make(R), ...ring(5, () => new THREE.CylinderGeometry(0.018, 0.018, 0.07, 6).rotateZ(Math.PI / 2).translate(DESIGNS[design].R && 0.62, 0.095, 0)), lathe([[0.2, 0.19], [0.5, 0.18], [0.58, 0.15], [0.58, 0.07]], 28), lathe([[0.55, 0.066], [0.7, 0.058], [0.72, 0.001]], 20)]),
    disc: clean([lathe([[-0.1, R * 0.4], [0.02, R * 0.42], [0.02, R * 0.84], [-0.14, R * 0.84]], 48), ...ring(24, (i) => new THREE.CylinderGeometry(0.012, 0.012, 0.01, 6).rotateZ(Math.PI / 2).translate(0.024, R * (0.52 + (i % 3) * 0.11), 0))]),
    back: lathe([[-0.3, 0.001], [-0.3, R * 0.93]], 28),
    caliper: (() => { const s = new THREE.Shape(); s.absarc(0, 0, R * 0.9, -0.55, 0.55); s.absarc(0, 0, R * 0.56, 0.5, -0.5, true); return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelSize: 0.012, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 10 }).rotateY(Math.PI / 2).rotateX(Math.PI / 2 + 2.6).translate(-0.06, 0, 0); })(),
  };
  cache.set(design, made);
  return made;
}

const shared = {
  disc: new THREE.MeshStandardMaterial({ color: 0x8c8f94, metalness: 0.95, roughness: 0.32, side: THREE.DoubleSide }),
  back: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9, side: THREE.DoubleSide }),
  polished: new THREE.MeshStandardMaterial({ color: 0xe4e7ea, metalness: 1, roughness: 0.14, side: THREE.DoubleSide }),
};
const paints = new Map();
const paint = (color, metal = 0.85, rough = 0.27) => { const key = `${color}/${metal}`; if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, side: THREE.DoubleSide })); return paints.get(key); };

// spin turns, still stays (it holds the brake). look = { rim, color, lip, caliper }, outer = 1 when the outside points to +x
export function addWheel(spin, still, { radius, width, outer, look, band }) {
  const p = parts(look.rim), sized = (g, m, home) => {
    const mesh = new THREE.Mesh(g, m), turn = new THREE.Group();
    mesh.scale.set(width / 2, radius, radius);
    turn.rotation.y = outer > 0 ? 0 : Math.PI;
    turn.add(mesh);
    home.add(turn);
    return mesh;
  };
  sized(p.tyre, tyreMaterial(band !== undefined), spin).castShadow = true;
  if (band !== undefined) sized(p.band, paint(band, 0, 0.6), spin); // coloured ring on the sidewall of a slick
  sized(p.lip, look.lip ? paint(look.lip) : shared.polished, spin);
  sized(p.face, paint(look.color, look.color === 0xf2f2ee ? 0.1 : 0.85), spin);
  sized(p.disc, shared.disc, spin);
  sized(p.back, shared.back, still);
  sized(p.caliper, paint(look.caliper, 0.2, 0.35), still);
}
