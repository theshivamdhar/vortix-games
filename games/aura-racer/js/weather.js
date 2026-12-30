// Weather around the player: rain, snow, dust and embers fall in a box that travels with the camera (all moved by the
// graphics chip), northern lights, and lightning.
import * as THREE from 'three';

// count = drops, box = metres of the box they live in, fall = metres per second, size = metres, long = streak in seconds
const KINDS = {
  rain: { count: 5200, box: [64, 30, 64], fall: [3.5, -31, 2], color: 0xa9c2e6, alpha: 0.34, long: 0.03 },
  snow: { count: 3400, box: [70, 32, 70], fall: [2.4, -3.4, 1.2], color: 0xf2f8ff, alpha: 0.85, size: 0.1, sway: 0.7 },
  dust: { count: 1100, box: [90, 18, 90], fall: [15, -0.6, 5], color: 0xe2b07c, alpha: 0.03, size: 6, sway: 1.6 },
  embers: { count: 1300, box: [70, 34, 70], fall: [2.6, 2.6, 1], color: 0xff7a2a, alpha: 1, size: 0.09, sway: 1.8, glow: 3.2 },
};
const VERTEX = `
  uniform vec3 eye, box, fall, run; uniform float time, streak, size, sway, high; attribute vec4 seed; attribute float tip; varying float fade; varying float flicker;
  void main() {
    vec3 p = seed.xyz * box + fall * time * (0.75 + 0.5 * seed.w);
    p.x += sin(time * (0.8 + seed.w) + seed.z * 40.0) * sway; p.z += cos(time * (0.6 + seed.w) + seed.x * 40.0) * sway;
    p = eye + mod(p - eye, box) - box * 0.5;
    p += (run - fall) * streak * tip;
    vec4 at = viewMatrix * vec4(p, 1.0);
    fade = smoothstep(0.5, 2.5, -at.z) * smoothstep(0.5, 0.36, length((p - eye).xz) / box.x);
    flicker = 0.55 + 0.45 * sin(time * (3.0 + seed.w * 5.0) + seed.y * 90.0);
    gl_Position = projectionMatrix * at;
    #ifndef ROUND
      fade *= 0.25 + 0.75 * smoothstep(0.1, 0.7, length(gl_Position.xy / gl_Position.w)); // the middle, where the road is, stays clear
    #endif
    gl_PointSize = max(1.0, size * (0.6 + 0.8 * seed.w) * projectionMatrix[1][1] * high / max(0.6, -at.z));
  }`;
const FRAGMENT = `
  uniform vec3 color; uniform float alpha, power, glow; varying float fade; varying float flicker;
  void main() {
    #ifdef ROUND
      float d = length(gl_PointCoord - 0.5) * 2.0; float soft = smoothstep(1.0, SOFT, d);
    #else
      float soft = 1.0;
    #endif
    gl_FragColor = vec4(color * mix(1.0, flicker, step(1.5, glow)) * glow, alpha * soft * fade * power);
  }`;

