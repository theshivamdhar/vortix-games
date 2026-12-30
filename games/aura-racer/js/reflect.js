import * as THREE from 'three';

// The sky alone makes paint look like plastic. These uniforms describe the street beside the player's car, so the
// paint and glass also mirror the buildings, their windows and the lamps as they rush past.
export const street = {
  streetAt: { value: new THREE.Vector3() }, streetTo: { value: new THREE.Vector3(0, 0, -1) },
  shine: { value: 0.12 }, // how clearly a wet road mirrors the street, 0..1
  streetRun: { value: new THREE.Vector4(0, 0.5, 0, 0) }, // metres driven, how built-up, lights on, inside a tunnel
};
const REFLECT = `
  uniform vec3 streetAt; uniform vec3 streetTo; uniform vec4 streetRun; uniform float shine; varying vec3 vAt;
  float roll(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  vec4 mirrored(vec3 ray, float soft) {
    vec3 across = vec3(-streetTo.z, 0.0, streetTo.x);
    float side = dot(ray, across), lead = dot(ray, streetTo), wide = max(abs(side), 0.05);
    vec3 off = vAt - streetAt;
    float gap = max(3.0, 17.0 - dot(off, across) * sign(side)), far = gap / wide;
    float along = streetRun.x + dot(off, streetTo) + lead * far, up = vAt.y - streetAt.y + ray.y * far;
    float fade = smoothstep(420.0, 90.0, far);
    // tunnel: two rows of lights overhead
    if (streetRun.w > 0.5) {
      float t = 6.5 / max(ray.y, 0.05), x = dot(off, across) + side * t, z = streetRun.x + dot(off, streetTo) + lead * t;
      float tube = smoothstep(1.0, 0.5, abs(abs(x) - 5.4)) * step(0.46, fract(z / 13.0)) * step(0.05, ray.y) * smoothstep(60.0, 20.0, t);
      return vec4(vec3(1.0, 0.85, 0.62) * tube * 7.0 + 0.02, 0.92);
    }
    float cell = floor(along / 21.0), have = step(roll(cell + sign(side) * 37.0) + 0.001, streetRun.y);
    float tall = 9.0 + 34.0 * roll(cell * 1.7 + sign(side)), edge = fract(along / 21.0);
    float wall = have * smoothstep(0.0, 1.5, tall - up) * smoothstep(0.02, 0.06, edge) * smoothstep(0.98, 0.94, edge) * step(-1.0, up);
    vec2 pane = vec2(along / 2.6, up / 3.2), room = floor(pane), at = fract(pane);
    // too small to draw one by one: show their average, or they would flicker
    float blur = clamp(max(soft, max(fwidth(pane.x), fwidth(pane.y)) * 1.6 - 0.25), 0.0, 1.0);
    float window = step(0.2, at.x) * step(at.x, 0.8) * step(0.25, at.y) * step(at.y, 0.8);
    float lit = window * step(1.0 - 0.45 * streetRun.z, roll(room.x * 3.1 + room.y * 17.7));
    window = mix(window, 0.33, blur);
    lit = mix(lit, 0.15 * streetRun.z, blur);
    vec3 tone = mix(vec3(0.05, 0.055, 0.065), vec3(0.16, 0.18, 0.21), window * (1.0 - streetRun.z)) + vec3(1.0, 0.6, 0.28) * lit * 1.1;
    // street lamps, every 42 m
    float lamp = smoothstep(0.03, 0.0, abs(fract(along / 42.0) - 0.5)) * smoothstep(1.2, 0.0, abs(up - 8.0)) * streetRun.z;
    return vec4(tone + vec3(1.0, 0.8, 0.5) * lamp * 9.0, max(wall, lamp) * fade);
  }`;
export function reflective(material, extra) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, street, extra?.uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt;${extra?.own ? 'varying vec3 vOwn;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;${extra?.own ? 'vOwn = position;' : ''}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${extra?.head || ''}${extra?.own ? 'varying vec3 vOwn;' : ''}${extra?.glow ? 'uniform float glowing;' : ''}\n${REFLECT}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${extra?.map || ''}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        vec4 seen = mirrored(normalize(inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix)), ${extra?.wet ? 'mix(1.0, 0.35, shine)' : '0.0'});
        radiance = mix(radiance, seen.rgb, seen.a * ${extra?.wet ? '(0.25 + 0.7 * shine) * streetRun.z' : '0.85'});
        #ifdef USE_CLEARCOAT
          clearcoatRadiance = mix(clearcoatRadiance, seen.rgb, seen.a * 0.8);
        #endif`)
      // the sun in polished paint is far brighter than a screen can show, so it is held back a little
      .replace('#include <opaque_fragment>', `outgoingLight = min(outgoingLight, vec3(5.0));
        ${extra?.glow ? 'outgoingLight += vec3(1.0, 0.7, 0.25) * glowing * (0.04 + 1.5 * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 2.0));' : ''}
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `street-${extra?.key || ''}`;
  return material;
}
