// The aura you can see: a veil of slow flames around the car, and what floats in it. Every style has its own colours and particles.
import * as THREE from 'three';

// edge = colour at the outside, heart = colour near the car, dark = a shadow that swallows light, arcs = lightning, bits = [colour, count, size, how it moves]
export const AURAS = [
  { id: 'none', name: 'No aura', text: 'Clean car. Gold in Aura Mode.', price: 0 },
  { id: 'azure', name: 'Azure', text: 'Calm blue fire', price: 25000, edge: 0x1e6bff, heart: 0x9adfff, bits: [0x8fd4ff, 34, 0.05, 'rise'] },
  { id: 'sakura', name: 'Sakura', text: 'Petals that never touch the road', price: 60000, edge: 0xff5fa0, heart: 0xffd9ea, soft: 0.6, bits: [0xffa9cb, 60, 0.13, 'petal'] },
  { id: 'gold', name: 'Golden hour', text: 'The colour of a win', price: 100000, edge: 0xff9a1e, heart: 0xfff0b0, bits: [0xffd36b, 46, 0.055, 'rise'] },
  { id: 'shadow', name: 'Shadow', text: 'Swallows the light', price: 160000, edge: 0x2a0f5c, heart: 0x9a5cff, dark: true, bits: [0x9b6bff, 40, 0.05, 'rise'] },
  { id: 'storm', name: 'Storm', text: 'Lightning crawls over the paint', price: 260000, edge: 0x3b7dff, heart: 0xe8f6ff, soft: 0.45, arcs: 1, bits: [0xcfe8ff, 26, 0.045, 'spark'] },
  { id: 'demon', name: 'Demon king', text: 'Win a race on all 10 maps', price: 0, need: 'crowns', edge: 0xff1408, heart: 0x2a0206, dark: true, arcs: 0.5, bits: [0xff5a2a, 60, 0.06, 'rise'] },
  { id: 'infinity', name: 'Infinity', text: 'Race on 7 days in a row', price: 0, need: 'streak', edge: 0x8a4dff, heart: 0x5ff0ff, shift: 1, arcs: 0.35, bits: [0xffffff, 60, 0.05, 'orbit'] },
];
export const auraOf = (id) => AURAS.find((a) => a.id === id) || AURAS[0];

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p, float wrap) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, wrap), b = mod(i.x + 1.0, wrap); return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.0)), hash(vec2(b, i.y + 1.0)), f.x), f.y); }
  float fire(vec2 uv, float t) { return noise(vec2(uv.x * 14.0, uv.y * 2.6 - t * 1.7), 14.0) * 0.6 + noise(vec2(uv.x * 33.0, uv.y * 5.0 - t * 3.1), 33.0) * 0.3 + noise(vec2(uv.x * 70.0, uv.y * 9.0 - t * 4.4), 70.0) * 0.1; }`;
const VEIL = new THREE.CylinderGeometry(1, 1, 1, 72, 26, true).translate(0, 0.5, 0);
const makeVeil = (style, time, power, wind) => {
  const uniforms = { time, power, wind, edge: { value: new THREE.Color(style.edge) }, heart: { value: new THREE.Color(style.heart) }, soft: { value: style.soft || 1 }, arcs: { value: style.arcs || 0 }, shift: { value: style.shift || 0 }, dark: { value: style.dark ? 1 : 0 } };
  return new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform float time, power, wind; varying vec2 at; varying float face; ${NOISE}
      void main() {
        at = uv;
        float up = uv.y, n = fire(vec2(uv.x, up * 0.35), time);
        // close to the ground it is wide, higher up it closes and its tongues lick upwards
        float wide = 1.02 + 0.12 * sin(up * 2.6) - 0.3 * up * up + (n - 0.5) * 0.7 * up;
        vec3 p = vec3(position.x * wide, up * (0.62 + 1.5 * n * n * (0.5 + power)), position.z * wide);
        p.z += up * up * wind * 0.55;
        vec4 m = modelViewMatrix * vec4(p, 1.0);
        vec3 side = normalize(normalMatrix * vec3(normal.x, 0.0, normal.z));
        face = abs(dot(side, normalize(-m.xyz)));
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `uniform float time, power, soft, arcs, shift, dark; uniform vec3 edge, heart; varying vec2 at; varying float face; ${NOISE}
      vec3 hue(vec3 c, float a) { const vec3 k = vec3(0.57735); return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a)); }
      void main() {
        float n = fire(at, time), up = at.y, rim = pow(1.0 - face, 1.7);
        float tongue = smoothstep(0.3 + up * 0.42, 0.62 + up * 0.36, n) * smoothstep(1.0, 0.6, up);
        float body = tongue * (0.2 + 0.95 * rim) * smoothstep(0.0, 0.05, up);
        float hot = smoothstep(0.52, 0.86, n) * (1.0 - up);
        vec3 c = mix(edge, heart, clamp(hot * 1.25 + (1.0 - up) * 0.15, 0.0, 1.0));
        if (shift > 0.0) c = max(vec3(0.0), hue(c, sin(at.x * 6.283 + time * 0.8) * 0.9 + up * 1.4));
        float a = body * power * soft;
        vec3 light = c * a * (dark > 0.5 ? 1.1 : 1.5);
        if (arcs > 0.0) {
          float t = floor(time * 11.0), q = noise(vec2(at.x * 22.0 + t * 3.7, up * 5.0 + t * 1.3), 1000.0) * 0.7 + noise(vec2(at.x * 60.0 - t * 5.1, up * 15.0 + t), 1000.0) * 0.3;
          float line = smoothstep(0.022, 0.0, abs(q - 0.5)) * step(0.55, hash(vec2(floor(at.x * 9.0), t))) * smoothstep(1.0, 0.3, up);
          light += mix(heart, vec3(1.0), 0.5) * line * arcs * power * 2.6 * (dark > 0.5 ? vec3(1.0, 0.25, 0.12) : vec3(1.0));
        }
        gl_FragColor = vec4(light, dark > 0.5 ? min(0.82, a * 1.5) : a * 0.12);
      }`,
  });
};
const makeBits = ([color, count, size, move], time, power, wind, high) => {
  const seed = new Float32Array(count * 4).map(() => Math.random()), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const kind = ['rise', 'petal', 'spark', 'orbit'].indexOf(move), points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { time, power, wind, high, size: { value: size }, color: { value: new THREE.Color(color) } }, defines: { KIND: kind }, transparent: true, depthWrite: false, blending: kind === 1 ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: `uniform float time, power, wind, size, high; attribute vec4 seed; varying float life, turn;
      void main() {
        float k = fract(time * (0.22 + 0.4 * seed.w) + seed.x), a = seed.y * 6.283; vec3 p;
        #if KIND == 3
          a += time * (0.7 + seed.w); p = vec3(cos(a) * (1.1 + 0.25 * seed.z), 0.15 + seed.z * 1.0 + 0.1 * sin(time * 2.0 + seed.x * 9.0), sin(a) * (1.05 + 0.2 * seed.w)); k = 0.35 + 0.3 * sin(time * 3.0 + seed.x * 20.0);
        #elif KIND == 1
          a += time * 0.25; p = vec3(cos(a) * (0.95 + 0.6 * k), 0.1 + 1.5 * seed.z + 0.2 * sin(time * 1.4 + seed.x * 9.0) - 0.5 * k, sin(a) * (0.95 + 0.5 * k)); p.z += k * wind * 1.6;
        #else
          p = vec3(cos(a) * (0.75 + 0.45 * seed.z), k * (0.9 + 0.8 * seed.z), sin(a) * (0.8 + 0.3 * seed.z)); p.x += 0.12 * sin(time * 3.0 + seed.x * 30.0); p.z += k * k * wind * 1.4;
        #endif
        life = smoothstep(0.0, 0.15, k) * smoothstep(1.0, 0.6, k) * min(1.0, power * 1.4); turn = time * (1.0 + 2.0 * seed.w) + seed.x * 20.0;
        #if KIND == 2
          life *= step(0.5, fract(sin(floor(time * 14.0) + seed.x * 91.0) * 437.0));
        #endif
        vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
        gl_PointSize = max(1.0, size * (0.6 + 0.8 * seed.w) * projectionMatrix[1][1] * high / -m.z);
      }`,
    fragmentShader: `uniform vec3 color; varying float life, turn;
      void main() {
        vec2 q = (gl_PointCoord - 0.5) * 2.0;
        #if KIND == 1
          q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q; q.x /= 0.42 + 0.3 * sin(turn * 1.7); float d = length(vec2(q.x, q.y + 0.25 * q.x * q.x)); if (d > 0.95) discard;
          gl_FragColor = vec4(color * (0.75 + 0.3 * q.y), life);
        #else
          float d = smoothstep(1.0, 0.1, length(q)); gl_FragColor = vec4(color * 2.2, d * life);
        #endif
      }`,
  }));
  return points;
};

// model = the car it surrounds. power 0..1.3
export function createAura(id, model) {
  const style = auraOf(id);
  const time = { value: 0 }, power = { value: 0 }, wind = { value: 0 }, high = { value: 400 }, group = new THREE.Group(), made = [];
  const wear = (s) => {
    for (const m of made) { m.removeFromParent(); m.material.dispose(); if (m.isPoints) m.geometry.dispose(); }
    made.length = 0;
    if (!s.edge) return;
    made.push(new THREE.Mesh(VEIL, makeVeil(s, time, power, wind)), makeBits(s.bits, time, power, wind, high));
    for (const m of made) { m.frustumCulled = false; m.renderOrder = 6; group.add(m); }
  };
  let now = null;
  return {
    id, group,
    // want = how strong it should be, golden = Aura Mode of somebody without a style of their own
    update(dt, t, want, speed, pixels, golden) {
      const s = style.edge ? style : golden || power.value > 0.03 && now ? auraOf('gold') : style;
      if (s !== now) { now = s; wear(s); }
      power.value += (want - power.value) * Math.min(1, dt * 4);
      group.visible = power.value > 0.02 && made.length > 0;
      if (!group.visible) return;
      time.value = t % 1000;
      high.value = pixels / 2;
      wind.value += (Math.min(1, speed / 90) - wind.value) * Math.min(1, dt * 3);
      const { height = 1.3, length = 4.5, width = 1.9 } = model.userData;
      group.scale.set(width * 0.64, Math.max(1.05, height * 0.92), length * 0.58);
    },
    dispose() { wear(AURAS[0]); group.removeFromParent(); },
  };
}