export function createWeather(scene, renderer) {
  const made = new Map(), eye = new THREE.Vector3(), before = new THREE.Vector3(), run = new THREE.Vector3(), size = new THREE.Vector2();
  let now = null, last = 0, strength = 1, share = 1;
  const make = (kind) => {
    if (made.has(kind)) return made.get(kind);
    const k = KINDS[kind], lines = !!k.long, n = k.count * (lines ? 2 : 1), seed = new Float32Array(n * 4), tip = new Float32Array(n);
    for (let i = 0; i < k.count; i++) {
      const s = [Math.random(), Math.random(), Math.random(), Math.random()];
      if (lines) { seed.set(s, i * 8); seed.set(s, i * 8 + 4); tip[i * 2 + 1] = 1; } else seed.set(s, i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
    const value = (v) => ({ value: v });
    const material = new THREE.ShaderMaterial({
      uniforms: { eye: value(eye), run: value(run), box: value(new THREE.Vector3(...k.box)), fall: value(new THREE.Vector3(...k.fall)), time: value(0), streak: value(k.long || 0), size: value(k.size || 0), sway: value(k.sway || 0), high: value(400), color: value(new THREE.Color(k.color)), alpha: value(k.alpha), power: value(1), glow: value(k.glow || 1) },
      defines: lines ? {} : { ROUND: 1, SOFT: kind === 'dust' ? '0.0' : '0.4' },
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: k.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const mesh = lines ? new THREE.LineSegments(g, material) : new THREE.Points(g, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.visible = false;
    mesh.userData.count = n;
    scene.add(mesh);
    made.set(kind, mesh);
    return mesh;
  };

  // northern lights: a ring of curtains far away
  const aurora = new THREE.Mesh(new THREE.CylinderGeometry(1700, 1500, 1000, 128, 1, true).translate(0, 620, 0), new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, power: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float time, power; varying vec2 at;
      float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      float noise(float x, float wrap) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(mod(i, wrap)), hash(mod(i + 1.0, wrap)), f); }
      vec3 curtain(float shift, float base, float speed) {
        float x = at.x + sin(at.x * 18.85 + time * 0.05 * speed + shift) * 0.018;
        float wave = noise(x * 16.0 + shift, 16.0) * 0.16 + noise(x * 40.0 + shift * 3.0, 40.0) * 0.05, y = at.y - base - wave;
        float here = smoothstep(0.35, 0.75, noise(x * 9.0 + time * 0.02 * speed + shift * 7.0, 9.0));
        float rays = 0.45 + 0.55 * noise(x * 420.0 + sin(time * 0.3) * 2.0 + shift, 420.0) * (0.6 + 0.4 * noise(x * 120.0 - time * 0.7, 120.0));
        float body = smoothstep(0.0, 0.025, y) * exp(-y * 5.2);
        return mix(vec3(0.06, 1.0, 0.45), vec3(0.45, 0.16, 0.95), smoothstep(0.03, 0.42, y)) * body * rays * here;
      }
      void main() { vec3 c = curtain(0.0, 0.12, 1.0) + curtain(4.7, 0.26, -0.8) * 0.7; gl_FragColor = vec4(c * 0.95 * power * smoothstep(1.0, 0.7, at.y), 1.0); }`,
  }));
  aurora.visible = false;
  aurora.frustumCulled = false;
  aurora.renderOrder = -1;
  scene.add(aurora);

  // one bolt of lightning, drawn anew for every strike
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 6, 9), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  bolt.visible = false;
  bolt.frustumCulled = false;
  scene.add(bolt);
  let nextBolt = 4, light = 0, look = null;
  function strike() {
    const p = [], index = [], a = Math.random() * 7, far = 420 + Math.random() * 420, cx = eye.x + Math.cos(a) * far, cz = eye.z + Math.sin(a) * far, sx = -Math.sin(a), sz = Math.cos(a);
    const branch = (x, y, wide, until) => {
      while (y > until) {
        const nx = x + (Math.random() - 0.5) * 62, ny = y - 18 - Math.random() * 34, at = p.length / 3;
        for (const [q, h] of [[x, y], [nx, ny]]) for (const w of [-wide, wide]) p.push(cx + sx * (q + w), h, cz + sz * (q + w));
        index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
        if (wide > 1 && Math.random() < 0.3) branch(nx, ny, wide * 0.45, ny - 90 - Math.random() * 90);
        x = nx;
        y = ny;
      }
    };
    branch(0, 420, 1.9, -5);
    bolt.geometry.dispose();
    bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    bolt.geometry.setIndex(index);
    light = 1;
    return far;
  }

  return {
    set(newLook) {
      look = newLook;
      if (now) now.visible = false;
      now = look.weather ? make(look.weather) : null;
      if (now) now.visible = true;
      aurora.visible = !!look.aurora;
      bolt.visible = false;
      light = 0;
    },
    detail(level) { for (const [kind] of Object.entries(KINDS)) if (made.has(kind)) made.get(kind).geometry.setDrawRange(0, Math.round(made.get(kind).userData.count * [0.35, 0.65, 1][level] / 2) * 2); },
    set share(v) { share = v; }, // the world may be drawn smaller than the screen
    set strength(v) { strength = v; },
    // out: how covered the place is, 0..1. calm = fewer flashes. Gives back how bright the sky flashes, 0..1
    update(time, dt, at, cover, calm, thunder) {
      eye.copy(at);
      if (dt > 0) { run.copy(at).sub(before).divideScalar(dt); if (run.lengthSq() > 40000) run.set(0, 0, 0); run.clampLength(0, 34); } // longer streaks at full speed only tire the eyes
      before.copy(at);
      if (now) {
        const u = now.material.uniforms;
        u.time.value = time % 900;
        u.power.value = Math.max(0, 1 - cover * 1.6) * strength;
        u.high.value = (renderer.getDrawingBufferSize(size).y / 2) * share;
        now.visible = u.power.value > 0.02;
      }
      if (aurora.visible) { aurora.position.set(at.x, 0, at.z); aurora.material.uniforms.time.value = time % 5000; }
      if (look?.lightning) {
        if ((nextBolt -= dt) < 0) { nextBolt = 5 + Math.random() * 9; const far = strike(); setTimeout(() => thunder?.(far), far * 1.4); }
        light = Math.max(0, light - dt * 2.4);
        const blink = light * (light > 0.62 && light < 0.78 && !calm ? 0.2 : 1);
        bolt.visible = blink > 0.35;
        return blink * (calm ? 0.25 : 1) * (1 - cover);
      }
      last = time;
      return 0;
    },
  };
}
