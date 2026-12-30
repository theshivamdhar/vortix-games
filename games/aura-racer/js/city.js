// Everything around the road. build(track) makes a whole circuit; follow() moves the sun with the player.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF, INSIDE, random } from './track.js';
import { buildSets } from './sets.js';
import { street, reflective } from './reflect.js';
import { LOOK, SKIES } from './worlds.js';
import { buildWonders } from './wonders.js';
import { buildFormula } from './formula.js';
import { createWeather } from './weather.js';

// photo facades (ambientCG, CC0): how many metres one picture covers
const FACADES = [['001', 26, 33], ['005', 36, 36], ['006', 30, 30], ['018A', 20, 20], ['019A', 20, 20], ['020A', 20, 20], ['021A', 36, 52], ['023A', 30, 30]];

const TURN = { whale: 0, airliner: 0, saloon: 0, dragon: 0, ptera: 0, moai: 0 }; // which way the models look
export const PAINTS = [0xa3281f, 0x1f4f8f, 0x2f6b46, 0xc9772a, 0x8a8f94, 0x6b2a3c, 0x1c5d6b, 0xd8d4c8].map((c) => new THREE.Color(c));

function unpackSky(renderer, { k, G, cap = 1e4, tint = [1, 1, 1] }, color, gain) {
  for (const t of [color, gain]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  const target = new THREE.WebGLRenderTarget(color.image.width, color.image.height, { type: THREE.HalfFloatType, depthBuffer: false });
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { color: { value: color }, gain: { value: gain }, k: { value: k }, G: { value: G }, cap: { value: cap }, tint: { value: new THREE.Vector3(...tint) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D color, gain; uniform float k, G, cap; uniform vec3 tint; varying vec2 vUv; void main() { gl_FragColor = vec4(tint * min(vec3(cap), pow(texture2D(color, vUv).rgb, vec3(2.2)) * exp2(texture2D(gain, vUv).r * G) / k), 1.0); }',
  }));
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(null);
  quad.material.dispose();
  quad.dispose();
  color.dispose();
  gain.dispose();
  target.texture.mapping = THREE.EquirectangularReflectionMapping;
  target.texture.userData.target = target;
  return target.texture;
}

