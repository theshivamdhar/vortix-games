// The garage: a studio with arches of white light and a polished floor. Drag to walk around the car.
import * as THREE from 'three';
import { createCar } from './carmodels.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function floorPicture() {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 1024;
  x.fillStyle = '#5d626a';
  x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.028})`; const r = 4 + Math.random() * 46; x.beginPath(); x.ellipse(Math.random() * 1024, Math.random() * 1024, r, r * (0.3 + Math.random()), Math.random() * 3, 0, 7); x.fill(); }
  x.strokeStyle = '#0000005c';
  x.lineWidth = 3;
  for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 256, 0); x.lineTo(i * 256, 1024); x.moveTo(0, i * 256); x.lineTo(1024, i * 256); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function wallPicture() {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = 512; c.height = 256;
  x.fillStyle = '#3a3e45';
  x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 8; i++) {
    const g = x.createLinearGradient(i * 64, 0, i * 64 + 64, 0);
    g.addColorStop(0, '#33373e'); g.addColorStop(0.05, '#8b919b'); g.addColorStop(0.93, '#6e747e'); g.addColorStop(1, '#24272c');
    x.fillStyle = g;
    x.fillRect(i * 64, 0, 64, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(5, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createShowroom(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x16181d);
  scene.fog = new THREE.Fog(0x16181d, 14, 40);

  // what the paint mirrors: soft boxes overhead and at the sides, like in a photo studio
  const box = new THREE.Scene(), panel = (w, h, power, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 1.03), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0.5, 0); box.add(m); };
  box.background = new THREE.Color(0.05, 0.052, 0.06);
  for (const z of [-7.5, -2.5, 2.5, 7.5]) panel(9, 0.9, 11, 0, 6, z);
  panel(16, 1.6, 4.5, -10, 2.6, 0); panel(16, 1.6, 4.5, 10, 2.6, 0); panel(7, 3, 2.4, 0, 3, -13); panel(7, 3, 2.4, 0, 3, 13);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x17191d }));
  ground.position.y = -0.5;
  box.add(ground);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(box, 0.012).texture;
  scene.environmentIntensity = 1;
  pmrem.dispose();

  const upper = new THREE.Group(), light = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.7), fog: false }), frame = new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.7, roughness: 0.45 });
  const bar = (w, h, d, x, y, z, m) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); upper.add(mesh); };
  for (const z of [-11, -5.5, 0, 5.5, 11]) {
    for (const s of [-1, 1]) { bar(0.42, 6.6, 0.5, s * 11, 3.3, z, frame); bar(0.08, 6.3, 0.09, s * 10.75, 3.15, z, light); }
    bar(22.4, 0.42, 0.5, 0, 6.6, z, frame);
    bar(21.5, 0.08, 0.12, 0, 6.35, z, light);
  }
  const walls = new THREE.MeshStandardMaterial({ map: wallPicture(), roughness: 0.6, metalness: 0.25, side: THREE.DoubleSide });
  const wall = (long, x, z, turn) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(long, 7), walls); m.position.set(x, 3.5, z); m.rotation.y = turn; upper.add(m); };
  wall(34, -12.4, 0, Math.PI / 2); wall(34, 12.4, 0, -Math.PI / 2); wall(24.8, 0, -15, 0); wall(24.8, 0, 15, Math.PI);
  scene.add(upper);
  const below = upper.clone(); // the floor mirrors the hall
  below.scale.y = -1;
  scene.add(below);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorPicture(), roughness: 0.55, metalness: 0.1, envMapIntensity: 0.55, transparent: true, opacity: 0.8 }));
  scene.add(floor);
  const spot = (x, y, z, power) => { const l = new THREE.SpotLight(0xfff6ea, power, 0, 0.62, 0.8, 1.4); l.position.set(x, y, z); l.target.position.set(0, 0, 0); scene.add(l, l.target); };
  spot(3.5, 5, 5, 60);
  spot(-4, 5, -4.5, 44);

  let mirror = null;
  const view = { yaw: 0.72, up: 0.17, zoom: 1, spinYaw: 0, spinUp: 0, idle: 9, kick: 0 };
  return {
    scene, view,
    show(id, paint, holder, reflect) {
      if (mirror) { mirror.removeFromParent(); mirror.userData.paint.dispose(); mirror = null; }
      holder.position.set(0, 0, 0);
      holder.rotation.set(0, 0, 0);
      scene.add(holder);
      if (!reflect) return;
      mirror = createCar(id, paint, true);
      mirror.scale.y = -1;
      scene.add(mirror);
    },
    clear() { if (mirror) { mirror.removeFromParent(); mirror.userData.paint.dispose(); mirror = null; } },
    // dx, dy in pixels
    drag(dx, dy) { view.spinYaw = -dx * 0.0085; view.spinUp = dy * 0.004; view.yaw += view.spinYaw; view.up = clamp(view.up + view.spinUp, 0.03, 0.58); view.idle = 0; },
    zoom(k) { view.zoom = clamp(view.zoom * k, 0.6, 1.1); view.idle = 0; },
    update(dt, held) {
      view.idle += dt;
      if (!held) { view.yaw += view.spinYaw * dt * 60; view.up = clamp(view.up + view.spinUp * dt * 60, 0.03, 0.58); const slow = Math.exp(-dt * 4); view.spinYaw *= slow; view.spinUp *= slow; if (view.idle > 3.5) view.yaw += dt * 0.13 * Math.min(1, view.idle - 3.5); }
      if (view.kick > 0) { view.kick = Math.max(0, view.kick - dt / 1.6); view.yaw += dt * 6.2 * view.kick; }
      if (mirror) mirror.userData.under && (mirror.userData.under.visible = false);
    },
    camera(eye, look, narrow) {
      const far = (narrow ? 7.6 : 8.7) * view.zoom, flat = Math.cos(view.up) * far;
      eye.set(Math.sin(view.yaw) * flat, 0.45 + Math.sin(view.up) * far, Math.cos(view.yaw) * flat);
      look.set(0, narrow ? 0.5 : 0.42, 0);
    },
  };
}
