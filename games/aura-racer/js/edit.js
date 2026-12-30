// The edit after the finish line: your own race cut into a short montage, like the car edits on Shorts and Reels, but full
// screen and live. Win: the picture is torn in two and cuts land on the beat. Lose: the TV dies and an old tape shows what went wrong.
// This file knows the effects and the cutting plan; main.js drives the cars and the camera.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const effects = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null }, held: { value: null }, past: { value: null }, way: { value: 0 }, go: { value: 0 }, spot: { value: new THREE.Vector3(0.5, 0.5, 0.2) }, dir: { value: new THREE.Vector2(1, 0) }, cold: { value: 0 }, dusk: { value: 0 }, aspect: { value: 1.78 }, time: { value: 0 }, seed: { value: 0 },
    tear: { value: -1 }, tv: { value: 0 }, dots: { value: 0 }, over: { value: 0 }, bulge: { value: 0 }, zoom: { value: 1 }, turn: { value: 0 }, split: { value: 0 },
    glitch: { value: 0 }, streaks: { value: 0 }, bars: { value: 0 }, white: { value: 0 }, black: { value: 0 }, mono: { value: 0 }, vhs: { value: 0 }, red: { value: 0 }, snow: { value: 0 }, gold: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse, held, past; uniform int way; uniform vec3 spot; uniform vec2 dir; uniform float go, cold, dusk; uniform float aspect, time, seed, tear, tv, dots, over, bulge, zoom, turn, split, glitch, streaks, bars, white, black, mono, vhs, red, snow, gold; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float noise(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(vec2(i, seed)), hash(vec2(i + 1.0, seed)), f); }
    // white scratches of a bad video signal
    float scratches(vec2 at, float amount) {
      float tick = floor(time * 14.0), row = floor(at.y * 260.0), band = step(1.0 - 0.5 * amount, hash(vec2(floor(at.y * 11.0), tick)));
      float on = step(1.0 - 0.22 * amount, hash(vec2(row, tick + 3.0))), start = hash(vec2(row, tick + 7.0)), long_ = 0.02 + 0.13 * hash(vec2(row, tick + 9.0));
      return band * on * step(start, at.x) * step(at.x, start + long_) * (0.35 + 0.65 * hash(vec2(floor(at.x * 60.0), row)));
    }
    // where the paper is ripped, from top to bottom
    float rip(float y) { return 0.5 + (y - 0.5) * 0.2 + (noise(y * 7.0) - 0.5) * 0.11 + (noise(y * 31.0 + 5.0) - 0.5) * 0.028 + (noise(y * 120.0) - 0.5) * 0.009; }
    // one half of the torn picture; gives back its colour and how solid it is
    vec4 half_(float side, vec2 at, float opened, float gone) {
      float low = smoothstep(0.0, 0.35, at.y - (1.0 - opened * 1.35));
      vec2 p = at - vec2(side * (0.012 * low + gone * gone * 0.85), -gone * gone * 0.22);
      float a = side * gone * 0.32; vec2 c = vec2(0.5 + side * 0.4, 0.0), d = (p - c) * vec2(aspect, 1.0);
      p = c + vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a)) / vec2(aspect, 1.0);
      if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return vec4(0.0);
      float inside = (rip(p.y) - p.x) * -side, paper = (0.006 + 0.016 * noise(p.y * 46.0 + side * 9.0)) * smoothstep(0.0, 0.12, low);
      if (inside < 0.0) return vec4(0.0);
      vec3 color = texture2D(held, p).rgb;
      if (inside < paper) color = vec3(0.93, 0.92, 0.89) * (0.82 + 0.18 * hash(floor(p * vec2(900.0, 500.0)))); else color *= 1.0 - 0.35 * smoothstep(0.03, 0.0, inside - paper) * low;
      return vec4(color, 1.0);
    }
    // ---- from one shot into the next ----
    // past = the last picture of the shot before. Outside its edges a picture goes on as in a mirror, so nothing ever shows a border.
    vec2 mirror_(vec2 a) { return 1.0 - abs(mod(a, 2.0) - 1.0); }
    float cloud(vec2 a) { float v = 0.0, w = 0.5; for (int i = 0; i < 5; i++) { vec2 f = fract(a), n = floor(a); f = f * f * (3.0 - 2.0 * f); v += w * mix(mix(hash(n), hash(n + vec2(1.0, 0.0)), f.x), mix(hash(n + vec2(0.0, 1.0)), hash(n + vec2(1.0, 1.0)), f.x), f.y); a = a * 2.03 + 7.1; w *= 0.5; } return v; }
    vec3 across(vec2 at) {
      float jitter = hash(gl_FragCoord.xy + fract(time) * 61.0) - 0.5; vec3 sum = vec3(0.0);
      if (way == 1) {          // whip and roll: the camera is torn aside, both pictures smear in the direction it goes
        float e = go < 0.5 ? 8.0 * go * go * go * go : 1.0 - 8.0 * pow(1.0 - go, 4.0), fast = pow(1.0 - abs(go * 2.0 - 1.0), 1.4) * 0.34;
        for (int i = 0; i < 14; i++) { vec2 q = at + dir * (e + ((float(i) + jitter) / 13.0 - 0.5) * fast); float on = dot(q - 0.5, dir); sum += on < 0.5 ? texture2D(past, mirror_(q)).rgb : texture2D(tDiffuse, mirror_(q - dir)).rgb; }
        return sum / 14.0;
      }
      if (way == 2) {          // through a wheel or a lamp: the next shot is already inside it, and the camera flies in
        vec2 wide = vec2(aspect, 1.0), from = (at - spot.xy) * wide; float e = go * go * (0.35 + 0.65 * go), grow = mix(1.0, 2.6 / spot.z, e * e), hole = spot.z * grow * smoothstep(0.0, 0.12, go), rush = 0.05 + 0.42 * e * (1.0 - go);
        float d = length(from) / max(0.0001, hole);
        for (int i = 0; i < 10; i++) { float z = 1.0 - rush * (float(i) + jitter + 0.5) / 10.0; vec2 q = spot.xy + from * z / wide / grow; sum += texture2D(past, mirror_(q)).rgb; }
        vec3 before = sum / 10.0 * (0.45 + 0.55 * smoothstep(1.0, 1.35, d)); sum = vec3(0.0);
        vec2 middle = mix(vec2(0.5), spot.xy, 1.0 - e), base = 0.5 + (at - middle) / mix(clamp(hole * 1.5, 0.3, 1.0), 1.0, e);
        for (int i = 0; i < 6; i++) sum += texture2D(tDiffuse, mirror_(0.5 + (base - 0.5) * (1.0 - rush * 0.5 * (float(i) + jitter + 0.5) / 6.0))).rgb;
        return mix(sum / 6.0 * (0.55 + 0.45 * smoothstep(1.0, 0.8, d)), before, smoothstep(0.985, 1.01, d));
      }
      if (way == 3) {          // tyre smoke rolls over the picture and clears again on the next shot
        vec2 s = at * vec2(aspect, 1.0) * 1.5 - dir * go * 1.7; float puff = cloud(s + cloud(s * 1.7 + time * 0.4) * 1.3), side = dot(at - 0.5, dir);
        float cover = smoothstep(-0.25, 0.35, go * 3.4 - 0.75 - side + (puff - 0.5) * 1.5) * (1.0 - smoothstep(-0.3, 0.45, go * 3.4 - 2.15 - side + (puff - 0.5) * 1.7)), later = smoothstep(0.42, 0.56, go);
        vec3 under = mix(texture2D(past, mirror_(0.5 + (at - 0.5) * (1.0 - 0.14 * go))).rgb, texture2D(tDiffuse, at).rgb, later);
        return mix(under, vec3(0.80, 0.82, 0.84) * (0.5 + 0.62 * puff), clamp(cover, 0.0, 1.0));
      }
      // smear: the edge of the old shot is pulled out into long threads, the new one comes from under them
      float e = go * go * (3.0 - 2.0 * go), row = noise(at.y * 60.0) * 0.6 + noise(at.y * 210.0 + 3.0) * 0.4, x = dir.x < 0.0 ? 1.0 - at.x : at.x, edge = 1.0 - e * 1.7 * (0.75 + 0.5 * row), tail = edge + 0.55 + 0.35 * row;
      vec2 hold = vec2(dir.x < 0.0 ? 1.0 - max(0.02, edge) : max(0.02, edge), at.y);
      if (x < edge) return texture2D(past, at).rgb;
      if (x < tail) return texture2D(past, hold).rgb * (1.0 + 0.9 * row * smoothstep(0.0, 0.2, x - edge)) * (0.65 + 0.5 * row);
      return texture2D(tDiffuse, at).rgb;
    }
    void main() {
      vec2 p = vUv - 0.5;
      float wide = p.x * 2.0, frame = (0.5 - bars) * (1.0 + bulge * 0.22 * (wide * wide - 0.55)), out_ = bars > 0.001 ? smoothstep(-0.0015, 0.0015, abs(p.y) - frame) : 0.0;
      vec2 q = p;
      if (tv > 0.0) { q.y /= max(0.004, 1.0 - smoothstep(0.0, 0.55, tv)); q.x /= max(0.002, 1.0 - smoothstep(0.55, 1.0, tv)); if (abs(q.x) > 0.5 || abs(q.y) > 0.5) out_ = 1.0; }
      q *= vec2(aspect, 1.0); q = vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn));
      q *= (1.0 + bulge * 0.42 * (dot(q, q) - 0.35)) / zoom; q /= vec2(aspect, 1.0);
      if (glitch > 0.0) { float line = floor((vUv.y + time) * 24.0), tick = floor(time * 22.0); q.x += (hash(vec2(line, tick)) - 0.5) * 0.1 * glitch * step(0.62, hash(vec2(line, tick + 5.0))); }
      if (vhs > 0.0) { float roll = fract(vUv.y - time * 0.21); q.x += vhs * ((hash(vec2(floor(vUv.y * 240.0), floor(time * 30.0))) - 0.5) * 0.0035 + sin(vUv.y * 5.0 + time * 3.0) * 0.0016 + smoothstep(0.94, 1.0, roll) * 0.022 * (hash(vec2(floor(vUv.y * 120.0), floor(time * 24.0))) - 0.2)); }
      vec2 at = clamp(q + 0.5, 0.001, 0.999), off = (normalize(p + 0.0001) * 0.6 + vec2(0.8, 0.0)) * (split * 0.011 + vhs * 0.0024);
      vec3 c = vec3(texture2D(tDiffuse, at + off).r, texture2D(tDiffuse, at).g, texture2D(tDiffuse, at - off).b);
      if (way > 0) c = across(at);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      if (dusk > 0.0) { vec3 night = pow(c, vec3(1.45)) * vec3(0.62, 0.92, 0.98); float hot = smoothstep(0.08, 0.35, c.r - max(c.g, c.b)); night = mix(night, c * vec3(1.35, 0.5, 0.45), hot); c = mix(c, night * (1.05 - 0.75 * dot(p, p)), dusk); }
      if (cold > 0.0) c = mix(c, mix(vec3(l), c, 0.5) * vec3(0.93, 1.0, 1.05) * (0.72 + 0.45 * l), cold);
      c = mix(c, (mix(vec3(l), c, 1.75) + 0.07) * 1.75, over);
      // comic dots: they eat the bright parts of the picture and leave the dark car alone
      if (dots > 0.0) {
        vec2 g = vUv * vec2(aspect, 1.0) * 46.0; g = vec2(g.x * 0.866 - g.y * 0.5, g.x * 0.5 + g.y * 0.866); g.x += 0.5 * mod(floor(g.y), 2.0);
        float bright = smoothstep(0.12, 0.6, l), round_ = 0.38 * sqrt(dots) * (0.45 + 0.55 * bright), d = length(fract(g) - 0.5);
        c = mix(c, c * 0.07, smoothstep(round_ + 0.06, round_ - 0.06, d) * smoothstep(0.05, 0.3, l) * min(1.0, dots * 1.6));
      }
      c = mix(c, vec3(l) * vec3(1.02, 1.0, 0.98), mono);
      c = mix(c, vec3(l) * vec3(1.35, 0.95, 0.42) + c * 0.12, gold);
      c = mix(c, vec3(l * 1.25 + 0.05, l * 0.16, l * 0.13), red);
      if (vhs > 0.0) { c = mix(c, c * 0.9 + 0.045, vhs); c *= 1.0 - vhs * 0.13 * step(0.5, fract(gl_FragCoord.y / 3.0)); c += vhs * (hash(floor(gl_FragCoord.xy / 2.0) + floor(time * 30.0)) - 0.5) * 0.11; }
      c += scratches(vUv, streaks) * 0.55;
      c = mix(c, vec3(1.0), white + 2.0 * tv * step(0.01, tv) * smoothstep(0.75, 0.0, abs(q.x)) * smoothstep(0.35, 0.6, tv));
      c = mix(c, vec3(scratches(vUv + 0.31, streaks) * 0.8), out_);
      if (snow > 0.0) c = mix(c, vec3(hash(floor(gl_FragCoord.xy / 2.5) + floor(time * 40.0)) * (0.55 + 0.35 * sin(vUv.y * 9.0 + time * 30.0))), snow);
      c *= 1.0 - black;
      if (tear >= 0.0) {
        float opened = clamp(tear / 0.42, 0.0, 1.0), gone = clamp((tear - 0.36) / 0.64, 0.0, 1.0);
        vec4 a = half_(-1.0, vUv, opened, gone), b = half_(1.0, vUv, opened, gone), shade = max(half_(-1.0, vUv + vec2(-0.012, 0.02), opened, gone), half_(1.0, vUv + vec2(0.012, 0.02), opened, gone));
        c = mix(c * (1.0 - 0.6 * shade.a), a.rgb, a.a); c = mix(c, b.rgb, b.a);
      }
      gl_FragColor = vec4(c, 1.0);
    }`,
});
effects.enabled = false;
// Remembers the last picture before a cut, on the graphics card, so that a cut never has to wait
const past = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), copy = new FullScreenQuad(new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main() { gl_FragColor = texture2D(tDiffuse, vUv); }', depthTest: false, depthWrite: false })), plain = effects.render.bind(effects);
export const memory = { on: false };
effects.uniforms.past.value = past.texture;
effects.render = (renderer, write, read, ...rest) => {
  plain(renderer, write, read, ...rest);
  if (!memory.on) return;
  if (past.width !== read.width || past.height !== read.height) past.setSize(read.width, read.height);
  copy.material.uniforms.tDiffuse.value = read.texture;
  renderer.setRenderTarget(past);
  copy.render(renderer);
  renderer.setRenderTarget(null);
};

// ---------- what the race has to offer ----------

// samples = [{ time, speed, mode, drift, air, crash }] of your own car, about two a second
const spread = (list, used, gap = 1.6) => { const free = list.filter((x) => used.every((u) => Math.abs(u - x.time) > gap)); return (free.length ? free : list)[Math.floor(Math.random() * (free.length || list.length))]; };
function finder(samples, end) {
  const used = [], on = samples.filter((x) => !x.crash && !x.air && x.speed > 28 && x.time < end - 1.5), any = on.length ? on : samples;
  return (test) => { const good = on.filter(test), x = spread(good.length ? good : any, used); used.push(x.time); return x.time; };
}

const COMMA = (n) => Math.round(n).toLocaleString('en');

// The edit is counted in beats of its song, never in seconds, and laid on the hits that are really heard (hits.js). Every cut begins on
// a hit, a moment lands on a hit, and inside a cut the tape, the camera and the zoom surge forward on every hit.
// t = where on the tape a cut begins, beats = how long, from = its first beat, rate = how fast the tape runs, cam = which camera,
// look = its effects, word/sub = the title, say = beat on which it appears, hit = how hard the sound lands,
// peak = the instant on the tape that has to land on beat "on" of the cut, stop = where the tape freezes, on beat "freeze",
// into = how the picture gets here from the shot before: cut, whip, roll, portal, smoke, smear. It lands exactly on "from".
export const readHits = (text) => { let b = 0; return (text || '').split(' ').filter(Boolean).map((x) => ({ b: (b += parseInt(x.slice(0, -1), 36) / 100), w: +x.slice(-1) })); };
let pulse = { at: [0], w: [9] }; // the strong hits, in beats from the start of the edit
function feel(hits, long, total) {
  const at = [0], w = [9], gap = Math.max(0.42, 0.23 / long);
  for (const h of hits) {
    if (h.b > total) break;
    const last = at.length - 1;
    if (h.b - at[last] < gap) { if (last && h.w > w[last] + 1) { at[last] = h.b; w[last] = h.w; } continue; } // two hits close together: the harder one counts
    if (h.w >= 5) { at.push(h.b); w.push(h.w); }
  }
  for (let i = 1; i <= at.length; i++) { const next = at[i] ?? total + 4; if (next - at[i - 1] > 2.1) { at.splice(i, 0, at[i - 1] + 1); w.splice(i, 0, 5); } } // a quiet stretch: the tempo goes on
  pulse = { at, w };
}
const WAY = { whip: 1, roll: 1, portal: 2, smoke: 3, smear: 4 }, LASTS = { whip: 0.3, roll: 0.34, portal: 0.5, smoke: 0.75, smear: 0.36 }, LANDS = { whip: 0.62, roll: 0.62, portal: 0.92, smoke: 0.62, smear: 0.7 };
function lay(cuts, long, hits = []) {
  const total = cuts.reduce((sum, c) => sum + c.beats, 0), free = Math.max(0.35, 0.2 / long);
  feel(hits, long, total);
  const near = (b, reach, least, most) => { let best = b, score = -0.05; for (const h of hits) if (Math.abs(h.b - b) <= reach && h.b >= least && h.b <= most) { const s = h.w / 9 - (Math.abs(h.b - b) / reach) * 0.75; if (s > score) { score = s; best = h.b; } } return best; };
  let plan = 0, at = 0;
  cuts.forEach((c, i) => {
    plan += c.beats;
    c.from = at;
    const end = i === cuts.length - 1 ? total : near(plan, Math.min(0.55, c.beats * 0.45), at + free, plan + 0.55);
    if (c.on !== undefined) { const was = c.on; c.on = near(at + c.on, 0.8, at + 0.6, end - 1) - at; if (c.freeze) c.freeze += c.on - was; }
    if (c.say) c.say = near(at + c.say, 0.4, at, end - 0.4) - at;
    c.beats = end - at;
    c.long = c.beats * long;
    at = end;
  });
  cuts.forEach((c, i) => {
    const was = cuts[i - 1];
    if (!was || !WAY[c.into]) { c.into = 'cut'; c.lead = c.span = 0; return; }
    if (c.into === 'portal' && !/wheel|lamp/.test(was.cam)) c.into = 'whip'; // you can only fly through something round
    c.span = Math.min(LASTS[c.into], was.long * 0.85, c.long * 1.1) / long;
    c.lead = c.span * LANDS[c.into];
  });
  return cuts;
}
// long = seconds of one beat: a slow song gets fewer bars of four beats, so an edit always lasts about 11 to 17 seconds
const bars = (long, seconds, least, most) => Math.max(least, Math.min(most, Math.round(seconds / (4 * long))));

// Four kinds of edits, each like a kind of video people really make. A letter group = one bar of quick shots:
// [camera, beats, how it gets there, which moments of the race fit]
export const STYLES = {
  // halftone flashes, hard cuts, back and forth between the whole car and its details
  dots: { look: 'dots', show: 'cut', end: 'cut', bars: [
    [['lamp', 1, 'cut'], ['wheel', 1, 'cut', 'slide'], ['pipe', 1, 'cut', 'burn'], ['low', 1, 'cut', 'slide']],
    [['tail', 0.5, 'cut'], ['hero', 0.5, 'cut'], ['low', 1, 'cut', 'slide'], ['wheel', 0.5, 'cut', 'slide'], ['lamp', 0.5, 'cut'], ['pipe', 0.5, 'cut', 'burn'], ['hero', 0.5, 'cut']],
    [['drone', 1, 'cut', 'slide'], ['wheel', 1, 'cut'], ['lamp', 0.5, 'cut'], ['tail', 0.5, 'cut', 'burn'], ['low', 0.5, 'cut'], ['hero', 0.5, 'cut', 'slide']]] },
  // the smooth transitions: hold, then one fast pull into the next shot, through wheels and lamps
  flow: { look: 'pure', show: 'portal', end: 'whip', bars: [
    [['wheel', 1, 'whip', 'slide'], ['hero', 1.5, 'portal'], ['tail', 0.5, 'roll'], ['lamp', 1, 'whip']],
    [['low', 1, 'roll', 'slide'], ['lamp', 1, 'whip'], ['tail', 1, 'portal', 'burn'], ['wheel', 1, 'roll', 'slide']],
    [['drone', 1, 'whip', 'slide'], ['wheel', 1, 'roll'], ['low', 1, 'portal'], ['lamp', 1, 'whip']]] },
  // a dark garage look: black, teal and red, the lights snap on, the picture is torn into threads
  night: { look: 'night', show: 'smear', end: 'whip', bars: [
    [['lamp', 1, 'smear'], ['low', 1, 'whip'], ['tail', 1, 'roll', 'burn'], ['lamp', 1, 'whip']],
    [['hero', 0.5, 'cut'], ['lamp', 0.5, 'cut'], ['hero', 1, 'cut'], ['tail', 1, 'smear'], ['wheel', 1, 'whip', 'slide']],
    [['pipe', 1, 'portal', 'burn'], ['low', 1, 'smear', 'slide'], ['hero', 1, 'whip'], ['lamp', 1, 'roll']]] },
  // tyre smoke: long slides, and every shot comes out of the smoke of the one before
  smoke: { look: 'cold', show: 'smoke', end: 'smoke', bars: [
    [['drone', 2, 'smoke', 'slide'], ['wheel', 2, 'whip', 'slide']],
    [['low', 2, 'smoke', 'slide'], ['tail', 1, 'whip', 'slide'], ['pipe', 1, 'cut', 'burn']],
    [['hero', 2, 'smoke', 'slide'], ['wheel', 1, 'whip', 'slide'], ['drone', 1, 'cut', 'slide']]] },
};
// hits = readHits() of the song, style = one of STYLES, most = beats until the music ends, calm = no whirling pictures
export function planWin({ samples, moments, end, long, name, car, words, hits = [], style = 'dots', most = 99, calm = false }) {
  const look = STYLES[style] || STYLES.dots, find = finder(samples, end), cuts = [], count = Math.min(bars(long, 15.5, 5, 8), Math.max(3, Math.floor((most + 0.2) / 4)));
  const TEST = { cruise: (x) => x.speed > 45, slide: (x) => Math.abs(x.drift) > 0.2, burn: (x) => x.mode > 0 };
  const add = (cam, beats, t, more = {}) => cuts.push({ cam, beats, t, rate: style === 'dots' ? 0.55 : 0.7, hit: 0.5, side: Math.random() < 0.5 ? -1 : 1, look: look.look, ...more, into: calm ? 'cut' : more.into || 'cut' });
  const top = samples.reduce((a, b) => (b.speed > a.speed ? b : a)), big = moments.slice(0, 3).sort((a, b) => a.points - b.points); // the best one comes last
  const show = (m) => m && add('orbit', 4, m.time, { peak: m.time, on: 2, rate: 1, into: look.show, word: m.text === 'AIR' ? 'BIG AIR' : m.text, sub: m.points ? `+${COMMA(m.points)} AURA` : '', hit: 1 });
  const quick = (n) => { for (const [cam, beats, into, what = 'cruise'] of look.bars[n]) add(cam, beats, find(TEST[what]), { into, hit: beats < 1 ? 0.35 : 0.5, ...(cam === 'pipe' ? { rate: 0.4 } : cam === 'drone' ? { rate: 0.85 } : {}) }); };
  if (big.length < 3) big.unshift({ time: top.time, text: `${COMMA(top.speed * 3.6)} KM/H`, points: 0 });
  add('reveal', 4, find(TEST.cruise), { look: style === 'dots' ? 'clean' : look.look, rate: 0.5, word: car, sub: name, hit: 0, say: 2, lights: style === 'night' });
  const middle = count - 3, order = [[], ['0'], ['0', 'm'], ['0', 'm', '1'], ['0', 'm', '1', 'm'], ['0', 'm', '1', 'm', '2']][Math.min(5, middle)];
  let shown = Math.max(0, big.length - 1 - order.filter((x) => x === 'm').length);
  for (const x of order) if (x !== 'm') quick(+x); else if (shown < big.length - 1) show(big[shown++]); else quick(2);
  show(big[big.length - 1]);
  add('line', 4, end - 1.5, { look: style === 'night' || style === 'smoke' ? look.look : 'gold', into: look.end, rate: 0.75, word: '1ST', sub: words.win, hit: 1, last: true });
  return lay(cuts, long, hits);
}

export function planLose({ samples, fails, end, long, place, winner, winnerName, winnerSamples, words, title, hits = [] }) {
  const find = finder(samples, end), cuts = [], count = bars(long, 13, 4, 6), add = (cam, beats, t, more = {}) => cuts.push({ cam, beats, t, rate: 0.5, hit: 0, side: Math.random() < 0.5 ? -1 : 1, look: 'vhs', soft: true, ...more });
  const slow = samples.filter((x) => x.time > samples[0].time + 6 && !x.crash).reduce((a, b) => (b.speed < a.speed ? b : a), samples[samples.length - 1]);
  const bad = fails.slice(0, count > 4 ? 2 : 1);
  if (!bad.length) bad.push({ time: slow.time, text: `${COMMA(slow.speed * 3.6)} KM/H`, points: 0, note: 'flat out, apparently' });
  add('hero', 4, find((x) => x.speed > 40), { word: 'MAIN CHARACTER?', small: true, say: 1 });
  bad.forEach((m, i) => add('orbit', 4, m.time, { peak: m.time + 0.12, on: 1, stop: m.time + (m.crash ? 0.42 : 0.24), freeze: 2, rate: 1, word: m.text, sub: m.points ? `−${COMMA(-m.points)} AURA` : m.note, dun: true, say: 2, hit: i ? 0.6 : 0.8 }));
  if (bad.length < 2 && count > 4) add('chase', 4, find((x) => x.speed > 30), { word: 'STILL TRYING', small: true, say: 1 });
  if (count > 5) { add('wheel', 2, find((x) => Math.abs(x.drift) > 0.2)); add('low', 2, find((x) => x.speed > 40)); }
  if (winner) add('hero', 2, finder(winnerSamples, end)((x) => x.speed > 45), { of: winner, look: 'gold', word: 'HIM', sub: winnerName, hit: 1, rate: 0.6 });
  add('drone', winner ? 2 : 4, find((x) => x.speed > 25), { look: 'grey', word: 'YOU', sub: title || `${place === 2 ? '2nd' : place === 3 ? '3rd' : `${place}th`} place`, small: true, fail: true });
  add('chase', 4, Math.max(samples[0].time, end - 2.6), { look: 'sepia', word: 'TO BE CONTINUED', sub: words.lose, rate: 0.6, stop: end - 1.6, arrow: true, last: true });
  return lay(cuts, long, hits);
}

// from one hit to the next: fast right after the hit, slow before the next one
function surge(t, much = 0.7) {
  const { at } = pulse;
  let i = at.length - 1;
  while (i > 0 && at[i] > t) i--;
  const from = at[i], gap = (at[i + 1] ?? from + 1) - from, f = (t - from) / gap;
  return f < 0 || f > 1 ? t : from + gap * (much * (1 - (1 - f) ** 3) + (1 - much) * f);
}
const along = (cut, b, much) => surge(cut.from + b, much) - surge(cut.from, much);
// where the tape stands b beats into the cut
export function tapeAt(cut, b, long) {
  if (cut.peak === undefined) return cut.t + cut.rate * long * along(cut, b, cut.soft ? 0.35 : 0.65);
  const { on, peak } = cut;
  if (b < on) return peak - (on - b) * long * (b < on - 1 ? 1.15 : 1) + (b < on - 1 ? long * 0.15 : 0);
  if (cut.stop) return peak + (cut.stop - peak) * Math.min(1, (b - on) / (cut.freeze - on));
  const x = b - on; // time almost stands still for one beat, then it lets go
  return peak + long * (Math.min(1, x) * 0.24 + Math.max(0, x - 1) * 1.1);
}
// 0..1 through the cut for the camera: it moves in steps, one on each beat
export const glide = (cut, b) => clamp01(along(cut, Math.max(0, Math.min(b, cut.beats)), cut.soft ? 0.4 : 0.75) / cut.beats);
function clamp01(x) { return Math.max(0, Math.min(1, x)); }

// ---------- the effects of one cut ----------
// age = seconds since the cut, b = beats since the cut, k = 0..1 through the cut, calm = the player asked for less flashing
const u = effects.uniforms, fall = (age, long) => Math.max(0, 1 - age / long);
export function dress(cut, age, k, calm, b = 0, long = 0.5) {
  const soft = calm ? 0.25 : 1, punch = fall(age, 0.3) ** 2;
  for (const key of ['tv', 'dots', 'over', 'split', 'glitch', 'white', 'black', 'mono', 'vhs', 'red', 'snow', 'gold', 'cold', 'dusk']) u[key].value = 0;
  u.bars.value = 0.085;
  u.bulge.value = 0.35 + 0.5 * punch;
  u.zoom.value = 1.1 + 0.16 * punch + 0.05 * k;
  u.turn.value = cut.side * 0.02 * punch;
  u.streaks.value = 0.35 + 0.5 * fall(age, 0.4);
  if (cut.look === 'dots' || cut.look === 'gold') {
    const quick = cut.long < 0.45 ? 0.3 : 1; // more than three bright flashes a second can be dangerous for some people
    u.dots.value = fall(age, 0.3) * (calm ? 0.5 : 1);
    u.over.value = fall(age, 0.26) * (calm ? 0.2 : 0.9 * quick);
    u.split.value = punch * 0.75 + (cut.slowed ? 0.25 : 0.05);
    u.glitch.value = fall(age, 0.1) * soft;
    if (cut.look === 'gold') u.gold.value = 0.55 * fall(age, 0.8);
  }
  if (/pure|night|cold/.test(cut.look)) { // clean pictures: the movement does the work
    u.bars.value = cut.look === 'pure' ? 0.05 : 0.1;
    u.bulge.value = 0.12;
    u.streaks.value = 0;
    u.zoom.value = 1.05 + 0.05 * k + 0.06 * punch;
    u.turn.value = 0;
    u.split.value = 0.12 + punch * 0.4 + (cut.slowed ? 0.2 : 0);
    u.dusk.value = cut.look === 'night' ? 1 : 0;
    u.cold.value = cut.look === 'cold' ? 1 : 0;
    // the lights go on: dark, one flicker on the second hit, then everything
    if (cut.lights && !calm) { const n = pulse.at.filter((x) => x <= b + 0.01).length; u.black.value = n >= 3 || b > 3 ? Math.max(0, 0.25 - (b - (pulse.at[2] ?? 2)) * long) : n === 2 ? 0.55 + 0.35 * Math.min(1, ((b - pulse.at[1]) * long) / 0.25) : 0.93; }
  }
  if (cut.look === 'clean') { u.bulge.value = 0.3; u.zoom.value = 1.08 + 0.06 * k; u.streaks.value = 0.25; u.turn.value = 0; }
  if (/vhs|grey|sepia/.test(cut.look)) {
    u.vhs.value = 1; u.mono.value = cut.look === 'grey' ? 1 : 0.55; u.bars.value = 0; u.bulge.value = 0.3; u.streaks.value = 0.3; u.turn.value = 0;
    u.snow.value = 0.85 * fall(age, 0.16) * (calm ? 0.4 : 1); u.zoom.value = 1.08 + 0.05 * k;
  }
  if (cut.look === 'sepia') { u.mono.value = 0; u.gold.value = 0.8; u.vhs.value = 0.7; u.bars.value = 0.06; }
  // the beat itself: the picture jumps forward and falls back, hardest on the first beat of a bar
  const t = b + (cut.from || 0) + 0.01;
  let i = pulse.at.length - 1;
  while (i > 0 && pulse.at[i] > t) i--;
  const since = (t - pulse.at[i]) * long, smooth_ = /pure|cold|night/.test(cut.look) ? 0.7 : 1, kick = since >= 0 ? Math.max(0, 1 - since / 0.24) ** 2 * (0.35 + 0.65 * (pulse.w[i] / 9)) * smooth_ * (cut.soft ? 0.45 : 1) * (calm ? 0.4 : 1) : 0;
  u.zoom.value += 0.075 * kick; u.bulge.value += 0.22 * kick; u.split.value += 0.32 * kick * soft;
  // three hard zooms on the mistake, half a beat apart
  if (cut.froze >= 0) { const step = Math.min(3, 1 + Math.floor(cut.froze * 2)), age_ = (cut.froze * 2 < 3 ? (cut.froze * 2) % 1 : 9) * long * 0.5; u.zoom.value = 1.08 + step * 0.22 + 0.06 * fall(age_, 0.14); u.red.value = 0.3 + 0.18 * step; u.turn.value = cut.side * 0.03 * step; u.split.value = fall(age_, 0.16) * 1.4 * soft; }
}

// the way from the shot before into this one. b = beats since its hit (before it: negative), spot = [x, y, size] of the wheel or lamp
export function passage(cut, b, spot) {
  const go = cut.span ? (b + cut.lead) / cut.span : 1;
  u.way.value = go < 1 ? WAY[cut.into] : 0;
  if (go >= 1) return;
  u.go.value = Math.max(0, go);
  if (cut.into === 'roll') u.dir.value.set(0, 1); else u.dir.value.set(cut.side, 0);
  if (spot) u.spot.value.set(Math.max(0.12, Math.min(0.88, spot[0])), Math.max(0.15, Math.min(0.85, spot[1])), Math.max(0.06, Math.min(0.45, spot[2])));
}
