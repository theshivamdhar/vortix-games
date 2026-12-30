// What makes a Formula circuit: grandstands full of people, the pit building, tyre walls, an airship and, at night, fireworks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF } from './track.js';

const SMALL = matchMedia('(pointer: coarse)').matches;
const LONG = 52, ROWS = 12, STEP = 0.85, RISE = 0.46, FIRST = 1.5; // a grandstand, in metres

export function buildFormula(c) {
  const { track, group, M, strip, things, movers, next, night, room, keepClear, picture, std, soft } = c;
  const add = (mesh, shadow) => { mesh.receiveShadow = true; mesh.castShadow = !!shadow; group.add(mesh); return mesh; };
  // x points away from the road, y up, z along it
  const frame = (s, n, y = 0) => {
    const { heading } = track.at(s), side = Math.sign(n), x = new THREE.Vector3(Math.cos(heading) * side, 0, Math.sin(heading) * side), up = new THREE.Vector3(0, 1, 0);
    return new THREE.Matrix4().makeBasis(x, up, x.clone().cross(up)).setPosition(track.place(s, n, y, new THREE.Vector3()));
  };

  // ---------- people ----------
  const clock = { value: 0 }, person = mergeGeometries([new THREE.CylinderGeometry(0.2, 0.15, 0.8, 5, 1, true).translate(0, 0.4, 0), new THREE.OctahedronGeometry(0.14, SMALL ? 0 : 1).translate(0, 0.95, 0)].map((g) => (g.index ? g.toNonIndexed() : g)));
  person.computeVertexNormals();
  const crowd = std({ roughness: 0.95, side: THREE.DoubleSide });
  crowd.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float clock;')
      .replace('#include <color_vertex>', `#include <color_vertex>\nif (position.y > 0.79) vColor.rgb = vec3(${night ? "0.42, 0.25, 0.16" : "0.2, 0.11, 0.07"}) * (0.6 + 0.9 * fract(instanceMatrix[3][0] * 3.7 + instanceMatrix[3][2] * 5.1));`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat one = fract(instanceMatrix[3][0] * 7.13 + instanceMatrix[3][2] * 3.31); transformed.y += max(0.0, sin(clock * (4.0 + one * 3.0) + one * 40.0)) * 0.22 * step(0.45, one);');
  };
  crowd.customProgramCacheKey = () => 'crowd';
  const SHIRTS = [0xb3121a, 0xd9541a, 0x0e5a3c, 0x3a1470, 0xe8e6e0, 0x1c3f8f, 0xd9b21f, 0x26282c, 0x7f8890, 0x5a1a2a].map((h) => new THREE.Color(h).multiplyScalar(night ? 1 : 0.5));

  // ---------- grandstands ----------
  const profile = [[0, -3], [0, FIRST]];
  for (let r = 0; r < ROWS; r++) profile.push([(r + 1) * STEP, FIRST + r * RISE], [(r + 1) * STEP, FIRST + (r + 1) * RISE]);
  const deep = ROWS * STEP, top = FIRST + ROWS * RISE;
  profile.push([deep + 1.4, top], [deep + 1.4, -3]);
  const steps = new THREE.ExtrudeGeometry(new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y))), { depth: LONG, bevelEnabled: false }).translate(0, 0, -LONG / 2);
  { const uv = steps.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4); }
  const bar = (w, h, d, x, y, z, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z);
  const roof = bar(deep + 3.6, 0.22, LONG + 1, deep / 2 - 0.6, top + 4.1, 0, -0.1);
  const posts = mergeGeometries(Array.from({ length: 7 }, (_, i) => { const z = -LONG / 2 + 1 + (i * (LONG - 2)) / 6; return [bar(0.32, 6.4, 0.32, deep + 0.9, top + 0.8, z), bar(deep + 2.4, 0.3, 0.2, deep / 2 - 0.4, top + 3.78, z, -0.1)]; }).flat().concat([bar(0.09, 0.09, LONG, 0.12, FIRST + 0.95, 0)], Array.from({ length: 14 }, (_, i) => bar(0.07, 0.95, 0.07, 0.12, FIRST + 0.48, -LONG / 2 + 0.2 + i * 3.96))));
  const banner = std({ roughness: 0.6, side: THREE.DoubleSide, map: picture(2048, 96, (g, w, h) => {
    const names = [['GOAT TYRES', '#0d4f9c', '#fff'], ['PHONK FM 98.6', '#101216', '#ffcf33'], ['NITROKAI', '#b3131b', '#fff'], ['SAMOSA RACING', '#e4a11b', '#141414']];
    names.forEach(([text, back, ink], i) => { g.fillStyle = back; g.fillRect((i * w) / 4, 0, w / 4, h); g.fillStyle = ink; g.font = 'italic 900 58px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, ((i + 0.5) * w) / 4, h / 2 + 3, w / 4 - 40); });
  }) });
  if (night) { banner.emissive.set(0xffffff); banner.emissiveMap = banner.map; banner.emissiveIntensity = 0.5; }
  const colours = [0x1c3f8f, 0xb3121a, 0x26282c].map((color) => std({ color, roughness: 0.55, metalness: 0.2 }));
  let made = 0;
  const calm = (s, reach, most) => { for (let d = -reach; d <= reach; d += 8) if (Math.abs(track.at(s + d).curve) > most) return false; return true; };
  const used = [];
  const stand = (s, side) => {
    const n = side * (HALF + 7.5), at = frame(s, n), put = (g, m, shadow) => { const mesh = new THREE.Mesh(g, m); mesh.applyMatrix4(at); return add(mesh, shadow); };
    put(steps, M.pillar, true);
    put(roof, colours[made % 3], true);
    put(posts, M.metal);
    const front = put(new THREE.PlaneGeometry(LONG, 1.25), banner);
    front.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2));
    front.position.add(new THREE.Vector3(-0.04, 0.72, 0).applyMatrix4(new THREE.Matrix4().extractRotation(at)));
    if (night) { const light = put(new THREE.BoxGeometry(0.3, 0.06, LONG - 4).translate(1.6, top + 3.6, 0), M.strip); light.castShadow = false; }
    const people = [], m = new THREE.Matrix4(), gap = SMALL ? 1.15 : 0.74;
    for (let r = 0; r < ROWS; r++) for (let z = -LONG / 2 + 0.6; z < LONG / 2 - 0.4; z += gap) if (next() < 0.86 && Math.abs(((z + LONG / 2) % 13) - 6.5) > 0.7) people.push([(r + 0.5) * STEP + (next() - 0.5) * 0.2, FIRST + r * RISE, z + (next() - 0.5) * 0.2]);
    const mesh = new THREE.InstancedMesh(person, crowd, people.length);
    people.forEach((p, i) => { mesh.setMatrixAt(i, m.makeRotationY(next() * 6).setPosition(...p).premultiply(at)); mesh.setColorAt(i, SHIRTS[Math.floor(next() * SHIRTS.length)]); });
    mesh.computeBoundingSphere();
    add(mesh);
    const mid = new THREE.Vector3(deep / 2, 0, 0).applyMatrix4(at);
    for (const z of [-18, 0, 18]) { const p = new THREE.Vector3(deep / 2, 0, z).applyMatrix4(at); keepClear(p.x, p.z, 15); }
    used.push({ s, mid });
    made++;
  };
  // left of the start straight, all along it
  let end = 40;
  while (end < 700 && Math.abs(track.at(end + 30).curve) < 0.002) end += 10;
  for (let s = 34; s + LONG / 2 < end; s += LONG + 6) if (room(s, -1) > 23) stand(s, -1);
  // and where there is something to see
  for (let s = end + 90; s < track.length - 60 && made < (SMALL ? 9 : 14); s += 30) {
    if (used.some((u) => Math.abs(u.s - s) < 210) || track.zone(s) !== 'road' || track.zone(s + 40) !== 'road' || track.zone(s - 40) !== 'road' || !calm(s, 28, 0.0034)) continue;
    const side = next() < 0.5 ? -1 : 1, free = [side, -side].find((w) => room(s, w) > 34 && room(s - 26, w) > 26 && room(s + 26, w) > 26);
    if (free) stand(s, free);
  }

  // ---------- the pits, right of the start straight ----------
  const bays = picture(2048, 512, (g, w, h) => {
    const wide = w / 8, tint = ['#b3121a', '#14224a', '#0e4a3c', '#3a1470', '#d9541a', '#26282c', '#c9a24a', '#1c5d6b'];
    g.fillStyle = '#d8dadd'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const x = i * wide, shine = g.createLinearGradient(0, 270, 0, h);
      g.fillStyle = tint[i]; g.fillRect(x + 4, 226, wide - 8, 40);
      g.fillStyle = '#fff'; g.font = 'italic 900 26px Arial Black, sans-serif'; g.textAlign = 'center'; g.fillText(['CORSA', 'FALCON', 'MONARCH', 'ZENITH', 'NITROKAI', 'GOAT GP', 'SAMOSA', 'AURA GP'][i], x + wide / 2, 256);
      shine.addColorStop(0, '#fdf8ec'); shine.addColorStop(1, '#8b8d90');
      g.fillStyle = shine; g.fillRect(x + 16, 272, wide - 32, h - 272);
      g.fillStyle = tint[i]; g.fillRect(x + 16, 272, wide - 32, 26);
      // shelves, tyres, a car under work and the crew
      g.fillStyle = '#5b6068'; g.fillRect(x + 26, 330, 44, 130); g.fillRect(x + wide - 70, 330, 44, 130);
      g.fillStyle = '#141518'; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + 48, 346 + k * 32, 17, 13, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + wide - 48, 346 + k * 32, 17, 13, 0, 0, 7); g.fill(); }
      // the back wall: tool cabinets and a row of screens
      for (let k = 0; k < 3; k++) { g.fillStyle = '#3c4148'; g.fillRect(x + 82 + k * 33, 420, 30, 50); g.fillStyle = '#22262c'; for (let q = 0; q < 4; q++) g.fillRect(x + 85 + k * 33, 425 + q * 11, 24, 2); g.fillStyle = '#16324a'; g.fillRect(x + 82 + k * 33, 330, 30, 20); g.fillStyle = '#66b7e8'; g.fillRect(x + 85 + k * 33, 342 - k * 3, 22, 2); }
      const deepness = g.createLinearGradient(0, 470, 0, h); deepness.addColorStop(0, '#6d7075'); deepness.addColorStop(1, '#b9bbbd'); g.fillStyle = deepness; g.fillRect(x + 16, 470, wide - 32, h - 470);
    }
    // the lounge above: glass from side to side
    const glass = g.createLinearGradient(0, 40, 0, 210);
    glass.addColorStop(0, '#5d7a92'); glass.addColorStop(1, '#1b2833');
    g.fillStyle = glass; g.fillRect(0, 40, w, 170);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(10,12,16,${0.4 + next() * 0.4})`; const x = next() * w, y = 128 + next() * 16; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillRect(x - 11, y + 8, 22, 74); }
    g.fillStyle = '#eef0f2'; for (let x = 0; x < w; x += 64) g.fillRect(x, 40, 5, 170);
    g.fillRect(0, 120, w, 4);
  });
  bays.wrapS = THREE.RepeatWrapping;
  const pit = Math.min(260, Math.floor((end - 30) / 52) * 52), high = 10.5;
  if (pit >= 52) {
    const face = std({ map: bays, roughness: 0.45, emissive: 0xffffff, emissiveMap: bays, emissiveIntensity: night ? 0.75 : 0.12 }), at = frame(14 + pit / 2, HALF + 11), put = (g, m, shadow) => { const mesh = new THREE.Mesh(g, m); mesh.applyMatrix4(at); return add(mesh, shadow); };
    const g = new THREE.PlaneGeometry(pit, high).rotateY(-Math.PI / 2).translate(0, high / 2, 0), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * pit) / 52);
    put(g, face);
    put(new THREE.BoxGeometry(13, high + 2, pit).translate(6.6, high / 2 - 1, 0), M.pillar, true);
    put(new THREE.BoxGeometry(17, 0.5, pit + 3).translate(5.2, high + 0.3, 0), M.white, true);
    put(new THREE.BoxGeometry(0.08, 0.08, pit).translate(-2.8, high + 1.5, 0), M.steel);
    put(mergeGeometries(Array.from({ length: Math.floor(pit / 4) }, (_, i) => bar(0.07, 1.1, 0.07, -2.8, high + 1, -pit / 2 + 2 + i * 4))), M.metal);
    // race control
    put(new THREE.BoxGeometry(9, 9, 12).translate(6, high + 5, pit / 2 - 10), M.tower0 && night ? M.tower0 : M.pillar, true).geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(72).fill(1), 3));
    put(new THREE.BoxGeometry(11, 0.5, 14).translate(6, high + 9.8, pit / 2 - 10), M.white, true);
    // people on the roof
    const mesh = new THREE.InstancedMesh(person, crowd, SMALL ? 90 : 220), m = new THREE.Matrix4();
    for (let i = 0; i < mesh.count; i++) { mesh.setMatrixAt(i, m.makeRotationY(next() * 6).setPosition(-2.2 + next() ** 2 * 6, high + 0.55, (next() - 0.5) * (pit - 26)).premultiply(at)); mesh.setColorAt(i, SHIRTS[Math.floor(next() * SHIRTS.length)]); }
    mesh.computeBoundingSphere();
    add(mesh);
    for (let z = -pit / 2; z <= pit / 2; z += 14) { const p = new THREE.Vector3(6, 0, z).applyMatrix4(at); keepClear(p.x, p.z, 14); }
  }

  // ---------- starting grid ----------
  for (let g = 0; g < 6; g++) { const s = track.length - 5.2 - Math.floor(g / 2) * 9, n = g % 2 ? 4 : -4; strip('white', s, s + 0.22, () => [[n - 1.4, 0.02], [n + 1.4, 0.02]], 5, 1); for (const w of [-1.4, 1.28]) strip('white', s - 2.2, s, () => [[n + w, 0.02], [n + w + 0.12, 0.02]], 5, 1); }

  // ---------- tyre walls outside the corners ----------
  const tyre = new THREE.CylinderGeometry(0.36, 0.36, 1.12, 9), dark = things(tyre, std({ color: 0x131416, roughness: 0.9 })), red = things(tyre, std({ color: 0xa31a1c, roughness: 0.8 })), white = things(tyre, std({ color: 0xd6d5d0, roughness: 0.8 }));
  for (let s = 0, i = 0; s < track.length; s += 0.78, i++) {
    const bend = track.at(s).curve;
    if (Math.abs(bend) < 0.0085 || track.zone(s) !== 'road' || room(s, -Math.sign(bend)) < 3) continue;
    [dark, red, dark, white][Math.floor(i / 3) % 4].add(s, -Math.sign(bend) * (HALF + 0.98), 0.56);
  }

  // ---------- the airship ----------
  const ship = new THREE.Group(), text = picture(2048, 512, (g, w, h) => {
    g.fillStyle = '#e9e7e0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b3121a'; g.fillRect(0, h * 0.44, w, h * 0.12);
    g.font = 'italic 900 120px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const x of [0.25, 0.75]) { g.fillStyle = '#e9e7e0'; g.fillRect(x * w - 330, h * 0.4, 660, h * 0.2); g.fillStyle = '#15161a'; g.fillText('AURA GP', x * w, h * 0.505); }
  });
  const skin = std({ map: text, roughness: 0.4, metalness: 0.1, emissive: 0xffffff, emissiveMap: text, emissiveIntensity: night ? 0.35 : 0 });
  ship.add(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20).scale(27, 7.6, 7.6), skin), new THREE.Mesh(new THREE.BoxGeometry(8, 2, 2.6).translate(1, -8, 0), M.metal));
  for (let k = 0; k < 4; k++) ship.add(new THREE.Mesh(new THREE.BoxGeometry(8, 7, 0.4).translate(-21, 6.4, 0).rotateX((k * Math.PI) / 2 + Math.PI / 4), colours[1]));
  group.add(ship);
  const home = track.place(track.length * 0.5, 0, 0), start = track.place(60, 0, 0), centre = new THREE.Vector3((home.x + start.x) / 2, 0, (home.z + start.z) / 2);
  movers.push((time) => { clock.value = time % 1000; const a = time * 0.035; ship.position.set(centre.x + Math.cos(a) * 210, 92 + Math.sin(time * 0.3) * 3, centre.z + Math.sin(a) * 210); ship.rotation.set(0, -a - Math.PI / 2, Math.sin(time * 0.4) * 0.03); });

  // ---------- fireworks over the bay ----------
  if (night) for (let k = 0; k < 4; k++) {
    const count = SMALL ? 70 : 150, seeds = new Float32Array(count * 3).map(() => Math.random()), time_ = { value: 0 }, hue = { value: new THREE.Color() }, geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    const burst = new THREE.Points(geometry, new THREE.ShaderMaterial({ uniforms: { t: time_, hue }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'uniform float t; varying float life; void main() { float a = position.x * 6.283, b = acos(2.0 * position.y - 1.0); vec3 d = vec3(sin(b) * cos(a), cos(b), sin(b) * sin(a)); float out_ = (1.0 - exp(-t * 2.2)) * (34.0 + 8.0 * position.z); vec4 v = modelViewMatrix * vec4(d * out_ - vec3(0.0, 5.0 * t * t, 0.0), 1.0); life = clamp(1.0 - t / 2.4, 0.0, 1.0) * (0.6 + 0.4 * sin(t * 30.0 + position.z * 40.0)); gl_Position = projectionMatrix * v; gl_PointSize = 900.0 / -v.z * (0.6 + life); }',
      fragmentShader: 'uniform vec3 hue; varying float life; void main() { float d = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(mix(hue, vec3(1.0), d * 0.4) * d * 3.0, d * life); }' }));
    burst.frustumCulled = false;
    group.add(burst);
    let round = -1;
    movers.push((time) => {
      const t = time + k * 1.3, now = Math.floor(t / 5.2);
      time_.value = t % 5.2;
      burst.visible = time_.value < 2.4;
      if (now === round) return;
      round = now;
      burst.position.set(track.coast - 90 - Math.random() * 160, 80 + Math.random() * 55, -520 + Math.random() * 620);
      hue.value.setHSL([0.12, 0.98, 0.55, 0.78, 0.4][Math.floor(Math.random() * 5)], 1, 0.55);
    });
  }
}