function drawn(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export async function loadCity(renderer, scene, firstMap, fine = 8) {
  const loader = new THREE.TextureLoader();
  const load = async (name, color) => {
    const t = await loader.loadAsync(`assets/${name}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(fine, renderer.capabilities.getMaxAnisotropy());
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const pair = async (name) => ({ map: await load(`${name}_color`, true), normalMap: await load(`${name}_normal`) });
  const [asphalt, asphaltRough, grass, pavement, cliff, sand, facades] = await Promise.all([
    pair('asphalt'), load('asphalt_rough'), pair('grass'), pair('pavement'), pair('cliff'), pair('sand'),
    Promise.all(FACADES.map(async ([n]) => ({ map: await load(`facade${n}_Color`, true), roughnessMap: await load(`facade${n}_Roughness`), metalnessMap: await load(`facade${n}_Metalness`) }))),
  ]);

  // a map's own sky and ground are fetched when it is chosen; the last two skies stay in memory
  const skies = {};
  async function prepare(circuit) {
    const id = circuit.sky, look = LOOK[circuit.id];
    const snow = look.floor === 'snow' && !M.snow.userData.ready ? pair('snow').then((maps) => { Object.assign(M.snow, maps); M.snow.userData.ready = true; M.snow.needsUpdate = true; }) : null;
    if (!skies[id]) {
      const info = SKIES[id], [color, gain] = await Promise.all([loader.loadAsync(`assets/${info.file}.webp`), loader.loadAsync(`assets/${info.file}_gain.webp`)]);
      for (const old of Object.keys(skies)) if (Object.keys(skies).length > 1 && skies[old] !== sky) { skies[old].texture.dispose(); skies[old].texture.userData.target.dispose(); delete skies[old]; }
      skies[id] = { ...info, near: info.near || (info.night === 1 ? 120 : 220), far: info.far || (info.night === 1 ? 1500 : 1900), texture: unpackSky(renderer, info, color, gain), direction: new THREE.Vector3(...info.direction).normalize() };
    }
    await snow;
  }

  const std = (options) => new THREE.MeshStandardMaterial(options);
  const soft = drawn(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.18, '#b8b8b8'); g.addColorStop(0.5, '#3a3a3a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const both = THREE.DoubleSide;
  const M = {
    road: reflective(std({ ...asphalt, roughnessMap: asphaltRough, color: 0xa8a8ac }), { key: 'wet', wet: true }),
    white: std({ color: 0xd9d8d2, roughness: 0.6 }),
    red: std({ color: 0xa82420, roughness: 0.6 }),
    wear: std({ color: 0x0c0c0d, roughness: 0.9, transparent: true, opacity: 0.28, depthWrite: false }),
    shade: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, alphaMap: drawn(64, 4, (c) => { const g = c.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#8a8a8a'); g.addColorStop(0.35, '#3a3a3a'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 4); }) }),
    concrete: std({ ...pavement, color: 0xb4b8bc, side: both }),
    pavement: std({ ...pavement, color: 0x9ea4aa, side: both }),
    grass: std({ ...grass, color: 0xb9c79a, side: both }),
    sand: std({ ...sand, side: both }),
    cliff: std({ ...cliff, side: both }),
    metal: std({ color: 0x4a4e55, metalness: 0.85, roughness: 0.4 }),
    steel: std({ color: 0xb8bcc2, metalness: 0.9, roughness: 0.35 }),
    roof: std({ color: 0x77736e, roughness: 0.95, vertexColors: true }),
    bark: std({ color: 0x5b4632, roughness: 1 }),
    lamp: std({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 0.6 }),
    strip: std({ color: 0xffffff, emissive: 0xffe2b0, emissiveIntensity: 5, side: both }),
    tunnel: std({ ...pavement, color: 0x8d8a86, side: both, emissive: 0xffe6cc, emissiveMap: pavement.map, emissiveIntensity: 0.2 }),
    portal: std({ ...pavement, color: 0xb4b8bc, side: both, emissive: 0xffffff, emissiveMap: pavement.map, emissiveIntensity: 0.16 }),
    pool: new THREE.MeshBasicMaterial({ map: soft, color: 0xffc27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    halo: new THREE.PointsMaterial({ map: soft, color: 0xffc98a, size: 7, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  facades.forEach((maps, i) => { M[`tower${i}`] = std({ ...maps, metalness: 0.9, roughness: 1, envMapIntensity: 1.2, vertexColors: true }); });

  // Windows light up in the evening. In the photo facades the shiny parts are the glass, so only those glow, room by room.
  const night = { value: 0 };
  const litWindows = (material, across, up) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;\nfloat chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec2 room = floor(vMapUv * vec2(${(across / 3.2).toFixed(1)}, ${(up / 3.4).toFixed(1)}));
          float pane = ${material.metalnessMap ? 'smoothstep(0.35, 0.7, metalnessFactor / 0.9)' : 'smoothstep(0.3, 0.12, dot(diffuseColor.rgb, vec3(0.333)))'};
          vec2 seat = fract(vMapUv * vec2(${(across / 3.2).toFixed(1)}, ${(up / 3.4).toFixed(1)}));
          float far = smoothstep(0.25, 0.9, max(fwidth(vMapUv.x) * ${(across / 3.2).toFixed(1)}, fwidth(vMapUv.y) * ${(up / 3.4).toFixed(1)})); // too small to see: the average
          // by day, on the wall between and in dark rooms there is nothing to work out
          if (night > 0.0 && pane > 0.01 && chance(room) > 0.7) {
          // each lit room: a bright ceiling, darker towards the floor, curtains at the sides, furniture as shadow
          float here = chance(room), lit = step(0.7, here), wide = 0.08 + 0.22 * chance(room + 11.0);
          float inside = smoothstep(wide - 0.06, wide, seat.x) * smoothstep(1.0 - wide + 0.06, 1.0 - wide, seat.x) * smoothstep(0.02, 0.1, seat.y) * smoothstep(0.98, 0.9, seat.y);
          float glowing_ = (0.18 + 0.82 * seat.y * seat.y) * (0.75 + 0.25 * step(0.35 + 0.2 * chance(vec2(floor(seat.x * 5.0), here * 99.0)), seat.y));
          float on = lit * mix(inside * glowing_, 0.33, far) * (0.35 + 0.65 * chance(room + 7.0));
          totalEmissiveRadiance += mix(vec3(1.0, 0.62, 0.3), vec3(0.72, 0.84, 1.0), step(0.72, chance(room + 3.0))) * pane * on * night * 1.15; }`);
    };
    material.customProgramCacheKey = () => `lit${across}${up}${!!material.metalnessMap}`;
  };
  FACADES.forEach(([, across, up], i) => litWindows(M[`tower${i}`], across, up));

  const leaf = drawn(256, 256, (c) => {
    for (let i = 0; i < 520; i++) {
      const a = Math.random() * 7, d = Math.sqrt(Math.random()) * 112;
      c.fillStyle = `hsl(${88 + Math.random() * 24}, ${34 + Math.random() * 18}%, ${14 + Math.random() * 20}%)`;
      c.save();
      c.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
      c.rotate(Math.random() * 7);
      c.beginPath();
      c.ellipse(0, 0, 9, 4, 0, 0, 7);
      c.fill();
      c.restore();
    }
  });
  const frond = drawn(512, 128, (c) => {
    c.strokeStyle = '#6d6b35';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, 64);
    c.lineTo(505, 64);
    c.stroke();
    for (let x = 14; x < 505; x += 6) {
      const reach = 60 * Math.sin(Math.PI * Math.min(1, 0.12 + x / 560)) ** 0.7;
      for (const side of [-1, 1]) {
        c.strokeStyle = `hsl(${82 + Math.random() * 20}, 36%, ${18 + Math.random() * 16}%)`;
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(x, 64);
        c.lineTo(x + 26, 64 + side * reach);
        c.stroke();
      }
    }
  });
  M.leaves = std({ map: leaf, alphaTest: 0.45, side: both, roughness: 0.9 });
  M.fronds = std({ map: frond, alphaTest: 0.4, side: both, roughness: 0.8 });

  M.metalBoth = std({ color: 0x23262c, metalness: 0.85, roughness: 0.42, side: both });
  // the surface of a ramp: ribbed steel with chevrons of light running up it
  const rampGlow = { value: 1.2 }, clock = { value: 0 }, skins = new Map();
  const rampSkin = (color) => {
    if (skins.has(color)) return skins.get(color);
    const material = std({ color: 0x2b2e35, metalness: 0.75, roughness: 0.42, side: both });
    material.defines = { USE_UV: '' };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { rampGlow, clock, lightColor: { value: new THREE.Color(color) } });
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rampGlow, clock; uniform vec3 lightColor;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float wave = fract(vUv.y * 2.0 - abs(vUv.x - 0.5) * 1.6 - clock);
          float chevron = smoothstep(0.02, 0.06, wave) * smoothstep(0.17, 0.13, wave) * smoothstep(0.5, 0.46, abs(vUv.x - 0.5));
          float rim = smoothstep(0.465, 0.48, abs(vUv.x - 0.5));
          totalEmissiveRadiance += lightColor * lightColor * (chevron * (0.35 + 0.65 * fract(vUv.y - clock * 0.5)) * 0.8 + rim) * rampGlow;
          diffuseColor.rgb *= 0.8 + 0.2 * step(0.5, fract(vUv.y * 9.0));`);
    };
    material.customProgramCacheKey = () => 'ramp';
    skins.set(color, material);
    return material;
  };

  // tree crown: many small leafy cards on a ball, shaded as one round shape
  const cards = [], r5 = random(5);
  for (let i = 0; i < 22; i++) {
    const g = new THREE.PlaneGeometry(2.7, 2.7);
    const y = 1 - (2 * (i + 0.5)) / 22, a = i * 2.4, q = Math.sqrt(1 - y * y);
    g.rotateX(r5() * 3).rotateY(r5() * 6).translate(Math.cos(a) * q * 1.5, y * 1.25, Math.sin(a) * q * 1.5);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let k = 0; k < p.count; k++) { const v = new THREE.Vector3(p.getX(k), p.getY(k) + 0.6, p.getZ(k)).normalize(); n.setXYZ(k, v.x, v.y, v.z); }
    cards.push(g);
  }
  const crown = mergeGeometries(cards);
  const palmCards = [];
  for (let i = 0; i < 13; i++) {
    const g = new THREE.PlaneGeometry(3.6, 1.1, 8, 1);
    g.rotateX(-Math.PI / 2).translate(1.8, 0, 0);
    const p = g.attributes.position, lift = 0.35 + (i % 3) * 0.32;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k) / 3.6; p.setXYZ(k, p.getX(k) * (1 - x * 0.18), x * lift * 2.6 - x * x * 3.6 + Math.abs(p.getZ(k)) * -0.35, p.getZ(k)); }
    g.computeVertexNormals();
    palmCards.push(g.rotateY((i / 13) * Math.PI * 2 + (i % 3) * 0.2));
  }
  const palmTop = mergeGeometries(palmCards);

  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 260 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const waves = drawn(256, 256, (c) => {
    c.fillStyle = '#8080ff';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(${100 + Math.random() * 56}, ${100 + Math.random() * 56}, 255, 0.35)`;
      const x = Math.random() * 256, y = Math.random() * 256;
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { c.beginPath(); c.ellipse(x + ox, y + oy, 5 + (i % 11), 2.2, 0.3, 0, 7); c.fill(); }
    }
  });
  waves.colorSpace = THREE.NoColorSpace;
  waves.wrapS = waves.wrapT = THREE.RepeatWrapping;
  waves.repeat.set(500, 500);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), std({ color: 0x0f3a4d, metalness: 0.25, roughness: 0.16, normalMap: waves, normalScale: new THREE.Vector2(0.5, 0.5) }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -3.4;
  scene.add(sea);

  // hazy mountains on the horizon
  const mountains = [];
  for (const [radius, tall, haze, shift] of [[2600, 420, 0.66, 0], [2000, 240, 0.48, 3]]) {
    const rows = 16, around = 900, positions = [], index = [];
    const ridge = (a) => [3, 7, 13, 29, 61, 127, 251].reduce((sum, f, i) => sum + [0.36, 0.25, 0.16, 0.1, 0.07, 0.04, 0.02][i] * (1 - Math.abs(Math.sin((a * f) / 2 + shift + i))), 0);
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= around; i++) {
      const a = ((i % around) / around) * Math.PI * 2, t = j / rows, h = tall * Math.max(0.1, ridge(a) * 1.7 - 0.45);
      const gully = (Math.sin(a * 71 + t * 6 + shift) * 34 + Math.sin(a * 173 - t * 9) * 16) * Math.sin(t * Math.PI);
      positions.push(Math.cos(a) * (radius + (1 - t) * -260 + gully), -10 + h * t ** 1.3, Math.sin(a) * (radius + (1 - t) * -260 + gully));
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(positions.length), 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: both }));
    mesh.position.set(420, 0, -150);
    scene.add(mesh);
    mountains.push({ g, haze, mesh });
  }

  // ---------- landmarks and trees (Mint, CC0) ----------
  const props = new Map(), gltf = new GLTFLoader();
  let landmarks;
  const calm = new Promise((go) => { landmarks = go; }); // big files: they wait until the cars are here
  // one mesh, 1 unit tall, standing on the ground
  const prop = (name) => {
    if (!props.has(name)) props.set(name, calm.then(() => gltf.loadAsync(`assets/props/${name}.glb`)).then((file) => {
      let mesh;
      file.scene.updateMatrixWorld();
      file.scene.traverse((o) => { if (o.isMesh) mesh = o; });
      const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      g.computeBoundingBox();
      const b = g.boundingBox, h = b.max.y - b.min.y;
      g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(1 / h, 1 / h, 1 / h);
      if (mesh.material.map) mesh.material.map.anisotropy = 4;
      if (name === 'container') mesh.material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)) * 1.5);'); }; // painted per copy
      if (/^cactus/.test(name)) mesh.material.color.set(0x8c9478);
      if (/^(basalt|moai)/.test(name)) mesh.material.color.set(name === 'moai' ? 0x9a918a : 0x6d6664);
      if (/^sandrock/.test(name)) return { geometry: g, material: M.redrock };
      if (/linden|palm/.test(name)) mesh.material.color.set(name === 'palm' ? 0xc9c4a4 : 0x9c9478);
      if (/glass|office|deco|hotel|shops/.test(name)) litWindows(mesh.material, 60, 60);
      return { geometry: g, material: mesh.material };
    }));
    return props.get(name);
  };
  // Copies of a detailed object stand all around the map. Only those the camera can see are handed to the graphics chip
  // (and those close by, because their shadow may fall into the picture).
  let herds = [], light = false; // light: for small graphics chips, the detailed trees only stand close by
  const frustum = new THREE.Frustum(), seen = new THREE.Matrix4(), ball = new THREE.Sphere(), roomy = 1.15;
  const herd = (mesh, from = -1e9, to = 1e9) => { // from, to: how far away these copies are used
    const n = mesh.count;
    if (n < 2 && to > 1e8 && from < 0) return;
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.computeBoundingBox();
    const box = new THREE.Box3(), own = mesh.geometry.boundingSphere, all = mesh.instanceMatrix.array.slice(), tones = mesh.instanceColor?.array.slice(), m = new THREE.Matrix4(), spheres = [];
    for (let i = 0; i < n; i++) { const s = own.clone().applyMatrix4(m.fromArray(all, i * 16)); spheres.push([s.center.x, s.center.y, s.center.z, s.radius, box.copy(mesh.geometry.boundingBox).applyMatrix4(m).max.y]); }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    herds.push({ mesh, from, to, n, all, tones, spheres, now: Int16Array.from({ length: n }, (_, i) => i) });
  };
  function cull(camera) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const eye = camera.position, far = scene.fog?.far || 1e5, reach = light ? 0.85 : 1, dry = !!look?.dive && eye.y > 0.5; // from above nobody looks through the water
    for (const h of herds) {
      if (!h.mesh.visible) continue;
      let count = 0, changed = false;
      for (let i = 0; i < h.n; i++) {
        const [x, y, z, r, top] = h.spheres[i], gap = Math.hypot(x - eye.x, y - eye.y, z - eye.z) - r;
        if (gap > far || gap < h.from * reach || gap >= h.to * reach || gap > r * 220 || (dry && top < -3.6)) continue;
        if (!(h.mesh.castShadow && gap < (light ? 30 : 60))) { ball.center.set(x, y, z); ball.radius = r * roomy; if (!frustum.intersectsSphere(ball)) continue; }
        if (h.now[count] !== i || count >= h.mesh.count) { h.now[count] = i; changed = true; }
        count++;
      }
      h.mesh.count = count;
      if (!changed) continue;
      for (let k = 0; k < count; k++) {
        const i = h.now[k];
        for (let q = 0; q < 16; q++) h.mesh.instanceMatrix.array[k * 16 + q] = h.all[i * 16 + q];
        if (h.tones) for (let q = 0; q < 3; q++) h.mesh.instanceColor.array[k * 3 + q] = h.tones[i * 3 + q];
      }
      h.mesh.instanceMatrix.needsUpdate = true;
      if (h.tones) h.mesh.instanceColor.needsUpdate = true;
    }
  }
  // spots: [x, y, z, height, yaw]
  const stand = (name, spots, home, shadow = true, tones = null) => prop(name).then(({ geometry, material }) => {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length), d = new THREE.Object3D();
    spots.forEach(([x, y, z, h, yaw], i) => { d.position.set(x, y, z); d.rotation.y = yaw; d.scale.setScalar(h); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); if (tones) mesh.setColorAt(i, tones[(i * 7 + (i >> 2)) % tones.length]); });
    mesh.computeBoundingSphere();
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.userData.keep = true;
    home.add(mesh);
    if (home === group) herd(mesh);
  }).catch((e) => console.error(name, e));
  // a container further away is a plain box with ribs painted on
  const ribs = drawn(256, 64, (g) => {
    g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, 256, 64);
    for (let x = 0; x < 256; x += 8) { g.fillStyle = '#6c6c6c'; g.fillRect(x, 4, 2, 56); g.fillStyle = '#a5a5a5'; g.fillRect(x + 4, 4, 2, 56); }
    g.fillStyle = '#777'; g.fillRect(0, 0, 256, 4); g.fillRect(0, 60, 256, 4);
  });
  props.set('container_far', calm.then(() => prop('container')).then(({ geometry }) => {
    const size = geometry.boundingBox || (geometry.computeBoundingBox(), geometry.boundingBox), w = size.max.x - size.min.x, h = size.max.y - size.min.y, d = size.max.z - size.min.z;
    return { geometry: new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), material: std({ map: ribs, roughness: 0.8 }) };
  }));
  // a group of trees: detailed when you are near, a light version with the same picture further away
  let groves = [];
  const grove = (name, spots, home, tones = null) => Promise.all([prop(name), prop(`${name}_far`)]).then(([near, far]) => {
    const d = new THREE.Object3D(), both_ = [near.geometry, far.geometry].map((geometry, i) => {
      const mesh = new THREE.InstancedMesh(geometry, i && name === 'container' ? far.material : near.material, spots.length);
      spots.forEach(([x, y, z, h, yaw], k) => { d.position.set(x, y, z); d.rotation.y = yaw; d.scale.setScalar(h); d.updateMatrix(); mesh.setMatrixAt(k, d.matrix); if (tones) mesh.setColorAt(k, tones[(k * 7 + (k >> 2)) % tones.length]); });
      mesh.computeBoundingSphere();
      mesh.castShadow = i === 0;
      mesh.receiveShadow = true;
      mesh.userData.keep = true;
      mesh.visible = i === 1;
      home.add(mesh);
      if (home === group) herd(mesh, ...(i ? [45, 1e9] : [-1e9, 45]));
      return mesh;
    });
    if (home === group) groves.push({ near: both_[0], far: both_[1], at: both_[0].boundingSphere });
  }).catch((e) => console.error(name, e));

  let group = null, sky = null, look = null, mapDeep = null, track = null, blinking = null, screens = [], beams = [], movers = [], panes = [], shards = [];
  const bottleMeshes = [];

  // ---------- under water ----------
  const caustics = drawn(256, 256, (c) => {
    const image = c.createImageData(256, 256), r = random(8), points = Array.from({ length: 26 }, () => [r() * 256, r() * 256]);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      let a = 1e9, b = 1e9;
      for (const [px, py] of points) { let dx = Math.abs(px - x), dy = Math.abs(py - y); dx = Math.min(dx, 256 - dx); dy = Math.min(dy, 256 - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const v = 255 * Math.max(0, 1 - (b - a) / 9) ** 2, i = (y * 256 + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
    c.putImageData(image, 0, 0);
  });
  caustics.wrapS = caustics.wrapT = THREE.RepeatWrapping;
  const roofLight = caustics.clone();
  roofLight.repeat.set(150, 150);
  M.seabed = std({ ...sand, color: 0x7fb2ad, side: both, emissive: 0x3fc4c9, emissiveMap: caustics, emissiveIntensity: 0.35 });
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshBasicMaterial({ color: 0x1f7f92, map: roofLight }));
  under.rotation.x = Math.PI / 2;
  under.position.y = -3.5;
  under.visible = false;
  scene.add(under);
  let wasUnder = false;
  // where the glass tube dives through the beach and the water, those are cut open: up to 24 stretches of road
  const holes = { value: Array.from({ length: 24 }, () => new THREE.Vector4()) }, holeCount = { value: 0 };
  const wild = {}; // the shader changes of natural() materials, by name
  const opened = (material) => {
    const more = wild[material.userData.wild];
    material.onBeforeCompile = (shader) => {
      more?.(shader);
      Object.assign(shader.uniforms, { holes, holeCount });
      if (!more) shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <project_vertex>', '#include <project_vertex>\nvSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${more ? '' : 'varying vec3 vSpot;'} uniform vec4 holes[24]; uniform int holeCount;`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          for (int i = 0; i < 24; i++) { if (i >= holeCount) break; vec2 a = holes[i].xy, b = holes[i].zw - a, p = vSpot.xz - a; if (distance(p, b * clamp(dot(p, b) / dot(b, b), 0.0, 1.0)) < 8.9) discard; }`);
    };
    material.customProgramCacheKey = () => `opened-${material.userData.wild || ''}`;
    return material;
  };
  opened(sea.material);
  opened(under.material);
  const landSkins = {}, landSkin = (name) => (landSkins[name] ||= opened(M[name].clone()));

  // ---------- desert, snow, ash and lava ----------
  // extra colour from the place and the slope of the ground: spot = where in the world, flat = 1 on level ground
  const GRAIN = 'float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 43758.55); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }';
  const natural = (material, key, code = '', glow = '') => {
    material.userData.wild = key;
    material.onBeforeCompile = wild[key] = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying float vFlat;').replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vSpot = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        vFlat = normal.y;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot; varying float vFlat; ${GRAIN}`).replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 spot = vSpot; float level = abs(vFlat); ${code} }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec3 spot = vSpot; ${glow} }`);
    };
    material.customProgramCacheKey = () => `natural-${key}`;
    return material;
  };
  // the same picture again at another size, and light and dark patches: no visible tiles
  const patchy = (amount) => `vec3 big = texture2D(map, vMapUv * 0.171 + 0.3).rgb; float g = grain(spot.xz * 0.018) * 0.6 + grain(spot.xz * 0.067) * 0.4; diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * big, 0.3 + 0.45 * g) * (1.0 + ${amount} * (g - 0.5));`;
  M.dune = natural(std({ ...sand, color: 0xf0c49a, side: both, normalScale: new THREE.Vector2(0.55, 0.55) }), 'dune', patchy('0.5'));
  M.redrock = natural(std({ ...cliff, color: 0xffffff, side: both }), 'red', 'float h = spot.y + sin(spot.x * 0.021) * 2.2 + sin(spot.z * 0.034) * 1.6; float band = 0.5 + 0.5 * sin(h * 0.9) * sin(h * 0.37 + 1.0); diffuseColor.rgb = (0.25 + dot(diffuseColor.rgb, vec3(0.333)) * 1.9) * mix(vec3(0.42, 0.13, 0.055), vec3(0.86, 0.42, 0.2), band);');
  M.snow = natural(std({ color: 0xeef4fb, roughness: 0.72, side: both, map: sand.map, normalScale: new THREE.Vector2(0.4, 0.4) }), 'snow', patchy('0.16'));
  M.snowrock = natural(std({ ...cliff, color: 0x9aa6b4, side: both }), 'snowrock', 'float lies = smoothstep(0.42, 0.72, level + 0.3 * (grain(spot.xz * 0.11 + spot.y * 0.09) - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.5, 1.75, 2.1) + 0.05, vec3(0.86, 0.92, 1.0), lies);');
  M.icewall = std({ ...cliff, color: 0x8fd0f0, side: both, roughness: 0.18, metalness: 0.15, emissive: 0x2d8fd0, emissiveMap: cliff.map, emissiveIntensity: 0.5 });
  M.ice = std({ color: 0xbfe6ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.72, emissive: 0x2a7fc0, emissiveIntensity: 0.25 });
  // dark crust with glowing cracks
  const crust = drawn(512, 512, (c) => {
    const image = c.createImageData(512, 512), r = random(21), cells = 9, one = 512 / cells, points = Array.from({ length: cells * cells }, (_, i) => [((i % cells) + r()) * one, (Math.floor(i / cells) + r()) * one]);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const px = x + Math.sin(y * 0.0491) * 9 + Math.sin(y * 0.1473 + 2) * 4, py = y + Math.sin(x * 0.0491) * 9 + Math.sin(x * 0.1964 + 1) * 3, cx = Math.floor(px / one), cy = Math.floor(py / one);
      let a = 1e9, b = 1e9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = points[((cy + j + cells * 2) % cells) * cells + ((cx + i + cells * 2) % cells)], ox = Math.floor((cx + i) / cells) * 512, oy = Math.floor((cy + j) / cells) * 512, d = Math.hypot(q[0] + ox - px, q[1] + oy - py); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const crack = Math.max(0, 1 - (b - a) / 11), glow = crack ** 3 + 0.22 * Math.max(0, 1 - (b - a) / 34) ** 2, k = (y * 512 + x) * 4;
      image.data[k] = 255 * Math.min(1, glow * 1.25); image.data[k + 1] = 255 * Math.min(1, glow * 0.95) ** 1.5; image.data[k + 2] = 255 * Math.min(1, glow * 0.75) ** 3; image.data[k + 3] = 255;
    }
    c.putImageData(image, 0, 0);
  });
  crust.wrapS = crust.wrapT = THREE.RepeatWrapping;
  const crusts = [[90, 90], [1, 1], [13, 2]].map(([x, y]) => { const t = crust.clone(); t.repeat.set(x, y); return t; });
  const cooled = 'float m = grain(spot.xz * 0.017 + spot.y * 0.011) * 0.65 + grain(spot.xz * 0.061 + spot.y * 0.05) * 0.35; totalEmissiveRadiance *= smoothstep(START, 0.82, m) * (0.75 + 0.25 * sin(spot.x * 0.05 + spot.z * 0.04));';
  const wide = (n) => { const t = crust.clone(); t.repeat.set(n, n); return t; };
  M.ash = natural(std({ ...sand, color: 0x4a4342, side: both, emissive: 0xff4a12, emissiveMap: wide(0.4), emissiveIntensity: 0.9 }), 'ash', patchy('0.7'), cooled.replace('START', '0.6'));
  M.basaltrock = natural(std({ ...cliff, color: 0x57504e, side: both, emissive: 0xff4a12, emissiveMap: wide(0.24), emissiveIntensity: 1.5 }), 'basalt', '', cooled.replace('START', '0.52'));
  const lava = (map, power) => natural(std({ color: 0x120806, roughness: 0.85, side: both, emissive: 0xff7a30, emissiveMap: map, emissiveIntensity: power }), 'lava', '', 'float m = grain(vEmissiveMapUv * 2.1) * 0.6 + grain(vEmissiveMapUv * 6.3) * 0.4; vec3 plates = texture2D(emissiveMap, vEmissiveMapUv * 0.33 + 0.2).rgb; totalEmissiveRadiance = totalEmissiveRadiance * (0.12 + 0.9 * m * m) + emissive * (plates * 0.75 + vec3(1.0, 0.2, 0.03) * smoothstep(0.52, 0.85, m) * 0.45);');
  M.lavaflow = std({ color: 0x0a0403, side: both, emissive: 0xff5a18, emissiveIntensity: 2.6 });
  M.lavaflat = lava(crusts[2], 3.2);
  M.lavabed = lava(crusts[1], 2.2);
  // the top of the clouds from above: heaps of white with blue shadow between them
  const billows = drawn(512, 512, (c) => {
    c.fillStyle = '#7f97c2'; c.fillRect(0, 0, 512, 512);
    const dice = random(77);
    for (let i = 0; i < 520; i++) {
      const x = dice() * 512, y = dice() * 512, r = 16 + dice() * 44 * (1 - i / 700), k = i / 520;
      for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { const g = c.createRadialGradient(x + ox - r * 0.25, y + oy - r * 0.3, 0, x + ox, y + oy, r); g.addColorStop(0, `rgba(${200 + k * 50},${210 + k * 42},${232 + k * 20},.5)`); g.addColorStop(0.55, `rgba(${170 + k * 60},${186 + k * 52},${220 + k * 25},.3)`); g.addColorStop(1, 'rgba(150,170,210,0)'); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); }
    }
  });
  billows.wrapS = billows.wrapT = THREE.RepeatWrapping;
  billows.repeat.set(26, 26);
  const seas = { water: sea.material, cloud: std({ color: 0xcfd8ea, roughness: 1, metalness: 0, map: billows }), lava: opened(lava(crusts[0], 2.6)), ice: opened(std({ color: 0x9cc4dc, roughness: 0.12, metalness: 0.2, normalMap: waves, normalScale: new THREE.Vector2(0.08, 0.08) })) };
  const puff = drawn(128, 128, (c) => { const r = random(6); for (let i = 0; i < 46; i++) { const a = r() * 7, d = r() * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = 12 + r() * 18, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); } });
  const weather = createWeather(scene, renderer);
  let thunder = null, level_ = 2, gentle = false;
  const you = { s: 0, route: 0 };

  // ---------- more materials for the set pieces ----------
  M.metal.side = M.steel.side = M.white.side = M.red.side = both;
  M.pillar = std({ ...pavement, color: 0xc3c4c2, side: both });
  M.tiles = std({ color: 0xb9b6af, roughness: 0.16, metalness: 0.1, map: drawn(256, 256, (c) => { c.fillStyle = '#e9e7e2'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#d9d6cf'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); c.strokeStyle = '#8f8c86'; for (const x of [0, 128]) { c.strokeRect(x, -2, 128, 260); c.strokeRect(-2, x, 260, 128); } }), side: both });
  M.ceiling = std({ color: 0xc9cbd0, roughness: 0.9, side: both, emissive: 0xfff1dc, emissiveIntensity: 0.16 });
  M.gallery = std({ color: 0xe8e6e1, roughness: 0.5, side: both, emissive: 0xfff1dc, emissiveIntensity: 0.12 });
  M.roofing = std({ ...pavement, color: 0x85827d, side: both });
  M.window = std({ color: 0x16222c, metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.3, side: both, depthWrite: false });
  M.pane = std({ color: 0xbfe4f2, metalness: 0.3, roughness: 0.04, transparent: true, opacity: 0.34, side: both, depthWrite: false });
  M.tube = std({ color: 0x8fd8e6, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.11, side: both, depthWrite: false });
  M.ribs = std({ color: 0x343a42, metalness: 0.8, roughness: 0.4, side: both });
  M.shipdeck = std({ ...pavement, color: 0x4d6a5c, metalness: 0.3, side: both });
  const plates = drawn(512, 512, (c) => { c.fillStyle = '#1c2836'; c.fillRect(0, 0, 512, 512); const r = random(3); for (let y = 0; y < 512; y += 64) for (let x = (y / 64) % 2 ? -64 : 0; x < 512; x += 128) { c.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`; c.fillRect(x, y, 127, 63); c.strokeStyle = 'rgba(0,0,0,.35)'; c.strokeRect(x, y, 128, 64); } for (let i = 0; i < 60; i++) { const x = r() * 512, y = r() * 512, g = c.createLinearGradient(0, y, 0, y + 90); g.addColorStop(0, 'rgba(120,62,30,.32)'); g.addColorStop(1, 'rgba(120,62,30,0)'); c.fillStyle = g; c.fillRect(x, y, 2 + r() * 6, 90); } });
  plates.wrapS = plates.wrapT = THREE.RepeatWrapping;
  M.hull = std({ map: plates, metalness: 0.4, roughness: 0.55, side: both });
  const shopPicture = drawn(2048, 410, (c, w, h) => {
    const names = [['CHAI & CHILL', '#e8a33d'], ['SNEAKR', '#f4f4f0'], ['NIGHT TYRES', '#ff5d3a'], ['PIXEL ARCADE', '#6fd3ff'], ['MOMO HOUSE', '#ffd75e'], ['VINYL 98.6', '#ff86c0']], r = random(12), one = w / names.length;
    c.fillStyle = '#26282c';
    c.fillRect(0, 0, w, h);
    names.forEach(([text, ink], i) => {
      const x = i * one, g = c.createLinearGradient(0, 95, 0, h);
      c.fillStyle = '#101216'; c.fillRect(x + 8, 12, one - 16, 74);
      c.fillStyle = ink; c.font = '900 44px "Arial Black", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x + one / 2, 51, one - 40);
      g.addColorStop(0, ['#ffe9c4', '#eaf2ff', '#ffdcb8'][i % 3]); g.addColorStop(1, ['#8a6a43', '#66727f', '#80583c'][i % 3]);
      c.fillStyle = g; c.fillRect(x + 14, 100, one - 28, h - 116);
      // shelves with goods, and people as dark shapes
      for (let y = 165; y < h - 30; y += 62) { c.fillStyle = 'rgba(40,30,22,.75)'; c.fillRect(x + 24, y, one - 48, 6); for (let k = x + 30; k < x + one - 44; k += 15 + r() * 12) { c.fillStyle = `hsl(${20 + r() * 40 + (r() < 0.2 ? 180 : 0)},${12 + r() * 26}%,${18 + r() * 34}%)`; const t = 16 + r() * 28; c.fillRect(k, y - t, 9 + r() * 8, t); } }
      for (let k = 0; k < 2; k++) { const px = x + 50 + r() * (one - 110); c.fillStyle = 'rgba(18,18,22,.92)'; c.beginPath(); c.ellipse(px, h - 128, 13, 16, 0, 0, 7); c.fill(); c.beginPath(); c.roundRect(px - 24, h - 110, 48, 100, 14); c.fill(); }
      c.strokeStyle = '#3c4046'; c.lineWidth = 7; c.strokeRect(x + 14, 100, one - 28, h - 116); c.lineWidth = 4; c.beginPath(); c.moveTo(x + one / 2, 100); c.lineTo(x + one / 2, h); c.stroke();
    });
  });
  shopPicture.wrapS = THREE.RepeatWrapping;
  M.shops = std({ map: shopPicture, roughness: 0.25, emissive: 0xffffff, emissiveMap: shopPicture, emissiveIntensity: 0.55, side: both });
  const blades = drawn(256, 256, (c) => { c.translate(128, 128); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(30,32,36,${0.5 * (1 - k / 26)})`; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 126, k * 0.03, k * 0.03 + 0.04); c.fill(); } } });
  M.tunnel.side = both;

  // the shards of a broken pane
  const shardMesh = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, -0.42, -0.4, 0, 0.36, -0.22, 0], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)), std({ color: 0xd5f2ff, metalness: 0.5, roughness: 0.05, transparent: true, opacity: 0.75, side: both, emissive: 0x9fdcf5, emissiveIntensity: 0.35 }), 340);
  shardMesh.frustumCulled = false;
  shardMesh.count = 0;
  scene.add(shardMesh);
  const flake = new THREE.Object3D();
  let lastTime = 0;

  function build(newTrack) {
    if (group) {
      scene.remove(group);
      group.traverse((o) => { if (o.isMesh && !o.userData.keep) o.geometry.dispose(); });
    }
    track = newTrack;
    group = new THREE.Group();
    groves = [];
    herds = [];
    movers = [];
    shards = [];
    bottleMeshes.length = 0;
    look = LOOK[track.id];
    const skin = look.skin || {}, as = (name) => skin[name] || name, L = track.length, next = random(track.name.length * 97), home = group;
    const v = new THREE.Vector3();

    sky = skies[track.sky];
    scene.background = scene.environment = sky.texture;
    scene.backgroundIntensity = sky.sky;
    scene.fog = new THREE.Fog(sky.fog, sky.near, sky.far);
    sea.material = seas[look.sea || 'water'];
    under.material.color.set(look.sea === 'lava' ? 0xff5a1c : 0x1f7f92);
    mapDeep = new THREE.Color(look.dive || 0x0b4a5e);
    wasUnder = under.visible = false;
    weather.set({ ...look, weather: track.weather ? (track.weather === 'storm' ? (look.weather === 'snow' ? 'snow' : 'rain') : null) : look.weather || (look.maybe && Math.random() < 0.4 ? look.maybe : null), lightning: track.weather ? track.weather === 'storm' : look.lightning, aurora: look.aurora && sky.night === 1 && track.weather !== 'storm' });
    weather.detail(level_);
    night.value = sky.night;
    M.lamp.emissiveIntensity = 0.6 + sky.night * 9;
    asphaltNow();
    sun.color.set(sky.sun);
    renderer.toneMappingExposure = sky.exposure;
    const air = new THREE.Color(sky.fog), dark = new THREE.Color(look.peaks?.[0] ?? 0x35402f), lit = new THREE.Color(look.peaks?.[1] ?? 0x9a9478), mixed = new THREE.Color();
    for (const { g, haze } of mountains) {
      const n = g.attributes.normal, c = g.attributes.color;
      for (let i = 0; i < n.count; i++) {
        mixed.copy(dark).lerp(lit, Math.abs(n.getX(i) * sky.direction.x + n.getY(i) * sky.direction.y + n.getZ(i) * sky.direction.z)).lerp(air, haze);
        c.setXYZ(i, mixed.r, mixed.g, mixed.b);
      }
      c.needsUpdate = true;
    }
    // ---------- the roads, cut into runs of one kind ----------
    // the main road does not exist where a fork replaces it, or over a leap
    const runs = [], EARTH = new Set(['road', 'tunnel']);
    for (const road of track.roads) {
      const route = road.id || 0, a = route ? road.fork.from : 0, b = route ? road.fork.to : L;
      const cuts = new Set([a, b]);
      for (const z of track.zones) if (z.route === route) { cuts.add(Math.max(a, z.from)); cuts.add(Math.min(b, z.to)); }
      if (!route) for (const x of [...track.forks, ...track.leaps]) { cuts.add(x.from); cuts.add(x.to); }
      const list = [...cuts].sort((x, y) => x - y);
      for (let i = 0; i < list.length - 1; i++) {
        const from = list[i], to = list[i + 1], mid = (from + to) / 2;
        if (to - from < 0.5 || (!route && (track.forkAt(mid) || track.gap(mid)))) continue;
        runs.push({ route, from, to, kind: track.zone(mid, route), rate: road.rate || 1 });
      }
    }
    const taken = []; // places that are not free any more: [x, z, radius]
    const EXTRA = { hall: 9.5, roof: 10, tunnel: 10, deck: 16 }, dots = [];
    for (const run of runs) for (let s = run.from; s < run.to; s += 4 * run.rate) { const p = track.place(s, 0, 0, {}, run.route), half = track.half(s, run.route); dots.push({ x: p.x, y: p.y, z: p.z, s, route: run.route, half, wide: half + (EXTRA[run.kind] || 0), fork: run.route ? track.roads[run.route].fork : null, kind: run.kind }); }
    const lapGap = (a, b) => { const d = Math.abs(a - b) % L; return Math.min(d, L - d); };

    // how much room there is beside the road (from its edge) before another road, or the sea, begins. Two roads share the room between them.
    const known = new Map();
    const room = (s, side, route = 0) => {
      const key = `${Math.round(s)}/${side}/${route}`;
      if (known.has(key)) return known.get(key);
      const here = track.at(s, route), half = track.half(s, route), px = Math.cos(here.heading) * side, pz = Math.sin(here.heading) * side, fork = route ? track.roads[route].fork : null;
      const near = dots.filter((d) => {
        if (d.y > here.y + 7.5 || Math.abs(d.x - here.x) > 230 || Math.abs(d.z - here.z) > 230) return false;
        if (d.fork && d.fork === fork && d.route !== route) return true;   // the other side of the same fork
        return lapGap(d.s, s) > 95;
      });
      let free = 0.2, sea = false;
      for (; free < 130; free += free < 9 ? 0.8 : 4) {
        const n = half + free, x = here.x + px * n, z = here.z + pz * n;
        if (near.some((d) => { const q = Math.hypot(d.x - x, d.z - z) - d.wide; return q < free + 0.4; })) break;
        if (x < track.coast && !sea) { sea = true; if (free > 14) break; }
        if (sea && free > 14) break;
      }
      known.set(key, free);
      return free;
    };
    // the shape of the ground beside the road: flat land first, then a slope down to the plain (or into the sea)
    const ground = (s, side, route = 0) => {
      const free = room(s, side, route), y = Math.max(0, track.at(s, route).y), slope = Math.min(Math.max(3, y * 0.85), free * 0.45, 55);
      return { free, land: Math.min(62, free - slope), slope, y };
    };
    // Collects strips that follow the road, one mesh per material.
    const store = new Map();
    const bag = (material) => { if (typeof material === 'string') material = as(material); if (!store.has(material)) store.set(material, { p: [], u: [], i: [] }); return store.get(material); };
    const strip = (material, from, to, columns, size = 5, step = 4, route = 0, raw = false) => {
      const s = bag(material), rate = track.at((from + to) / 2, route).rate, metres = (to - from) / rate;
      const rows = Math.max(1, Math.ceil(metres / step)), start = s.p.length / 3, w = columns(from).length;
      for (let r = 0; r <= rows; r++) {
        const d = r === rows ? to - 1e-3 : from + 1e-3 + ((to - from) * r) / rows, line = columns(d);
        let run = 0, last = null;
        line.forEach(([n, y], c) => {
          track.place(d, n, y, v, route);
          if (last) run += Math.hypot(n - last[0], y - last[1]);
          last = [n, y];
          s.p.push(v.x, v.y, v.z);
          if (raw) s.u.push(c / (w - 1), ((d - from) / rate) / 4.5); else s.u.push(run / size, d / rate / size);
        });
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < w - 1; c++) { const a = start + r * w + c, b = a + w; s.i.push(a, a + 1, b, a + 1, b + 1, b); }
    };
    // a wall along the road that shows the picture upright. facing = side it looks to
    const wall = (material, from, to, n, low, up, across, tall, route, facing) => {
      const s = bag(material), rate = track.at((from + to) / 2, route).rate, metres = (to - from) / rate, rows = Math.max(1, Math.ceil(metres / 5)), start = s.p.length / 3;
      for (let r = 0; r <= rows; r++) {
        const d = r === rows ? to - 1e-3 : from + 1e-3 + ((to - from) * r) / rows, base = low(d), top = up(d);
        for (const y of facing > 0 ? [top, base] : [base, top]) { track.place(d, n(d), y, v, route); s.p.push(v.x, v.y, v.z); s.u.push((facing * (d - from)) / rate / across, material === 'shops' ? (y - base) / (top - base) : v.y / tall); }
      }
      for (let r = 0; r < rows; r++) { const a = start + r * 2; s.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    };
    // a flat face across the road, with or without an opening. way 1 = looks at cars coming, -1 = looks ahead
    const front = (s, route, outer, hole, material, size, way) => {
      const flip = (list) => list.map(([x, y]) => new THREE.Vector2(x * way, y)), shape = new THREE.Shape(flip(outer));
      if (hole) shape.holes.push(new THREE.Path(flip(hole)));
      const g = new THREE.ShapeGeometry(shape), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / size, uv.getY(i) / size);
      if (M[material].vertexColors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3));
      const mesh = new THREE.Mesh(g, M[as(material)]), at = Math.max(0.01, s - way * 0.02);
      track.place(at, 0, 0, mesh.position, route);
      mesh.rotation.y = -track.at(at, route).heading + (way < 0 ? Math.PI : 0);
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    // many copies of one shape
    const batches = [], dummy = new THREE.Object3D(), upright = new THREE.Vector3(0, 1, 0);
    const things = (geometry, material, shadow) => {
      const list = [];
      batches.push({ geometry, material, shadow, list });
      const done = () => { dummy.updateMatrix(); list.push(dummy.matrix.clone()); };
      return {
        list,
        add(s, n, y, sx = 1, sy = 1, sz = 1, yaw = 0, route = 0) { track.place(s, n, y, dummy.position, route); dummy.rotation.set(material === M.pool ? Math.atan(track.at(s, route).slope) : 0, -track.at(s, route).heading + yaw, 0, 'YXZ'); dummy.scale.set(sx, sy, sz); done(); },
        span(a, b, radius) { dummy.position.copy(a).add(b).multiplyScalar(0.5); dummy.quaternion.setFromUnitVectors(upright, b.clone().sub(a).normalize()); dummy.scale.set(radius, a.distanceTo(b), radius); done(); },
      };
    };
    const lights = new Map(), postShape = new THREE.BoxGeometry(1, 1, 1);
    const post = (s, n, h, color, wide = 0.14, route = 0) => { if (!lights.has(color)) lights.set(color, things(postShape, std({ color: 0x000000, emissive: color, emissiveIntensity: 2.4 }))); lights.get(color).add(s, n, h / 2, wide, h, wide, 0, route); };
    const mover = (name, tall, update, setup) => prop(name).then(({ geometry, material }) => {
      if (group !== home) return;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.setScalar(tall);
      mesh.userData.keep = true;
      setup?.(mesh);
      home.add(mesh);
      movers.push((time, you) => update(mesh, time, you));
    }).catch((e) => console.error(name, e));

    // ---------- every run gets its road, its walls and its land ----------
    const smooth = (s) => Math.sin(s / 61) * 0.5 + Math.sin(s / 23 + 1) * 0.3 + Math.sin(s / 9 + 4) * 0.2;
    // on the mountain pass the rock stands now on one side, now on the other, and opposite it the land drops away
    const edge = (s, route) => { let best = 0; for (const q of runs) if (q.route === route && q.kind === 'road' && s >= q.from - 0.01 && s <= q.to + 0.01) best = Math.min(1, Math.min(s - q.from, q.to - s) / 45); return Math.max(0, best); };
    const ofPoint = (p) => track.roads[0].far[Math.round(p * 60)], open_ = look.calm ? [ofPoint(look.calm[0]), ofPoint(look.calm[1]), look.calm[2]] : null;
    const isOpen = (s, side, route) => !!open_ && !route && side === open_[2] && track.lap(s) > open_[0] - 90 && track.lap(s) < open_[1] + 90;
    const cliffy = (s, side, route = 0) => isOpen(s, side, route) ? 0 : (look.cliffs || look.pass) ? edge(track.lap(s), route) * Math.min(1, Math.max(0, side * Math.sin((s / L) * Math.PI * 14) * 2.2 - 0.3)) * Math.min(1, Math.max(0, (ground(s, side, route).land - 24) / 26)) : 0;
    for (const run of runs) {
      const { route, from, to, kind, rate } = run, H = (s) => track.half(s, route), flat = (n0, n1, y = 0.014) => (s) => [[n0(s), y], [n1(s), y]];
      const put = (material, columns, size, step) => strip(material, from, to, columns, size, step, route);
      put('road', (s) => [[-H(s), 0], [0, 0], [H(s), 0]], 6);
      for (const side of [-1, 1]) put('white', flat((s) => side * (H(s) - 0.63) - 0.08, (s) => side * (H(s) - 0.63) + 0.08));
      for (let s = from; s < to - 6 * rate; s += 15 * rate) for (const n of route ? [0] : [-3.2, 3.2]) strip('white', s, s + 6 * rate, () => [[n - 0.07, 0.014], [n + 0.07, 0.014]], 5, 4, route);
      // rubber laid down through the corners
      for (const n of route ? [-2.2, 2.2] : [-5.2, -3.4, 3.4, 5.2]) put('wear', (s) => { const k = Math.min(1, Math.abs(track.at(s + 8, route).curve) * 140); return [[n - 0.32 * k, 0.01], [n + 0.32 * k, 0.01]]; }, 5, 8);
      if (kind === 'road') for (let s = from, i = 0; s < to - 3 * rate; s += 3 * rate, i++) {
        if (Math.abs(track.at(s, route).curve) < 0.004) continue;
        for (const side of [-1, 1]) strip(i % 2 ? 'red' : 'white', s, s + 3 * rate, (q) => { const h = H(q); return side < 0 ? [[-h - 0.05, 0.05], [-h + 0.5, 0.016]] : [[h - 0.5, 0.016], [h + 0.05, 0.05]]; }, 5, 3, route);
      }
      for (const side of [-1, 1]) {
        const order = (list) => (side < 0 ? list.reverse() : list);
        // the wall; between two roads that have just split it is thin
        put('concrete', (s) => { const h = H(s), t = Math.min(0.46, room(s, side, route) * 0.9) / 0.46; return order([[side * h, 0], [side * (h + 0.12 * t), 0.55], [side * (h + 0.16 * t), 0.95], [side * (h + 0.42 * t), 0.95], [side * (h + 0.46 * t), 0]]); }, 2.4);
        put('shade', (s) => (side < 0 ? [[-H(s) - 0.02, 0.012], [-H(s) + 1.5, 0.012]] : [[H(s) + 0.02, 0.012], [H(s) - 1.5, 0.012]]), 1.52);
        if (!EARTH.has(kind)) continue;
        const verge = (s) => Math.min(7, ground(s, side, route).land);
        put('pavement', (s) => { const h = H(s); return order([[side * (h + Math.min(0.46, verge(s))), 0.02], [side * (h + verge(s)), 0.04]]); }, 3);
        const drop = (s) => (look.grass ? Math.min(2.5, ground(s, side, route).y * 0.2) : 0.1) * Math.min(1, ground(s, side, route).land / 40);
        put(look.grass || look.lawn ? 'grass' : 'pavement', (s) => order([[side * (H(s) + verge(s)), 0.04], [side * (H(s) + ground(s, side, route).land), -drop(s)]]), 9, 8);
        put(look.grass ? 'cliff' : look.lawn ? 'grass' : 'pavement', (s) => { const g = ground(s, side, route), n = H(s) + g.land, d = drop(s); return order([[0, 0], [0.25, 0.3], [0.55, 0.62], [1, 1]].map(([t, q], c) => [side * (n + g.slope * t + (look.grass && c === 1 ? smooth(s * 2) * Math.min(2, g.slope * 0.1) : 0)), -d - (g.y + 4.5 - d) * q])); }, 11, 8);
        if ((look.cliffs || look.pass) && kind === 'road') put('cliff', (s) => {
          const k = cliffy(s, side, route), slim = Math.min(1, ground(s, side, route).land / 70);
          return order([[8, -0.5], [9.5, 3], [11.5, 8], [15, 13], [22, 19], [34, 25], [52, 28], [74, -10]].map(([n, y], c) => [side * (H(s) + 7 + ((n - 7) * slim + smooth(s + c * 40) * 1.6) * (k ? 1 : 0)), y * k * (0.75 + 0.3 * smooth(s + c * 13)) + smooth(s * 2 + c * 9) * 0.6 * k - 0.8]));
        }, 11, 6);
      }
      // close the earth where a bridge, a hall or a leap begins
      if (EARTH.has(kind)) for (const [s, way, there] of [[from, 1, from - 2], [to, -1, to + 2]]) {
        if (EARTH.has(track.zone(there, route)) && !(track.gap(there) && !route)) continue;
        const e = s === to ? to - 0.01 : from + 0.01, l = ground(e, -1, route), r = ground(e, 1, route), h = H(e), low = -l.y - 4;
        front(s, route, [[-h - l.land - l.slope, low], [-h - l.land - l.slope * 0.4, low * 0.5], [-h - l.land, -0.2], [h + r.land, -0.2], [h + r.land + r.slope * 0.4, low * 0.5], [h + r.land + r.slope, low]], null, look.grass ? 'cliff' : 'pillar', 8, way);
      }
      if (kind === 'tunnel') {
        const w = (s) => H(s) + 1.2, inner = (x) => [[-x, 0], [-x, 4.4], [-x + 1.2, 6.2], [-x * 0.42, 7.4], [x * 0.42, 7.4], [x - 1.2, 6.2], [x, 4.4], [x, 0]];
        const outer = (s) => { const x = w(s), l = Math.min(26, ground(s, -1, route).land), r = Math.min(26, ground(s, 1, route).land); return [[-x - Math.max(1.4, l), -0.3], [-x - Math.max(1, l * 0.45), 8.4], [0, 9.6], [x + Math.max(1, r * 0.45), 8.4], [x + Math.max(1.4, r), -0.3]]; };
        put('tunnel', (s) => inner(w(s)), 4);
        put('cliff', outer, 6);
        for (let s = from + 4 * rate; s < to - 6 * rate; s += 13 * rate) for (const side of [-1, 1]) strip('strip', s, s + 6 * rate, (q) => { const n = side * w(q) * 0.5; return [[n - 0.22, 6.95], [n + 0.22, 6.95]]; }, 5, 4, route);
        for (const [s, way] of [[from, 1], [to, -1]]) { const e = s === to ? to - 0.1 : from + 0.1; front(s, route, [[outer(e)[0][0], -3], ...outer(e), [outer(e)[4][0], -3]], [[-w(e), -0.4], ...inner(w(e)).slice(1, -1), [w(e), -0.4]], 'portal', 6, way); }
      }
    }
    // start line
    for (let r = 0; r < 3; r++) for (let c = 0; c < 18; c++) if ((r + c) % 2) strip('white', r, r + 1, () => [[-9 + c, 0.018], [-8 + c, 0.018]], 5, 1);

    // where the tube goes through the water and the beach
    holeCount.value = 0;
    for (const run of runs) if (run.kind === 'glass') for (let s = run.from; s < run.to && holeCount.value < 24; s += 11 * run.rate) {
      const a = track.at(s, run.route), b = track.at(Math.min(run.to, s + 11 * run.rate), run.route);
      if (Math.max(a.y, b.y) > -13 && Math.min(a.y, b.y) < 1) holes.value[holeCount.value++].set(a.x, a.z, b.x, b.z);
    }

    // ---------- land and beach ----------
    const land = (material, x0, x1, y0, y1, size) => {
      const g = new THREE.PlaneGeometry(1, 1);
      g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, -2600, x1, y1, -2600, x0, y0, 2200, x1, y1, 2200], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([x0 / size, 0, x1 / size, 0, x0 / size, 4800 / size, x1 / size, 4800 / size], 2));
      g.setIndex([0, 2, 1, 1, 2, 3]);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      group.add(mesh);
    };
    if (!look.air) land(landSkin(look.floor || (look.grass ? 'grass' : 'pavement')), track.coast, 3200, -0.85, -0.85, 14);
    if (!look.air) land(landSkin(as('sand')), track.coast - 34, track.coast, -4.4, -0.85, 7);
    if (holeCount.value) { land(landSkin(as('sand')), track.coast - 64, track.coast - 34, -34, -4.4, 7); land(look.sea === 'lava' ? M.lavabed : M.seabed, track.coast - 1500, track.coast - 60, -33, -33, 9); }

    // ---------- the set pieces ----------
    ({ panes } = buildSets({ track, group, M, strip, wall, front, things, stand, mover, next, night: sky.night, runs, dots, picture: drawn, std, rampSkin, post, facades: FACADES, blades, PAINTS, look }));
    if (track.formula) buildFormula({ track, group, M, strip, things, movers, next, night: sky.night, room, picture: drawn, std, soft, keepClear: (x, z, r) => taken.push({ x, z, r }) });
    else buildWonders({ cliffy, free: (x, z, r) => dots.every((d) => Math.hypot(d.x - x, d.z - z) > r + d.wide), track, group, M, stand, grove, mover, movers, things, next, soft, std, puff, runs, room, calm: open_, turn: TURN, PAINTS, keepClear: (x, z, r) => taken.push({ x, z, r }) });

    for (const [name, s] of store) {
      const g = new THREE.BufferGeometry(), material = typeof name === 'string' ? M[name] : name;
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(s.u, 2));
      if (material.vertexColors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(s.p.length).fill(1), 3));
      g.setIndex(s.i);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = name !== 'shade';
      mesh.castShadow = /^(concrete|tunnel|pillar|ceiling|hull|tower)/.test(name);
      if (name === 'wear' || name === 'shade') mesh.renderOrder = 1;
      if (name === 'tube' || name === 'window') { mesh.renderOrder = 3; mesh.receiveShadow = false; }
      if (name === 'shade') { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) > 0.5 ? 1 : 0); }
      group.add(mesh);
    }

    // ---------- lamps ----------
    const halos = [], poles = things(new THREE.CylinderGeometry(0.09, 0.15, 8.4, 8), M.metal, true), arms = things(new THREE.BoxGeometry(2.6, 0.09, 0.09), M.metal), heads = things(new THREE.BoxGeometry(0.9, 0.1, 0.34), M.lamp);
    const pools = things(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), M.pool);
    M.pool.opacity = sky.night * 0.26;
    let lampNumber = 0;
    for (const run of runs) {
      if (!/road|bridge|roof/.test(run.kind)) continue;
      for (let s = run.from + 6 * run.rate; s < run.to; s += 42 * run.rate) {
        const side = lampNumber++ % 2 ? 1 : -1, h = track.half(s, run.route), out = run.kind === 'bridge' ? 0.7 : 1.5;
        if (room(s, side, run.route) < 3) continue;
        poles.add(s, side * (h + out), 4.2, 1, 1, 1, 0, run.route);
        arms.add(s, side * (h + out - 1.2), 8.35, 1, 1, 1, 0, run.route);
        heads.add(s, side * (h + out - 2.4), 8.3, 1, 1, 1, 0, run.route);
        if (sky.night) { pools.add(s, side * (h - 3.4), 0.03, h * 1.55, 1, 24, 0, run.route); track.place(s, side * (h + out - 2.4), 8.2, v, run.route); halos.push(v.x, v.y, v.z); }
      }
    }
    if (halos.length) {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(halos, 3));
      M.halo.opacity = sky.night * 0.75;
      group.add(Object.assign(new THREE.Points(g, M.halo), { frustumCulled: false }));
    }

    // ---------- trees: palms by the sea, leafy trees inland ----------
    const trees = {};
    for (const run of runs) if (run.kind === 'road') for (let s = run.from; s < run.to; s += look.trees * run.rate) {
      for (const side of [-1, 1]) for (let k = 0; k < (look.grass ? 3 : 1); k++) {
        const at = Math.min(run.to, s + next() * look.trees * 0.7), away = k ? 11 + next() * 34 : 3.4 + next() * 1.6, h = track.half(at, run.route);
        if ((k && cliffy(at, side, run.route) > 0) || away > ground(at, side, run.route).land - 3) continue;
        if (track.zones.some((z) => z.kind !== 'bridge' && z.route === run.route && at > z.from - 30 && at < z.to + 30)) continue;
        if (isOpen(at, side, run.route)) continue;
        const p = track.place(at, side * (h + away), -0.15 - (k ? 0.6 : 0), {}, run.route), kinds = p.x < track.coast + 130 ? look.seaside : look.inland;
        let pick = next(), i = 0;
        while (i < kinds.length - 1 && (pick -= kinds[i][3]) > 0) i++;
        const [name, low, high] = kinds[i], tall = low + next() * (high - low);
        if (taken.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r + 2) || (/sandrock|basalt/.test(name) && away < 9)) continue;
        (trees[name] ||= []).push([p.x, p.y, p.z, tall, next() * 6]);
      }
    }
    // in groups along the lap, so only the trees near you are drawn
    for (const [name, list] of Object.entries(trees)) for (let i = 0; i < list.length; i += 10) grove(name, list.slice(i, i + 10), group);

    // ---------- buildings, kept clear of every part of the road ----------
    const clear = (p, radius) => p.x - radius * 0.7 > track.coast + 6 && dots.every((d) => Math.hypot(d.x - p.x, d.z - p.z) > radius + d.wide);
    const shells = {};
    const block = (kind, p, yaw, w, d, h, y0) => {
      const [, across, up] = kind === 'roof' ? [0, 1, 1] : FACADES[kind];
      const name = kind === 'roof' ? 'roof' : `tower${kind}`, g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
      for (let i = 0; i < uv.count; i++) {
        const wide = Math.abs(n.getX(i)) > 0.5 ? d : w;
        uv.setXY(i, uv.getX(i) * Math.max(1, Math.round((wide / across) * 4) / 4), uv.getY(i) * (h / up));
      }
      // darker towards the street, as if light had been bounced and blocked down there
      const pos = g.attributes.position, tone = [];
      for (let i = 0; i < pos.count; i++) { const t = kind === 'roof' ? 1 : pos.getY(i) > 0 ? 1.08 : 0.5; tone.push(t, t, t); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
      g.rotateY(yaw).translate(p.x, y0 + h / 2, p.z);
      (shells[name] ||= []).push(g);
    };
    const tower = (p, yaw, w, d, h, y0) => {
      if (!clear(p, 3 + Math.hypot(w, d) / 2) || taken.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < (t.r + Math.max(w, d) / 2) * 0.98)) return;
      taken.push({ x: p.x, z: p.z, r: Math.max(w, d) / 2 });
      const kind = h > 45 ? [0, 1, 6, 7, 2][Math.floor(next() * 5)] : [3, 4, 5, 2, 7][Math.floor(next() * 5)];
      const steps = h > 60 && next() < 0.6 ? 2 : 1;
      const y = -3, top = steps === 2 ? h * 0.62 : h;
      block(kind, p, yaw, w, d, y0 + top - y, y);
      block('roof', p, yaw, w + 0.5, d + 0.5, 0.9, y0 + top);
      if (steps === 2) { block(kind, p, yaw, w * 0.7, d * 0.7, h - top, y0 + top); block('roof', p, yaw, w * 0.72, d * 0.72, 0.8, y0 + h); }
      const roof = y0 + h + 0.4;
      for (let i = 0; i < 3; i++) block('roof', { x: p.x + (next() - 0.5) * w * 0.4, z: p.z + (next() - 0.5) * d * 0.4 }, yaw, 2 + next() * 2.5, 2 + next() * 2, 1.4 + next() * 1.4, roof);
    };
    // hero buildings first, then ordinary ones fill the gaps
    const heroes = look.heroes;
    for (let i = 0, spots = {}; i < 240 && heroes.length; i++) {
      if (i === 239) { for (const [name, list] of Object.entries(spots)) stand(name, list, group, false); break; }
      const [name, h, wide] = heroes[i % heroes.length], run = runs[Math.floor(next() * runs.length)], s = run.from + next() * (run.to - run.from), side = next() < 0.5 ? -1 : 1, away = 9 + wide / 2 + (h > 60 ? 10 + next() * 60 : next() * 5), n = side * (track.half(s, run.route) + away);
      if ((spots[name] ||= []).length >= (h > 60 ? 4 : 3) || !/road|bridge/.test(run.kind) || cliffy(s, side, run.route) > 0) continue;
      const p = track.place(s, n, 0, {}, run.route), low = run.kind === 'bridge' || away + wide / 2 > ground(s, side, run.route).land;
      if ((low && h < 25) || !clear(p, 4 + wide / 2) || taken.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.r + wide * 0.55)) continue;
      taken.push({ x: p.x, z: p.z, r: wide * 0.55 });
      spots[name].push([p.x, low ? -0.9 : p.y - 0.1, p.z, h, -track.at(s, run.route).heading - side * (Math.PI / 2)]);
    }
    // landmarks on the water
    const W = track.coast;
    if (track.id === 'harbor') {
      stand('ferris', [[W - 58, -3.2, -300, 64, Math.PI / 2]], group, false);
      stand('ship', [[W - 300, -9, -120, 62, 0.2], [W - 620, -9, -700, 70, 2.6]], group, false);
      stand('cruise', [[W - 290, -5, 335, 40, 1.5]], group, false);
      stand('sub', [[W - 130, -7.5, 60, 13, 0.5]], group, false);
      stand('crane', [0, 60, 120].map((z) => [W - 34, -3, z, 58, -Math.PI / 2]), group, false);
      stand('container', Array.from({ length: 30 }, (_, i) => [W + 6 - (i % 3) * 3.4, -0.85 + Math.floor(i / 15) * 2.6, 6 + (i % 15) * 9.5, 2.6, i % 2 ? 0 : Math.PI]), group, false, PAINTS);
      stand('yacht', [[W - 95, -4.2, -420, 11, 0.6], [W - 130, -4.2, -30, 13, -0.4]], group, false);
    } else if (track.id === 'coast') {
      stand('lighthouse', [[W - 40, -4, -90, 38, 1]], group, false);
      stand('turbine', Array.from({ length: 7 }, (_, i) => [W - 420 - (i % 2) * 90, -4, -900 + i * 190, 95, Math.PI / 2]), group, false);
      stand('yacht', [[W - 110, -4.2, -190, 13, 0.3], [W - 190, -4.2, -430, 11, 2]], group, false);
      stand('cruise', [[W - 300, -5, -260, 44, 0.3]], group, false);
    } else if (track.id === 'touge') {
      stand('tvtower', [[1250, -1, -300, 240, 0]], group, false);
      stand('turbine', Array.from({ length: 6 }, (_, i) => [W - 380 - (i % 2) * 90, -4, -700 + i * 210, 95, Math.PI / 2]), group, false);
    } else if (track.id === 'gnight') {
      stand('ferris', [[W - 62, -3.2, -560, 62, Math.PI / 2]], group, false);
      stand('yacht', Array.from({ length: 11 }, (_, i) => [W - 34 - (i % 2) * 5, -4.2, -430 + i * 46, 10 + (i % 3) * 2, 1.45 + (i % 3) * 0.12]), group, false);
      stand('cruise', [[W - 250, -5, -160, 46, 0.2]], group, false);
    } else if (track.id === 'downtown') {
      stand('ferris', [[W - 58, -3.2, -210, 58, Math.PI / 2]], group, false);
      stand('yacht', [[W - 95, -4.2, -80, 13, 0.4]], group, false);
      stand('cruise', [[W - 230, -5, -420, 46, 0.2]], group, false);
    }
    for (const [depth, spacing] of [[17, 24], [44, 34], [80, 44]]) for (const run of runs) {
      if (!/road|bridge|roof|hall/.test(run.kind)) continue;
      for (let s = run.from; s < run.to; s += spacing * run.rate) for (const side of [-1, 1]) {
        if (next() > look.towers || cliffy(s, side, run.route) > 0) continue;
        const w = 16 + next() * 12, d = 14 + next() * 10, n = side * (track.half(s, run.route) + depth + d / 2 - 6);
        const h = (depth < 20 ? 12 + next() * 26 : 22 + next() ** 2 * 80) * look.tall, p = track.place(s, n, 0, {}, run.route), low = run.kind !== 'road' || p.y > 9;
        tower(p, -track.at(s, run.route).heading + Math.PI / 2, d, w, Math.max(9, h) + (low ? p.y * (0.3 + next() * 0.9) : 0), low ? -1 : p.y);
      }
    }
    // skyline further away
    for (let i = 0, count = (look.dense || 150) * (look.skyline || look.towers); i < count; i++) {
      const p = i < count * 0.6 && look.dense ? { x: track.coast + 40 + next() * 1300, z: -950 + next() * 1350 } : { x: track.coast + 40 + next() * 1700, z: -1500 + next() * 2600 };
      if (dots.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < (look.pass ? 170 : look.dense ? 48 : 90))) continue;
      tower(p, Math.floor(next() * 4) * 0.4, 22 + next() * 16, 22 + next() * 14, (30 + next() ** 2 * 130) * Math.min(1.3, look.tall), -1);
    }
    for (const [name, list] of Object.entries(shells)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), M[name]);
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    // trackside boards with made-up brands, and corner arrows
    const brands = [['NITROKAI', '#b3131b', '#fff'], ['PHONK FM 98.6', '#101216', '#ffcf33'], ['GOAT TYRES', '#0d4f9c', '#fff'], ['SAMOSA RACING', '#e4a11b', '#141414'], ['AURA+', '#f2f2ee', '#141414']];
    const boards = brands.map(([text, back, ink]) => std({ roughness: 0.5, map: drawn(512, 96, (c) => { c.fillStyle = back; c.fillRect(0, 0, 512, 96); c.fillStyle = ink; c.font = 'italic 900 62px Arial Black, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 52, 480); }) }));
    const arrowPicture = drawn(256, 128, (c) => { c.fillStyle = '#151515'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#f5c518'; for (const x of [20, 130]) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x + 44, 14); c.lineTo(x + 100, 64); c.lineTo(x + 44, 114); c.lineTo(x, 114); c.lineTo(x + 54, 64); c.fill(); } });
    const arrow = std({ roughness: 0.5, side: both, map: arrowPicture, emissive: 0xffffff, emissiveMap: arrowPicture, emissiveIntensity: 0.35 + sky.night * 1.6 });
    blinking = arrow;
    const sign = (material, s, n, y, w, h, yaw, route = 0) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      track.place(s, n, y, mesh.position, route);
      mesh.rotation.y = -track.at(s, route).heading + yaw;
      group.add(mesh);
      return mesh;
    };
    for (const { route, from, to, kind, rate } of runs) for (let s = from + 6 * rate, i = 0; s < to - 6 * rate; s += 9 * rate, i++) {
      const c = track.at(s, route).curve, h = track.half(s, route);
      if ((!route && (s < 40 || track.ramps.some((r) => r.kind === 'bank' && track.ahead(r.s - 12, s) < r.len + 20)))) continue;
      if (Math.abs(c) > 0.006 && i % 2) {
        const outer = -Math.sign(c);
        if (room(s, outer, route) < 3 || kind === 'glass') continue;
        const mesh = sign(arrow, s, outer * (h + 0.75), 1.85, 3, 1.4, outer * -0.9, route);
        if (c < 0) mesh.scale.x = -1;
      } else if (Math.abs(c) < 0.003 && Math.floor(i / 7) % 2 === 0) {
        for (const side of [-1, 1]) if (room(s, side, route) > 1) sign(boards[(Math.floor(i / 7) + (side > 0 ? 2 : 0)) % boards.length], s, side * (h - 0.02), 0.5, 7.4, 0.72, side * -Math.PI / 2, route);
      }
    }

    // start gantry
    const gantry = new THREE.Group();
    for (const x of [-HALF - 0.9, HALF + 0.9]) gantry.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.4, 0.5), M.metal).translateX(x).translateY(4.2));
    gantry.add(new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 2.3, 2, 0.5), M.metal).translateY(7.6));
    const title = std({ roughness: 0.4, map: drawn(1024, 112, (c) => { c.fillStyle = '#0d0f13'; c.fillRect(0, 0, 1024, 112); c.fillStyle = '#ffcf33'; c.font = 'italic 900 78px Arial Black, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('AURA RACER', 512, 60); }) });
    gantry.add(new THREE.Mesh(new THREE.PlaneGeometry(16.4, 1.8), title).translateY(7.6).translateZ(0.27));
    track.place(3, 0, 0, gantry.position);
    gantry.rotation.y = -track.at(3).heading;
    gantry.traverse((o) => { o.castShadow = true; });
    group.add(gantry);

    // ramps: dark steel with running lights. Yellow = jump, blue = barrel roll, magenta = the big one, orange = curved
    const Color = { jump: '#ffc928', barrel: '#3da2ff', mega: '#ff4fc3', bank: '#ff8a1f' };
    for (const ramp of track.ramps) {
      const rows = ramp.kind === 'bank' ? 26 : 10, columns = 8, p = [], uv = [], index = [], base = track.place(ramp.s, ramp.n);
      const point = (t, u, up) => { track.place(ramp.s + t * ramp.len, ramp.n + u * ramp.w, up, v); p.push(v.x - base.x, v.y - base.y, v.z - base.z); };
      const quads = (across, along, start) => { for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const q = start + j * (across + 1) + i; index.push(q, q + 1, q + across + 1, q + 1, q + across + 2, q + across + 1); } };
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) { const t = j / rows, u = (i / columns) * 2 - 1; point(t, u, track.rampHeight(ramp, t, u) + 0.025); uv.push(i / columns, (t * ramp.len) / 4.5); }
      quads(columns, rows, 0);
      const top = index.length;
      // its sides and its end
      for (const u of [-1, 1]) { const start = p.length / 3; for (let j = 0; j <= rows; j++) for (const k of [0, 1]) { const t = j / rows; point(t, u, k ? track.rampHeight(ramp, t, u) + 0.025 : 0); uv.push(0, 0); } quads(1, rows, start); }
      const start = p.length / 3;
      for (const k of [0, 1]) for (let i = 0; i <= columns; i++) { const u = (i / columns) * 2 - 1; point(1, u, k ? track.rampHeight(ramp, 1, u) + 0.025 : 0); uv.push(0, 0); }
      quads(columns, 1, start);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.addGroup(0, top, 0);
      g.addGroup(top, index.length - top, 1);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, [rampSkin(Color[ramp.kind]), M.metalBoth]);
      mesh.position.set(base.x, base.y, base.z);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      // light posts at the mouth, so you see it from far away
      for (const u of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), std({ color: 0x000000, emissive: Color[ramp.kind], emissiveIntensity: 3 }));
        track.place(ramp.s, ramp.n + u * (ramp.w + 0.15), 0.75, post.position);
        if (Math.abs(ramp.n + u * ramp.w) < HALF - 0.1) group.add(post);
      }
    }

    // overhead LED walls, and searchlights over the city in the evening
    screens = [];
    beams = [];
    const free = (s) => !track.forkAt(s) && !track.gap(s) && track.zone(s) === 'road' && track.zone(s + 30) === 'road' && track.zone(s - 30) === 'road' && track.ramps.every((r) => track.ahead(r.s - 30, s) > 190) && Math.abs(track.at(s).curve) < 0.006;
    ['+1000 AURA      NO BRAKES      ', 'MAIN CHARACTER ONLY      ', 'DRIFT.  FLY.  WRECK.      '].forEach((text, i) => {
      let s = L * (0.2 + i * 0.29);
      for (let k = 0; k < 60 && !free(s); k++) s += 12;
      if (!free(s)) return;
      const picture = drawn(1024, 96, (c, w, h) => {
        c.fillStyle = '#05070b';
        c.fillRect(0, 0, w, h);
        c.font = 'italic 900 70px Arial Black, Impact, sans-serif';
        c.textBaseline = 'middle';
        c.fillStyle = ['#ffcf33', '#7fd0ff', '#ff7ad1'][i];
        c.fillText(text, 0, 50, w);
        c.fillStyle = '#05070b';
        for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h);
        for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
      });
      picture.wrapS = THREE.RepeatWrapping;
      const arch = new THREE.Group(), wall = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 1.6, 2.5), std({ color: 0x000000, roughness: 0.3, emissive: 0xffffff, emissiveMap: picture, emissiveIntensity: 1.5 + sky.night * 1.5 }));
      for (const x of [-HALF - 1, HALF + 1]) arch.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 11.4, 0.9), M.metal).translateX(x).translateY(5.7));
      arch.add(new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 2.6, 3, 0.7), M.metal).translateY(10.2), wall.translateY(10.2).translateZ(0.37));
      track.place(s, 0, 0, arch.position);
      arch.rotation.y = -track.at(s).heading;
      arch.traverse((o) => { o.castShadow = true; });
      group.add(arch);
      screens.push(picture);
    });
    if (look.beams) for (let i = 0; i < 4; i++) {
      const g = new THREE.CylinderGeometry(26, 1.5, 520, 20, 1, true).translate(0, 260, 0), tone = [], y = g.attributes.position;
      for (let k = 0; k < y.count; k++) { const t = 1 - y.getY(k) / 520; tone.push(t * t, t * t, t * t); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
      const beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x8fb4ff, vertexColors: true, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: both, fog: false }));
      beam.position.set(track.coast + 1100 + i * 90, -2, -700 + i * 330);
      group.add(beam);
      beams.push(beam);
    }
    for (const { geometry, material, shadow, list } of batches) {
      if (!list.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.frustumCulled = false;
      mesh.castShadow = !!shadow;
      mesh.receiveShadow = material !== M.pool;
      if (material === M.pool) mesh.renderOrder = 2;
      group.add(mesh);
    }
    // nitro bottles
    const can = new THREE.CylinderGeometry(0.3, 0.3, 1.05, 16), cap = new THREE.CylinderGeometry(0.12, 0.2, 0.25, 12), halo = new THREE.RingGeometry(0.75, 0.95, 28);
    const blue = std({ color: 0x0b62d6, metalness: 0.7, roughness: 0.2, emissive: 0x0a4cc0, emissiveIntensity: 0.8 });
    const ring = new THREE.MeshBasicMaterial({ color: 0x59b7ff, transparent: true, opacity: 0.8, side: both });
    for (const b of track.bottles) {
      const g = new THREE.Group(), tilted = new THREE.Group();
      tilted.add(new THREE.Mesh(can, blue), new THREE.Mesh(cap, M.steel).translateY(0.64));
      tilted.rotation.z = 0.35;
      const floor = new THREE.Mesh(halo, ring);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.92;
      g.add(tilted);
      if (!b.h) g.add(floor); else g.scale.setScalar(1.5); // the ones in the air are bigger: you see them for a moment only
      track.place(b.s, b.n, 0.98 + b.h, g.position, b.route);
      group.add(g);
      bottleMeshes.push(g);
    }
    scene.add(group);
  }

  // how deep inside a building, tunnel or tube this spot is, 0..1
  // a road that mirrors a whole city is beautiful in a picture and tiring at 300 km/h, so the player decides how wet it looks
  let shine = 0.12;
  function asphaltNow() {
    street.shine.value = shine;
    M.road.color.set(look.road || (sky.wet ? 0x6d6d74 : 0xa8a8ac));
    if (sky.wet) M.road.color.multiplyScalar(1.45 - 0.45 * shine);
    M.road.roughness = sky.wet ? 0.74 - 0.32 * shine : 0.86; // fresh, slightly shiny asphalt also by day
    M.road.normalScale.setScalar(sky.wet ? 0.3 - 0.14 * shine : 1);
  }
  const cover = (s, route) => {
    const lap = track.lap(s), on = track.forkAt(s) ? route : 0;
    let best = 0;
    for (const z of track.zones) if (z.route === on && INSIDE.has(z.kind) && lap > z.from && lap < z.to) best = Math.min(1, Math.min(lap - z.from, z.to - lap) / 16) * (z.kind === 'glass' ? 0.5 : 1);
    return best;
  };

  await prepare(firstMap);
  return {
    build,
    landmarks,
    prepare,
    set thunder(call) { thunder = call; },
    set shine(v) { shine = v; if (sky) asphaltNow(); },
    set rain(v) { weather.strength = v; },
    set gentle(on) { gentle = on; }, // softer lightning for those who switched effects down
    cull,
    // the world is drawn smaller than the screen: glows and rain drops shrink along
    set share(x) { M.halo.size = 7 * x; weather.share = x; },
    detail(level, shadow = level) {
      level_ = level;
      light = shadow < 0;
      weather.detail(level);
      const size = [1024, 1536, 2048, 4096][shadow + 1];
      if (sun.shadow.mapSize.x === size) return;
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    },
    get night() { return sky.night; },
    get sun() { return sky.direction; },
    get sunColor() { return sky.sun; },
    // what the car paint should mirror here: metres driven, how built-up, lights on, inside a tunnel
    street(out, s, route) {
      out.set(track.lap(s), track.at(s, route).y > 30 ? 0.1 : LOOK[track.id].towers, sky.night, INSIDE.has(track.zone(s, route)) ? 1 : 0);
    },
    // a car goes through the glass: the sheet bursts and flies along with the car
    smash(pane, r) {
      const p = panes[track.panes.indexOf(pane)];
      if (!p) return;
      const { heading } = p.at, fx = Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = Math.sin(heading);
      p.g.visible = false;
      shards = Array.from({ length: shardMesh.instanceMatrix.count }, () => {
        const n = (Math.random() * 2 - 1) * p.w, y = Math.random() * 11, near = 1 / (1 + Math.hypot(n - (r?.n || 0), y - 3) * 0.25), push = (r?.speed || 60) * (0.35 + Math.random() * 0.75) * near;
        return { x: p.at.x + rx * n, y: p.at.y + y, z: p.at.z + rz * n, vx: fx * push + rx * (n - (r?.n || 0)) * near * 3 + (Math.random() - 0.5) * 6, vy: Math.random() * 9 * near + 1, vz: fz * push + rz * (n - (r?.n || 0)) * near * 3 + (Math.random() - 0.5) * 6, a: Math.random() * 6, b: Math.random() * 6, w: (Math.random() - 0.5) * 16, size: 0.35 + Math.random() ** 2 * 1.5, life: 2.6 };
      });
    },
    follow(focus, s, time, route = 0, eye = focus) {
      const dt = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      sun.position.copy(focus).addScaledVector(sky.direction, 130);
      sun.target.position.copy(focus);
      const inside = cover(s, route), deep = eye.y < -3.45 && !!look.dive;
      sun.intensity = sky.power * (1 - inside) * (deep ? 0.35 : 1);
      scene.environmentIntensity = sky.light * (1 - inside * 0.45);
      if (deep !== wasUnder) {
        wasUnder = under.visible = deep;
        scene.background = deep ? mapDeep : sky.texture;
        scene.fog.color.set(deep ? mapDeep : sky.fog);
        scene.fog.near = deep ? 14 : sky.near;
        scene.fog.far = deep ? 210 : sky.far;
        for (const { mesh } of mountains) mesh.visible = !deep;
      }
      if (deep) { under.position.x = focus.x; under.position.z = focus.z; roofLight.offset.set(focus.x / 12 + time * 0.02, focus.z / 12 + time * 0.03); }
      caustics.offset.set(time * 0.03, time * 0.022);
      for (const g of groves) { const gap = g.at.center.distanceTo(focus) - g.at.radius; g.near.visible = g.far.visible = gap < 900; /* cull() picks near or far for each tree */ }
      you.s = s;
      you.route = route;
      for (const move of movers) move(time, you);
      const flash = weather.update(time, dt, eye, deep ? 1 : inside, gentle, thunder);
      scene.backgroundIntensity = sky.sky * (1 + flash * 3.5);
      if (flash) { sun.intensity += flash * 5 * (1 - inside); scene.environmentIntensity *= 1 + flash * 1.6; }
      for (const t of crusts) t.offset.set(time * 0.004, time * 0.006);
      crusts[2].offset.set(time * 0.012, 0);
      panes.forEach((p, i) => { p.g.visible = !track.panes[i].broken; });
      shards = shards.filter((q) => (q.life -= dt) > 0);
      shardMesh.count = shards.length;
      shards.forEach((q, i) => {
        q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 1 - 0.5 * dt; q.vz *= 1 - 0.5 * dt; q.a += q.w * dt; q.b += q.w * 0.7 * dt;
        flake.position.set(q.x, q.y, q.z); flake.rotation.set(q.a, q.b, 0); flake.scale.setScalar(q.size * Math.min(1, q.life * 2)); flake.updateMatrix(); shardMesh.setMatrixAt(i, flake.matrix);
      });
      if (shards.length) shardMesh.instanceMatrix.needsUpdate = true;
      waves.offset.set(time * 0.012, time * 0.008);
      for (const picture of screens) picture.offset.x = time * 0.12;
      beams.forEach((beam, i) => beam.rotation.set(Math.sin(time * 0.21 + i * 2) * 0.5, 0, Math.cos(time * 0.17 + i) * 0.5));
      clock.value = (time * 1.6) % 2;
      if (blinking) blinking.emissiveIntensity = (0.35 + sky.night * 1.6) * (0.55 + 0.45 * Math.sin(time * 9));
      rampGlow.value = sky.night < 1 ? 0.9 : 1.3;
      track.bottles.forEach((b, i) => {
        const mesh = bottleMeshes[i];
        mesh.visible = !b.taken;
        if (b.leap || b.ramp) track.place(b.s, b.n, 0.98 + b.h, mesh.position, b.route);
        mesh.children[0].rotation.y = time * 2.6;
      });
    },
  };
}
