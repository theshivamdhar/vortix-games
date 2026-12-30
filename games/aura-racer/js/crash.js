// Real rigid-body crashes (Rapier physics). The road is treated as straight: x = metres right of centre, y = up,
// -z = forward from the place of the crash. main.js bends the result back onto the real road.
import * as THREE from 'three';

let R = null;
// big file, so it is fetched after the menu is up; a crash before that uses the simple tumble
export const loadCrash = () => import('../vendor/rapier.js').then(async ({ default: lib }) => { await lib.init(); R = lib; }).catch((e) => console.warn('Crash physics unavailable, using the simple tumble.', e));

const PIECES = 14;
const shapes = [[0.26, 0.015, 0.17], [0.16, 0.015, 0.1], [0.07, 0.02, 0.1], [0.38, 0.035, 0.05], [0.05, 0.012, 0.06]];
const box = new THREE.BoxGeometry(2, 2, 2);

export function createCrash(r, push, scene, half) {
  if (!R) return null;
  const world = new R.World({ x: 0, y: -15, z: 0 });
  world.timestep = 1 / 90;
  const fixed = (hx, hy, hz, x, y, z, friction, bounce) => world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(friction).setRestitution(bounce));
  fixed(60, 0.5, 400, 0, -0.5, -200, 0.55, 0.22);
  for (const side of [-1, 1]) fixed(0.5, 6, 400, side * (half + 0.5), 6, -200, 0.2, 0.35);

  const { length } = r.model.userData, height = Math.min(1.35, r.model.userData.height), random = (n) => (Math.random() - 0.5) * 2 * n;
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -r.yaw, 0));
  const vx = Math.sin(r.travel) * r.speed, vz = -Math.cos(r.travel) * r.speed;
  const car = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(r.n, height / 2 + 0.05 + r.h, 0).setRotation(turn).setCcdEnabled(true).setAngularDamping(0.25)
    .setLinvel(vx + push * (5 + Math.random() * 3), 4.5 + Math.random() * 2.5, vz * 0.96).setAngvel({ x: -(1.5 + Math.random() * 2.5), y: random(3.5), z: -push * (3.5 + Math.random() * 3.5) }));
  world.createCollider(R.ColliderDesc.roundCuboid(0.8, height / 2 - 0.12, length / 2 - 0.15, 0.1).setDensity(110).setFriction(0.45).setRestitution(0.25), car);

  const materials = [new THREE.MeshStandardMaterial({ color: r.paint, metalness: 0.4, roughness: 0.35 }), new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.6 }), new THREE.MeshStandardMaterial({ color: 0xbfd4de, metalness: 0.6, roughness: 0.1 })];
  const debris = Array.from({ length: PIECES }, (_, i) => {
    const size = shapes[i % shapes.length], z = random(length / 2);
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(r.n + random(0.9), 0.4 + Math.random() * 0.8 + r.h, z)
      .setLinvel(vx + push * 3 + random(5), 2 + Math.random() * 6, vz * (0.6 + Math.random() * 0.45)).setAngvel({ x: random(16), y: random(16), z: random(16) }));
    world.createCollider(R.ColliderDesc.cuboid(...size).setDensity(60).setFriction(0.5).setRestitution(0.35), body);
    const mesh = new THREE.Mesh(box, materials[i % 5 === 4 ? 2 : i % 3 === 1 ? 1 : 0]);
    mesh.scale.set(...size);
    mesh.castShadow = true;
    scene.add(mesh);
    return { body, mesh };
  });

  let left = 0;
  const crash = {
    s0: r.s, age: 0, debris, height,
    position: new THREE.Vector3(), rotation: new THREE.Quaternion(), velocity: new THREE.Vector3(), hit: 0,
    step(dt) {
      crash.age += dt;
      left = Math.min(left + dt, 0.1);
      const before = car.linvel();
      while (left >= 1 / 90) { world.step(); left -= 1 / 90; }
      const p = car.translation(), q = car.rotation(), v = car.linvel();
      crash.hit = Math.hypot(v.x - before.x, v.y - before.y + 15 * dt, v.z - before.z);
      crash.position.set(p.x, p.y, p.z);
      crash.rotation.set(q.x, q.y, q.z, q.w);
      crash.velocity.set(v.x, v.y, v.z);
    },
    freeCar() { car.setEnabled(false); },
    dispose() { for (const { mesh } of debris) scene.remove(mesh); materials.forEach((m) => m.dispose()); world.free(); },
  };
  return crash;
}
