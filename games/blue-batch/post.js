// The last touch on every picture: soft shadows where things meet, a glow around bright lights, and warmer, deeper colours.
import * as THREE from 'three';
import { FullScreenQuad } from './vendor/addons.js';
const VS = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false }));
export function makePost(renderer) {
  const T = (w, h, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false }), main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const plain = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }), white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const ao = T(2, 2, THREE.UnsignedByteType), b1 = T(2, 2), b2 = T(2, 2), c1 = T(2, 2), c2 = T(2, 2), size = new THREE.Vector2();
  // how much of the sky does a spot see? Look at ten places around it
  const shade = pass(`varying vec2 u; uniform sampler2D depth; uniform vec2 lens, px; uniform float near, far;
    float z(vec2 q) { float d = texture2D(depth, q).x; return near * far / (far - d * (far - near)); }
    vec3 at(vec2 q, float d) { return vec3((q * 2.0 - 1.0) * lens * d, -d); }
    void main() { float d = z(u); if (d > 60.0) { gl_FragColor = vec4(1.0); return; } vec3 p = at(u, d);
      vec3 r = at(u + vec2(px.x, 0.0), z(u + vec2(px.x, 0.0))) - p, l = p - at(u - vec2(px.x, 0.0), z(u - vec2(px.x, 0.0))), t = at(u + vec2(0.0, px.y), z(u + vec2(0.0, px.y))) - p, b = p - at(u - vec2(0.0, px.y), z(u - vec2(0.0, px.y)));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
      float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, sum = 0.0, wide = 0.42 + d * 0.012, reach = min(wide / d / lens.y * 0.5, 0.16);
      for (int i = 0; i < 10; i++) { float f = (float(i) + 0.5) / 10.0, a = turn + float(i) * 2.4; vec2 q = u + vec2(cos(a) * lens.y / lens.x, sin(a)) * f * reach; vec3 v = at(q, z(q)) - p; float m = dot(v, v); sum += max(0.0, dot(v, n) - 0.012 * d * 0.25 - 0.006) / (m + 0.012) * smoothstep(wide * wide * 2.2, 0.0, m) * wide; }
      float o = clamp(1.0 - sum * 0.21, 0.0, 1.0); gl_FragColor = vec4(mix(o, 1.0, smoothstep(30.0, 60.0, d))); }`, { depth: { value: main.depthTexture }, lens: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, near: { value: 0.1 }, far: { value: 1000 } });
  const bright = pass('varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float cut; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 s = min(texture2D(t, u + px * vec2(i < 2 ? -1.0 : 1.0, mod(float(i), 2.0) * 2.0 - 1.0)).rgb, vec3(14.0)); c += s * smoothstep(cut, cut * 2.2, max(s.r, max(s.g, s.b))) * 0.25; } gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 1.7 } });
  const blur = pass('varying vec2 u; uniform sampler2D t; uniform vec2 way; void main() { vec3 c = texture2D(t, u).rgb * 0.227; c += (texture2D(t, u + way * 1.385).rgb + texture2D(t, u - way * 1.385).rgb) * 0.316; c += (texture2D(t, u + way * 3.231).rgb + texture2D(t, u - way * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }', { t: { value: null }, way: { value: new THREE.Vector2() } });
  const last = pass(`varying vec2 u; uniform sampler2D t, shade, g1, g2; uniform vec2 px, one; uniform float dim, glow, time, crisp;
    void main() { vec3 c = texture2D(t, u).rgb; { vec3 a = texture2D(t, u + vec2(one.x, 0.0)).rgb, b = texture2D(t, u - vec2(one.x, 0.0)).rgb, d = texture2D(t, u + vec2(0.0, one.y)).rgb, e = texture2D(t, u - vec2(0.0, one.y)).rgb, lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e))); c = clamp(c + (c - (a + b + d + e) * 0.25) * crisp, lo, hi); } float o = 0.0; for (int i = 0; i < 16; i++) o += texture2D(shade, u + px * (vec2(mod(float(i), 4.0), floor(float(i) / 4.0)) - 1.5)).r; o /= 16.0;
      float bright = clamp(dot(c, vec3(0.3)) * 0.35, 0.0, 0.6); c *= mix(vec3(o), vec3(pow(o, 0.75)), bright) + (1.0 - o) * vec3(0.05, 0.025, 0.04);
      c += (texture2D(g1, u).rgb * 0.5 + texture2D(g2, u).rgb * 0.7) * glow; vec2 e = (u - 0.5) * vec2(1.05, 0.95); c *= 1.0 - dot(e, e) * 0.42;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      vec3 k = gl_FragColor.rgb; float l = dot(k, vec3(0.2126, 0.7152, 0.0722)); k = mix(vec3(l), k, 1.03); k = mix(k, k * k * (3.0 - 2.0 * k), 0.24); k += vec3(0.012, 0.002, -0.012) * l; gl_FragColor.rgb = k;
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012; }`, { t: { value: main.texture }, shade: { value: ao.texture }, g1: { value: b1.texture }, g2: { value: c1.texture }, px: { value: new THREE.Vector2() }, one: { value: new THREE.Vector2() }, crisp: { value: 0 }, dim: { value: 1 }, glow: { value: 0.55 }, time: { value: 0 } });
  const run = (q, target) => { renderer.setRenderTarget(target); q.render(renderer); };
  let W = 0, H = 0, wasLight;
  // light: only the colours. It draws into the same kind of picture, so that switching never makes the game stop for a moment
  return { main, plain, render(scene, camera, time, light, crisp = 0) {
    renderer.getDrawingBufferSize(size); if (size.x !== W || size.y !== H || wasLight !== light) { W = size.x; H = size.y; (light ? plain : main).setSize(W, H); wasLight = light; ao.setSize(W >> 1, H >> 1); for (const [q, k] of [[b1, 4], [b2, 4], [c1, 10], [c2, 10]]) q.setSize(Math.max(2, Math.floor(W / k)), Math.max(2, Math.floor(H / k))); }
    { const q = last.material.uniforms; q.t.value = (light ? plain : main).texture; q.shade.value = light ? white : ao.texture; q.one.value.set(1 / W, 1 / H); q.crisp.value = crisp; q.glow.value = light ? 0 : 0.55; q.time.value = (time * 60) % 100; if (light) { renderer.setRenderTarget(plain); renderer.clear(); renderer.render(scene, camera); return run(last, null); } }
    renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
    const s = shade.material.uniforms, y = Math.tan((camera.fov * Math.PI) / 360); s.lens.value.set(y * camera.aspect, y); s.px.value.set(1 / ao.width, 1 / ao.height); s.near.value = camera.near; s.far.value = camera.far; run(shade, ao);
    bright.material.uniforms.t.value = main.texture; bright.material.uniforms.px.value.set(1 / W, 1 / H); bright.material.uniforms.cut.value = 1.9 / renderer.toneMappingExposure; run(bright, b1);
    for (const [a, b, k] of [[b1, b2, 1.2], [b1, b2, 2]]) { blur.material.uniforms.t.value = a.texture; blur.material.uniforms.way.value.set(k / a.width, 0); run(blur, b); blur.material.uniforms.t.value = b.texture; blur.material.uniforms.way.value.set(0, k / a.height); run(blur, a); }
    blur.material.uniforms.t.value = b1.texture; blur.material.uniforms.way.value.set(1.5 / b1.width, 0); run(blur, c2); blur.material.uniforms.t.value = c2.texture; blur.material.uniforms.way.value.set(0, 1.5 / c2.height); run(blur, c1); blur.material.uniforms.t.value = c1.texture; blur.material.uniforms.way.value.set(2 / c1.width, 0); run(blur, c2); blur.material.uniforms.t.value = c2.texture; blur.material.uniforms.way.value.set(0, 2 / c1.height); run(blur, c1);
    last.material.uniforms.px.value.set(1 / ao.width, 1 / ao.height); last.material.uniforms.time.value = (time * 60) % 100; run(last, null);
  } };
}
