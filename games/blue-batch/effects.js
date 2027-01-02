// Smoke, fire, dust, sparks and snow: one cloud of soft dots. And the rope.
import * as THREE from 'three';
import { add, mat, STEEL } from './parts.js';
export function makeEffects(scene, max = 900) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max), list = [];
  for (const [k, a, n] of [['position', pos, 3], ['tint', col, 4], ['size', size, 1]]) geo.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { high: { value: 700 } }, vertexShader: 'attribute vec4 tint; attribute float size; varying vec4 c; uniform float high; void main() { c = tint; vec4 p = modelViewMatrix * vec4(position, 1.0); c.a *= smoothstep(0.25, 1.1, -p.z); gl_Position = projectionMatrix * p; gl_PointSize = min(size * high / max(0.2, -p.z), high * 0.7); }', fragmentShader: 'varying vec4 c; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = c.a * smoothstep(1.0, 0.15, d); if (a < 0.01) discard; gl_FragColor = vec4(pow(c.rgb, vec3(2.2)) * (c.a > 0.5 && c.r > 0.95 && c.b < 0.4 ? 3.0 : 1.0), a);\n#include <colorspace_fragment>\n}' });
  const points = new THREE.Points(geo, m); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
  const KIND = { // life, size from, size to, colour, alpha, rise, drag
    gun: [0.5, 0.06, 0.45, [0.8, 0.8, 0.82], 0.3, 0.6, 2.5], brass: [1.1, 0.035, 0.035, [1, 0.78, 0.3], 1, -11, 0.1], smoke: [1.8, 0.3, 1.5, [0.16, 0.16, 0.18], 0.4, 1, 1], steam: [1.5, 0.2, 1.1, [0.92, 0.95, 1], 0.32, 1.4, 1.2], fire: [0.55, 0.42, 0.08, [1, 0.5, 0.08], 0.9, 2.4, 0.8], dust: [1.4, 0.4, 2, [0.72, 0.6, 0.45], 0.26, 0.5, 1.5], snowdust: [1.2, 0.3, 1.6, [0.95, 0.97, 1], 0.4, 0.4, 1.5], mud: [0.8, 0.12, 0.1, [0.25, 0.15, 0.08], 1, -11, 0.1], spark: [0.45, 0.05, 0.02, [1, 0.8, 0.3], 1, -8, 0.2], chip: [0.7, 0.06, 0.05, [0.85, 0.65, 0.35], 1, -9, 0.3], glass: [0.9, 0.05, 0.03, [0.85, 0.96, 1], 0.95, -10, 0.15], gem: [0.6, 0.06, 0.03, [0.25, 0.78, 1], 1, -7, 0.2], foam: [0.7, 0.12, 0.75, [1, 1, 1], 0.55, 0.2, 2], water: [0.6, 0.07, 0.05, [0.5, 0.75, 1], 0.9, -9, 0], fuel: [0.6, 0.06, 0.05, [0.95, 0.75, 0.2], 0.9, -9, 0], star: [0.9, 0.12, 0.03, [1, 0.85, 0.2], 1, 0.5, 1], snow: [4, 0.05, 0.05, [1, 1, 1], 0.9, -1.4, 0], ember: [1.2, 0.05, 0.02, [1, 0.55, 0.15], 1, 1.6, 0.4], cash: [0.9, 0.1, 0.05, [0.3, 0.95, 0.45], 1, -3, 0.6],
  };
  const spray = (kind, p, n = 1, v = [0, 0, 0], wild = 0.6) => { for (let i = 0; i < n; i++) { if (list.length >= max) list.shift(); const k = KIND[kind], r = () => (Math.random() - 0.5) * 2 * wild; list.push({ k, t: 0, life: k[0] * (0.7 + Math.random() * 0.6), x: p[0], y: p[1], z: p[2], vx: v[0] + r(), vy: v[1] + r(), vz: v[2] + r(), s: 0.7 + Math.random() * 0.6, low: kind === 'dust' || kind === 'snowdust' || kind === 'smoke' ? p[1] : null }); } };
  return { spray, points, update(dt, high) {
    m.uniforms.high.value = high; let n = 0;
    for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) >= list[i].life) list.splice(i, 1);
    for (const o of list) { const [, a, b, c, al, rise, drag] = o.k, f = o.t / o.life, d = Math.max(0, 1 - drag * dt); o.vy += rise * dt; o.vx *= d; o.vy *= d; o.vz *= d; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const big = (a + (b - a) * f) * o.s; pos.set([o.x, o.low === null ? o.y : Math.max(o.y, o.low + big * 0.42), o.z], n * 3); const hot = o.k === KIND.fire ? 1 - f * 0.7 : 1; col.set([c[0], c[1] * hot, c[2], al * Math.min(1, f * 8) * (1 - f * f)], n * 4); size[n++] = big; }
    geo.setDrawRange(0, n); for (const k of ['position', 'tint', 'size']) geo.attributes[k].needsUpdate = true;
  } };
}
export function makeRope(scene, color = 0x5f666e, metal = STEEL, wide = 0.022) {
  const N = 18, m = new THREE.InstancedMesh(new THREE.CylinderGeometry(wide, wide, 1, 7), mat(color, metal), N), d = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
  m.frustumCulled = false; m.castShadow = true; m.visible = false; scene.add(m);
  const hook = new THREE.Group(); add(new THREE.TorusGeometry(0.08, 0.022, 8, 16, 4.6), mat(0xf2b705, STEEL), 0, -0.05, 0, hook); hook.visible = false; scene.add(hook);
  return { set(from, to, sag = 0.5) { m.visible = !!from; hook.visible = !!from && metal === STEEL; if (!from) return; const at = (t, o) => { o.lerpVectors(from, to, t); o.y -= Math.sin(t * Math.PI) * sag; return o; }; for (let i = 0; i < N; i++) { at(i / N, a); at((i + 1) / N, b); v.subVectors(b, a); d.position.addVectors(a, b).multiplyScalar(0.5); d.scale.set(1, v.length(), 1); d.quaternion.setFromUnitVectors(up, v.normalize()); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; hook.position.copy(to); } };
}
