// The picture of the land: photo sky, ground, road, trees, houses, the buyer at the end.
import * as THREE from 'three';
import { GLTFLoader, mergeGeometries } from './vendor/addons.js';
import { makeWorld, ROAD, FORK, JOIN, CITY } from './world.js';
import { buildScenery } from './scenery.js';
import { add, box, tube, ball, ring, group, mat, sign, bake, drawn, thing, STEEL, GLOW } from './parts.js';
import { person, pose } from './people.js';
import { TEST, SHAKE } from './layout.js';
import { chapter, buyerOf } from './story.js';

// Skies are bright (HDR) photos (Poly Haven, CC0) stored as two small pictures: the colours, and how much brighter each spot really is.
const SKIES = {
  day: { file: 'sky_day', k: 0.41558, G: 4.4881, direction: [0.7566, 0.42, 0.6486], fog: 0xb9cbdc, sun: 0xffe2b8, power: 4.2, light: 1.1, exposure: 0.8 },
  sunset: { file: 'sky_sunset', k: 0.44755, G: 11.9694, direction: [0.8098, 0.38, 0.5853], fog: 0xd09a78, sun: 0xffa45e, power: 4.6, light: 1, exposure: 0.85 },
  night: { file: 'sky_night', cap: 2.6, tint: [0.5, 0.62, 1], k: 1.47977, G: 16.4602, direction: [0.7783, 0.5, 0.5553], fog: 0x1c2c4c, sun: 0xa8c4ff, power: 2.4, light: 1.3, exposure: 1.1 },
  desert: { file: 'sky_day', k: 0.41558, G: 4.4881, direction: [0.7566, 0.42, 0.6486], tint: [1.06, 1, 0.92], fog: 0xe8cda6, sun: 0xffdca6, power: 4.4, light: 1.1, exposure: 0.8 },
};
const loader = new THREE.TextureLoader(), gltf = new GLTFLoader(), kept = new Map();
const keep = (k, make) => { if (!kept.has(k)) kept.set(k, make()); return kept.get(k); };
const photo = (name, color) => keep(name, () => loader.loadAsync(`assets/${name}.webp`).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; }));
const model = (name) => keep(`m${name}`, () => gltf.loadAsync(`assets/props/${name}.glb`).then((f) => {
  let m; f.scene.updateMatrixWorld(); f.scene.traverse((o) => { if (o.isMesh) m = o; });
  const g = m.geometry.clone().applyMatrix4(m.matrixWorld); g.computeBoundingBox(); const b = g.boundingBox, h = b.max.y - b.min.y;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(1 / h, 1 / h, 1 / h); g.computeBoundingSphere();
  if (/^cactus/.test(name)) m.material.color.set(0x9caa88);
  return { geometry: g, material: m.material };
}));
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const skyPics = (id) => keep(`sky${SKIES[id].file}`, () => Promise.all([loader.loadAsync(`assets/${SKIES[id].file}.webp`), loader.loadAsync(`assets/${SKIES[id].file}_gain.webp`)]));
// the sky of a trip: one photo melts into the next while you drive, and sun, fog and headlights follow. keys: [[part of the trip, sky], …]
async function makeSky(renderer, keys) {
  const pics = {}; for (const [, id] of keys) pics[id] ||= skyPics(id); for (const id in pics) pics[id] = await pics[id];
  const big = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false }), small = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false }), pm = new THREE.PMREMGenerator(renderer);
  for (const t of [big, small]) { t.texture.mapping = THREE.EquirectangularReflectionMapping; t.texture.wrapS = THREE.RepeatWrapping; t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter; }
  const u = { mixK: { value: 0 } }; for (const q of ['A', 'B']) for (const n of ['color', 'gain', 'k', 'G', 'cap', 'tint']) u[n + q] = { value: n === 'tint' ? new THREE.Vector3() : null };
  const one = (q) => `min(vec3(cap${q}), tint${q} * pow(texture2D(color${q}, vUv).rgb, vec3(2.2)) * exp2(texture2D(gain${q}, vUv).r * G${q}) / k${q})`;
  const mixer = new THREE.ShaderMaterial({ depthTest: false, uniforms: u, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `uniform sampler2D colorA, gainA, colorB, gainB; uniform float mixK, kA, GA, capA, kB, GB, capB; uniform vec3 tintA, tintB; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(${one('A')}, ${one('B')}, mixK), 1.0); }` });
  const sky = { texture: big.texture, env: null, dir: new THREE.Vector3(), fog: new THREE.Color(), sun: new THREE.Color(), power: 1, light: 1, exposure: 1, dark: 0 }, c = new THREE.Color(); let env = null, shown = -1, lit = -1;
  const put = (q, id) => { const o = SKIES[id]; [u[`color${q}`].value, u[`gain${q}`].value] = pics[id]; u[`k${q}`].value = o.k; u[`G${q}`].value = o.G; u[`cap${q}`].value = o.cap || 1e4; u[`tint${q}`].value.set(...(o.tint || [1, 1, 1])); };
  const draw = (to) => { const old = renderer.getRenderTarget(); quad.material = mixer; renderer.setRenderTarget(to); renderer.render(quad, flatCam); renderer.setRenderTarget(old); };
  sky.set = (at) => { // at: how much of the trip is done, 0 to 1
    let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= at) i++; const A = keys[i], B = keys[i + 1] || A, k = B === A || A[1] === B[1] ? 0 : Math.max(0, Math.min(1, (at - A[0]) / (B[0] - A[0]))), now = i + k; if (Math.abs(now - shown) < 0.006) return; const a = SKIES[A[1]], b = SKIES[B[1]], L = (n) => a[n] + (b[n] - a[n]) * k;
    const redo = shown < 0 || Math.floor(now) !== Math.floor(shown) || k > 0; shown = now; put('A', A[1]); put('B', B[1]); u.mixK.value = k;
    sky.dir.set(...a.direction.map((v, j) => v + (b.direction[j] - v) * k)).normalize(); sky.fog.set(a.fog).lerp(c.set(b.fog), k); sky.sun.set(a.sun).lerp(c.set(b.sun), k); sky.light = L('light'); sky.exposure = L('exposure'); const n = (o) => (o === SKIES.night ? 1 : o === SKIES.sunset ? 0.3 : 0); sky.dark = n(a) + (n(b) - n(a)) * k; sky.power = L('power') * (1 - Math.max(0, sky.dark - 0.3) * (1 - sky.dark) * 1.6);
    if (redo) draw(big); if (redo && (lit < 0 || Math.abs(now - lit) > 0.07)) { lit = now; draw(small); env = pm.fromEquirectangular(small.texture, env); sky.env = env.texture; }
  };
  // the sky itself: a ball around the camera, drawn only where nothing else is
  sky.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: big.texture } }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0)).xyww; }', fragmentShader: 'varying vec3 d; uniform sampler2D t; void main() { vec3 n = normalize(d); gl_FragColor = vec4(texture2D(t, vec2(atan(n.z, n.x) * 0.15915494 + 0.5, asin(clamp(n.y, -1.0, 1.0)) * 0.31830989 + 0.5)).rgb, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sky.dome.frustumCulled = false; sky.dome.renderOrder = 1; sky.night = keys.some((q) => q[1] === 'night'); sky.set(0);
  sky.free = () => { sky.dome.geometry.dispose(); sky.dome.material.dispose(); big.dispose(); small.dispose(); env?.dispose(); pm.dispose(); mixer.dispose(); }; return sky;
}
// the men around the buyer. When the deal goes wrong, the same faces shoot
export const GUARDS = [{ suit: 8, skin: 1, hat: 11, face: 1, wear: 4 }, { suit: 7, skin: 3, hat: 13, face: 3, wear: 4 }, { suit: 9, skin: 0, hat: 12, face: 5, wear: 3 }, { suit: 8, skin: 2, hat: 2, face: 3, wear: 1 }, { suit: 9, skin: 1, hat: 13, face: 3, wear: 4 }];
export const PLANTS = ['cactus', 'joshua', 'linden', 'snowpine', 'sandrock', 'basalt'];

export async function buildLand(renderer, seed, wanted, trip = 0) { // trip 0: only the picture behind the menu
  const w = makeWorld(seed, wanted), b = w.biome, g = new THREE.Group(), own = [], std = (o) => { const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }); own.push(m); return m; };
  const [sky, map, normalMap, road, roadN, roadR] = await Promise.all([makeSky(renderer, (trip && chapter(trip).sky || [[0, b.sky]]).map(([p, id]) => [p, id === 'day' && b.sky === 'desert' ? 'desert' : id])), photo(`${b.ground}_color`, true), photo(`${b.ground}_normal`), photo('asphalt_color', true), photo('asphalt_normal'), photo('asphalt_rough')]);
  // many small things: only the ones close to you are drawn
  const shade = (m) => { m.userData.close = 0; let n = 0; m.onBeforeShadow = () => { n = m.count; m.count = m.userData.close; }; m.onAfterShadow = () => { m.count = n; }; }; // only what stands close by throws a shadow
  const crowds = [], crowd = (m, reach) => { shade(m); const n = m.count, all = m.instanceMatrix.array.slice(), col = m.instanceColor?.array.slice(); crowds.push({ m, n, all, col, reach: reach * reach }); return m; };
  // the ground, with soft patches of light and dark so that the photo does not repeat
  const soil = std({ map, normalMap, color: new THREE.Color(b.tint).multiply(new THREE.Color(...b.glow)), vertexColors: true, normalScale: new THREE.Vector2(0.8, 0.8) });
  const wave = (x, z) => 0.86 + 0.16 * Math.sin(x / 37 + Math.sin(z / 51) * 2) * Math.sin(z / 43) + 0.08 * Math.sin(x / 9 + z / 13);
  const ground = (pos, idx, unit) => {
    const geo = new THREE.BufferGeometry(), uv = new Float32Array((pos.length / 3) * 2), col = new Float32Array(pos.length);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const n = geo.attributes.normal;
    for (let i = 0; i < pos.length / 3; i++) { uv[i * 2] = pos[i * 3] / unit; uv[i * 2 + 1] = pos[i * 3 + 2] / unit; const c = wave(pos[i * 3], pos[i * 3 + 2]) * (0.55 + 0.45 * THREE.MathUtils.smoothstep(n.getY(i), 0.55, 0.92)); col[i * 3] = c; col[i * 3 + 1] = c * (0.94 + 0.06 * n.getY(i)); col[i * 3 + 2] = c * (0.9 + 0.1 * n.getY(i)); }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(geo, soil); m.receiveShadow = true; g.add(m); return m;
  };
  g.add(sky.dome); ground(w.cells.pos, w.cells.idx, 7);
  { // far away: a coarse net under the fine one
    const C = 40, box3 = new THREE.Box3(); for (const p of w.pts) box3.expandByPoint(new THREE.Vector3(p.x, 0, p.z)); box3.expandByScalar(720);
    const nx = Math.ceil((box3.max.x - box3.min.x) / C), nz = Math.ceil((box3.max.z - box3.min.z) / C), pos = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = box3.min.x + i * C, z = box3.min.z + j * C, q = w.nearest(x, z); pos.push(x, q.d < 95 ? w.land(x, z, q) - 11 : (q.d > 230 ? w.base(x, z) * 1.3 + b.wall * 0.9 + (Math.min(q.d, 330) - 230) * 0.12 : w.land(x, z, q) - 0.5), z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    ground(pos, idx, 24);
  }
  const strip = (from, to, m, a = 0, c = 0, lift = 0) => { const s = w.strip(from, to, a, c, lift), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2)); geo.setIndex(s.idx); geo.computeVertexNormals(); const o = new THREE.Mesh(geo, m); o.receiveShadow = true; g.add(o); return o; };
  const tar = std({ map: road, normalMap: roadN, roughnessMap: roadR, color: new THREE.Color(b.road).multiplyScalar(1.7), side: THREE.DoubleSide }), dirt = std({ map, normalMap, color: new THREE.Color(b.tint).multiply(new THREE.Color(...b.glow)).multiplyScalar(0.8), side: THREE.DoubleSide });
  const white = std({ color: 0xe9e6da, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), yellow = std({ color: 0xf0b429, roughness: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  { // the mountain trail: the same soil, pressed down by wheels, soft at the edges
    const t = w.trails, geo = new THREE.BufferGeometry(), n = t.pos.length / 3, uv = new Float32Array(n * 2), col = new Float32Array(n * 3), S1 = THREE.MathUtils.smoothstep, tone = b.ground === 'snow' ? [0.78, 0.74, 0.72] : b.ground === 'grass' ? [1.12, 0.62, 0.62] : [0.8, 0.72, 0.66];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); geo.setIndex(t.idx); geo.computeVertexNormals();
    for (let i = 0; i < n; i++) { const s = t.sn[i * 2], x = t.sn[i * 2 + 1], a = Math.abs(x), px = t.pos[i * 3], pz = t.pos[i * 3 + 2], edge = S1(a + Math.sin(s / 5) * 0.7, 4.2, 6.6), rut = Math.exp(-(((a - 1.75) / 0.62) ** 2)), mid = Math.exp(-((a / 0.8) ** 2)), c = wave(px, pz), k = (1 - edge) * (0.82 - rut * 0.3 + mid * 0.12 + Math.sin(s * 1.7 + x * 2) * 0.03); uv[i * 2] = px / 7; uv[i * 2 + 1] = pz / 7; for (let j = 0; j < 3; j++) col[i * 3 + j] = c * edge * [1, 0.98, 0.98][j] + tone[j] * k; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(geo, soil); m.receiveShadow = true; g.add(m); own.push(geo);
  }
  strip(-ROAD, ROAD, tar);
  // places every few metres along all the asphalt there is: the main road and the highway
  const along = (step, from, to) => { const l = []; for (let s = from; s < to; s += step) { if (!w.dirt(s, 0) && !w.dirt(s + 3, 0)) l.push([s, 0]); if (s > FORK + 12 && s < JOIN - 12) l.push([s, 1]); } return l; };
  { // pavements and side streets of the city
    const stone = std({ roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, map: drawn(128, 128, (c) => { c.fillStyle = '#a9a69e'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#85827a'; c.lineWidth = 3; c.strokeRect(0, 0, 128, 128); for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? '#0001' : '#fff2'; c.fillRect(Math.random() * 128, Math.random() * 128, 3, 3); } }, [3, 3]) }), sheet = (pos, uv, idx, m) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); const o = new THREE.Mesh(geo, m); o.receiveShadow = true; g.add(o); own.push(geo); };
    for (const side of [-1, 1]) { const pos = [], uv = [], idx = []; let i = 0; for (let s = -118; s <= CITY; s += 2, i++) { for (const n of [ROAD, ROAD + 3.5]) { const p = w.beside(s, side * n, 0); pos.push(p.x, p.y + 0.03, p.z); uv.push(n / 6, s / 6); } if (i && !w.crossings.some((q) => Math.abs(q.s - s + 1) < 4)) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } } sheet(pos, uv, idx, stone); }
    const flat = tar.clone(); flat.polygonOffset = true; flat.polygonOffsetFactor = -1; own.push(flat);
    for (const q of w.crossings) for (const side of [-1, 1]) { const pos = [], uv = [], idx = []; for (let i = 0; i <= 16; i++) { const n = side * (ROAD - 0.6 + i * 2.6); for (const e of [-3.4, 0, 3.4]) { const p = w.beside(q.s, n, 0), x = p.x + Math.sin(p.h) * e, z = p.z - Math.cos(p.h) * e; pos.push(x, Math.max(w.ground(x, z), i < 3 ? p.y : -1e9) + 0.045, z); uv.push(e / 6, n / 6); } if (i) for (const j of [0, 1]) { const k = i * 3 + j; idx.push(k - 3, k - 2, k, k - 2, k + 1, k); } } sheet(pos, uv, idx, flat); }
    // zebra crossings
    const n = w.crossings.length * 16, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 2.6).rotateX(-Math.PI / 2), white, n), d = new THREE.Object3D(); let i = 0; for (const q of w.crossings) for (const e of [-6, 6]) for (let k = 0; k < 8; k++) { const p = w.beside(q.s + e, -5.3 + k * 1.5, 0); d.position.set(p.x, p.y + 0.016, p.z); d.rotation.set(0, -p.h, 0); d.updateMatrix(); m.setMatrixAt(i++, d.matrix); } m.receiveShadow = true; m.frustumCulled = false; g.add(m);
  }
  strip(-ROAD - 3.5, -ROAD, dirt, 0.4, 0); strip(ROAD, ROAD + 3.5, dirt, 0, 0.4); strip(-ROAD + 0.35, -ROAD + 0.53, white, 0, 0, 0.012); strip(ROAD - 0.53, ROAD - 0.35, white, 0, 0, 0.012);
  { // dashes
    const list = along(11, -60, w.length + 90), n = list.length, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 4).rotateX(-Math.PI / 2), yellow, n), d = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const p = w.at(...list[i]); d.position.set(p.x, p.y + 0.014, p.z); d.rotation.set(Math.atan(p.slope), -p.h, 0, 'YXZ'); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.receiveShadow = true; m.frustumCulled = false; g.add(m);
  }
  { // reflector posts
    const list = along(24, 300, w.length), n = list.length * 2, m = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(0.1, 0.95, 0.06).translate(0, 0.45, 0)]), std({ color: 0xf2f2ee, roughness: 0.6 }), n), r = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.13, 0.075), mat(0xff4a2a, GLOW(0xff3a1a, 0.9)), n), d = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const [s, way] = list[i >> 1], p = w.beside(s, (i % 2 ? 1 : -1) * (ROAD + 1.15), way); d.position.set(p.x, p.y - (w.bridgeAt(s, way, 6) ? 30 : 0.15), p.z); d.rotation.set(0, -p.h, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); d.position.y += 0.72; d.updateMatrix(); r.setMatrixAt(i, d.matrix); } m.castShadow = true; m.frustumCulled = r.frustumCulled = false; g.add(m, r);
  }
  // guard rails on the outside of every bend
  if (w.rails.length) {
    const metal = std({ color: 0xc3c9d0, metalness: 0.6, roughness: 0.4 }), n = w.rails.length, beam = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(0.07, 0.13, 1).translate(0, 0.66, 0), new THREE.BoxGeometry(0.07, 0.13, 1).translate(0, 0.46, 0), new THREE.BoxGeometry(0.03, 0.12, 1).translate(0, 0.56, 0)]), metal, n), post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 1.5, 0.14).translate(0, 0.02, 0), std({ color: 0x5c636b, roughness: 0.7 }), n), d = new THREE.Object3D(); d.rotation.order = 'YXZ';
    w.rails.forEach((o, i) => { d.position.set(o.x, o.y, o.z); d.rotation.set(o.tilt, o.yaw, 0); d.scale.set(1, 1, o.long); d.updateMatrix(); beam.setMatrixAt(i, d.matrix); d.scale.z = 1; d.rotation.x = 0; d.updateMatrix(); post.setMatrixAt(i, d.matrix); }); beam.castShadow = post.castShadow = beam.receiveShadow = true; beam.frustumCulled = post.frustumCulled = false; g.add(crowd(beam, 170), crowd(post, 110)); post.castShadow = false;
  }
  { // red arrows in the sharp bends
    const arrow = (dir) => std({ side: THREE.DoubleSide, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: b.dark ? 0.7 : 0.18, map: drawn(256, 128, (q) => { q.fillStyle = '#d3222a'; q.fillRect(0, 0, 256, 128); q.fillStyle = '#fff'; for (const x of [30, 140]) { q.save(); q.translate(x + 44, 64); q.scale(dir, 1); q.beginPath(); q.moveTo(-44, -50); q.lineTo(0, -50); q.lineTo(44, 0); q.lineTo(0, 50); q.lineTo(-44, 50); q.lineTo(0, 0); q.fill(); q.restore(); } }) }), spots = { '1': [], '-1': [] };
    for (const o of w.bends) if (o.hard > 0.019 && o.s > CITY && !w.dirt(o.s, 0) && !w.dirt(o.end, 0)) for (const k of [0.3, 0.5, 0.7, 0.9]) { const s = o.s + (o.end - o.s) * k, p = w.beside(s, -o.dir * (ROAD + 2)); spots[o.dir].push([p, w.at(s - 26).h]); }
    for (const dir of [1, -1]) { const l = spots[dir]; if (!l.length) continue; const m = arrow(dir); m.emissiveMap = m.map; const i3 = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 1), m, l.length), legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 3, 0.1), std({ color: 0x6d747c }), l.length), d = new THREE.Object3D(); l.forEach(([p, h], i) => { d.position.set(p.x, p.y + 1.55, p.z); d.rotation.set(0, -h, 0); d.updateMatrix(); i3.setMatrixAt(i, d.matrix); d.position.y -= 1.2; d.translateZ(-0.08); d.updateMatrix(); legs.setMatrixAt(i, d.matrix); }); i3.castShadow = true; i3.frustumCulled = legs.frustumCulled = false; g.add(i3, legs); }
  }
  // concrete roofs that keep falling rocks off the road
  for (const o of w.sheds) {
    const way = o.way || 0, p0 = w.at(o.s + o.long / 2, way), h = group(g, p0.x, p0.y, p0.z), grey = mat(0x9a978f, { roughness: 0.95 }), dark = mat(0x77746d, { roughness: 0.95 }), wideR = ROAD + 2.1, a = w.beside(o.s + o.long / 2, 24, way), c = w.beside(o.s + o.long / 2, -24, way), wall = w.ground(a.x, a.z) > w.ground(c.x, c.z) ? 1 : -1;
    const put = (gw, gh, gd, m, s, n, y) => { const p = w.beside(s, n, way), q = w.at(s, way), e = box(gw, gh, gd, m, p.x - p0.x, q.y - p0.y + y, p.z - p0.z, h, 0); e.rotation.order = 'YXZ'; e.rotation.set(Math.atan(q.slope), -q.h, 0); };
    for (let s = 0; s <= o.long; s += 4) { put(wideR * 2 + 0.6, 0.55, 4.7, grey, o.s + s, 0, 6.5); put(0.5, 7.6, 4.7, dark, o.s + s, wall * wideR, 2.7); put(wideR * 2 + 0.8, 0.3, 0.4, dark, o.s + s, 0, 6.1); }
    for (let k = 0; k <= 5; k++) put(0.7, 7.6, 0.7, grey, o.s + (k / 5) * o.long, -wall * (ROAD + 1.6), 2.7);
    bake(h);
  }
  // slippery spots
  const shiny = w.patches.length && std({ ice: { color: 0xbfe6ff, roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.8 }, puddle: { color: 0x39454f, roughness: 0.03, metalness: 0.45, transparent: true, opacity: 0.8 }, oil: { color: 0x07070c, roughness: 0.06, metalness: 0.4 }, sand: { map, normalMap, color: b.tint } }[b.patch]);
  if (shiny) { shiny.polygonOffset = true; shiny.polygonOffsetFactor = -3; shiny.side = THREE.DoubleSide; }
  w.patches.forEach((o, k) => {
    const pos = [], idx = [], uv = [], A = 30, J = 5; for (let j = 0; j <= J; j++) for (let i = 0; i <= A; i++) { const a = (i / A) * 6.2832, e = (j / J) * (1 + Math.sin(a * 3 + k) * 0.13 + Math.sin(a * 5 + k * 2) * 0.09), p = w.beside(o.s + Math.sin(a) * o.long * e, Math.max(-ROAD, Math.min(ROAD, o.n + Math.cos(a) * o.wide * e))); pos.push(p.x, p.y + 0.02, p.z); uv.push(p.x / 5, p.z / 5); }
    for (let j = 0; j < J; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, c = a + A + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, shiny); m.receiveShadow = true; g.add(m);
  });
  // small stones and grass beside the road
  {
    const green = b.ground === 'grass', n = 5200, d = new THREE.Object3D(), blade = green ? mergeGeometries([0, 1, 2, 3, 4].map((i) => new THREE.ConeGeometry(0.035, 0.42, 3).translate(0, 0.2, 0).rotateZ((i - 2) * 0.24).rotateY(i * 1.3).translate(Math.sin(i * 2) * 0.09, 0, Math.cos(i * 2) * 0.09))) : new THREE.DodecahedronGeometry(0.13);
    const m = new THREE.InstancedMesh(blade, std({ color: 0xffffff }), n), c = new THREE.Color(), base = green ? [0.27, 0.55, 0.36] : b.ground === 'snow' ? [0.6, 0.12, 0.72] : [0.06, 0.35, 0.38];
    for (let i = 0; i < n; i++) { const p = w.beside(Math.random() * (w.length + 100) - 60, (i % 2 ? 1 : -1) * (ROAD + 1.9 + Math.random() ** 2 * 22)); d.position.set(p.x, w.ground(p.x, p.z) - (w.onYard(p.x, p.z, 1) ? 9 : 0.02), p.z); d.rotation.set(0, Math.random() * 6, 0); d.scale.setScalar(0.5 + Math.random() ** 2 * 1.6); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.setHSL(base[0] + Math.random() * 0.03, base[1], base[2] * (0.7 + Math.random() * 0.6))); }
    m.receiveShadow = true; m.frustumCulled = false; g.add(crowd(m, 75));
  }
  const water = buildRiver(w, g, own, std, b), scenery = buildScenery(w, g, crowd);
  // houses
  const floats = [];
  for (const o of w.houses) model(o.name).then(({ geometry, material }) => { const m = new THREE.Mesh(geometry, material); m.position.set(o.x, o.y, o.z); m.rotation.y = o.yaw; m.scale.setScalar(o.tall); m.castShadow = m.receiveShadow = true; g.add(m); if (o.float) { floats.push([m, o.y]); const c = add(new THREE.CylinderGeometry(1.2, 5, 13, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), o.x, o.y - 5.5, o.z, g); c.castShadow = c.receiveShadow = false; } }).catch(() => {});
  // trees: the detailed ones close by, simple ones further away
  const herds = [];
  for (const name of new Set(w.trees.map((t) => t.name))) Promise.all([model(name), model(`${name}_far`)]).then(([near, far]) => {
    const list = w.trees.filter((t) => t.name === name), d = new THREE.Object3D(), c = new THREE.Color();
    for (const t of list) { d.position.set(t.x, t.y, t.z); d.rotation.set(0, t.yaw, 0); d.scale.setScalar(t.tall); d.updateMatrix(); t.m = d.matrix.clone(); }
    const mk = (o, cast) => { const m = new THREE.InstancedMesh(o.geometry, near.material, list.length); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; shade(m); m.setColorAt(0, c.set(0xffffff)); g.add(m); return m; };
    herds.push({ list, near: mk(near, true), far: mk(far, false) });
  }).catch(() => {});
  const c = new THREE.Color(), out = { cull: 0 };
  // where the deal happens: a lonely clearing, two cars with their lights on, and people who do not smile
  const fires = []; const end = w.deal, gate = group(g, end.x, w.ground(end.x, end.z), end.z); gate.rotation.y = -end.h; // the RV arrives from +z
  const ride = (x, z, yaw, paint, long) => { const q = group(gate, x, 0, z), k = mat(paint, { metalness: 0.6, roughness: 0.18 }), gl = mat(0x1c2733, { roughness: 0.05, metalness: 0.4 }); q.rotation.y = yaw; box(1.9, 0.6, long, k, 0, 0.72, 0, q, 0.16); box(1.66, 0.56, long * 0.6, gl, 0, 1.22, 0.2, q, 0.18); box(1.6, 0.08, long * 0.54, k, 0, 1.5, 0.2, q, 0.04); for (const a of [-0.85, 0.85]) for (const c of [-0.34, 0.34]) { tube(0.36, 0.26, 0x141416, a, 0.38, c * long, q, 0.36, 0, Math.PI / 2); tube(0.2, 0.28, mat(0xd8dde3, STEEL), a, 0.38, c * long, q, 0.2, 0, Math.PI / 2); } for (const a of [-0.65, 0.65]) { box(0.34, 0.16, 0.06, mat(0xfff3c4, GLOW(0xffe9a0, 3)), a, 0.8, -long / 2, q, 0.02); const c = add(new THREE.CylinderGeometry(0.16, 1.7, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffedb0, transparent: true, opacity: b.dark ? 0.1 : 0.035, depthWrite: false, fog: false, vertexColors: true, blending: THREE.AdditiveBlending }), a, 0.62, -long / 2 - 4.5, q, Math.PI / 2 + 0.04); { const y = c.geometry.attributes.position, col = new Float32Array(y.count * 3); for (let i = 0; i < y.count; i++) col.fill(y.getY(i) > 0 ? 1 : 0, i * 3, i * 3 + 3); c.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); } c.userData.live = true; c.castShadow = c.receiveShadow = false; } };
  ride(6.2, -6.5, Math.PI - 0.5, 0x0c0d11, 7.2); ride(-6.4, -6, Math.PI + 0.55, 0x7a1f3a, 5);
  gate.updateWorldMatrix(true, false); { // a folding table with scales, a lamp, oil drums with a fire, a tarpaulin
    box(1.9, 0.06, 0.8, 0x6f7680, 1.3, 0.8, -1.6, gate, 0.02); for (const x of [0.5, 2.1]) for (const z of [-1.9, -1.3]) box(0.05, 0.8, 0.05, 0x3a4048, x, 0.4, z, gate, 0);
    for (const [x, z] of [[-3.4, -2.6], [4.2, -2.2]]) { tube(0.34, 0.9, mat(0x6e3b22, { metalness: 0.4, roughness: 0.7 }), x, 0.45, z, gate); tube(0.3, 0.03, mat(0xff8a2a, GLOW(0xff5a10, 2.6)), x, 0.89, z, gate); for (let i = 0; i < 4; i++) tube(0.05, 0.7, 0x3a2416, x + Math.cos(i * 1.6) * 0.1, 1, z + Math.sin(i * 1.6) * 0.1, gate, 0.05, 0.35 * Math.sin(i * 1.6), 0.35 * Math.cos(i * 1.6)); fires.push(gate.localToWorld(new THREE.Vector3(x, 1, z)).toArray()); }
    for (const s of [-1, 1]) { tube(0.06, 5, 0x3a4048, s * 8.5, 2.5, 1, gate); box(0.7, 0.36, 0.2, mat(0xfff6e0, GLOW(0xfff0cc, 4)), s * 8.4, 5, 1, gate, 0.05).rotation.y = -s * 0.7; }
  }
  // on the table: the test. A lamp, a flask that turns blue, and the bag of the players
  const kit = group(gate, 1.35, 0.83, -1.6); kit.userData.live = true; const liquid = new THREE.MeshStandardMaterial({ color: 0xf2f6f8, roughness: 0.08, transparent: true, opacity: 0.92 }); own.push(liquid);
  { const gl = mat(0xdff4ff, { roughness: 0.04, transparent: true, opacity: 0.32 }); add(new THREE.CylinderGeometry(0.035, 0.12, 0.26, 20), gl, 0.42, 0.14, 0.12, kit); tube(0.04, 0.08, gl, 0.42, 0.3, 0.12, kit); const l = add(new THREE.CylinderGeometry(0.07, 0.112, 0.13, 20), liquid, 0.42, 0.075, 0.12, kit); l.userData.live = true; for (let i = 0; i < 4; i++) tube(0.018, 0.13, [0x35c8ff, 0xf2b93b, 0xe2483d, 0xf6f2ea][i], 0.1 + i * 0.07, 0.09, -0.22, kit); box(0.36, 0.03, 0.08, 0x8a5a33, 0.2, 0.08, -0.22, kit, 0.01); }
  const bag = group(gate); bag.visible = false; bag.userData.live = true; { const c = mat(0x23262d, { roughness: 0.9 }); const closed = thing('duffel'), open = group(null); closed.position.y = 0.18; bag.add(closed, open); box(0.74, 0.22, 0.38, c, 0, 0.12, 0, open, 0.06); box(0.64, 0.02, 0.27, 0x0c0d10, 0, 0.225, 0, open, 0.01); for (const s of [-1, 1]) { const f = box(0.7, 0.02, 0.16, c, 0, 0.27, s * 0.24, open, 0.008); f.rotation.x = s * 0.75; } for (let i = 0; i < 6; i++) { const q = thing('box'); q.scale.setScalar(0.62); q.position.set(-0.22 + (i % 3) * 0.22, 0.27, i > 2 ? 0.07 : -0.07); q.rotation.set(0.2, i, 0.1); open.add(q); } bag.userData = { live: true, closed, open }; }
  const sample = thing('box'); sample.scale.setScalar(0.8); sample.visible = false; sample.userData.live = true; gate.add(sample);
  const money = group(gate); money.visible = false; money.userData.live = true; { const c = mat(0x5c3a21, { roughness: 0.5 }), cash = mat(0x59b368, { roughness: 0.8 }); box(0.56, 0.1, 0.4, c, 0, 0, 0, money, 0.03); box(0.5, 0.02, 0.34, 0x2a1a10, 0, 0.05, 0, money, 0.005); for (let i = 0; i < 9; i++) { box(0.14, 0.05, 0.09, cash, -0.16 + (i % 3) * 0.16, 0.08, -0.11 + Math.floor(i / 3) * 0.11, money, 0.008); box(0.03, 0.054, 0.094, 0xf6f2ea, -0.16 + (i % 3) * 0.16, 0.08, -0.11 + Math.floor(i / 3) * 0.11, money, 0); } const lid = group(money, 0, 0.05, -0.2); lid.rotation.x = -1.9; box(0.56, 0.08, 0.4, c, 0, 0.02, 0.2, lid, 0.03); }
  const board = document.createElement('canvas'); board.width = 512; board.height = 192; const bc = board.getContext('2d'), boardT = new THREE.CanvasTexture(board); boardT.colorSpace = THREE.SRGBColorSpace; own.push(boardT); const show = new THREE.Sprite(new THREE.SpriteMaterial({ map: boardT, transparent: true, depthTest: false, toneMapped: false })); show.scale.set(1.5, 0.56, 1); show.position.set(2.45, 1.8, -2.1); show.visible = false; show.renderOrder = 8; gate.add(show); own.push(show.material);
  kit.traverse((o) => { o.userData.live = true; }); for (const o of [bag, sample, money]) o.traverse((q) => { q.userData.live = true; });
  bake(gate); 
  // the buyer, the money man and two men who only stand there, and the chemist behind the table
  const crew = [[2.6, 0, buyerOf(trip || 1)], [0, 0, GUARDS[2]], [4.9, -1.6, GUARDS[0]], [-2.2, -1.4, GUARDS[1]], [1.35, -2.55, { suit: 6, skin: 0, hat: 13, face: 7, wear: 2 }]].map(([x, z, look], i) => { const p = person(look); p.position.set(x, 0, z); p.rotation.y = Math.PI; if (!i) p.scale.setScalar(1.12); gate.add(p); p.userData.post = [x, z]; return p; });
  const deal = playDeal({ gate, crew, bag, sample, money, kit, liquid, show, bc, board, boardT });

  // the deep mud on the mountain trail, with a post for the winch
  { const M = w.mud, N = 26, L = 7, pos = [], uv = [], idx = [], c = Math.cos(M.h), s = Math.sin(M.h); for (let j = 0; j <= 10; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, r = j / 10, wob = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7), x = Math.cos(a) * r * 4.3 * wob, z = Math.sin(a) * r * L * wob, X = M.x + x * c - z * s, Z = M.z + x * s + z * c; pos.push(X, w.ground(X, Z) + 0.045, Z); uv.push(Math.cos(a) * r * 0.5 + 0.5, Math.sin(a) * r * 0.5 + 0.5); } for (let j = 0; j < 10; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b2 = a + N + 1; idx.push(a, a + 1, b2, a + 1, b2 + 1, b2); }
    const map = drawn(512, 512, (q) => { q.clearRect(0, 0, 512, 512); const e = q.createRadialGradient(256, 256, 120, 256, 256, 256); e.addColorStop(0, '#3a2817ff'); e.addColorStop(0.7, '#46311ef0'); e.addColorStop(1, '#5a412800'); q.fillStyle = e; q.fillRect(0, 0, 512, 512); for (let i = 0; i < 130; i++) { const a = i * 2.4, r = Math.sqrt(i / 130) * 215; q.fillStyle = i % 3 ? '#1f140a55' : '#7a5c3a55'; q.beginPath(); q.ellipse(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 8 + (i % 7) * 4, 4 + (i % 5) * 2, a, 0, 7); q.fill(); } for (const x of [176, 336]) for (let y = 40; y < 480; y += 9) { q.fillStyle = '#170e0690'; q.fillRect(x - 19 + (y % 2) * 3, y, 38, 5); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); const m = std({ map, transparent: true, roughness: 0.16, metalness: 0.1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }); const q = new THREE.Mesh(geo, m); q.receiveShadow = true; g.add(q); own.push(geo, map);
    const p = group(g, ...M.post); tube(0.14, 1.9, 0x6b4a28, 0, 0.7, 0, p, 0.12); for (const y of [0.75, 1.05, 1.35]) tube(0.146, 0.15, y === 1.05 ? 0x17171a : mat(0xf2b705, GLOW(0xf2a005, 0.6)), 0, y, 0, p, 0.144); ring(0.17, 0.025, mat(0xc6ccd4, STEEL), 0, 0.9, 0, p, Math.PI / 2); { const a = add(new THREE.PlaneGeometry(0.9, 0.3), sign('WINCH HERE', 3, 1, '#f2b705', '#17171a', 84), 0, 1.9, 0, p, 0, Math.PI - M.h + Math.PI); a.material = Object.assign(a.material.clone(), { side: THREE.DoubleSide }); tube(0.03, 0.5, 0x3a4048, 0, 1.75, -0.03, p); } }

  out.fires = fires; out.lamp = scenery.light; out.world = w; out.gate = gate; out.group = g; out.sky = sky; out.S = null; out.okraHand = deal.hand; out.okra = crew[0];
  out.update = (eye, dt, time) => {
    scenery.update(eye, dt, time); water.update(eye, dt, time); out.roar = water.near(eye);
    for (const [m, y] of floats) { m.position.y = y + Math.sin(time) * 0.6; m.rotation.y += dt * 0.4; }
    const close = (eye.x - end.x) ** 2 + (eye.z - end.z) ** 2 < 14000; for (const p of crew) p.visible = close; if (close) { const l = scenery.light; l.visible = true; l.color.set(0xffa04a); l.distance = 26; l.intensity = (22 + Math.sin(time * 11) * 3 + Math.sin(time * 7.3) * 3) * (1 - 0.72 * sky.dark); gate.localToWorld(l.position.set(0, 2.6, -1)); } // one lamp for the shop and the fires: every lamp makes the whole picture slower, also when it is off
    if (close) deal.update(out.S, eye, dt, time);
    if ((out.cull -= dt) > 0) return; out.cull = 0.35;
    for (const k of crowds) { let c = 0; for (const [from, to] of [[0, 2600], [2600, k.reach]]) { if (from) k.m.userData.close = c; for (let i = 0; i < k.n; i++) { const o = i * 16, d2 = (k.all[o + 12] - eye.x) ** 2 + (k.all[o + 14] - eye.z) ** 2; if (d2 < from || d2 >= to) continue; k.m.instanceMatrix.array.set(k.all.subarray(o, o + 16), c * 16); if (k.col) k.m.instanceColor.array.set(k.col.subarray(i * 3, i * 3 + 3), c * 3); c++; } } k.m.count = c; k.m.instanceMatrix.needsUpdate = true; if (k.col) k.m.instanceColor.needsUpdate = true; }
    for (const h of herds) { let a = 0, f = 0; for (const t of h.list) { const d = (t.x - eye.x) ** 2 + (t.z - eye.z) ** 2; if (d > out.seeTo) continue; const m = d < out.fine ? h.near : h.far, i = d < out.fine ? a++ : f++; m.setMatrixAt(i, t.m); m.setColorAt(i, c.set(t.color || 0xffffff)); } for (const [m, n] of [[h.near, a], [h.far, f]]) { m.count = m.userData.close = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
  };
  out.free = () => { sky.free(); scenery.free(); g.removeFromParent(); g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); for (const m of own) m.dispose(); };
  return out;
}

// ---------- the gorge: water, the waterfall, spray, and the beams under the bridges ----------
function buildRiver(w, g, own, std, biome) {
  const R = w.river, side = [-R.uz, R.ux], P = (t, d) => [R.x + R.ux * t + side[0] * (d - 4 * Math.sin(t / 17) * THREE.MathUtils.smoothstep(Math.abs(t), 16, 40)), R.z + R.uz * t + side[1] * (d - 4 * Math.sin(t / 17) * THREE.MathUtils.smoothstep(Math.abs(t), 16, 40))];
  const flow = drawn(256, 256, (c) => { c.fillStyle = '#2f8fb8'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 170; i++) { const x = Math.random() * 256, y = Math.random() * 256, l = 20 + Math.random() * 70; c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '20,80,120'},${0.05 + Math.random() * 0.2})`; for (const e of [0, -256]) { c.beginPath(); c.ellipse(x, y + e, 2 + Math.random() * 4, l / 2, 0, 0, 7); c.fill(); } } }, [1, 1]), foam = drawn(256, 512, (c) => { c.clearRect(0, 0, 256, 512); for (let i = 0; i < 420; i++) { const x = Math.random() * 256, y = Math.random() * 512, l = 40 + Math.random() * 150; c.fillStyle = `rgba(${Math.random() < 0.7 ? '255,255,255' : '150,210,235'},${0.1 + Math.random() * 0.35})`; for (const e of [0, -512]) c.fillRect(x, y + e, 1 + Math.random() * 5, l); } }, [2, 1]);
  own.push(flow, foam); const wet = std({ map: flow, color: biome.dark ? 0x4a78a8 : 0xffffff, roughness: 0.12, metalness: 0.15, side: THREE.DoubleSide }), fallM = new THREE.MeshStandardMaterial({ map: foam, transparent: true, roughness: 0.4, side: THREE.DoubleSide, depthWrite: false, color: biome.dark ? 0x9ab8e8 : 0xffffff, emissive: 0xffffff, emissiveIntensity: biome.dark ? 0.12 : 0.1, emissiveMap: foam }), back = std({ map: flow, color: 0xbfe0ee, roughness: 0.3, side: THREE.DoubleSide }); own.push(fallM);
  const sheet = (pos, uv, idx, m) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); const o = new THREE.Mesh(geo, m); g.add(o); own.push(geo); o.receiveShadow = true; return o; };
  { const pos = [], uv = [], idx = []; let i = 0; for (let t = R.fall - 1; t <= R.end + 24; t += 3, i++) { for (let j = 0; j <= 4; j++) { const d = -13 + j * 6.5, q = P(t, d); pos.push(q[0], R.y + Math.sin(t * 0.7 + j) * 0.05, q[1]); uv.push(d / 9, -t / 12); if (i && j) { const k = i * 5 + j; idx.push(k - 6, k - 5, k - 1, k - 5, k, k - 1); } } } sheet(pos, uv, idx, wet); }
  for (const [m, off, wide] of [[back, 0, 6.2], [fallM, 0.5, 6.8], [fallM, 1.1, 5.6]]) { const pos = [], uv = [], idx = [], N = 10, H = R.top - R.y + 0.4; for (let j = 0; j <= N; j++) for (let i = 0; i <= 8; i++) { const v = j / N, d = (i / 8 - 0.5) * 2 * wide * (1 + v * 0.18), q = P(R.fall - 1.4 + off + 5.6 * Math.min(1, v * 2.2) ** 0.7 + Math.cos(i * 1.3) * 0.25, d); pos.push(q[0], R.top - (v ** 1.5) * H + 0.1, q[1]); uv.push(i / 8 + off, 1 - v * 1.4); if (i && j) { const k = j * 9 + i; idx.push(k - 10, k - 9, k - 1, k - 9, k, k - 1); } } sheet(pos, uv, idx, m).renderOrder = off ? 2 : 0; }
  { // rocks at the lip and at the foot
    const rock = std({ color: biome.ground === 'snow' ? 0xb8c4d0 : biome.ground === 'sand' ? 0xa8745a : 0x7f7d76, flatShading: true }), n = 34, m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), rock, n), d = new THREE.Object3D(); for (let i = 0; i < n; i++) { const lip = i < 8, s = i % 2 ? 1 : -1, t = lip ? R.fall - 1 - (i % 3) : i < 18 ? R.fall + 6 + Math.random() * 6 : R.fall + 10 + Math.random() * (R.end - R.fall - 10), q = P(t, s * (lip ? 6.6 + Math.random() * 1.4 : 8 + Math.random() * 3)); d.position.set(q[0], lip ? R.top - 0.2 : R.y - 0.1, q[1]); d.scale.set(1 + Math.random() * 1.5, 0.8 + Math.random() * 1.3, 1 + Math.random() * 1.5); d.rotation.set(Math.random() * 6, Math.random() * 6, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m);
  }
  // bridges: planks on the trail, steel arches under the highway
  const wood = std({ roughness: 0.9, map: drawn(256, 128, (c) => { for (let i = 0; i < 4; i++) { c.fillStyle = `hsl(28 ${26 + i * 4}% ${34 + (i % 3) * 5}%)`; c.fillRect(0, i * 32, 256, 30); c.fillStyle = '#1a100a'; c.fillRect(0, i * 32 + 30, 256, 2); c.fillStyle = '#0003'; for (let k = 0; k < 6; k++) c.fillRect(0, i * 32 + 4 + k * 4, 256, 1); } }, [1, 1]) }), beam = mat(0x5b3f28, { roughness: 0.9 }), steel = mat(0x8a4a32, { metalness: 0.4, roughness: 0.6 }), conc = mat(0x9b978e, { roughness: 0.95 });
  for (const b of w.bridges) { const h = group(g), put = (gw, gh, gd, m, s, n, y, roll = 0) => { const p = w.beside(s, n, b.way), q = w.at(s, b.way), e = box(gw, gh, gd, m, p.x, q.y + y, p.z, h, 0); e.rotation.order = 'YXZ'; e.rotation.set(Math.atan(q.slope), -q.h, roll); return e; };
    const unit = b.way ? Math.hypot(w.road2[5].x - w.road2[4].x, w.road2[5].z - w.road2[4].z) / 4 : 1;
    if (!b.way) { const pos = [], uv = [], idx = []; let i = 0; for (let s = b.a - 3; s <= b.b + 3; s += 1, i++) { for (const n of [-b.half - 0.3, b.half + 0.3]) { const p = w.beside(s, n, 0); pos.push(p.x, p.y + 0.02, p.z); uv.push(n / 9 + 0.5, s / 2); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } } sheet(pos, uv, idx, wood); for (const n of [-3.4, 0, 3.4]) for (let s = b.a - 2; s < b.b + 2; s += 3) put(0.4, 0.55, 3.1, beam, s + 1.5, n, -0.4); for (let s = b.a + 4; s < b.b - 2; s += 7) for (const n of [-3.2, 3.2]) { put(0.5, 17, 0.5, beam, s, n, -9); put(0.24, 7.4, 0.24, beam, s, 0, -4.4, n > 0 ? 0.95 : -0.95); } }
    else { for (let s = b.a - 3; s < b.b + 3; s += 3) { put(14.4, 0.8, 3.2 * unit, conc, s + 1.5, 0, -0.46); for (const n of [-5, 5]) put(0.5, 1.6, 3.2 * unit, steel, s + 1.5, n, -1.6); } for (let s = b.a + 6; s < b.b - 3; s += Math.max(9, (b.b - b.a) / 3)) for (const n of [-4.6, 4.6]) put(1.5, 26, 1.5, conc, s, n, -14); for (let s = b.a; s <= b.b; s += 12) for (const n of [-7.1, 7.1]) { put(0.3, 5.4, 0.3, steel, s, n, 2.4); } for (const n of [-7.1, 7.1]) for (let s = b.a; s < b.b - 4; s += 3) put(0.3, 0.4, 3.1 * unit, steel, s + 1.5, n, 5.1); }
    bake(h);
  }
  // spray
  const N = 70, geo = new THREE.BufferGeometry(), at = new Float32Array(N * 3), foot = P(R.fall + 5.5, 0), mist = drawn(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ffffff66'); q.addColorStop(1, '#ffffff00'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), seeds = Array.from({ length: N }, () => [Math.random(), Math.random() - 0.5, Math.random() - 0.5, Math.random()]); geo.setAttribute('position', new THREE.BufferAttribute(at, 3)); const m = new THREE.PointsMaterial({ map: mist, size: 7, transparent: true, depthWrite: false, opacity: biome.dark ? 0.16 : 0.42 }), cloud = new THREE.Points(geo, m); cloud.frustumCulled = false; g.add(cloud); own.push(geo, m, mist);
  const near = (e) => 1 / (1 + ((e.x - foot[0]) ** 2 + (e.z - foot[1]) ** 2) / 1500);
  return { near, update(e, dt, time) { const v = near(e) > 0.012; cloud.visible = v; if (!v) return; flow.offset.y = -time * 0.35; foam.offset.y = time * 0.62; seeds.forEach(([a, x, z, k], i) => { const t = (time * 0.16 * (0.6 + k) + a) % 1; at[i * 3] = foot[0] + (R.ux * t * 14 + side[0] * x * 18) + z * 5; at[i * 3 + 1] = R.y + 0.5 + Math.sin(t * 3.1) * (3 + k * 6); at[i * 3 + 2] = foot[1] + (R.uz * t * 14 + side[1] * x * 18) + z * 5; }); geo.attributes.position.needsUpdate = true; } };
}

// ---------- the deal, played by the people themselves ----------
// The buyer takes the bag to the table and opens it, the chemist takes a sample, the flask turns blue, he nods or he does not. Then hands are shaken.
function playDeal({ gate, crew, bag, sample, money, kit, liquid, show, bc, boardT }) {
  const [okra, book, , , chem] = crew, S1 = THREE.MathUtils.smoothstep, v = new THREE.Vector3(), clear = new THREE.Color(0xf4f8fa), blue = new THREE.Color(0x1f9fff), murk = new THREE.Color(0x7a9a86); let shown = '', from = null;
  const walk = (p, x, z, dt, speed = 1.7) => { const dx = x - p.position.x, dz = z - p.position.z, d = Math.hypot(dx, dz); if (d < 0.05) return 0; const s = Math.min(d, speed * dt); p.position.x += (dx / d) * s; p.position.z += (dz / d) * s; face(p, Math.atan2(-dx, -dz), dt); return speed; };
  const face = (p, yaw, dt) => { p.rotation.y += Math.atan2(Math.sin(yaw - p.rotation.y), Math.cos(yaw - p.rotation.y)) * Math.min(1, dt * 7); };
  const look = (p, x, z, dt) => face(p, Math.atan2(-(x - p.position.x), -(z - p.position.z)), dt);
  const board = (a, b2, color, k) => { const key = a + b2 + color; if (key !== shown) { shown = key; bc.clearRect(0, 0, 512, 192); bc.fillStyle = '#0b1118ee'; bc.beginPath(); bc.roundRect(6, 6, 500, 180, 26); bc.fill(); bc.textAlign = 'center'; bc.fillStyle = '#93a3b3'; bc.font = '800 32px system-ui'; bc.fillText(a, 256, 52); bc.fillStyle = color; bc.font = '900 92px "Arial Black", system-ui'; bc.fillText(b2, 256, 146, 470); boardT.needsUpdate = true; } show.visible = true; show.material.opacity = k; };
  const hand = (out) => { okra.updateMatrixWorld(); return okra.userData.arms[1].h.localToWorld(out.set(0, -0.05, 0)); };
  return { hand, update(S, eye, dt, time) {
    const d = S?.deal, step = d?.step || 'come', e = gate.worldToLocal(v.copy(eye)), ex = e.x, ez = e.z, t = step === 'test' ? TEST - d.t : step === 'offer' || step === 'shake' || step === 'done' ? 99 : -1, seen = Math.hypot(ex - 2.6, ez) < 16, n = Math.max(1, S?.sold?.length || 1), good = (d?.q || 0) * 100 >= (S?.pure || 0);
    const still = { move: 0, pitch: 0, stun: 0, act: 0 }, idle = (p, i) => { let m = 0; const [x, z] = p.userData.post; m = walk(p, x, z, dt); if (!m && seen) look(p, ex, ez, dt); pose(p, { ...still, move: m, pitch: Math.sin(time * 1.3 + i) * 0.06 }, dt, { gest: 0 }); };
    // a fight: the guards are somebody else's job now (the rules move them), the others duck behind the table with their hands up
    const war = !!S?.war, run = step === 'run', loot = (o) => { money.visible = o; if (o) { money.position.set(1.3, 0.9, -1.45); money.rotation.y = Math.PI; board('THE MONEY', `$${(d.full || d.offer).toLocaleString('en')}`, '#4ade80', 1); } else show.visible = false; };
    if (run) { crew.forEach((p, i) => { p.visible = p.visible && !war; const m = walk(p, p.userData.post[0] * 3 + (i - 2) * 3, -22 - i * 3, dt, 4.6); p.position.y = 0; p.visible &&= m > 0; pose(p, { ...still, move: m }, dt, { gest: i % 2 ? 'help' : 0, talk: true }); }); bag.visible = sample.visible = false; loot(!d.grabbed); return; } if (step === 'come' || step === 'load') for (const p of crew) p.visible = true;
    crew[1].visible &&= !war; crew[2].visible &&= !war; crew[3].visible &&= !war;
    if (war) { for (const [p, x] of [[okra, 2.35], [chem, 0.6]]) { const m = walk(p, x, -2.9, dt, 3.4); if (!m) look(p, ex, ez, dt); p.position.y = m ? 0 : -0.28; pose(p, { ...still, move: m, pitch: 0.1 }, dt, { gest: 'up' }); } bag.visible = true; bag.position.set(0.78, 0.83, -1.55); bag.userData.closed.visible = false; bag.userData.open.visible = true; sample.visible = false; loot(step === 'case' || !d.grabbed); return; }
    idle(crew[2], 2); idle(crew[3], 3);
    // the buyer
    let m = 0, opts = {}, pitch = 0; const carry = t >= 0 && t < 2.1;
    if (t >= 0 && t < 99) { m = t < 1.7 ? walk(okra, 0.72, -0.72, dt, 1.9) : 0; if (!m) look(okra, 0.72, -2, dt); opts = { hold: carry, work: t > 2.1 && t < 3.3 }; pitch = -0.35; if (t > 4) { look(okra, 1.35, -2.5, dt); opts = { gest: d.face || (d.ask ? 'offer' : 'arms') }; pitch = 0; if (d.ask || d.talk) look(okra, ex, ez, dt); } }
    else if (t === 99) { const back = [2.6, 0.15]; m = walk(okra, ...back, dt, 2.2); if (!m) look(okra, ex, ez, dt); opts = step === 'shake' ? { gest: 'shake', beat: d.t } : { gest: m ? 0 : d.face || (d.slap ? 'five' : d.took ? (d.called ? 'help' : 'arms') : 'offer') }; if (d.slap) look(okra, 0.95, -0.25, dt); }
    else { idle(okra, 0); opts = null; if (step === 'hand') { m = 0; look(okra, ex, ez, dt); opts = { gest: seen && Math.hypot(ex - 2.6, ez) < 5 ? 'take' : 0 }; } }
    if (opts) opts.talk = !!d?.talk; if (opts) pose(okra, { ...still, move: m, pitch }, dt, opts);
    // the bag goes from her hands to the table and opens
    bag.visible = t >= 0 && !d.took; if (bag.visible) { const put = S1(t, 1.7, 2.2); okra.updateMatrixWorld(); gate.worldToLocal(okra.userData.hand.getWorldPosition(v)); bag.position.set(v.x + (0.78 - v.x) * put, v.y - 0.1 + (0.83 - v.y + 0.1) * put, v.z + (-1.55 - v.z) * put); bag.rotation.y = okra.rotation.y * (1 - put); const open = t > 2.9; bag.userData.closed.visible = !open; bag.userData.open.visible = open; }
    // the chemist: takes one bag out, holds it against the light, drops some into the flask, waits, and judges
    const pick = t > 3.4 && t < 6; sample.visible = t > 3.4 && t < 6.1; let ch = { gest: 'think' }, cp = Math.sin(time * 1.2) * 0.05; const cx = t > 3 && t < 99 ? (t < 5.2 ? 0.95 : 1.55) : 1.35, cm = walk(chem, cx, -2.45, dt, 1.2); if (!cm) face(chem, Math.PI, dt);
    if (t >= 3 && t < 4.6) { ch = { hold: true, lift: S1(t, 3.6, 4.3) * 0.9 }; cp = 0.1; } else if (t >= 4.6 && t < 6.1) { ch = { hold: true }; cp = -0.4; } else if (t >= 6.1 && t < 8.6) { ch = { work: true }; cp = -0.55; } else if (t >= 8.6) { ch = { gest: good ? 'thumb' : 'no' }; cp = 0; }
    pose(chem, { ...still, move: cm, pitch: cp }, dt, ch); if (sample.visible) { chem.updateMatrixWorld(); gate.worldToLocal(chem.userData.hand.getWorldPosition(v)); const drop = S1(t, 5.3, 5.9); sample.position.set(v.x + (1.7 - v.x) * drop, v.y + 0.05 + (1.24 - v.y) * drop, v.z + (-1.5 - v.z) * drop); sample.rotation.set(0, time * 0.8, drop * 2.2); } void pick;
    const turn = S1(t, 5.8, 8.4), end = good ? blue : murk; liquid.color.copy(clear).lerp(end, turn); liquid.emissive.copy(end).multiplyScalar(turn * (good ? 0.5 : 0.1)); kit.scale.y = 1;
    if (t > 5.6 && t < 99) { const p = Math.round((d.q || 0) * 100 * S1(t, 5.8, 8.4)); board(t < 8.5 ? 'TESTING…' : good ? 'CLEAN BLUE' : 'TOO DIRTY', `${p}%`, t < 8.5 ? '#35c8ff' : good ? '#4ade80' : '#ff5240', 1); }
    else if (t > 2.6 && t <= 5.6) board('COUNTING', `${Math.min(n, Math.floor((t - 2.6) * 2.4) + 1)} OF ${n}`, '#eef2f5', 1); else if (t === 99 && step === 'offer') board(`${Math.round((d.q || 0) * 100)}% PURE`, `$${d.offer.toLocaleString('en')}`, '#4ade80', 1); else show.visible = false;
    // the bookkeeper brings the money
    const pay = t === 99; let bm = 0; if (pay) { bm = walk(book, 0.95, -0.25, dt, 1.6); if (!bm) look(book, ex, ez, dt); } else bm = walk(book, 0, 0, dt, 1.6); if (!pay && !bm && seen) look(book, ex, ez, dt); pose(book, { ...still, move: bm, pitch: Math.sin(time) * 0.05 }, dt, pay ? (d.slap ? { gest: 'up' } : { hold: true }) : { gest: t >= 0 ? 'arms' : 0 });
    money.visible = pay && !(step === 'shake' && d.t < 1.1); if (money.visible) { book.updateMatrixWorld(); gate.worldToLocal(book.userData.hand.getWorldPosition(v)); money.position.copy(v); money.position.y += 0.02; money.rotation.y = book.rotation.y + Math.PI; }
    void from;
  } };
}
