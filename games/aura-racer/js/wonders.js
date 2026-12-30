// The big surprises of the newer maps: a monster fighting a robot, a dinosaur that races you, a flying saucer, a steam train,
// cable cars, a castle, a volcano and a dragon.
import * as THREE from 'three';
import { HALF, random } from './track.js';

const SEA = -3.4;

export function buildWonders(c) {
  const { track, group, M, stand, mover, movers, things, next, soft, std, keepClear } = c;
  const place = (s, n, y, route = 0) => track.place(s, n, y, new THREE.Vector3(), route);
  const box = new THREE.BoxGeometry(1, 1, 1), pole = new THREE.CylinderGeometry(1, 1, 1, 8), l = track.leaps[0], mid = l ? (l.from + l.to) / 2 : 0, at = track.at(mid);
  const add = (mesh) => { group.add(mesh); return mesh; };
  const glowing = (geometry, color, power, options = {}) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, ...options }));
  const light = (color, size, power = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: new THREE.Color(color).multiplyScalar(power), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); return s; };

  if (track.id === 'monsoon') {
    // they stand on both sides of the leap and fight over your head
    const monster = place(mid + 6, 62, 0), robot = place(mid - 6, -62, 0), way = Math.atan2(robot.x - monster.x, robot.z - monster.z), step = new THREE.Vector3(Math.sin(way), 0, Math.cos(way));
    keepClear(monster.x, monster.z, 46);
    keepClear(robot.x, robot.z, 40);
    const cycle = (time) => (time % 7) / 7, blast = (time) => { const k = cycle(time); return k > 0.55 && k < 0.86 ? Math.min(1, (k - 0.55) * 18, (0.86 - k) * 18) : 0; };
    mover('kaiju', 104, (o, time) => {
      const k = blast(time), stomp = Math.abs(Math.sin(time * 0.9));
      o.position.set(monster.x, -1 + stomp * 1.2, monster.z).addScaledVector(step, Math.sin(time * 0.45) * 5 - k * 3);
      o.rotation.set(-0.02 + k * 0.1 + Math.sin(time * 0.9) * 0.03, way + Math.sin(time * 0.6) * 0.12 * (1 - k), Math.sin(time * 0.9) * 0.05, 'YXZ');
    }, (o) => { o.castShadow = true; o.material = o.material.clone(); o.material.color.setScalar(2.4); });
    mover('robot', 96, (o, time) => {
      const k = blast(time);
      o.position.set(robot.x, -1, robot.z).addScaledVector(step, -Math.sin(time * 0.45) * 5 - k * 5);
      o.rotation.set(-k * 0.09 + Math.sin(time * 1.1) * 0.02, way + Math.PI + Math.sin(time * 0.7 + 1) * 0.16, k * Math.sin(time * 40) * 0.008, 'YXZ');
    }, (o) => { o.castShadow = true; });
    // the breath of the monster
    const ray = add(glowing(new THREE.CylinderGeometry(1, 0.55, 1, 16, 1, true), 0x4aa8ff, 3)), core = add(glowing(new THREE.CylinderGeometry(0.4, 0.3, 1, 12, 1, true), 0xffffff, 5)), hit = add(light(0x7cc4ff, 60, 2)), from = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    movers.push((time) => {
      const k = blast(time);
      ray.visible = core.visible = hit.visible = k > 0.01;
      if (!ray.visible) return;
      from.set(monster.x, 88, monster.z).addScaledVector(step, 16);
      to.set(robot.x, 62 + Math.sin(time * 3) * 5, robot.z).addScaledVector(step, -12);
      d.subVectors(to, from);
      for (const m of [ray, core]) { m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.clone().normalize()); m.scale.set(3.4 * k * (0.85 + Math.random() * 0.3), d.length(), 3.4 * k * (0.85 + Math.random() * 0.3)); }
      hit.position.copy(to);
      hit.scale.setScalar(50 * k * (0.8 + Math.random() * 0.4));
    });
    // rickshaws wait at the roadside
    const spots = [];
    for (const run of c.runs) if (run.kind === 'road') for (let s = run.from + 40; s < run.to - 30; s += (34 + next() * 60) * run.rate) for (const side of [-1, 1]) if (next() < 0.5 && c.room(s, side, run.route) > 7) { const p = place(s, side * (track.half(s, run.route) + 2.6), 0.02, run.route); spots.push([p.x, p.y, p.z, 1.9, -track.at(s, run.route).heading + (side > 0 ? Math.PI : 0) + (next() - 0.5) * 0.3]); }
    stand('rickshaw', spots, group, false);
  }

  if (track.id === 'canyon') {
    // the steam train crosses the canyon below the jump
    const rails = things(box, M.steel), wood = things(box, M.bark), low = -0.7 - at.y;
    for (const n of [-0.9, 0.9]) rails.add(mid + n, 0, low + 0.25, 900, 0.16, 0.14);
    for (let n = -400; n < 400; n += 2.4) wood.add(mid, n, low + 0.1, 0.5, 0.16, 3.2);
    const ride = (o, time, back) => { const n = 420 - ((time * 26) % 980) + back; track.place(mid, n, low + 0.3, o.position); o.visible = Math.abs(n) < 430; };
    mover('loco', 7.4, (o, time) => { ride(o, time, 0); o.rotation.y = -at.heading - Math.PI / 2; o.position.y += Math.abs(Math.sin(time * 13)) * 0.05; });
    for (let k = 0; k < 6; k++) mover('container', 3.6, (o, time) => { ride(o, time, 17 + k * 9.4); o.position.y += 0.9; o.rotation.y = -at.heading + Math.PI / 2; });
    const smoke = Array.from({ length: 9 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.puff, color: 0xd8cfc4, transparent: true, depthWrite: false })); add(s); return s; });
    movers.push((time) => smoke.forEach((s, i) => { const k = ((time * 0.55 + i / 9) % 1), n = 420 - ((time * 26) % 980) - 4 + k * 40; track.place(mid, n, low + 8 + k * 11, s.position); s.scale.setScalar(3 + k * 13); s.material.opacity = 0.5 * (1 - k) * (Math.abs(n) < 430 ? 1 : 0); }));

    // table mountains, some of them right beside the railway
    const p = [], uv = [], index = [], mesa = (x, z, r, high) => {
      const start = p.length / 3, around = 56, turn = next() * 7, line = [[1.75, 0], [1.4, 0.14], [1.12, 0.33], [1, 0.36], [0.97, 0.62], [1.02, 0.65], [0.95, 0.95], [0.86, 1], [0, 1.01]];
      line.forEach(([w, h]) => { for (let i = 0; i <= around; i++) { const ang = ((i % around) / around) * Math.PI * 2, k = 1 + 0.16 * Math.sin(ang * 2 + turn) + 0.09 * Math.sin(ang * 5 + turn * 3) + 0.045 * Math.sin(ang * 13 + turn) + (h > 0.3 ? 0.03 * Math.sin(ang * 29) : 0); p.push(x + Math.cos(ang) * r * w * k, h * high * (1 + 0.05 * Math.sin(ang * 3 + turn)) - 1.5, z + Math.sin(ang) * r * w * k); uv.push((i / around) * Math.round(r / 2), (h * high) / 12 + (1 - w) * r / 12); } });
      for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < around; i++) { const a = start + j * (around + 1) + i, b = a + around + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
      keepClear(x, z, r * 1.8);
    };
    let count = 0;
    for (const n of [-330, -235, -150, 150, 235, 330]) for (const w of [-1, 1]) { const r = 20 + next() * 14, q = track.place(mid + w * (r * 1.9 + 14), n + next() * 40, 0, {}); if (c.free(q.x, q.z, r * 1.9)) mesa(q.x, q.z, r, 34 + next() * 40); }
    for (let k = 0; k < 400 && count < 20; k++) { const r = 24 + next() * 34, x = track.coast + 90 + next() * 1250, z = -1250 + next() * 1650, off = (x - at.x) * Math.sin(at.heading) - (z - at.z) * Math.cos(at.heading); if (Math.abs(off) < r * 2 + 12 || !c.free(x, z, r * 1.9)) continue; mesa(x, z, r, 40 + next() * 70); count++; }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    mg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    mg.setIndex(index);
    mg.computeVertexNormals();
    add(new THREE.Mesh(mg, M.redrock)).receiveShadow = true;

    // a dinosaur runs beside you for a while
    const [a, b, side] = c.calm;
    mover('trex', 15, (o, time, you) => {
      const lap = track.lap(you.s), on = lap > a && lap < b, k = on ? Math.min(1, (lap - a) / 130, (b - lap) / 130) : 0;
      o.visible = k > 0;
      if (!on) return;
      const s = you.s + 19 + Math.sin(time * 0.8) * 9, run = time * 9.5;
      track.place(s, side * (74 - 50 * k * k * (3 - 2 * k)), Math.abs(Math.sin(run)) * 0.9 - 0.4, o.position);
      o.rotation.set(0.12 + Math.sin(run * 2) * 0.05, -track.at(s).heading + Math.PI + side * (k < 1 ? 0.35 : 0.06) * (lap - a < 130 ? 1 : -1), Math.sin(run) * 0.09, 'YXZ');
    }, (o) => { o.castShadow = true; });

    // a flying saucer steals a cactus
    const road = track.roads[2], spot = road.fork.from + road.span * 0.36, home = place(spot, 44, 0, 2);
    mover('ufo', 8, (o, time) => { o.position.set(home.x + Math.sin(time * 0.5) * 3, home.y + 25 + Math.sin(time * 0.9) * 1.6, home.z + Math.cos(time * 0.4) * 3); o.rotation.set(Math.sin(time * 0.7) * 0.07, time * 0.8, Math.cos(time * 0.6) * 0.07); }, (o) => {
      const beam = glowing(new THREE.CylinderGeometry(0.45, 1.35, 3.2, 28, 1, true).translate(0, -1.4, 0), 0x74ffc0, 0.13);
      o.add(beam);
      const s = light(0x9affd8, 1.6, 1.6);
      s.position.y = 0.2;
      o.add(s);
    });
    mover('cactus', 5, (o, time) => { const k = (time * 0.14) % 1; o.position.set(home.x + Math.sin(time * 0.5) * 3 * k, home.y - 1 + k * 21, home.z + Math.cos(time * 0.4) * 3 * k); o.rotation.set(k * 2.2, time * 1.4, k * 1.3); o.scale.setScalar(5 * (1 - Math.max(0, k - 0.85) * 6)); });
    keepClear(home.x, home.z, 16);
    let u = 0.3;
    while (u < 0.8 && (c.cliffy(road.fork.from + road.span * u, 1, 2) > 0 || c.room(road.fork.from + road.span * u, 1, 2) < 60)) u += 0.02;
    const bones = place(road.fork.from + road.span * u, 34, -1.4, 2);
    keepClear(bones.x, bones.z, 24);
    stand('fossil', [[bones.x, bones.y, bones.z, 27, -track.at(road.fork.from + road.span * u, 2).heading + 2.2]], group, true);

    // the ghost town
    const town = track.roads[1], houses = [], tanks = [];
    for (let u = 0.2; u < 0.82; u += 0.055) for (const w of [-1, 1]) {
      const s = town.fork.from + town.span * u, n = w * (track.half(s, 1) + 11 + next() * 3), p = place(s, n, -0.3, 1);
      if (c.room(s, w, 1) < 21) continue;
      keepClear(p.x, p.z, 9);
      (next() < 0.22 ? tanks : houses).push([p.x, p.y, p.z, 9 + next() * 4, -track.at(s, 1).heading + (w > 0 ? -Math.PI / 2 : Math.PI / 2) + c.turn.saloon]);
    }
    stand('saloon', houses, group, false);
    stand('watertower', tanks, group, false);
  }

  if (track.id === 'farm') {
    // wheat as far as you can see: thousands of stalks that sway
    const blade = new THREE.PlaneGeometry(2.6, 1.25, 1, 2).translate(0, 0.58, 0), sway = { value: 0 }, ears = document.createElement('canvas');
    ears.width = 256; ears.height = 128;
    const x = ears.getContext('2d');
    for (let i = 0; i < 130; i++) { const px = 4 + next() * 248, top = 4 + next() * 44, light = 30 + (1 - top / 48) * 8 + next() * 22; x.strokeStyle = `hsl(${39 + next() * 7} 46% ${light}%)`; x.lineWidth = 2; x.beginPath(); x.moveTo(px, 128); x.lineTo(px + (next() - 0.5) * 5, top + 14); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(px + (next() - 0.5) * 3, top + 26); x.lineTo(px + (next() - 0.5) * 7, top); x.stroke(); }
    const straw = new THREE.CanvasTexture(ears);
    straw.colorSpace = THREE.SRGBColorSpace;
    const wheat = new THREE.MeshStandardMaterial({ map: straw, color: 0xc4beb0, alphaTest: 0.18, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x4a3a1c, emissiveIntensity: 0.15, emissiveMap: straw });
    wheat.onBeforeCompile = (shader) => { shader.uniforms.sway = sway; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float sway;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 o = instanceMatrix[3].xyz; float k = position.y * position.y * 0.16; transformed.x += k * sin(sway * 1.7 + o.x * 0.11 + o.z * 0.07); transformed.z += k * 0.6 * sin(sway * 1.3 + o.z * 0.13); }`); };
    const spots = [];
    for (const run of c.runs) if (run.kind === 'road') for (let s = run.from; s < run.to; s += 1.5) for (const side of [-1, 1]) {
      const field = Math.sin(s / 170 + side) > -0.55, wide = Math.min(26, c.room(s, side, run.route) - 3);
      if (field && wide > 6) for (let k = 0; k < 2; k++) spots.push([s + next() * 1.5, side * (track.half(s) + 3.2 + next() ** 1.4 * (wide - 4))]);
    }
    const parts = 14; // cut into pieces, so that only the fields in the picture are drawn
    for (let i = 0; i < parts; i++) {
      const list = spots.slice(Math.floor((i / parts) * spots.length), Math.floor(((i + 1) / parts) * spots.length)), mesh = new THREE.InstancedMesh(blade, wheat, list.length), d = new THREE.Object3D();
      list.forEach(([s, n], j) => { track.place(s, n, -0.25, d.position); d.rotation.y = -track.at(s).heading + (next() - 0.5) * 1.1 + (j % 3 ? 0 : 1.57); d.scale.set(1, 0.85 + next() * 0.35, 1); d.updateMatrix(); mesh.setMatrixAt(j, d.matrix); });
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      add(mesh);
    }
    movers.push((time) => { sway.value = time; });
    // the barn under the first leap, windmills behind it
    const barn = place(mid, 0, 0), yaw = -at.heading;
    const board = document.createElement('canvas'), b = board.getContext('2d');
    board.width = board.height = 256;
    for (let i = 0; i < 16; i++) { b.fillStyle = `hsl(${6 + next() * 6} ${48 + next() * 12}% ${22 + next() * 9}%)`; b.fillRect(i * 16, 0, 16, 256); b.fillStyle = '#1a0806'; b.fillRect(i * 16, 0, 1.5, 256); }
    const planks = new THREE.CanvasTexture(board);
    planks.colorSpace = THREE.SRGBColorSpace;
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping;
    planks.repeat.set(0.16, 0.16);
    const hall = new THREE.Group(), red = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.9 }), tin = new THREE.MeshStandardMaterial({ color: 0x4d5156, roughness: 0.55, metalness: 0.5 }), white = new THREE.MeshStandardMaterial({ color: 0xe9e3d5, roughness: 0.9 });
    const side = new THREE.Shape([[-8, 0], [-8, 6], [-6, 9.4], [0, 12], [6, 9.4], [8, 6], [8, 0]].map(([u, v]) => new THREE.Vector2(u, v)));
    hall.add(new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: 26, bevelEnabled: false }).translate(0, 0, -13), red));
    for (const s of [-1, 1]) for (const [x0, y0, x1, y1] of [[8.7, 5.6, 6, 9.7], [6.1, 9.6, 0, 12.3]]) { const long = Math.hypot(x1 - x0, y1 - y0), m = new THREE.Mesh(new THREE.BoxGeometry(long, 0.3, 27.6), tin); m.position.set(s * (x0 + x1) / 2, (y0 + y1) / 2, 0); m.rotation.z = s * Math.atan2(y1 - y0, x1 - x0); hall.add(m); }
    for (const z of [-13.1, 13.1]) for (const [w, h, px, py, turn] of [[0.35, 5.4, -2.7, 2.7, 0], [0.35, 5.4, 2.7, 2.7, 0], [5.7, 0.35, 0, 5.4, 0], [0.3, 7.4, 0, 2.7, 0.79], [0.3, 7.4, 0, 2.7, -0.79], [2.4, 0.25, 0, 7.4, 0], [2.4, 0.25, 0, 9.4, 0], [0.25, 2, -1.1, 8.4, 0], [0.25, 2, 1.1, 8.4, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), white); m.position.set(px, py, z); m.rotation.z = turn; hall.add(m); }
    hall.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    hall.position.set(barn.x, -1, barn.z);
    hall.rotation.y = yaw + 0.5;
    hall.scale.setScalar(Math.max(0.7, Math.min(1.15, (at.y - 5) / 12.5)));
    group.add(hall);
    const mills = [];
    for (let k = 0, tries = 0; k < 9 && tries < 200; tries++) { const px = -350 + next() * 1600, pz = -950 + next() * 1500; if (c.free(px, pz, 40)) { mills.push([px, -1, pz, 78 + next() * 24, 1.2]); keepClear(px, pz, 14); k++; } }
    stand('turbine', mills, group, false);
    // the saucer hangs over the second leap and lifts whatever the farm has to give
    const l2 = track.leaps[1], over = (l2.from + l2.to) / 2, home = place(over, 0, 0), beamHigh = 34;
    mover('ufo', 11, (o, time) => { o.position.set(home.x + Math.sin(time * 0.5) * 3, home.y + beamHigh + Math.sin(time * 0.9) * 1.6, home.z + Math.cos(time * 0.4) * 3); o.rotation.set(Math.sin(time * 0.7) * 0.07, time * 0.8, Math.cos(time * 0.6) * 0.07); }, (o) => {
      o.add(glowing(new THREE.CylinderGeometry(0.4, 1.5, 3.6, 28, 1, true).translate(0, -1.7, 0), 0xffd36a, 0.1));
      const s = light(0xffe29a, 1.7, 1.5);
      s.position.y = 0.2;
      o.add(s);
    });
    for (const [name, high, turn, start] of [['bear', 3, 1.4, 0], ['cactus', 4, -1.1, 0.33], ['rickshaw', 2.6, 0.9, 0.66]]) mover(name, high, (o, time) => { const k = (time * 0.09 + start) % 1, a = time * 0.7 + start * 6; o.position.set(home.x + Math.cos(a) * 7 * (1 - k), home.y - 6 + k * (beamHigh + 4), home.z + Math.sin(a) * 7 * (1 - k)); o.rotation.set(k * 3, time * turn, k * 2); o.scale.setScalar(high * (1 - Math.max(0, k - 0.88) * 8)); });
    // a crown pressed into the field, seen from the leap
    const crown = add(glowing(new THREE.RingGeometry(20, 21.4, 60).rotateX(-Math.PI / 2), 0xffc24a, 0.6)), inner = add(glowing(new THREE.RingGeometry(9, 10, 5).rotateX(-Math.PI / 2), 0xffc24a, 0.6));
    for (const m of [crown, inner]) { track.place(over, 48, 0, m.position); m.position.y = 0.4; }
  }

  if (track.id === 'cloud') {
    // the floor of clouds, and heaps of them drifting past the road
    const free = (x, z, r) => c.free(x, z, r), puffs = [];
    for (let k = 0, tries = 0; k < 64 && tries < 600; tries++) {
      const x = -650 + next() * 2200, z = -1250 + next() * 2050, size = 110 + next() * 190;
      if (!free(x, z, size * 0.32)) continue;
      const s = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: c.puff, color: new THREE.Color(0xffffff).lerp(new THREE.Color(0xc9d8f2), next() * 0.7), transparent: true, opacity: 0.85, depthWrite: false })));
      s.position.set(x, 2 + next() * 26, z);
      s.scale.set(size * 1.5, size * 0.8, 1);
      puffs.push([s, x, 4 + next() * 5]);
      k++;
    }
    movers.push((time) => { for (const [s, x, speed] of puffs) s.position.x = x + Math.sin(time * 0.02 * speed) * 26; });
    // whales swim through the sky, a big one right over the first leap
    for (let k = 0; k < 6; k++) mover('whale', k ? 11 + (k % 3) * 5 : 21, (o, time) => {
      const big = !k, a = time * (big ? 0.07 : 0.05 + k * 0.008) + k * 1.7, r = big ? 62 : 130 + k * 34, x = big ? at.x : 420 + Math.cos(k * 2.4) * 420, z = big ? at.z : -180 + Math.sin(k * 2.4) * 420;
      o.position.set(x + Math.cos(a) * r, (big ? at.y + 30 : 84 + k * 9) + Math.sin(time * 0.4 + k) * 7, z + Math.sin(a) * r);
      o.rotation.set(Math.cos(time * 0.4 + k) * 0.1, -a + c.turn.whale, Math.sin(time * 0.5 + k) * 0.1, 'YXZ');
    }, (o) => { o.material = o.material.clone(); o.material.fog = false; });
    // an airliner overtakes you, again and again
    mover('airliner', 13, (o, time, you) => {
      const k = (time * 0.045) % 1, s = you.s - 260 + k * 760, w = 58 + Math.sin(k * 3.1) * 8, q = track.at(s);
      track.place(s, w, 9 + k * 34, o.position);
      o.rotation.set(0.05, -q.heading + c.turn.airliner, -0.12, 'YXZ');
    });
    const colours = [['balloon1', 15], ['balloon2', 17]];
    colours.forEach(([name, high], i) => stand(name, Array.from({ length: 6 }, (_, k) => { const s = ((k * 2 + i) / 12) * track.length, p = place(s, (k % 2 ? 1 : -1) * (34 + next() * 40), -8 + next() * 30); return [p.x, p.y, p.z, high + next() * 5, next() * 6]; }), group, false));
    // a rainbow you drive towards
    const bow = document.createElement('canvas'), y = bow.getContext('2d');
    bow.width = 512; bow.height = 256;
    ['#ff5a5a', '#ffa64a', '#ffe25a', '#5ad27a', '#4aa8ff', '#7a6aff', '#c46aff'].forEach((color, i) => { y.strokeStyle = color; y.globalAlpha = 0.55; y.lineWidth = 7; y.beginPath(); y.arc(256, 262, 236 - i * 6, Math.PI, 0); y.stroke(); });
    const rainbow = add(new THREE.Mesh(new THREE.PlaneGeometry(1500, 750), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bow), transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide })));
    rainbow.position.set(300, 340, -1500);
  }

  if (track.id === 'dock') {
    // walls of containers along the road, higher and higher, and cranes that reach over it
    const boxes = [];
    for (const run of c.runs) if (run.kind === 'road') for (let s = run.from + 8; s < run.to - 8; s += 13.6) for (const side of [-1, 1]) {
      const room = c.room(s, side, run.route);
      if (Math.sin(s / 95 + side * 2) < -0.25 || room < 15) continue;
      for (const n of room > 26 ? [5.6, 9.2] : [5.6]) for (let k = 0, high = 1 + Math.floor(next() * 4); k < high; k++) { const p = place(s, side * (track.half(s) + n), k * 2.62 - 0.1); boxes.push([p.x, p.y, p.z, 2.6, -track.at(s).heading + (next() < 0.5 ? Math.PI : 0)]); }
      const p = place(s, side * (track.half(s) + 8), 0);
      keepClear(p.x, p.z, 9);
    }
    // in short groups, so only the ones in view are drawn, and in full detail only when near
    const piles = new Map();
    for (const b of boxes) { const k = `${Math.floor(b[0] / 45)},${Math.floor(b[2] / 45)}`; piles.set(k, [...(piles.get(k) || []), b]); }
    for (const pile of piles.values()) c.grove('container', pile, group, c.PAINTS);
    const steel = things(box, M.red || M.metal, true), lamps = things(box, M.lamp);
    for (const u of [0.13, 0.31, 0.47, 0.64, 0.83]) {
      const s = u * track.length;
      for (const side of [-1, 1]) for (const d of [-6, 6]) steel.add(s + d, side * (HALF + 3), 11, 1.1, 24, 1.1);
      for (const d of [-6, 6]) steel.add(s + d, 0, 22.5, HALF * 2 + 26, 1.6, 1.3);
      for (const n of [-12, 0, 12]) { steel.add(s, n, 23.4, 0.9, 0.9, 13); lamps.add(s, n, 21.5, 0.7, 0.2, 7); }
      const hook = place(s, 0, 0), swing = u * 40;
      mover('container', 2.8, (o, time) => { track.place(s, Math.sin(time * 0.45 + swing) * 7.5, 14.5 + Math.sin(time * 0.3 + swing) * 1.4, o.position); o.rotation.y = -track.at(s).heading + Math.PI / 2 + Math.sin(time * 0.6 + swing) * 0.08; });
    }
    const W = track.coast;
    stand('ship', [[W - 120, -9, -150, 62, 1.6], [W - 480, -9, 200, 70, 2.6]], group, false);
    stand('crane', [-330, -250, -170, -60, 40].map((z) => [W - 30, -3, z, 58, -Math.PI / 2]), group, false);
    stand('ferris', [[W - 300, -3.2, 420, 60, 0.7]], group, false);
  }

  if (track.id === 'frost') {
    // cable cars cross the gap
    const a = place(track.lap(l.from - 170), -30, 34), b = place(l.to + 190, 36, 36), line = b.clone().sub(a), cables = things(pole, M.steel), mast = things(box, M.metal, true);
    for (const w of [-2.2, 2.2]) { const o = new THREE.Vector3(-line.z, 0, line.x).normalize().multiplyScalar(w); cables.span(a.clone().add(o), b.clone().add(o), 0.07); }
    for (const [p, s, n] of [[a, track.lap(l.from - 170), -30], [b, l.to + 190, 36]]) { mast.add(s, n, (p.y - track.at(s).y) / 2 - 14, 2, p.y - track.at(s).y + 28, 2); mast.add(s, n, p.y - track.at(s).y, 8, 1, 2); }
    const yaw = Math.atan2(line.x, line.z);
    for (let k = 0; k < 8; k++) mover('gondola', 6.4, (o, time) => {
      const w = k % 2 ? 1 : -1, t = (((w * time * 0.017 + k / 8) % 1) + 1) % 1;
      o.position.copy(a).addScaledVector(line, t);
      o.position.x += (-line.z / line.length()) * 2.2 * w;
      o.position.z += (line.x / line.length()) * 2.2 * w;
      o.position.y -= 6.2;
      o.rotation.set(0, yaw, Math.sin(time * 1.3 + k) * 0.06);
    });
    // the castle on its hill
    const p = [], uv = [], index = [], around = 90, steps = [[1, 0], [0.86, 0.13], [0.74, 0.34], [0.6, 0.55], [0.5, 0.8], [0.41, 0.95], [0.36, 1], [0, 1]], high = 74;
    steps.forEach(([r, h]) => { for (let i = 0; i <= around; i++) { const ang = ((i % around) / around) * Math.PI * 2, k = 1 + (0.14 * Math.sin(ang * 3 + 1) + 0.08 * Math.sin(ang * 8 + h * 5) + 0.05 * Math.sin(ang * 19 - h * 7)) * (1 - h * 0.75); p.push(Math.cos(ang) * 185 * r * k, h * high - 2, Math.sin(ang) * 185 * r * k); uv.push((i / around) * 60, r * 14); } });
    for (let j = 0; j < steps.length - 1; j++) for (let i = 0; i < around; i++) { const q = j * (around + 1) + i, o = q + around + 1; index.push(q, o, q + 1, q + 1, o, o + 1); }
    const hill = new THREE.BufferGeometry();
    hill.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    hill.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    hill.setIndex(index);
    hill.computeVertexNormals();
    add(new THREE.Mesh(hill, M.snowrock)).position.set(790, 0, -60);
    keepClear(790, -60, 185);
    stand('castle', [[790, high - 21, -60, 82, 0.8]], group, false);
    const windows = add(light(0xffb35a, 90, 0.5));
    windows.position.set(790, 105, -60);
    // icicles in the cave
    const ice = things(new THREE.ConeGeometry(0.5, 1, 7).rotateX(Math.PI), M.ice);
    for (const z of track.zones) if (z.kind === 'tunnel') for (let s = z.from + 6; s < z.to - 6; s += 2.2 + next() * 3) { const high = 1 + next() ** 2 * 3.4, w = track.half(s, z.route) * (next() * 2 - 1) * 0.75; ice.add(s, w, 7.5 - high / 2, 0.6 + next() * 0.7, high, 0.6 + next() * 0.7, 0, z.route); }
    const bears = [];
    for (let k = 0; k < 60 && bears.length < 7; k++) { const run = c.runs[Math.floor(next() * c.runs.length)], s = run.from + next() * (run.to - run.from), side = next() < 0.5 ? -1 : 1; if (run.kind === 'road' && c.room(s, side, run.route) > 24) { const p = place(s, side * (track.half(s, run.route) + 7 + next() * 5), -0.2, run.route); bears.push([p.x, p.y, p.z, 2.6, next() * 6]); } }
    stand('bear', bears, group, true);
  }

  if (track.id === 'inferno') {
    // the volcano in the middle of the island
    const X = 400, Z = -290, R = 330, H = 300;
    keepClear(X, Z, R * 0.95);
    const wobble = (ang, t) => 1 + (0.09 * Math.sin(ang * 5 + 1) + 0.06 * Math.sin(ang * 11 + t * 4) + 0.03 * Math.sin(ang * 23)) * Math.min(1, t * 3), shape = (t) => 44 + (R - 44) * t ** 1.9, rows = 26, around = 120, p = [], uv = [], index = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= around; i++) { const t = j / rows, ang = ((i % around) / around) * Math.PI * 2, r = shape(t) * wobble(ang, t); p.push(Math.cos(ang) * r, H * (1 - t) - 4 - (j ? 0 : 5 + 4 * Math.sin(ang * 7)), Math.sin(ang) * r); uv.push((i / around) * 40, t * 14); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + around + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    add(new THREE.Mesh(g, M.basaltrock)).position.set(X, 0, Z);
    // lava runs down its sides
    const streams = [], flow = [];
    for (let k = 0; k < 9; k++) {
      const start = streams.length / 3, long = 0.55 + next() * 0.45, base = (k / 9) * Math.PI * 2 + next() * 0.4;
      for (let j = 0; j <= 40; j++) { const t = (j / 40) * long, ang = base + Math.sin(t * 9 + k) * 0.09 * (0.3 + t), wide = (5 + 11 * t * (1 + 0.4 * Math.sin(j * 1.3 + k))) * (j === 40 ? 0.1 : 1), r = shape(t) * wobble(ang, t) + 1.6; for (const w of [-wide / 2, wide / 2]) { const an = ang + w / r; streams.push(Math.cos(an) * r, H * (1 - t) - 2.4 - (j ? 0 : 5), Math.sin(an) * r); } if (j) { const q = start + j * 2; flow.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(streams, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: (streams.length / 3) * 2 }, (_, i) => (i % 2 ? Math.floor(Math.floor(i / 2) / 2) * 0.35 : Math.floor(i / 2) % 2)), 2));
    sg.setIndex(flow);
    sg.computeVertexNormals();
    add(new THREE.Mesh(sg, M.lavaflow)).position.set(X, 0, Z);
    const pool = add(new THREE.Mesh(new THREE.CircleGeometry(48, 40).rotateX(-Math.PI / 2), M.lavaflow));
    pool.position.set(X, H - 14, Z);
    for (const [size, y, power] of [[260, 10, 0.9], [120, 4, 1.8]]) { const s = add(light(0xff5a1c, size, power)); s.position.set(X, H + y, Z); movers.push((time) => { s.material.opacity = 0.75 + 0.25 * Math.sin(time * 2.3 + size); }); }
    // the fountain and the smoke above it
    const n = 420, seeds = new Float32Array(n * 3).map(() => next()), fg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seeds, 3)), clock = { value: 0 }, high = { value: 500 };
    const fountain = add(new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: { time: clock, high }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'uniform float time, high; varying float heat; void main() { float t = fract(time * 0.19 + position.x) * 5.4; float a = position.y * 6.283, out_ = 4.0 + position.z * 17.0; vec3 p = vec3(cos(a) * out_ * t, (38.0 + position.z * 22.0) * t - 9.8 * t * t, sin(a) * out_ * t); heat = 1.0 - t / 5.4; vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = (3.0 + 4.0 * position.x) * projectionMatrix[1][1] * high / -v.z; }',
      fragmentShader: 'varying float heat; void main() { float d = smoothstep(1.0, 0.2, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(mix(vec3(1.0, 0.12, 0.02), vec3(4.0, 1.7, 0.5), heat) * d, d * heat); }' })));
    fountain.position.set(X, H - 6, Z);
    fountain.frustumCulled = false;
    movers.push((time) => { clock.value = time % 1000; });
    const smoke = Array.from({ length: 11 }, () => add(new THREE.Sprite(new THREE.SpriteMaterial({ map: c.puff, transparent: true, depthWrite: false, fog: false }))));
    const warm = new THREE.Color(0x7a2a12), cold = new THREE.Color(0x15100f);
    movers.push((time) => smoke.forEach((s, i) => { const k = (time * 0.028 + i / 11) % 1; s.position.set(X + k * 260 + Math.sin(i * 9) * 30, H + 20 + k * 330, Z - k * 120 + Math.cos(i * 7) * 30); s.scale.setScalar(110 + k * 330); s.material.rotation = i + time * 0.02; s.material.opacity = Math.min(1, k * 8) * (1 - k) * 0.85; s.material.color.copy(warm).lerp(cold, Math.min(1, k * 2.4)); }));
    // the river of lava under the leap
    const river = add(new THREE.Mesh(new THREE.PlaneGeometry(620, 84, 1, 1).rotateX(-Math.PI / 2), M.lavaflat));
    river.position.set(at.x, -0.5, at.z);
    river.rotation.y = -at.heading;
    const heat = add(light(0xff4a10, 190, 0.35));
    heat.position.set(at.x, 6, at.z);
    // the dragon circles over it and breathes fire
    mover('dragon', 24, (o, time) => {
      const a = time * 0.42, q = track.place(mid, Math.cos(a) * 46, 0, {}), ahead = Math.sin(a) * 74;
      o.position.set(q.x + Math.sin(at.heading) * ahead, at.y + 13 + Math.sin(time * 0.9) * 5, q.z - Math.cos(at.heading) * ahead);
      o.rotation.set(0.16 + Math.sin(time * 1.8) * 0.06, -at.heading - a + c.turn.dragon, 0.32 + Math.sin(time * 1.8) * 0.05, 'YXZ');
      const k = Math.max(0, Math.sin(time * 1.1)) ** 0.5;
      o.userData.fire.visible = k > 0.05;
      o.userData.fire.scale.set(0.8 + Math.random() * 0.35, 0.8 + Math.random() * 0.35, k * (0.85 + Math.random() * 0.3));
    }, (o) => {
      const g = new THREE.ConeGeometry(0.17, 1.25, 18, 6, true).rotateX(-Math.PI / 2).translate(0, 0, 0.62), tone = [], z = g.attributes.position;
      for (let i = 0; i < z.count; i++) { const t = 1 - z.getZ(i) / 1.25; const q = t ** 1.6 * Math.min(1, z.getZ(i) * 9 + 0.3); tone.push(1.3 * q, 0.55 * q * t, 0.14 * q * t ** 3); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
      const fire = glowing(g, 0xffffff, 1.5, { vertexColors: true });
      fire.position.set(0, 0.86, 0.42);
      fire.rotation.x = 0.35;
      o.add(fire);
      const s = light(0xff7a2a, 0.9, 1.6);
      s.position.z = 0.3;
      fire.add(s);
      o.userData.fire = fire;
    });
    for (let k = 0; k < 6; k++) mover('ptera', 7, (o, time) => {
      const a = time * (0.16 + k * 0.012) + k * 1.1, r = 90 + k * 26, x = k % 2 ? X + 330 : track.coast - 20, z = k % 2 ? 40 : -430;
      o.position.set(x + Math.cos(a) * r, 52 + k * 9 + Math.sin(time * 0.6 + k) * 6, z + Math.sin(a) * r);
      o.rotation.set(0.1, -a + c.turn.ptera, 0.25 + Math.sin(time * 3 + k) * 0.18, 'YXZ');
    });
    stand('darkcastle', [[track.coast - 250, SEA - 6, -250, 150, 1.2]], group, false);
    const doom = add(light(0xff3a10, 200, 0.4));
    doom.position.set(track.coast - 250, 30, -250);
    const statues = [], beach = track.roads[2];
    for (let u = 0.16; u < 0.86; u += 0.07) { const s = beach.fork.from + beach.span * u, n = track.half(s, 2) + 7; if (c.room(s, 1, 2) > 16) { const p = place(s, n, -0.6, 2); keepClear(p.x, p.z, 6); statues.push([p.x, p.y, p.z, 9 + next() * 4, -track.at(s, 2).heading - Math.PI / 2 + c.turn.moai]); } }
    stand('moai', statues, group, true);
  }
}
