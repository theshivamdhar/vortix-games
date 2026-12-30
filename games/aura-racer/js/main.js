// The game itself: races, rules of reward, camera, effects, garage and friend rooms.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIRCUITS, HALF, INSIDE, LEVELS, WEATHER, createTrack } from './track.js';
import { ALONE, BRIEF, LONG_PAY, MODES, MOST_LAPS, PLAIN, ROOM_RULES, ROOM_TEXT, cleanRules, endless, longText, timed } from './rules.js';
import { COP_CARS, COPS, GATES, copName, createModes } from './modes.js';
import { CHAPTERS, GIFTS, MOST_STARS, allStars, bossOf, chapterOpen, current, daysLeft, finishLevel, goalText, gotOf, levelOpen, nextLevel, starCount, starPay, weekly } from './road.js';
import * as Input from './input.js';
import { CAMERAS, createRig } from './camera.js';
import { createSettings } from './settings.js';
import { chasePace, NITRO, PERFECT, SPIN, collide, createBody, createDriver, drive, pressNitro, pressSpin, putBack, shove, whirl, wrap, going, steerFor, stopNitro, think, turned, wreckCar } from './physics.js';
import { street } from './reflect.js';
import { CARS, arrived, createCar, loadCar, setFine } from './carmodels.js';
import { createCrash, loadCrash } from './crash.js';
import { loadCity } from './city.js';
import { BONUS, PAINTS, STEPS, buyCar, cleanName, design, paintOf, paintsFor, rankOf, rivalsFor, save, statsOf, store, tuneOf, tunePrice, tuneUp, wallet, pay, statsWith, tuneList } from './garage.js';
import { createShowroom } from './showroom.js';
import { LAST, LOSE, SECOND, TAKEN, THIRD, WALL, WIN, WRECK, pick } from './words.js';
import { Dj, chime, hitSound, setDj, setSound, siren, startSound, thunder, updateSound } from './sfx.js';
import { TAUNTS, emote, hush, say, shame, updateSay } from './emotes.js';
import { createRoom, joinRoom } from './net.js';
import { mapOpen, passMap, ALL_THREE, CROWN, FRESH, MISSION, RUN, WARM, day, finishDay, freshness, missions, runOfDay, streak, streakPay } from './daily.js';
import { createRecorder, follow as ghostAt, pack, passed, unpack } from './ghost.js';
import { AURAS, auraOf, createAura } from './auras.js';
import { STYLES, dress, effects, glide, memory, passage, planLose, planWin, readHits, tapeAt } from './edit.js';
import { H as FILM_H, VIDEO, W as FILM_W, createTape, drawTitle, record } from './clip.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NAMES = ['Viper', 'Nova', 'Blaze', 'Kairo', 'Zed'];
const PRIZE = [3000, 2000, 1400, 900, 600, 400]; // aura for your place
// Aura: one score for style. It fills the aura bar, and a full bar can be spent on Aura Mode.
const AURA = { second: 120, link: 60, perfect: 100, shock: 150, pass: 100, spin: 80, air: 150, start: 300, flat: 400, barrel: 500, corkscrew: 800, leap: 600, takedown: 500, driftTakedown: 1000, spinTakedown: 800, win: 2000, wrecked: -1000,
  lead: 250, comeback: 1500, revenge: 600, double: 600, triple: 1200, flyover: 400, cleanLap: 600, speed: 200, smoke: 300, disrespect: 250, photo: 800, noContest: 500, underdog: 700,
  stare: 300, noLook: 1000, driftFinish: 600, airFinish: 900, pose: 250, inches: 150, chain: 400, check: 600, checkFail: -200, survivor: 200,
  wall: -100, lostLead: -200, deadLast: -300, slowpoke: -150, empty: -50, eager: -100, twice: -500, finishedLast: -1000 };
const STUNT = { flat: 'flat spin', barrel: 'barrel roll', corkscrew: 'corkscrew' };
const COMBO_SECONDS = 5, MOST_AURA = 1000; // a stunt within five seconds of the last one raises the multiplier, up to x5
const AURA_FULL = 2000, AURA_SECONDS = 7;
const RANKS = [[-Infinity, 'Negative aura'], [0, 'NPC'], [4000, 'Main character'], [12000, 'Aura farmer'], [28000, 'Aura god'], [60000, 'Infinite aura']];
// the same titles for everything you ever earned, shown in the garage and to your friends
const LIFE = [[0, 'NPC'], [40000, 'Main character'], [250000, 'Aura farmer'], [1000000, 'Aura god'], [4000000, 'Infinite aura']];
const titleOf = (ranks, points) => ranks.filter(([least]) => points >= least).pop()[1];
// the colour your aura has: it climbs with the combo
const HEAT = [0xffffff, 0xffffff, 0x5fb4ff, 0xb46bff, 0xff4fc3, 0xffb42e];

// ---------- picture ----------

const renderer = new THREE.WebGLRenderer({ canvas: $('game'), powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.25, 6000);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { samples: 2, type: THREE.HalfFloatType }));
const picture = new RenderPass(scene, camera);
composer.addPass(picture);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.35, 3);
const lens = new ShaderPass({
  defines: { TAPS: 9 },
  uniforms: { tDiffuse: { value: null }, blur: { value: 0 }, drain: { value: 0 }, tint: { value: new THREE.Color(0, 0, 0) }, sun: { value: new THREE.Vector3(0, 0, 0) }, sunColor: { value: new THREE.Color() } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float blur; uniform float drain; uniform vec3 tint; uniform vec3 sun; uniform vec3 sunColor; varying vec2 vUv;
    void main() {
      vec2 away = vUv - vec2(0.5, 0.54);
      float edge = smoothstep(0.16, 0.75, length(away));
      vec3 color = texture2D(tDiffuse, vUv).rgb;
      if (blur > 0.0005 && edge > 0.0) {
        for (int i = 1; i < TAPS; i++) color += texture2D(tDiffuse, vUv - away * blur * edge * float(i) / float(TAPS)).rgb;
        color /= float(TAPS);
      }
      // shafts of light: brightness between here and the sun spills over buildings, trees and cars
      if (sun.z > 0.0) {
        vec2 step_ = (sun.xy - vUv) / 14.0, at = vUv + step_ * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        float light = 0.0, weight = 1.0;
        for (int i = 0; i < 14; i++) { vec3 s = texture2D(tDiffuse, at).rgb; light += min(3.0, max(0.0, dot(s, vec3(0.333)) - 1.1)) * weight; at += step_; weight *= 0.93; }
        color += sunColor * light * sun.z * 0.03 * smoothstep(1.3, 0.1, length(sun.xy - vUv));
      }
      color += tint * edge * 0.5;
      float grey = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(color, vec3(grey) * vec3(1.06, 0.98, 1.08), drain);
      color *= 1.0 - 0.32 * smoothstep(0.4, 0.9, length(away));
      gl_FragColor = vec4(color, 1.0);
    }`,
});
composer.addPass(lens);
composer.addPass(bloom);
// Only the world itself needs smooth edges. The finishing touches run in a plain picture: on a small graphics chip that saves
// almost half of the time.
bloom.setSize = ((size) => (w, h) => size(w * bloom.fine, h * bloom.fine))(bloom.setSize.bind(bloom));
bloom.fine = 1;
composer.renderTarget1.samples = 0;
composer.renderTarget1.depthBuffer = false;
// How long the graphics chip really worked on a picture. Most computers can tell; the answer comes a few pictures later.
const watch = (() => {
  const g = renderer.getContext(), ext = g.getExtension('EXT_disjoint_timer_query_webgl2'), open = [], times = [];
  let age = 0, busy = false;
  return {
    works: !!ext, times,
    forget() { age++; times.length = 0; },
    begin() { if (!ext || open.length > 5) return; const q = g.createQuery(); g.beginQuery(ext.TIME_ELAPSED_EXT, q); open.push([q, age]); busy = true; },
    end() {
      if (busy) g.endQuery(ext.TIME_ELAPSED_EXT);
      busy = false;
      while (open.length && g.getQueryParameter(open[0][0], g.QUERY_RESULT_AVAILABLE)) {
        const [q, of] = open.shift();
        if (of === age && !g.getParameter(ext.GPU_DISJOINT_EXT)) times.push(g.getQueryParameter(q, g.QUERY_RESULT) / 1e6);
        g.deleteQuery(q);
      }
      if (times.length > 60) times.shift();
    },
    get ms() { return times.length < 6 ? 0 : [...times].sort((a, b) => a - b)[times.length >> 1]; },
  };
})();
const draw = () => {
  if (picture.scene === scene && cityReady) {
    cityReady.cull(camera);
    for (const r of racers) { const near = r.holder.position.distanceToSquared(camera.position) < 500; for (const part of r.model.userData.inner || []) part.visible = near; } // seats and undersides
  }
  composer.readBuffer = composer.renderTarget2;
  composer.writeBuffer = composer.renderTarget1;
  watch.begin();
  composer.render();
  watch.end();
};
const output = new OutputPass();
// last touch, like a film grade: richer colour, more contrast, cool shadows and warm lights
output.material.fragmentShader = output.material.fragmentShader.replace(/}\s*$/, `
  vec3 c = gl_FragColor.rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.3 - 0.12 * l);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.5);
  c += vec3(-0.008, 0.002, 0.02) * (1.0 - l) + vec3(0.02, 0.008, -0.014) * l;
  gl_FragColor.rgb = clamp(c, 0.0, 1.0);
}`);
// and a sharpener: every point is compared with its four neighbours, so edges and small parts stay crisp
output.material.uniforms.texel = { value: new THREE.Vector2(1 / 1000, 1 / 1000) };
output.material.uniforms.sharp = { value: 0.3 };
output.material.fragmentShader = output.material.fragmentShader.replace('void main()', `uniform vec2 texel; uniform float sharp;
  vec3 tame(vec2 at) { vec3 c = texture2D(tDiffuse, at).rgb; return c / (1.0 + max(c.r, max(c.g, c.b))); }
  float light(vec3 c) { return sqrt(dot(c, vec3(0.299, 0.587, 0.114))); }
  vec3 soften(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
  // Looks at the four corners around a point. At an edge it blends along the edge, everywhere else it makes small parts crisper.
  vec4 crisp(vec2 at) {
    vec3 M = texture2D(tDiffuse, at).rgb, A = texture2D(tDiffuse, at - texel).rgb, B = texture2D(tDiffuse, at + vec2(texel.x, -texel.y)).rgb, C = texture2D(tDiffuse, at + vec2(-texel.x, texel.y)).rgb, D = texture2D(tDiffuse, at + texel).rgb;
    float m = light(soften(M)), nw = light(soften(A)), ne = light(soften(B)), sw = light(soften(C)), se = light(soften(D));
    float low = min(m, min(min(nw, ne), min(sw, se))), high = max(m, max(max(nw, ne), max(sw, se)));
    if (high - low < max(0.035, high * 0.09)) {
      vec3 least = min(M, min(min(A, B), min(C, D))), most = max(M, max(max(A, B), max(C, D)));
      return vec4(clamp(M + (M * 4.0 - A - B - C - D) * sharp * 0.8, least, most * 1.02), 1.0);
    }
    vec2 way = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
    float little = max((nw + ne + sw + se) * 0.03, 0.008);
    way = clamp(way / (min(abs(way.x), abs(way.y)) + little), -8.0, 8.0) * texel;
    vec3 a = 0.5 * (tame(at - way / 6.0) + tame(at + way / 6.0)), b = a * 0.5 + 0.25 * (tame(at - way * 0.5) + tame(at + way * 0.5));
    float far = light(b);
    vec3 c = far < low || far > high ? a : b;
    return vec4(c / max(0.004, 1.0 - max(c.r, max(c.g, c.b))), 1.0);
  }
  void main()`).replace('texture2D( tDiffuse, vUv )', 'crisp(vUv)');
composer.addPass(output);
composer.addPass(effects); // only on during the edit after the finish

// Graphics level: 0 low, 1 medium, 2 high. "auto" looks at the graphics card. A smooth game comes first: the menus and signs
// always stay sharp, the world behind them is drawn as finely as the graphics chip can manage 60 times a second ("share" of the
// full size), and scaled up with clean edges.
const gpu = (() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })();
let state = 'menu', cityReady = null, small = false, level = 1, saving = 0, shafts = true;
const pace = { share: { race: 1, menu: 1 }, most: 1, held: 0, slow: 0, tries: 0, first: 0, locked: false };
const place = () => (state === 'menu' ? 'menu' : 'race');
const fullSize = (at = place()) => { // a small chip also fills fewer points of the screen during a race; the browser stretches the rest
  const most = Math.min(devicePixelRatio || 1, [1.25, 1.5, 2][level]);
  return small && at === 'race' ? Math.min(most, Math.sqrt(1.25e6 / (innerWidth * innerHeight))) : most;
};
const leastShare = () => Math.min(1, Math.max(0.5, 500 / (Math.min(innerWidth, innerHeight) * fullSize())));
function setLevel() {
  small = save.graphics !== 'high' && /Intel|UHD|Iris|Mali|Adreno|PowerVR|Radeon\(TM\) Graphics|Vega/i.test(gpu) && !/Arc\(TM\) [AB]/i.test(gpu);
  level = { low: 0, medium: 1, high: 2 }[save.graphics] ?? (/NVIDIA|GeForce|Radeon RX|Arc\(TM\) [AB]|Apple M/i.test(gpu) ? 2 : 1);
  bloom.strength = level === 2 ? 0.1 : 0.2;
  setFine(level === 2);
  // a small chip starts with a size it can surely manage, or with the one that worked last time
  const known = save.sharp?.gpu === gpu && save.sharp.level === level ? save.sharp.share : 0, start = (at) => (small ? Math.min(1, Math.sqrt((at === 'race' ? 7.5e5 : 1e6) / (innerWidth * innerHeight * fullSize(at) ** 2))) : 1);
  if (lens.material.defines.TAPS !== (small ? 5 : 9)) { lens.material.defines.TAPS = small ? 5 : 9; lens.material.needsUpdate = true; }
  pace.share.race = known || start('race');
  pace.share.menu = start('menu');
  Object.assign(pace, { most: 1, held: 0, slow: 0, tries: 0, first: 0, locked: false });
  setSaving(small ? 3 : 0);
}
function setSaving(step) {
  saving = step;
  // 1: edges are smoothed afterwards instead of drawn twice. Hardly to be seen, and by far the biggest saving on a small chip
  const smooth = composer.renderTarget2, samples = level === 0 || step >= (level === 2 ? 2 : 1) ? 0 : level === 2 && step < 1 ? 4 : 2, light = small ? THREE.UnsignedInt101111Type : THREE.HalfFloatType;
  if (smooth.samples !== samples || smooth.texture.type !== light) {
    for (const t of [smooth, composer.renderTarget1]) { t.dispose(); t.texture.type = light; t.texture.format = small ? THREE.RGBFormat : THREE.RGBAFormat; }
    smooth.samples = samples;
  }
  shafts = level > 0 && step < 2;                            // 2: shafts of light, then the glow of lamps
  bloom.enabled = level > 0 && step < (level === 2 ? 3 : 2);
  bloom.fine = level === 2 ? 1 : 0.5;
  cityReady?.detail(Math.max(0, level - (step >= 3 ? 1 : 0)), small ? -1 : undefined); // 3: finer shadows
  resize();
}
function resize() {
  const full = fullSize(), ratio = full * pace.share[place()];
  renderer.setPixelRatio(full);
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(ratio);
  composer.setSize(innerWidth, innerHeight);
  if (cityReady) cityReady.share = pace.share[place()];
  output.material.uniforms.texel.value.set(1 / (innerWidth * ratio), 1 / (innerHeight * ratio));
  output.material.uniforms.sharp.value = 0.3 + 0.35 * Math.max(0, 1 - ratio / Math.min(devicePixelRatio || 1, 1.5));
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  watch.forget();
}
addEventListener('resize', resize);
setLevel();

THREE.DefaultLoadingManager.onProgress = (url, done, all) => window.loading?.progress(done / Math.max(all, 40));
renderer.domElement.addEventListener('webglcontextlost', () => window.loading.fail('The graphics card stopped the game. Reload the page to continue.'));
const startMap = CIRCUITS.find((c) => c.id === save.map && mapOpen(c.id)) || [...CIRCUITS].reverse().find((c) => mapOpen(c.id));
loadCar(startMap.formula ? save.formula : save.car).catch(() => {}); // together with the road
const city = await loadCity(renderer, scene, startMap, level === 2 ? 8 : 4);
city.thunder = thunder;
city.gentle = !save.effects;
city.shine = save.shine;
city.rain = save.rain;
cityReady = city;
city.detail(Math.max(0, level - (small ? 1 : 0)), small ? -1 : undefined);
city.share = pace.share.race;
const showroom = createShowroom(renderer);

// ---------- smoke, sparks, skid marks ----------

const dot = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.4, '#ffffff80');
  g.addColorStop(1, '#fff0');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
// smoke is torn and uneven, not a ball: many small soft blots, thinner towards the edge
const cloud = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * 7, far = Math.random() ** 0.7 * 40, r = 7 + Math.random() * 15 * (1 - far / 60), px = 64 + Math.cos(a) * far, py = 64 + Math.sin(a) * far, g = x.createRadialGradient(px, py, 0, px, py, r), tone = 205 + Math.random() * 50 | 0;
    g.addColorStop(0, `rgba(${tone},${tone},${tone},${0.24 * (1 - far / 62)})`);
    g.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
})();
// a flat cloud would be cut off in a straight line by the road, so it counts as a little closer than it is
const nearer = (shader) => { shader.vertexShader = shader.vertexShader.replace(/\}\s*$/, 'vec4 closer = projectionMatrix * vec4(mvPosition.xyz + vec3(0.0, 0.0, 1.5), 1.0); gl_Position.z = closer.z / closer.w * gl_Position.w; }'); };
const puffs = Array.from({ length: 190 }, () => {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, depthWrite: false }));
  sprite.material.onBeforeCompile = nearer;
  sprite.visible = false;
  scene.add(sprite);
  return { sprite, life: 0, full: 1, velocity: new THREE.Vector3(), from: 1, to: 1, alpha: 1 };
});
let puffAt = 0;
function puff(position, color, { life = 0.7, from = 0.5, to = 2.6, alpha = 0.3, glow = false, spread = 1, rise = 1 } = {}) {
  const p = puffs[puffAt++ % puffs.length];
  Object.assign(p, { life, full: life, from, to, alpha, turn: (Math.random() - 0.5) * 1.6 });
  p.sprite.material.map = glow ? dot : cloud;
  p.sprite.material.rotation = glow ? 0 : Math.random() * 6.3;
  p.velocity.set((Math.random() - 0.5) * spread * 3, Math.random() * rise * 2, (Math.random() - 0.5) * spread * 3);
  p.sprite.position.copy(position);
  p.sprite.material.color.set(color);
  p.sprite.material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending;
  p.sprite.visible = true;
  return p;
}
function updatePuffs(dt) {
  for (const p of puffs) {
    if (p.life <= 0) continue;
    p.life -= dt;
    const k = 1 - Math.max(0, p.life / p.full);
    p.sprite.position.addScaledVector(p.velocity, dt);
    if (p.sprite.material.map === cloud) { p.sprite.material.rotation += p.turn * dt; p.velocity.multiplyScalar(1 - Math.min(1, dt * 1.4)); }
    p.sprite.scale.setScalar(p.from + (p.to - p.from) * k ** 0.7);
    p.sprite.material.opacity = p.alpha * (1 - k);
    p.sprite.visible = p.life > 0;
  }
}
const skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.38, depthWrite: false }), 700);
skids.count = 0;
skids.frustumCulled = false;
skids.renderOrder = 2;
scene.add(skids);
let skidAt = 0;
const dummy = new THREE.Object3D();

// ---------- race state ----------

save.rules = cleanRules(save.rules);
let circuit = startMap.id, track = createTrack(circuit, save.rules.hard);
// live = the rules of the race that is running, hostRules = what the owner of the room has chosen
let live = { ...PLAIN }, hostRules = { ...PLAIN }, field = 0;
const insane = (id = circuit) => !!save.hardWins?.[id]; // the last difficulty opens with a win on Hard, map by map
const soloRules = () => ({ ...PLAIN, mode: save.rules.mode, laps: save.rules.laps, hard: insane() ? save.rules.hard : Math.min(2, save.rules.hard), sky: save.rules.sky });
let quest = null, outcome = null; // the event of the Aura Road that is being driven, and what came of it
const clocked = () => timed(live.mode), open_ = () => endless(live.mode, room), alone = () => ['rush', 'duel'].includes(live.mode);
const chosen = () => (!room ? soloRules() : room.host ? { ...save.rules, mode: ALONE.has(save.rules.mode) ? 'race' : save.rules.mode } : hostRules);
const distance = () => (clocked() || open_() ? Infinity : track.length * live.laps);
const limit = () => live.laps * 60; // an aura battle ends by the clock
city.build(track);
let raceExposure = renderer.toneMappingExposure;
let racers = [], me = null, room = null, shown = startMap.formula ? save.formula : save.car;
let trying = ''; // an aura you look at in the garage
let time = 0, countdown = 0, slow = 0, shot = null, flash = 0, lastAura = -99, earned = {}, auraTotal = 0, auraBar = 0;
let tempo = 1, hitStop = 0, tail = null; // tail = where a film camera stood, so that the race camera can glide back from there
let combo = 0, comboLeft = 0, startTap = 9, snapCard = null;
let panel = false, played = 0, finishIn = 0; // panel = pause menu open, played = seconds that do not count while paused
const frozen = () => panel && state !== 'menu' && !room; // friends share one race, so there the world goes on
const profiles = new Map(); // online: player id -> { car, paint }
// a borrowed car: for a friend's ghost (kind 'ghost') and for the run of the day (kind 'run'). Otherwise you drive your own.
let special = null, ghost = null, recorder = createRecorder();
const tape = createTape();
// On a Formula circuit only Formula cars race, everywhere else only the others: so there are two cars you have chosen
const onFormula = (id = circuit) => !!CIRCUITS.find((c) => c.id === id)?.formula;
const myCar = () => (onFormula() ? save.formula : save.car);
const ride = () => special || { car: myCar(), paint: paintOf(myCar()), stats: statsOf(myCar()) };

// a flame: three crossed sheets with a soft picture of fire on them, white-hot at the pipe
const FLAME_SHAPE = (() => {
  const sheets = [0, 1, 2].map((i) => new THREE.PlaneGeometry(1.5, 0.34).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, 0, 0.72).rotateZ((i * Math.PI) / 3));
  return mergeGeometries(sheets);
})();
const FLAME_MAP = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d'), image = x.createImageData(256, 64);
  for (let i = 0; i < 256; i++) for (let j = 0; j < 64; j++) {
    const t = i / 255, y = Math.abs(j / 31.5 - 1), wide = 0.34 + 0.5 * Math.sqrt(t) * (1 - t) * 1.6, body = Math.max(0, 1 - (y / wide) ** 2) * (1 - t) ** 1.3 * Math.min(1, t * 18), core = Math.max(0, 1 - (y / (wide * 0.45)) ** 2) * (1 - t) ** 4;
    image.data.set([body * 200 + core * 255, body * 150 + core * 255, body * 150 + core * 255, 255], (j * 256 + i) * 4);
  }
  x.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(c);
})();

// Light trails behind the tail lights: red in the evening, the colour of the nitro when boosting, gold in Aura Mode.
const TRAIL = 22;
function makeTrail() {
  const g = new THREE.BufferGeometry(), index = [];
  for (const side of [0, 1]) for (let i = 0; i < TRAIL - 1; i++) { const a = (side * TRAIL + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 12), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 12), 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, points: [[], []], left: 0, power: 0, color: new THREE.Color(0xff1a10) };
}
const trailColor = new THREE.Color(), across = new THREE.Vector3();
function updateTrail(r, dt) {
  const t = r.trail, going = r.speed > 12 && !r.crash && state !== 'menu', wantPower = !going ? 0 : (r.glow ? 1.1 : r.mode ? 0.55 : r.drift ? 0.4 : city.night * 0.14) * (r === me ? 0.6 : 1) * (r.mode || r.glow ? 1 : 0.4 + 0.6 * save.shine);
  t.power += (wantPower - t.power) * Math.min(1, dt * 6);
  t.color.lerp(trailColor.set(r.glow ? 0xffb63a : r.mode ? FLAME[r.mode] : 0xff1a10), Math.min(1, dt * 8));
  t.mesh.visible = t.power > 0.02;
  t.left -= dt;
  const [up, out] = r.model.userData.tail, fresh = t.left <= 0;
  if (fresh) t.left = 0.016;
  for (const side of [0, 1]) {
    const list = t.points[side], p = fresh || !list.length ? new THREE.Vector3() : list[0];
    p.set((side ? 1 : -1) * out, up - 0.62, r.model.userData.length / 2 + 0.02).applyMatrix4(r.body.matrixWorld);
    if (fresh || !list.length) { list.unshift(p); if (list.length > TRAIL) list.pop(); }
    if (list.length > 1 && list[0].distanceTo(list[1]) > 12) list.length = 1; // the car was moved
    if (!t.mesh.visible) continue;
    const pos = t.mesh.geometry.attributes.position, col = t.mesh.geometry.attributes.color;
    for (let i = 0; i < TRAIL; i++) {
      const q = list[Math.min(i, list.length - 1)], next = list[Math.min(i + 1, list.length - 1)], at = (side * TRAIL + i) * 2;
      across.subVectors(next, q).cross(tmp.subVectors(camera.position, q)).normalize().multiplyScalar((r.glow ? 0.045 : 0.026) * (1 - 0.6 * (i / TRAIL)));
      pos.setXYZ(at, q.x - across.x, q.y - across.y, q.z - across.z);
      pos.setXYZ(at + 1, q.x + across.x, q.y + across.y, q.z + across.z);
      const k = t.power * (1 - i / (TRAIL - 1)) ** (r === me ? 3.5 : 1.6);
      col.setXYZ(at, t.color.r * k, t.color.g * k, t.color.b * k);
      col.setXYZ(at + 1, t.color.r * k, t.color.g * k, t.color.b * k);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }
}
// pools of light on the road: headlights in front, tail lights behind, gold under the car in Aura Mode
const POOL_SHAPES = [new THREE.PlaneGeometry(6.5, 17).rotateX(-Math.PI / 2).translate(0, 0, -10), new THREE.PlaneGeometry(3.4, 5.5).rotateX(-Math.PI / 2).translate(0, 0, 3.6), new THREE.PlaneGeometry(6.5, 9).rotateX(-Math.PI / 2)];
const POOL_COLORS = [0xdfe9ff, 0xff1a08, 0xffb030];

function makeRacer(id, name, kind, carId, paint, grid, stats = kind === 'me' ? statsOf(carId) : design(carId).stats) {
  const holder = new THREE.Group(), body = new THREE.Group(), model = createCar(carId, paint, kind === 'me');
  model.position.y = -0.62; // roll around the middle of the car
  body.position.y = 0.62;
  body.add(model);
  holder.add(body);
  const [pipeUp, pipeOut] = model.userData.pipes;
  const flames = [-pipeOut, pipeOut].map((x) => {
    const flame = new THREE.Mesh(FLAME_SHAPE, new THREE.MeshBasicMaterial({ map: FLAME_MAP, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    flame.position.set(x, pipeUp - 0.62, model.userData.length / 2 - 0.05);
    body.add(flame);
    return flame;
  });
  const pools = POOL_SHAPES.map((shape, i) => {
    const pool = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: dot, color: POOL_COLORS[i], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.position.y = 0.05;
    pool.renderOrder = 3;
    holder.add(pool);
    return pool;
  });
  scene.add(holder);
  const veil = createAura(kind === 'me' ? trying || save.look : kind === 'remote' ? profiles.get(id)?.look : 'none', model);
  veil.group.position.y = -0.6;
  body.add(veil.group);
  return Object.assign(createBody(stats, grid), { veil, id, carId, name, kind, holder, body, model, flames, pools, trail: makeTrail(), aura: 0, paint, mind: createDriver(0.9), finished: 0, hinge: 0, sus: { p: 0, pv: 0, r: 0, rv: 0, y: 0, yv: 0, speed: 0 }, crash: null });
}

// With friends, a better car helps only a little, so nobody has already won in the garage.
function fair(stats) {
  const even = track.formula ? { top: 106, accel: 40, grip: 62, nitro: 1.14 } : { top: 86, accel: 23, grip: 37, nitro: 1.12 };
  return Object.fromEntries(Object.keys(even).map((k) => [k, even[k] + (stats[k] - even[k]) * 0.2]));
}

function clearRacers() {
  closeEdit();
  for (const c of wrecks) c.dispose();
  wrecks.length = 0;
  for (const r of racers) drop(r);
  if (ghost) { drop(ghost); ghost.tag.material.map.dispose(); ghost.tag.material.dispose(); }
  racers = [];
  me = ghost = null;
}
function drop(r) {
  r.crash?.dispose();
  r.holder.removeFromParent();
  r.model.userData.paint.dispose();
  r.veil.dispose();
  for (const f of [...r.flames, ...r.pools, r.trail.mesh]) f.material.dispose();
  scene.remove(r.trail.mesh);
  r.trail.mesh.geometry.dispose();
}

// The ghost of a friend: a car of light that nobody can touch.
const GHOST_LOOK = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec3 at, up; varying float high; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); at = -m.xyz; up = normalMatrix * normal; high = position.y; gl_Position = projectionMatrix * m; }',
  fragmentShader: 'uniform float time; varying vec3 at, up; varying float high; void main() { float rim = pow(1.0 - abs(dot(normalize(at), normalize(up))), 1.6); gl_FragColor = vec4(vec3(0.35, 0.75, 1.0) * (0.06 + rim * 0.9) * (0.8 + 0.2 * sin(high * 70.0 - time * 7.0)), 1.0); }' });
function makeGhost(run) {
  const r = makeRacer(99, run.name, 'ghost', run.car, run.paint, 0), c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = 512; c.height = 96;
  x.font = 'italic 800 62px Bahnschrift, "Segoe UI", Roboto, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#000'; x.shadowBlur = 10; x.fillStyle = '#9fdcff'; x.fillText(run.name, 256, 50, 490);
  r.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false }));
  r.tag.scale.set(3.4, 0.64, 1);
  r.tag.position.y = (r.model.userData.height || 1.3) + 0.75;
  r.holder.add(r.tag);
  r.run = run;
  for (const o of [...r.flames, ...r.pools]) o.visible = false;
  return r;
}
let ghostLead = null;
function moveGhost(dt) {
  if (!ghost || state === 'menu') return;
  ghostAt(ghost.run, time, ghost);
  ghost.safe = ghost.mode = 0;
  const over = time > ghost.run.time + 0.4;
  pose(ghost, 0);
  for (const w of ghost.model.userData.wheels) w.spin.rotation.x += (ghost.speed / ghost.model.userData.radius) * dt;
  for (const o of [...ghost.flames, ...ghost.pools, ghost.trail.mesh]) o.visible = false;
  ghost.model.traverse((o) => { if (o.isMesh && o.material !== GHOST_LOOK) { o.material = GHOST_LOOK; o.castShadow = o.receiveShadow = false; } else if (o.isSprite) o.visible = false; });
  if (ghost.model.userData.under) ghost.model.userData.under.visible = false;
  GHOST_LOOK.uniforms.time.value = time;
  ghost.holder.visible = !shot && !over && ghost.holder.position.distanceTo(camera.position) > 5.2;
  const t = passed(ghost.run, me.s);
  ghostLead = state === 'racing' && t !== null ? time - t : ghostLead;
}

function useCircuit(id, hard, sky = '') {
  if (track.key === `${id}${hard}${sky}`) return;
  track = createTrack(id, hard, sky);
  circuit = track.id;
  city.build(track);
  raceExposure = renderer.toneMappingExposure;
  drawMap();
}

function setupRace(circuitId, ids, rules = live) {
  clearRacers();
  showroom.clear();
  closeSheets();
  live = rules;
  useCircuit(circuitId, live.hard, live.sky);
  modes.clear();
  for (const b of track.bottles) b.taken = 0;
  for (const p of track.panes) p.broken = 0;
  if (ids) special = null;
  const mine = ride();
  if (!ids) {
    const paints = PAINTS.filter((p) => p !== mine.paint).sort(() => Math.random() - 0.5);
    // every map has its own rivals; on a map you have not beaten yet they ease off a little after each try, so nobody gets stuck
    const mercy = save.passed[track.id] ? 0 : Math.min(4, save.tries?.[track.id] || 0), [pace, brave] = track.rivals, grade = LEVELS[live.hard];
    if (live.mode === 'chase') racers = Array.from({ length: COPS }, (_, i) => { const id = COP_CARS[i % COP_CARS.length], r = makeRacer(i + 1, copName(i), 'ai', id, i % 2 ? 0xe9ebee : 0x101216, i, { ...design(id).stats, grip: Math.max(mine.stats.grip, 40) }); r.cop = true; r.mind = createDriver(0.7, brave + 0.25); return r; });
    else if (live.mode === 'duel') {
      const [name, car, like] = bossOf(track.id), id = arrived.has(car) ? car : mine.car, k = [0.955, 0.98, 0.995, 1.01][live.hard] - mercy * 0.012;
      racers = [Object.assign(makeRacer(1, name, 'ai', id, design(id).paint, 0, Object.fromEntries(Object.entries(mine.stats).map(([key, v]) => [key, v * k]))), { mind: createDriver(0.9 + live.hard * 0.03, brave + grade.brave + 0.12 - mercy * 0.09, like), boss: true })];
    } else racers = rivalsFor(mine.car, CARS.filter((c) => arrived.has(c.id)), NAMES.length, save.level, mine.stats, pace + grade.pace - mercy * 0.012).map(({ car, stats }, i) => {
      const r = makeRacer(i + 1, NAMES[i], 'ai', car.id, Math.random() < 0.5 ? car.paint : paints[i], i, stats);
      r.mind = createDriver(clamp(0.32 + i * 0.1 + save.level * 0.03, 0, 0.98), brave + grade.brave + Math.min(12, save.level) * 0.005 - mercy * 0.09, NAMES[i]);
      r.mind.angry *= 0.45 + save.level * 0.03; // beginners are left alone more often
      return r;
    });
    me = makeRacer(0, 'You', 'me', mine.car, mine.paint, live.mode === 'duel' ? 1 : 5, mine.stats);
    racers.push(me);
  } else {
    racers = ids.map((id, grid) => {
      const known = profiles.get(id) || { car: 'kumo', paint: PAINTS[id % PAINTS.length], formula: 'corsa', formulaPaint: PAINTS[id % PAINTS.length] }, p = track.formula ? { ...known, car: known.formula, paint: known.formulaPaint } : known;
      return id === room.id ? makeRacer(id, 'You', 'me', myCar(), paintOf(myCar()), grid, live.equal ? fair(statsOf(myCar())) : statsOf(myCar())) : makeRacer(id, p.name || `Player ${id + 1}`, 'remote', p.car, p.paint, grid);
    });
    me = racers.find((r) => r.kind === 'me');
    if (live.mode === 'chase') for (const r of racers) { r.cop = r.id === live.cop; r.lives = 3; }
  }
  field = racers.length;
  if (special?.ghost) ghost = makeGhost(special.ghost);
  ghostLead = null;
  recorder = createRecorder();
  tape.start(racers);
  for (const r of racers) r.safe = r.kind === 'ai' ? 0 : 2; // rivals can be wrecked from the first second
  time = auraTotal = auraBar = slow = finishIn = combo = comboLeft = 0;
  startTap = 9;
  closePanel();
  hints = save.tips && (save.taught || 0) < 2 ? [...HINTS] : [];
  $('hint').textContent = '';
  save.races++;
  store();
  lastAura = -99;
  earned = {};
  countdown = 3.999;
  driftMode = driftHeld = gasHeld = brakeHeld = backHeld = false;
  driftFor = lazy = 0;
  rig.reset();
  document.body.classList.toggle('pedals', phone && !autoGas());
  lane = 0;
  gloom = 0;
  story = newStory();
  $('modeNote').hidden = live.mode === 'race';
  $('modeNote').style.setProperty('--fill', 0);
  $('clock').hidden = clocked() || open_();
  $('standings').hidden = !save.list || live.mode === 'rush';
  $('standings').replaceChildren();
  $('tail').replaceChildren();
  const brief = room && live.mode === 'chase' ? null : BRIEF[live.mode];
  $('brief').hidden = !brief;
  if (brief) $('brief').replaceChildren(element('small', { textContent: MODES[live.mode][0] }), element('b', { textContent: brief[0] }), element('span', { textContent: brief[1] }), element('em', { textContent: brief[2] }));
  document.body.dataset.mode = live.mode;
  outcome = null;
  $('map').hidden = !save.radar;
  shot = null;
  skids.count = skidAt = 0;
  state = 'countdown';
  freshPace();
  $('menu').hidden = $('results').hidden = true;
  $('hud').hidden = false;
  $('of').textContent = `/${racers.length}`;
  modes.start();
  startShow();
  startSound();
  Music.race(show ? show.long : 0);
  document.body.classList.remove('home');
  $('shame').hidden = true;
  snapCamera = true;
}

// ---------- the film before the start ----------
// Every car really drives through the picture; afterwards all of them stand on the grid again.
let show = null;
const SHOW = {
  // [metres before the line at the start of the shot, speed, camera(car, progress) -> eye s, n, up, look s, n, up, lens]
  nose: [-150, 62, (r, k) => [r.s + 5.4 + k * 2.2, r.n - 1.5 + k * 1.2, 0.5 + k * 0.3, r.s, r.n, 0.65, 42]],
  slide: [-120, 48, (r, k) => [r.s + 4.5 - k * 7, r.n - 5.2, 0.7 + k * 0.5, r.s, r.n, 0.6, 46]],
  wheel: [-70, 58, (r, k) => [r.s - 2.6 + k * 1.4, r.n - 2.1, 0.55, r.s + 3, r.n - 0.6, 0.55, 58]],
  pass: [-95, 66, (r, k, at) => [at + 52, -7.6, 0.7, r.s + 4, r.n, 0.7, 34 + Math.abs(k - 0.5) * 16]],
  high: [-60, 40, (r, k) => [r.s - 13 + k * 5, r.n * 0.3, 5.4 - k * 3.2, r.s + 12, 0, 0.4, 52]],
};
function startShow() {
  show = null;
  if (!save.shots || !save.intro || ghost) return;
  const others = racers.filter((r) => r !== me), best = [...others].sort((a, b) => rankOf(b.stats) - rankOf(a.stats)), cuts = [];
  const mine = `${save.name || 'You'}  ·  ${titleOf(LIFE, save.aura)}`;
  cuts.push({ cam: 'pass', of: me, all: true, long: 1.5, name: CIRCUITS.find((x) => x.id === track.id).name, text: `${MODES[live.mode][0]}  ·  ${LEVELS[live.hard].name}` });
  for (const [i, r] of best.slice(0, 5).entries()) cuts.push({ cam: ['nose', 'slide', 'wheel'][i % 3], of: r, long: others.length < 3 ? 1.2 : 0.72, name: r.name, text: r.cop ? 'Police' : r.boss ? `Boss of this map  ·  ${design(r.carId).name}` : design(r.carId).name });
  cuts.push({ cam: 'slide', of: me, drift: true, long: 1.25, name: design(me.carId).name, text: mine });
  cuts.push({ cam: 'nose', of: me, fire: true, long: 1.05, name: design(me.carId).name, text: mine });
  cuts.push({ cam: 'high', of: me, all: true, long: 1.0, grid: true });
  show = { cuts, i: -1, age: 0, now: null, long: cuts.reduce((s, x) => s + x.long, 0), left: 0, home: racers.map((r) => [r, r.s, r.n, r.off, r.route]) };
  for (const r of racers) { r.off = false; r.route = 0; } // the police wait out of sight, but the film shows them
  show.left = show.long;
  $('skipShow').hidden = !!room;
  nextShot();
}
function nextShot() {
  const x = show.now = show.cuts[++show.i];
  if (!x) return endShow();
  show.age = 0;
  const [from, speed] = SHOW[x.cam], r = x.of;
  for (const [o, s, n] of show.home) {
    Object.assign(o, { s, n, speed: 0, yaw: 0, travel: 0, steer: 0, drift: 0, mode: 0, pull: 0, side: 0 });
    o.holder.visible = o === r || !!x.all;
    if (x.grid) continue;
    if (o === r || x.all) Object.assign(o, { s: from + (o === r ? 0 : s - r.s), speed, n: o === r && !x.all ? 1.5 : n });
    o.film = o === r || !!x.all;
  }
  x.at = r.s;
  if (x.drift) Object.assign(r, { drift: 1, driftTime: 1, yaw: 0.62, travel: 0.05, steer: 1 });
  if (x.fire) r.mode = 2;
  $('introName').textContent = x.name || '';
  $('introRank').textContent = x.text || '';
  $('intro').className = x.of === me && !x.all ? 'mine' : ''; void $('intro').offsetWidth; $('intro').classList.add('in');
  for (const b of track.bottles) b.taken = 9; // not in the picture
  if (show.i) Dj.cut(x.of === me ? 0.75 : 0.5);
  flash = x.of === me ? 0.4 : 0.22;
}
function runShow(dt) {
  const x = show.now;
  show.age += dt; show.left -= dt;
  for (const [o] of show.home) if (o.speed) { o.s += o.speed * dt; if (x.drift && o === x.of) { o.yaw = 0.62 + Math.sin(show.age * 5) * 0.08; o.n -= dt * 0.8; } }
  if (show.age >= x.long) nextShot();
}
const x_ = () => show.now;
function filmShow() {
  for (const [o] of show.home) o.holder.visible = !!x_().all || o === x_().of;
  const x = show.now, k = Math.min(1, show.age / x.long), [es, en, eu, ls, ln, lu, lens_] = SHOW[x.cam][2](x.of, k, x.at);
  track.place(es, clamp(en, 0.8 - HALF, HALF - 0.8), eu, eye); track.place(ls, ln, lu, look);
  return camera.aspect < 1 ? lens_ * 1.4 : lens_;
}
function endShow(skipped) {
  if (!show) return;
  if (skipped === true) { if (room || show.long - show.left < 0.35) return; Music.hurry(show.left); }
  for (const [r, s, n, off, route] of show.home) { Object.assign(r, { s, n, off, route, speed: 0, yaw: 0, yawRate: 0, travel: 0, steer: 0, drift: 0, driftTime: 0, mode: 0, pull: 0, side: 0, was: 0 }); r.holder.visible = !off; }
  for (const b of track.bottles) b.taken = 0;
  show = null;
  skids.count = skidAt = 0;
  $('skipShow').hidden = true;
  countdown = 3.001;
  flash = 0.45;
}
$('skipShow').onclick = () => endShow(true);

// ---------- moments and rewards ----------

let momentTimer, gloom = 0; // gloom = the picture loses its colour after something embarrassing
function moment(text, ms = 1200, kind = '') {
  $('moment').textContent = text;
  $('moment').className = `show ${kind}`;
  clearTimeout(momentTimer);
  momentTimer = setTimeout(() => $('moment').classList.remove('show'), ms);
}
let toastTimer;
function toast(text, ms = 3200) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), ms);
}
function feed(text, bad) {
  if (!$('results').hidden) return;
  const line = document.createElement('div');
  if (bad) line.className = 'bad';
  line.textContent = text;
  $('feed').append(line);
  setTimeout(() => line.remove(), 2600);
}
const earn = (what, n = 1) => { earned[what] = (earned[what] || 0) + n; };
const WORTH = [1, 1, 1.25, 1.5, 1.75, 2]; // what a combo of 1 to 5 multiplies by
const STORY = new Set(['from last to first', 'took the lead', 'speed demon', 'clean lap', 'smoke show', 'revenge', 'double takedown', 'takedown streak', 'disrespect', 'victory', 'photo finish', 'no contest', 'beat a stronger car', 'perfect start', 'stare down', 'no look finish', 'drift finish', 'flying finish', 'aura check', 'still in', 'aura stolen']);
function gain(points, why, final) {
  if (!me.finished || final) { earn(`+${why}`); if (points >= 100 && !/victory|contest|stronger|clean lap|start|photo|finish|check|still in|stolen/.test(why)) tape.mark(STORY.has(why) ? points : points * WORTH[Math.min(5, combo + 1)], why.replace(/^drift .*s$/, 'drift').toUpperCase(), /flat spin|barrel roll|corkscrew|^air$/.test(why) || track.leaps.some((l) => l.name.toLowerCase() === why) ? 0.9 : 0); if (points <= -100) tape.mark(points, why.toUpperCase()); }
  if (me.finished && !final) return; // the score is final at the line
  if (points > 0) {
    const call = final ? 1 : modes.call(why);
    if (call > 1) { points *= call; why += `  CALL ×${call}`; }
    if (time - (gain.last ?? -9) > 0.15) { combo = Math.min(5, combo + 1); if (combo === 5) earn('combo'); } // two rewards for one trick count once
    gain.last = time;
    comboLeft = COMBO_SECONDS;
    if (!STORY.has(why)) points *= WORTH[combo];
  } else combo = comboLeft = 0;
  points = Math.round(points / 10) * 10;
  if (!points) return;
  if (combo > 1 && points > 0 && !STORY.has(why)) why += `  ×${WORTH[combo]}`;
  const rank = titleOf(RANKS, auraTotal);
  auraTotal += points;
  if (me) me.aura = auraTotal;
  if (points > 0 && titleOf(RANKS, auraTotal) !== rank) { $('rankUp').textContent = titleOf(RANKS, auraTotal); $('rankUp').classList.remove('show'); void $('rankUp').offsetWidth; $('rankUp').classList.add('show'); }
  if (!me.glow) auraBar = clamp(auraBar + points / AURA_FULL, 0, 1);
  feed(`${points > 0 ? '+' : '−'}${Math.abs(points).toLocaleString('en')} AURA  ${why}`, points < 0);
  $('aura').classList.remove('bump', 'sad');
  void $('aura').offsetWidth;
  $('aura').classList.add(points < 0 ? 'sad' : 'bump');
}
// An embarrassing moment: aura goes down, the colours drain and dark smoke hangs over the car.
function lose(what, words, why = words.toLowerCase()) {
  const points = AURA[what];
  gain(points, why, what === 'finishedLast');
  if (points > -100) return;
  moment(words, 1500, 'bad');
  gloom = Math.max(gloom, clamp(-points / 700, 0.35, 1));
  if (points <= -300) Dj.sad(points <= -500 ? 1 : 0.5); else Dj.fail();
}
// What happened so far in this race. The big stories (comebacks, revenge, a lead thrown away) come from here.
const newStory = () => ({ place: 0, seen: 0, seenFor: 0, last: false, lead: -99, lost: -99, tail: -99, fast: 0, slow: 0, lap: 0, clean: true, takedowns: 0, takedownAt: -99, brawl: -99, killer: null, wreckedAt: -99, wall: -99, empty: -99, boast: -99, speedAt: -99, stare: 0, stareAt: -99, close: 0, closeAt: -99, posed: false, chain: 0, chainAt: -99, check: { at: 24 + Math.random() * 26, until: 0, from: 0 } });
let story = newStory();
function follow(dt) {
  if (!canPlay() || me.wreck > 0) return;
  const place = order().indexOf(me) + 1, S = story;
  if (place === S.seen) S.seenFor += dt; else { S.seen = place; S.seenFor = 0; }
  if (S.seenFor > 0.7 && place !== S.place) {
    const was = S.place;
    S.place = place;
    if (was && time > 9 && racers.length > 2 && ['race', 'knockout', 'aura'].includes(live.mode)) {
      if (place === 1 && time - S.lead > 14) {
        S.lead = time;
        if (S.last) { S.last = false; gain(AURA.comeback, 'from last to first'); aura(me, 'FROM LAST TO FIRST', 1.1); Dj.horn(); }
        else { gain(AURA.lead, 'took the lead'); moment('TOOK THE LEAD', 1300, 'gold'); Dj.impact(0.6); }
      } else if (was === 1 && time - S.lost > 14) { S.lost = time; lose('lostLead', 'DETHRONED', 'lost the lead'); }
      else if (place === racers.length && time > 18 && time - S.tail > 30) { S.tail = time; lose('deadLast', pick(LAST), 'dead last'); }
    }
  }
  if (place === racers.length && time > 14) S.last = true;
  const quick = me.speed / me.stats.top;
  S.fast = quick > 1.24 ? S.fast + dt : 0;
  if (S.fast > 2.6 && time - S.speedAt > 20) { S.speedAt = time; S.fast = 0; gain(AURA.speed, 'speed demon'); moment(`${Math.round(me.speed * (save.miles ? 2.237 : 3.6))} ${save.miles ? 'MPH' : 'KM/H'}`, 1100, 'gold'); }
  S.slow = quick < 0.42 && time > 8 && !me.safe ? S.slow + dt : 0;
  if (S.slow > 2.4) { S.slow = -12; lose('slowpoke', 'SUNDAY DRIVER'); }
  const lap = Math.floor(me.s / track.length);
  if (lap > S.lap) { S.lap = lap; if (S.clean && track.length * lap < distance()) { gain(AURA.cleanLap, 'clean lap'); moment('CLEAN LAP', 1200, 'gold'); } S.clean = true; }
  // looking back at somebody who cannot catch you
  const chaser = place === 1 && looksBack() && racers.find((o) => o !== me && !o.out && me.s - o.s > 4 && me.s - o.s < 34);
  S.stare = chaser ? S.stare + dt : 0;
  if (S.stare > 0.8 && time - S.stareAt > 20) { S.stareAt = time; S.stare = 0; gain(AURA.stare, 'stare down'); moment(`STARED DOWN ${chaser.name.toUpperCase()}`, 1400, 'gold'); }
  // a slide a hand's width from the wall
  S.close = me.drift && !me.air && track.half(me.s, me.route) - 1.05 - Math.abs(me.n) < 1 ? S.close + dt : 0;
  if (S.close > 0.45 && time - S.closeAt > 12 && time - S.wall > 1.5) { S.closeAt = time; S.close = 0; gain(AURA.inches, 'inches from the wall'); moment('INCHES', 1000, 'gold'); }
  if (!me.air) S.posed = false;
  auraCheck(S.check);
}
// Once in a race, without a warning: ten seconds to show some style.
const CHECK = 500;
function auraCheck(c) {
  if (c.done || hints.length) return;
  if (!c.until) {
    if (time < c.at || live.mode !== 'race' || distance() - me.s < 1100 || (clocked() && limit() - time < 14)) return;
    c.until = time + 10;
    c.from = auraTotal;
    Dj.horn();
    moment('AURA CHECK', 1700, 'gold');
  }
  const got = auraTotal - c.from, left = c.until - time;
  $('hint').textContent = `Aura check: ${Math.max(0, CHECK - got)} more in ${Math.max(0, Math.ceil(left))} s`;
  if (got < CHECK && left > 0) return;
  c.done = true;
  $('hint').textContent = '';
  if (got >= CHECK) { gain(AURA.check, 'aura check'); moment('AURA CHECK PASSED', 1500, 'gold'); Dj.impact(0.7); } else lose('checkFail', 'AURA CHECK FAILED', 'aura check failed');
}
function wrecked(by) {
  const twice = time - story.wreckedAt < 26;
  Object.assign(story, { wreckedAt: time, killer: by || null, clean: false });
  modes.wrecked();
  if (room && live.mode === 'chase' && by?.cop && !me.cop) { me.lives--; room.send({ type: 'caught', lives: me.lives }); if (me.lives <= 0) { room.send({ type: 'out', target: me.id }); setTimeout(() => state === 'racing' && throwOut(me), 900); } else feed(`${me.lives} ${me.lives === 1 ? 'life' : 'lives'} left`, true); }
  gain(AURA.wrecked, 'wrecked');
  gloom = 1;
  hitSound(1);
  Input.rumble(1, 420);
  moment(by ? `${pick(WRECK)} BY ${by.name.toUpperCase()}` : pick(WRECK), 1700, 'bad');
  if (twice) setTimeout(() => state === 'racing' && lose('twice', 'COOKED TWICE'), 1500);
}
function auraMode() {
  if (!canPlay() || auraBar < 1 || me.wreck > 0) return;
  auraBar = 0;
  earn('mode');
  me.glow = AURA_SECONDS;
  flash = 0.6;
  ring(me, 0xffb42e, 30);
  moment('AURA MODE', 1500);
  if (Music.drop()) Dj.scratch(); else Dj.impact(0.8);
}

// Slow motion and a cinema camera. Not more than once every few seconds, so it stays special.
function aura(target, text, seconds, always) {
  moment(text, seconds * 1000 + 300, 'gold');
  if (!always && time - lastAura < 7) return;
  lastAura = time;
  if (room && !always) return;
  flash = 0.5;
  // the aura camera films it itself and leaves you the wheel
  if (state === 'racing' && (save.cam === 'aura' || !save.shots)) { if (save.shots) slow = seconds * 0.5; return; }
  slow = seconds;
  shot = { target, start: played, side: Math.random() < 0.5 ? -1 : 1 };
}

function event(name, r, detail, drop, leap) {
  if (name === 'smash') { city.smash(detail, r); if (me && Math.abs(r.s - me.s) < 160) hitSound(r === me ? 0.9 : 0.4); if (r === me) flash = 0.4; return; }
  if (name === 'bottle') {
    const b = track.bottles[detail];
    if (b.taken) return;
    b.taken = 7;
    r.nitro = Math.min(100, r.nitro + 30);
    if (r === me) chime();
    return;
  }
  if (name === 'crash' || name === 'back') {
    if (name === 'crash') startCrash(r, -Math.sign(r.n));
    if (r === me && name === 'crash') { driftMode = false; wrecked(); }
    if (r === me && name === 'back') { flash = 0.55; snapCamera = true; tail = null; driftMode = false; Dj.cut(0.4); } // a cut, and you stand where it happened
    return;
  }
  if (r !== me) {
    // rivals farm aura as well
    if (r.kind === 'ai') r.aura += { perfect: 150, shock: 200, spun: 100, land: detail ? AURA[detail] * 1.6 : 100, driftEnd: detail > 0.7 ? detail * 170 : 0 }[name] || 0;
    if (name === 'spin') ring(r, 0xffffff, 9);
    return;
  }
  if (name === 'nitro') Input.rumble(0.35, 140);
  if (name === 'spin' || name === 'airspin') { if (name === 'spin') ring(me, HEAT[Math.max(1, combo)], 11); hitSound(0.25); }
  else if (name === 'spun') gain(AURA.spin, '360');
  else if (name === 'perfect') { gain(AURA.perfect, 'perfect nitro'); moment('PERFECT NITRO', 800); chime(900, 2000); rig.punch('nitro'); Input.rumble(0.5); const S = story; S.chain = time - S.chainAt < 22 ? S.chain + 1 : 1; S.chainAt = time; if (S.chain === 3) { S.chain = 0; gain(AURA.chain, 'three perfect in a row'); moment('FLAWLESS', 1200, 'gold'); } }
  else if (name === 'shock') { gain(AURA.shock, 'shockwave'); moment('SHOCKWAVE', 900); flash = 0.35; hitSound(0.6); ring(me, 0xb060ff, 14); rig.punch('nitro'); Input.rumble(0.9, 260); }
  else if (name === 'flick') { gain(AURA.link * detail, `drift link ×${detail + 1}`); chime(500 + detail * 90, 900 + detail * 120); }
  else if (name === 'driftEnd') { if (detail > 0.7) { gain(AURA.second * detail, `drift ${detail.toFixed(1)}s`); earn('drift', detail); if (detail > 3.5) { gain(AURA.smoke, 'smoke show'); moment('SMOKE SHOW', 1100, 'gold'); } } }
  else if (name === 'jump') { if (detail) aura(me, STUNT[detail].toUpperCase(), 0.9); }
  else if (name === 'leap') {
    moment(detail.name.toUpperCase(), 1800);
    ring(me, 0xffb42e, 18);
    Dj.riser(1.7);
    if (!room) slow = 1.3; // without the side camera: you keep the wheel and see where you are flying
  }
  else if (name === 'land') {
    if (leap) { Dj.impact(0.9); gain(AURA.leap, leap.name.toLowerCase()); earn('leap'); }
    hitSound(0.35);
    Input.rumble(leap ? 0.9 : 0.5, 200);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) puff(track.place(me.s - 1, me.n + side * 0.9, 0.15, dummy.position, me.route), i % 2 ? 0xffb545 : 0xcfcfd4, { life: 0.5, from: 0.15, to: i % 2 ? 0.03 : 2.2, alpha: i % 2 ? 1 : 0.3, glow: i % 2 === 1, spread: 4 });
    if (detail) { earn('flip'); modes.extra(2.5); }
    if (detail || !leap) gain(detail ? AURA[detail] : AURA.air, detail ? STUNT[detail] : 'air');
  }
  else if (name === 'scrape') {
    if (detail > 3) Input.rumble(Math.min(0.8, detail / 25), 110);
    if (detail > 5) { hitSound(Math.min(0.5, detail / 40)); story.clean = false; }
    if (detail > 9 && time - story.wall > 7) { story.wall = time; lose('wall', pick(WALL), 'hit the wall'); }
    for (let i = 0; i < 3; i++) puff(track.place(me.s, me.n + Math.sign(me.n), 0.5 + Math.random() * 0.4, dummy.position, me.route), 0xffb545, { life: 0.3, from: 0.12, to: 0.03, alpha: 1, glow: true, spread: 3 });
  }
}

// A wreck hands the car over to the rigid-body physics until it is put back on the road.
const wrecks = [], passing = new WeakMap();
function startCrash(r, push) {
  r.crash?.dispose();
  r.crash = createCrash(r, push || (Math.random() < 0.5 ? -1 : 1), scene, track.half(r.s, r.route));
  if (r.crash) Object.assign(r.crash, { rate: track.at(r.s, r.route).rate, shift: 0, route: r.route });
}
const spinOf = new THREE.Euler(0, 0, 0, 'YXZ');
function stepCrash(r, h) {
  const c = r.crash;
  c.step(h);
  if (r.wreck <= 0) { c.freeCar(); wrecks.push(c); r.crash = null; return; }
  r.s = c.s0 - c.position.z * c.rate;
  r.n = c.position.x + c.shift;
  c.shift += track.settle(r);
  r.h = c.position.y - 0.62;
  r.speed = Math.hypot(c.velocity.x, c.velocity.z);
  spinOf.setFromQuaternion(c.rotation);
  Object.assign(r, { flat: -spinOf.y, roll: -spinOf.z, pitch: spinOf.x, yaw: 0 }); // what friends see
  if (c.hit > 3 && me && Math.abs(r.s - me.s) < 90) {
    hitSound(Math.min(0.8, c.hit / 14));
    for (let i = 0; i < 5; i++) puff(r.holder.position, 0xffb545, { life: 0.4, from: 0.14, to: 0.03, alpha: 1, glow: true, spread: 5, rise: 3 });
  }
}
const roadTurn = new THREE.Quaternion(), roadEuler = new THREE.Euler(0, 0, 0, 'YXZ'), lift = new THREE.Vector3();
const alongRoad = (s, route) => { const road = track.at(s, route); return roadTurn.setFromEuler(roadEuler.set(Math.atan(road.slope), -road.heading, 0)); };
function poseDebris(c) {
  for (const { body, mesh } of c.debris) {
    const p = body.translation(), q = body.rotation();
    track.place(c.s0 - p.z * c.rate, p.x, p.y, mesh.position, c.route);
    mesh.quaternion.copy(alongRoad(c.s0 - p.z * c.rate, c.route)).multiply(tmpQ.set(q.x, q.y, q.z, q.w));
  }
}
const tmpQ = new THREE.Quaternion();

function onWreck(attacker, victim) {
  if (!live.hits || attacker.finished || victim.finished) return false;
  if (attacker.kind === 'remote') return false; // their browser decides and tells us
  if (victim.kind === 'remote') {
    if (attacker !== me || victim.safe > 0) return false;
    victim.safe = 4;
    room.send({ type: 'wreck', target: victim.id });
  } else if (victim === me && !modes.allowed(attacker)) return false; // only the one that was announced, and never twice in a row
  else if (attacker !== me && victim !== me && time - story.brawl < 14) return false; // rivals wreck each other only now and then
  else if (wreckCar(victim)) { startCrash(victim, Math.sign(victim.n - attacker.n)); if (attacker !== me && victim !== me) story.brawl = time; }
  else return false;
  const p = victim.holder.position;
  if (attacker === me || (me && Math.abs(victim.s - me.s) < 120)) {
    // metal on metal: a burst of sparks between the two, then smoke
    const at = track.place((attacker.s + victim.s) / 2, (attacker.n + victim.n) / 2, 0.7 + Math.max(attacker.h, victim.h), dummy.position, victim.route), run = track.at(victim.s, victim.route).heading, v = attacker.speed * 0.8;
    for (let i = 0; i < 26; i++) { const q = puff(at, i % 4 ? 0xffc060 : 0xffffff, { life: 0.35 + Math.random() * 0.45, from: 0.16, to: 0.02, alpha: 1, glow: true, spread: 11, rise: 5 }); q.velocity.x += Math.sin(run) * v; q.velocity.z -= Math.cos(run) * v; }
  }
  for (let i = 0; i < 10; i++) puff(p, i % 2 ? 0xffa030 : 0x2a2a2a, { life: 0.6, from: 0.4, to: 2.4, alpha: 0.7, glow: i % 2 === 1, spread: 4, rise: 2 });
  if (attacker === me) {
    earn('takedown');
    modes.extra(4);
    modes.down(victim);
    if (victim.kind === 'ai' && !victim.cop) modes.grudge(victim);
    const [points, how] = me.spin > 0 ? [AURA.spinTakedown, '360 takedown'] : me.drift ? [AURA.driftTakedown, 'drift takedown'] : [AURA.takedown, 'takedown'];
    gain(points, how);
    const loot = Math.min(modes.loot ? 6000 : 1500, Math.round(Math.max(0, victim.aura) * (modes.loot || 0.12) * 0.1) * 10); // you also take some of the aura they had
    if (loot >= 50) { gain(loot, 'aura stolen'); if (victim.kind === 'ai') victim.aura -= loot; }
    rig.punch('takedown', Math.sign(victim.n - me.n));
    Input.rumble(1, 300);
    if (room) ring(victim, 0xff7a2e, 16);
    const S = story, revenge = S.killer === victim, count = (S.takedowns = time - S.takedownAt < 9 ? S.takedowns + 1 : 1);
    S.takedownAt = time;
    let title = `${me.spin > 0 ? '360 ' : ''}TAKEDOWN ${victim.name.toUpperCase()}`;
    if (revenge) { S.killer = null; gain(AURA.revenge, 'revenge'); title = `REVENGE ON ${victim.name.toUpperCase()}`; Dj.horn(); }
    if (count === 2) { gain(AURA.double, 'double takedown'); title = 'DOUBLE TAKEDOWN'; }
    if (count > 2) { gain(count === 3 ? AURA.triple : 400, 'takedown streak'); title = count === 3 ? 'TRIPLE TAKEDOWN' : 'UNSTOPPABLE'; Dj.horn(); }
    me.nitro = Math.min(100, me.nitro + (me.drift || me.spin > 0 ? 50 : 35)); // wrecking someone fills nitro, more so with style
    hitSound(1);
    // your car takes the blow as well, and shoots on
    shove(me, Math.sign(me.n - victim.n || 1) * 1.1);
    me.kick = Math.max(me.kick, 0.9);
    me.sus.rv += Math.sign(me.n - victim.n || 1) * 0.7; me.sus.pv += 0.35;
    if (!room) hitStop = 0.07;
    aura(victim, title, 1.05, revenge || count > 1);
    if (shot) { shot.hit = true; shot.side = Math.abs(me.n) > 3 ? Math.sign(me.n) * -1 : Math.sign(me.n - victim.n) || 1; }
    setTimeout(() => state === 'racing' && !(me.wreck > 0) && moment(pick(TAKEN), 800, 'gold'), 1150);
  } else if (victim === me) { say(attacker, Math.floor(Math.random() * TAUNTS.length)); wrecked(attacker); }
  else { attacker.aura += 700; victim.aura = Math.max(-1000, victim.aura - 500); feed(`${attacker.name} wrecked ${victim.name}`); }
  return true;
}

// ---------- input ----------

const touches = new Map();
let driftTap = 0, driftMode = false, driftIdle = 0, driftHeld = false, driftFor = 0, launch = false, gasHeld = false, brakeHeld = false, backHeld = false, lazy = 0, lane = 0, tilt = 0, tiltSeen = 0;
const phone = matchMedia('(pointer: coarse)').matches;
// How you steer: by hand, or like the big phone racers: touch = TouchDrive, tap = hold a side, tilt = turn the phone
const DRIVES = { keys: ['By hand', 'Keyboard, analog keyboard or controller.'], touch: ['TouchDrive', 'The car steers and accelerates. You choose the lane and the way, and when to drift and use nitro.'], tap: ['Tap to steer', 'Hold the left or right side of the screen to steer.'], tilt: ['Tilt', 'Turn the phone like a steering wheel. Tap left to drift, right for nitro.'] };
const drives = phone ? ['touch', 'tap', 'tilt'] : ['keys', 'touch'];
if (!drives.includes(save.drive)) save.drive = drives[0];
// the owner of a room can switch the helpers off for everybody
const wheel = () => (save.drive === 'touch' && !live.touch ? (phone ? 'tap' : 'keys') : save.drive);
const autoGas = () => wheel() === 'touch' || (save.gas === 'auto' && live.auto);
const looksBack = () => canPlay() && (backHeld || Input.down('back'));
const canPlay = () => state === 'racing' && me && !me.finished && !panel;
function tapNitro() {
  if (show) return endShow(true);
  if (state === 'countdown') startTap = countdown; // nitro exactly on GO = perfect start
  if (!canPlay()) return;
  driftMode = false;
  if (!me.mode && me.nitro < 8 && !(me.wreck > 0) && time - story.empty > 8) { story.empty = time; lose('empty', 'EMPTY TANK', 'nitro is empty'); }
  pressNitro(me, event);
}
function tapDrift() {
  const now = performance.now();
  if (now - driftTap < (phone ? 340 : 280) && canPlay()) { pressSpin(me, event); driftTap = 0; driftMode = false; }
  else { driftTap = now; if (canPlay()) { stopNitro(me); driftMode = true; driftIdle = -0.9; } }
}
// the music listens everywhere, in a race and in the menus
function songKey(id) {
  if (!['music', 'song', 'before'].includes(id)) return false;
  startSound();
  const stops = id === 'music' && Music.playing;
  Music[{ music: 'toggle', song: 'next', before: 'prev' }[id]]();
  setTimeout(() => { refreshMusic(); toast(`${stops ? 'Paused' : '♪'}  ${$('trackName').textContent}`, 1800); }, id === 'music' ? 550 : 200);
  return true;
}
// one press of an action, from a key or a button
function act(id) {
  if (id === 'pause') return openPanel();
  if (id === 'full') return toggleFull();
  if (show && ['nitro', 'drift', 'gas'].includes(id)) return endShow(true);
  if (songKey(id)) return;
  if (id === 'camera') return nextCamera();
  if (id === 'left' || id === 'right') { if (wheel() === 'touch') swipe(id === 'left' ? -1 : 1); }
  else if (id === 'nitro') tapNitro();
  else if (id === 'drift') tapDrift();
  else if (id === 'spin') { if (canPlay()) { driftMode = false; pressSpin(me, event); } }
  else if (id === 'aura') auraMode();
  else if (id === 'taunt') taunt(Math.floor(Math.random() * TAUNTS.length));
}
function nextCamera() {
  const all = Object.keys(CAMERAS);
  save.cam = all[(all.indexOf(save.cam) + 1) % all.length];
  store();
  rig.reset();
  toast(`Camera: ${CAMERAS[save.cam][0]}`, 1300);
}
const inRace = () => state !== 'menu' && $('results').hidden && !panel && !sheet && !photo;
addEventListener('keydown', (e) => {
  const text = e.target.tagName === 'INPUT' && e.target.type !== 'range';
  if (e.ctrlKey && e.code !== 'ControlLeft' && !inRace() || e.metaKey || e.altKey || (text && e.code !== 'Escape')) return;
  if (edit && edit.phase !== 'hold') { if (['Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); if (!e.repeat && canSkip()) endEdit(); } return; }
  if (!inRace()) return menuKey(e.code, e);
  if (e.code === 'Escape') { e.preventDefault(); return e.repeat ? undefined : openPanel(); }
  const id = Input.actionOf(e.code);
  if (id || /^Arrow|^Space$|^Tab$/.test(e.code)) e.preventDefault();
  Input.heldKeys.add(e.code);
  if (e.repeat) return;
  if (id) act(id);
  if (/^Digit[1-7]$/.test(e.code)) taunt(+e.code.slice(5) - 1);
});

// ---- menus without a mouse: arrows walk from button to button, Enter presses, Escape goes back ----
const place_ = () => (panel ? $('panel') : sheet ? $(sheet) : !$('auras').hidden ? $('auras') : !$('results').hidden ? $('results') : $('menu'));
const reachable = (box) => [...box.querySelectorAll('button, input, a')].filter((b) => !b.disabled && b.type !== 'file' && b.offsetParent && b.getBoundingClientRect().width && getComputedStyle(b).visibility !== 'hidden');
function focusOn(b) {
  document.body.classList.add('byKey');
  b?.focus({ preventScroll: true });
  b?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function walk(dx, dy) {
  const box = place_(), all = reachable(box), now = document.activeElement;
  if (!all.includes(now)) return focusOn(all.find((b) => b.classList.contains('main')) || all.find((b) => !b.classList.contains('close')) || all[0]);
  if (now.type === 'range' && dx) { now.value = +now.value + dx * 5; return now.dispatchEvent(new Event('input')); }
  const a = now.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2;
  let best = null, least = 1e9;
  for (const b of all) {
    if (b === now) continue;
    const q = b.getBoundingClientRect();
    // the gap between the two boxes in the wanted direction, and how far off the line it is
    const go = dx > 0 ? q.left - a.right : dx < 0 ? a.left - q.right : dy > 0 ? q.top - a.bottom : a.top - q.bottom;
    if (go < -4) continue;
    const off = dx ? Math.max(0, q.top - a.bottom, a.top - q.bottom) * 6 + Math.abs((q.top + q.bottom) / 2 - ay) : Math.max(0, q.left - a.right, a.left - q.right) * 1.6 + Math.abs((q.left + q.right) / 2 - ax) * 0.25;
    if (go + off < least) { least = go + off; best = b; }
  }
  if (best) focusOn(best);
}
function menuKey(code, e) {
  const again = e?.repeat, on = (id) => { e?.preventDefault(); if (!again && !$(id).disabled && $(id).offsetParent) $(id).click(); };
  if (photo) return photoKey(code, e);
  if (code === 'Escape') {
    if (again) return;
    e?.preventDefault();
    if (panel) closePanel(); else if (sheet) closeSheets(); else if (!$('auras').hidden) $('auraDone').click(); else if (!$('results').hidden) $('againBtn').click(); else if (e && document.fullscreenElement) toggleFull();
    return;
  }
  const act_ = Input.actionOf(code);
  if (!again && act_ === 'full') return toggleFull();
  if (!again && !(act_ === 'song' && !$('results').hidden && !$('newMap').hidden) && songKey(act_)) return;
  if (code === 'Start') { if (panel) return closePanel(); if (!sheet) return on(state === 'menu' ? 'soloBtn' : 'rematchBtn'); return; }
  const garage = place_() === $('menu'), arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code];
  if (code === 'Enter' || (code === 'Space' && !garage)) {
    e?.preventDefault();
    if (again) return;
    const all = reachable(place_()), now = document.activeElement;
    if (document.body.classList.contains('byKey') && all.includes(now)) return now.click();
    return all.find((b) => b.classList.contains('main'))?.click();
  }
  if (panel) {
    if (code === 'TabLeft' || code === 'KeyQ') return settings.turn(-1);
    if (code === 'TabRight' || code === 'KeyE') return settings.turn(1);
    if (!again && act_ === 'pause') return closePanel();
    if (code === 'KeyR' && state !== 'menu') return on('restartBtn');
  }
  if (garage && !room_busy()) {
    const side = { ArrowLeft: -1, KeyA: -1, TabLeft: -1, ArrowRight: 1, KeyD: 1, TabRight: 1 }[code], up = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[code];
    if (side) { e?.preventDefault(); document.activeElement?.blur(); return browse(side); }
    if (up) { e?.preventDefault(); return otherMap(up); }
    const jump = { KeyG: 'modeBtn', KeyL: 'lapsBtn', KeyK: 'hardBtn', KeyJ: 'friendsBtn', KeyT: 'todayBtn', KeyO: 'settingsBtn', KeyH: 'helpBtn', KeyV: 'mapBtn', KeyU: 'skyBtn', KeyR: 'roadBtn', KeyI: 'auraBtn' }[code];
    if (jump) { on(jump); if (sheet || panel) walk(0, 0); return; }
    if (code === 'KeyP' && !again) { const all = [...$('paints').children]; return all[(all.findIndex((b) => b.className === 'on') + 1) % all.length]?.click(); }
  }
  if (!$('results').hidden && !sheet && !panel) { if (code === 'KeyN' && !$('newMap').hidden) return on('newMap'); }
  if (arrow) { e?.preventDefault(); walk(...arrow); }
  if (code === 'Tab') document.body.classList.add('byKey');
}
const room_busy = () => starting;
// a click with the mouse leaves no button selected, so Enter does not press it again later
addEventListener('pointerdown', () => document.body.classList.remove('byKey'));
addEventListener('click', (e) => { if (e.detail && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); });

// words above your car: friends see them, rivals answer now and then
let tauntAt = -9;
function taunt(k) {
  if (!me || state === 'menu' || played - tauntAt < 1.2) return;
  tauntAt = played;
  say(me, k);
  Dj.pop();
  if (canPlay() && me.air && me.h > 1 && !story.posed) { story.posed = true; gain(AURA.pose, 'air pose'); moment('AIR POSE', 900, 'gold'); ring(me, 0xffb42e, 12); }
  if (canPlay() && time - story.takedownAt < 4 && story.boast !== story.takedownAt) { story.boast = story.takedownAt; gain(AURA.disrespect, 'disrespect'); }
  room?.send({ type: 'taunt', k });
  const near = racers.filter((r) => r.kind === 'ai' && Math.abs(r.s - me.s) < 60);
  if (near.length && Math.random() < 0.6) { const r = near[Math.floor(Math.random() * near.length)]; setTimeout(() => racers.includes(r) && say(r, Math.floor(Math.random() * TAUNTS.length)), 900); }
}
// ---- fingers ----
// In a race: a swipe picks the lane, a short press on the left drifts, on the right it is nitro. In the garage: turn the car.
const fingers = new Map();
let pinch = 0;
const isDrift = (f) => f.side < 0;
function press(f) { // a press that is not a swipe
  f.done = true;
  if (isDrift(f)) { driftHeld = true; f.drifts = true; tapDrift(); } else tapNitro();
}
$('game').addEventListener('pointerdown', (e) => {
  const f = { x: e.clientX, y: e.clientY, side: e.clientX < innerWidth / 2 ? -1 : 1, done: false };
  fingers.set(e.pointerId, f);
  if (state === 'menu' || photo) { $('game').setPointerCapture?.(e.pointerId); return; }
  if (!phone && wheel() === 'keys') { touches.set(e.pointerId, f.side); return; }
  if (wheel() === 'tap') { touches.set(e.pointerId, f.side); return; }
  setTimeout(() => { if (fingers.get(e.pointerId) === f && !f.done) press(f); }, 95);
});
addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  const dx = e.clientX - f.x, dy = e.clientY - f.y;
  if (photo) { f.x = e.clientX; f.y = e.clientY; if (fingers.size < 2) turnPhoto(-dx * 0.006, dy * 0.005, 0); return; }
  if (state === 'menu') {
    f.x = e.clientX; f.y = e.clientY;
    if (fingers.size > 1) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) showroom.zoom(pinch / Math.max(20, d)); pinch = d; } else showroom.drag(dx, dy);
    return;
  }
  if (wheel() === 'touch' && Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy)) { swipe(Math.sign(dx)); f.x = e.clientX + Math.sign(dx) * 40; f.y = e.clientY; f.done = true; }
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
  const f = fingers.get(e.pointerId);
  fingers.delete(e.pointerId);
  touches.delete(e.pointerId);
  pinch = 0;
  if (!f) return;
  if (state !== 'menu' && !f.done && type === 'pointerup' && !photo && ['touch', 'tilt'].includes(wheel())) press(f);
  if (f.drifts) driftHeld = false;
});
$('game').addEventListener('wheel', (e) => { if (photo) turnPhoto(0, 0, e.deltaY > 0 ? 0.6 : -0.6); if (state === 'menu') showroom.zoom(e.deltaY > 0 ? 1.07 : 0.935); }, { passive: true });
$('nitroBtn').addEventListener('pointerdown', tapNitro);
$('driftBtn').addEventListener('pointerdown', () => { driftHeld = true; tapDrift(); });
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('driftBtn').addEventListener(type, () => { driftHeld = false; });
for (const [id, set] of [['gasBtn', (on) => { gasHeld = on; }], ['brakeBtn', (on) => { brakeHeld = on; }]]) { $(id).addEventListener('pointerdown', () => set(true)); for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $(id).addEventListener(type, () => set(false)); }
// the camera button: a tap changes the camera, holding it looks back
let camTimer = 0;
$('camBtn').addEventListener('pointerdown', () => { camTimer = setTimeout(() => { camTimer = 0; backHeld = true; }, 220); });
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) $('camBtn').addEventListener(type, () => { if (camTimer && type === 'pointerup') nextCamera(); clearTimeout(camTimer); camTimer = 0; backHeld = false; });
// how far the phone is turned: the part of "up" that points along the bottom edge of the picture
addEventListener('deviceorientation', (e) => {
  if (e.beta === null) return;
  tiltSeen = performance.now();
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180, angle = screen.orientation?.angle ?? window.orientation ?? 0;
  const lean = { 90: Math.sin(b), 270: -Math.sin(b), '-90': -Math.sin(b), 180: -Math.cos(b) * Math.sin(g) }[angle] ?? Math.cos(b) * Math.sin(g);
  tilt = Math.abs(lean) < 0.035 ? 0 : clamp((lean - Math.sign(lean) * 0.035) / 0.34, -1, 1);
});

// ---- TouchDrive: what waits on the left, in the middle and on the right ----
const WIDE = 5.2, OFFER = { jump: ['▲', 'RAMP'], mega: ['▲▲', 'BIG AIR'], barrel: ['⟳', 'BARREL ROLL'], bank: ['↺', 'CORKSCREW'] };
const forkAhead = (far = 230) => (me.route ? null : track.forks.find((f) => track.ahead(me.s, f.from) < far) || null);
function offers(far) {
  const fork = forkAhead(far);
  if (fork) return [-1, 1].map((side) => { const road = track.roads[fork.routes[side < 0 ? 0 : 1]]; return { side, n: side * 4.75, icon: side < 0 ? '↖' : '↗', text: road.label, fork }; });
  return [-1, 0, 1].map((side) => {
    const wide = me.route ? 3 : WIDE, n = side * wide;
    const ramp = !me.route && track.ramps.filter((x) => track.ahead(me.s, x.s + x.len) < 190 + x.len && Math.abs(x.n - n) < 2.7).sort((a, b) => track.ahead(me.s, a.s + a.len) - track.ahead(me.s, b.s + b.len))[0];
    if (modes.gateAt !== null && modes.gateAt - me.s < 300 && Math.abs(modes.gateN - n) < 2.4) return { side, n: modes.gateN, icon: '▣', text: 'GATE' };
    if (ramp) return { side, n: ramp.n, icon: OFFER[ramp.kind][0], text: OFFER[ramp.kind][1] };
    const bottle = track.bottles.find((b) => b.route === me.route && !b.taken && !b.h && track.ahead(me.s, b.s) < 170 && Math.abs(b.n - n) < 2.4);
    return bottle ? { side, n: bottle.n, icon: 'N₂', text: 'NITRO' } : { side, n, icon: '', text: '' };
  });
}
function swipe(d) {
  if (!canPlay()) return;
  lane = forkAhead() ? d : clamp(lane + d, -1, 1);
  Dj.tick?.();
}
let wasRoute = 0;
function touchDrive(h) {
  if (me.route !== wasRoute) { lane = me.route ? 0 : Math.sign(Math.round(me.n / 3)); wasRoute = me.route; }
  if (forkAhead() && !lane) lane = me.n < 0 ? -1 : 1;
  const way = offers().find((o) => o.side === lane), input = steerFor(me, way ? way.n : 0, driftMode, track);
  // one tap holds the drift through the whole corner; keep your finger down to slide longer
  if (driftMode && !driftHeld && me.drift && me.driftTime > 0.9 && Math.abs(input.coming) < 0.0045) driftMode = false;
  if (driftMode && !driftHeld && !me.drift && (driftIdle += h) > 0.6) driftMode = false;
  input.brake = Math.max(Input.amount('brake'), brakeHeld ? 1 : 0);
  return input;
}
let pathsNow = '';
// Before a fork everybody sees both roads and which one they are heading for. With TouchDrive you can also tap them.
function showPaths() {
  const touch = wheel() === 'touch', list = !canPlay() || shot ? [] : touch ? offers() : forkAhead(330) ? offers(330) : [], here = touch ? lane : me.n < 0 ? -1 : 1;
  const key = list.some((o) => o.text) ? list.map((o) => `${o.text}${o.side === here}`).join() : '';
  if (key === pathsNow) return;
  pathsNow = key;
  $('paths').classList.toggle('fork', !!key && !!list[0].fork);
  $('paths').replaceChildren(...(key ? list : []).map((o) => {
    const b = document.createElement('button');
    b.append(Object.assign(document.createElement('b'), { textContent: o.icon || '↑' }), o.text || 'ROAD');
    b.tabIndex = -1;
    b.className = `${o.side === here ? 'on' : ''} ${o.fork ? (o.side < 0 ? 'west' : 'east') : ''}`;
    if (touch) b.onpointerdown = () => { lane = o.side; }; else b.style.pointerEvents = 'none';
    return b;
  }));
}
$('aura').addEventListener('pointerdown', auraMode);
$('tauntBtn').addEventListener('pointerdown', () => taunt(Math.floor(Math.random() * TAUNTS.length)));
addEventListener('blur', () => { Input.release(); gasHeld = brakeHeld = backHeld = false; touches.clear(); fingers.clear(); driftHeld = false; if (!room && ['countdown', 'racing'].includes(state)) openPanel(); });
let resumeMusic = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!room && ['countdown', 'racing'].includes(state)) openPanel();
    updateSound({ on: false });
    if ((resumeMusic = Music.playing)) Music.pause();
  } else if (resumeMusic) { resumeMusic = false; Music.play(); }
});
addEventListener('pagehide', () => room?.leave()); // tells the friends at once

// ---------- pause, settings, full screen ----------

// One panel for both: in a solo race it stops the world, with friends the autopilot drives on, in the garage it is just the settings.
let sheet = null;
function openSheet(id) {
  closeSheets();
  sheet = id;
  if (id === 'help') showLessons();
  $(id).hidden = false;
  document.body.classList.add('sheetOpen');
}
function closeSheets() {
  if (!sheet) return;
  $(sheet).hidden = true;
  sheet = null;
  document.body.classList.remove('sheetOpen');
}
for (const b of document.querySelectorAll('.close')) b.onclick = closeSheets;
$('helpBtn').onclick = () => openSheet('help');
$('friendsBtn').onclick = () => openSheet('friends');
$('mapBtn').onclick = () => openSheet('maps');
// small cards, for the way you steer and with the keys you have chosen
function showLessons() {
  const by = (keys, touch, tap, tilt) => ({ keys, touch: phone ? touch : keys, tap, tilt })[save.drive];
  const auto = save.drive === 'touch', k = (id) => Input.nameOf(id), hand = !auto && save.gas !== 'auto';
  const list = [
    ...(hand ? [[phone ? ['GAS'] : [k('gas')], 'Accelerate', `Hold it. ${phone ? 'BRAKE' : `${k('drift')} or ${k('brake')}`} brakes; keep holding it to go backwards. Settings can do the gas for you.`]] : []),
    [auto && !phone ? [k('left'), k('right')] : by([k('left'), k('right')], ['Swipe ↔'], ['Hold a side'], ['Turn the phone']), auto ? 'Pick your way' : 'Steer', auto ? 'The car steers and accelerates by itself. You choose the lane, the ramp and the road.' : 'A controller or an analog keyboard feels how far you press.'],
    [by([k('nitro')], ['Tap right'], ['NITRO'], ['Tap right']), 'Nitro', 'Again inside the blue zone: perfect nitro. Twice quickly with a full bar: shockwave.'],
    [by([k('drift')], ['Tap left'], ['DRIFT'], ['Tap left']), 'Drift', auto ? 'Before a corner. It fills your nitro, and it ends when you use nitro.' : 'Tap once, then steer. Held straight it brakes. A drift fills your nitro.'],
    [phone ? by([], ['Tap left ×2'], ['DRIFT ×2'], ['Tap left ×2']) : [k('spin')], '360', `Beside a rival it wrecks them. In the air it is a flat spin.${phone ? '' : ` ${k('drift')} twice does it too.`}`],
    [phone ? ['Aura bar'] : [k('aura')], 'Aura Mode', 'When the bar at the top is full: faster, and nobody can touch you.'],
    [phone ? ['📷'] : [k('camera'), k('back')], phone ? 'Camera' : 'Camera, look back', `Seven cameras. ${phone ? 'Hold the button to look back.' : ''} Look back at a rival while you lead: stare down.`],
    [phone ? ['😂'] : [k('taunt'), '1–7'], 'Taunt', 'In the air it is a pose, after a takedown it is disrespect. Both give aura.'],
    [phone ? ['NITRO on GO'] : [k('nitro'), 'on GO'], 'Perfect start', 'Not too early, or you lose aura.'],
    ...(phone ? [[['❚❚'], 'Pause', 'Steering, camera, sound and graphics are in there.']] : [[['Esc'], 'Pause', `${k('full')} full screen. In menus: arrows, Enter, Esc.`], [[k('music'), k('song'), k('before')], 'Music', 'Play or pause, next song, previous song. Everywhere, also while racing.'], [['←', '→', '↑', '↓'], 'Garage', 'Cars and maps. Enter races, R Aura Road, G modes, L laps, K difficulty, U weather, J friends, O settings.']]),
  ];
  $('lessons').replaceChildren(...list.map(([keys, title, text]) => {
    const card = Object.assign(document.createElement('div'), { className: 'lesson' }), row = document.createElement('div');
    row.append(...keys.map((x) => Object.assign(document.createElement('kbd'), { textContent: x })));
    card.append(row, Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: text }));
    return card;
  }));
}
async function setDrive() {
  if (save.drive !== 'tilt') return;
  try { await globalThis.DeviceOrientationEvent?.requestPermission?.(); } catch {}
  setTimeout(() => {
    if (save.drive !== 'tilt' || performance.now() - tiltSeen < 2500 && tiltSeen) return;
    save.drive = 'touch';
    store();
    if (panel) settings.show();
    toast(isSecureContext ? 'This phone does not tell the page how it is turned, so TouchDrive is on.' : 'Browsers allow Tilt only on a published https page. Until then TouchDrive is on.', 5000);
  }, 1400);
}
// what a changed setting does at once
const APPLY = {
  music: () => Music.setVolume(save.music),
  sound: () => { setSound(save.sound); startSound(); },
  dj: () => setDj(save.dj),
  effects: () => { city.gentle = !save.effects; },
  shine: () => { city.shine = save.shine; },
  rain: () => { city.rain = save.rain; },
  graphics: () => { setLevel(); if (state === 'menu') showCar(); },
  cam: () => rig.reset(),
  gas: () => document.body.classList.toggle('pedals', phone && !autoGas()),
  drive: () => document.body.classList.toggle('pedals', phone && !autoGas()),
  list: () => { $('standings').hidden = !save.list; },
  radar: () => { $('map').hidden = !save.radar; },
  tips: () => { if (!save.tips) { hints = []; $('hint').textContent = ''; } else save.taught = 0; },
};
const settings = createSettings({
  phone, toast, drives: drives.map((id) => [id, DRIVES[id][0]]), driveNote: () => DRIVES[save.drive][1], setDrive,
  apply: (key) => APPLY[key]?.(), graphicsNote: () => (save.graphics === 'auto' ? `Auto chose ${['low', 'medium', 'high'][level]} for this computer.` : ''),
  help: () => { if (state === 'menu') closePanel(); openSheet('help'); }, full: () => toggleFull(), racing: () => state !== 'menu', inRoom: () => !!room,
  forced: () => (room && !(chosen().touch && chosen().auto) ? `The owner of this room has switched off ${[chosen().touch ? '' : 'TouchDrive', chosen().auto ? '' : 'automatic gas'].filter(Boolean).join(' and ')} for everybody.` : ''),
});
function openPanel() {
  if (panel) return;
  panel = true;
  Input.release();
  touches.clear();
  gasHeld = brakeHeld = backHeld = false;
  driftMode = false;
  const racing = state !== 'menu';
  $('panelTitle').textContent = !racing ? 'Settings' : room ? 'Race menu' : 'Paused';
  $('panelNote').textContent = racing && room ? `The race goes on. Autopilot keeps your car on the road until you are back.${room.host ? ' You host this room: if you leave, it closes for everyone.' : ''}` : '';
  $('resumeBtn').textContent = !racing ? 'Done' : room ? 'Back to the race' : 'Resume';
  $('restartBtn').hidden = !racing || !!room;
  $('quitBtn').hidden = !racing;
  $('quitBtn').textContent = room ? 'Leave room' : 'Quit to garage';
  $('photoBtn').hidden = !frozen();
  settings.show();
  $('panel').hidden = false;
  document.body.classList.add('panel');
  document.body.classList.toggle('paused', frozen());
  if (frozen()) updateSound({ on: false });
  if (racing) $('resumeBtn').focus({ preventScroll: true });
}
function closePanel() {
  if (!panel) return;
  if (photo) endPhoto();
  Input.ask(null);
  panel = false;
  document.body.classList.remove('panel', 'paused');
  $('panel').hidden = true;
  document.activeElement?.blur();
}
$('resumeBtn').onclick = closePanel;
$('restartBtn').onclick = () => setupRace(track.id);
$('quitBtn').onclick = () => (room ? leave() : toMenu());
$('pauseBtn').onclick = openPanel;
$('settingsBtn').onclick = openPanel;
Music.setVolume(save.music);
setSound(save.sound);
setDj(save.dj);

// ---------- photo mode: the race stands still and you walk around the car ----------
let photo = null;
$('photoBtn').onclick = () => {
  photo = { turn: camera.position.x > me.holder.position.x ? 0.7 : -0.7, up: 0.16, far: 6.5 };
  $('panel').hidden = true;
  $('photo').hidden = false;
  document.body.classList.add('shooting');
  $('photoNote').textContent = phone ? 'Drag to look around.' : 'Drag or use the arrow keys, + and − or the wheel to zoom. Enter saves, Esc goes back.';
};
const turnPhoto = (turn, up, far) => { photo.turn += turn; photo.up = clamp(photo.up + up, 0.02, 1.3); photo.far = clamp(photo.far + far, 3.2, 16); };
function endPhoto() {
  photo = null;
  $('photo').hidden = true;
  $('panel').hidden = !panel;
  document.body.classList.remove('shooting');
  snapCamera = true;
}
function photoKey(code, e) {
  const go = { ArrowLeft: [-0.06, 0, 0], ArrowRight: [0.06, 0, 0], ArrowUp: [0, 0.04, 0], ArrowDown: [0, -0.04, 0], Equal: [0, 0, -0.3], NumpadAdd: [0, 0, -0.3], TabRight: [0, 0, -0.5], Minus: [0, 0, 0.3], NumpadSubtract: [0, 0, 0.3], TabLeft: [0, 0, 0.5] }[code];
  e?.preventDefault();
  if (go) turnPhoto(...go); else if (e?.repeat) return; else if (code === 'Enter') savePhoto(); else if (code === 'Escape' || code === 'Start') endPhoto();
}
function drawPhoto() {
  const p = me.holder.position, a = me.holder.rotation.y + photo.turn, flat = Math.cos(photo.up) * photo.far;
  eye.set(p.x + Math.sin(a) * flat, p.y + 0.5 + Math.sin(photo.up) * photo.far, p.z + Math.cos(a) * flat);
  look.set(p.x, p.y + 0.6, p.z);
  me.holder.visible = true;
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.fov = 42;
  camera.updateProjectionMatrix();
  lens.uniforms.blur.value = lens.uniforms.drain.value = 0;
  draw();
}
function savePhoto() {
  drawPhoto();
  renderer.domElement.toBlob((file) => {
    if (!file) return toast('The picture could not be saved.');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: 'aura-racer.jpg' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Picture saved');
  }, 'image/jpeg', 0.93);
}
$('photoSave').onclick = savePhoto;
$('photoDone').onclick = endPhoto;

let leavingFull = false;
async function toggleFull() {
  if (!document.fullscreenEnabled) return toast('iPhone: tap Share, then "Add to Home Screen". Opened from there, the game fills the screen.', 6000);
  try {
    if (document.fullscreenElement) { leavingFull = true; save.windowed = true; store(); await document.exitFullscreen(); return; }
    save.windowed = false;
    store();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // Chrome: a short press of Escape now opens the pause menu, holding it leaves full screen
    navigator.keyboard?.lock?.(['Escape']).catch(() => {});
    if (phone) screen.orientation?.lock?.('landscape').catch(() => {});
  } catch { toast('Full screen is not available here'); }
}
// phones race in full screen, unless you left it yourself
const fillPhone = () => { if (phone && document.fullscreenEnabled && !document.fullscreenElement && !save.windowed) toggleFull(); };
document.addEventListener('fullscreenchange', () => {
  const full = !!document.fullscreenElement;
  for (const b of document.querySelectorAll('.fullBtn:not(.icon)')) b.textContent = full ? 'Exit full screen' : 'Full screen';
  // other browsers leave full screen on Escape and never tell us about the key
  if (!full && !leavingFull && ['countdown', 'racing'].includes(state)) openPanel();
  if (!full) leavingFull = false;
});
for (const b of document.querySelectorAll('.fullBtn')) { b.hidden = !document.fullscreenEnabled && !phone; b.onclick = () => { b.blur(); toggleFull(); }; }
$('turnBtn').onclick = toggleFull;

// The first two races teach the controls, one line at a time: [second, by keys or controller, TouchDrive on a phone, tap, tilt]
const n_ = (id) => Input.nameOf(id);
const HINTS = [
  [0.1, () => (autoGas() ? `Steer with  ${n_('left')}  ${n_('right')}` : `Hold  ${n_('gas')}  to accelerate, steer with  ${n_('left')}  ${n_('right')}`), 'Your car drives itself. Swipe left or right to pick a lane', 'Hold the left or right side to steer', 'Turn your phone like a steering wheel'],
  [6, () => `${n_('nitro')} = nitro. Press it again in the blue zone`, 'Tap right: nitro. Tap again in the blue zone', 'NITRO: tap it again in the blue zone'],
  [13, () => `Tap  ${n_('drift')}  once, then hold the arrow into the bend. Let go and the car straightens up`, 'Tap left before a corner: drift. It fills your nitro', 'Tap DRIFT once, then steer: you slide'],
  [20, 'Steer through every bend: the car goes straight on by itself, and walls cost speed', 'Hit rivals while on nitro to wreck them', 'Steer through every bend, walls cost speed'],
  [24, 'Hit rivals while on nitro to wreck them, right from the start', 'Hit rivals while on nitro to wreck them'],
  [27, () => `${n_('spin')}  beside a rival: the 360 wrecks them`, 'Double-tap left beside a rival: the 360 wrecks them', 'Double-tap DRIFT beside a rival: the 360 wrecks them'],
  [34, () => `Style fills the AURA bar. When it is full, press  ${n_('aura')}`, 'Style fills the AURA bar. When it is full, tap it'],
  [41, () => `${n_('camera')}  changes the camera,  ${n_('back')}  looks back`, 'The camera button changes the view. Hold it to look back'],
  [48, '', ''],
];
const hintFor = (h) => { const way = wheel(), x = way === 'keys' || (!phone && way !== 'touch') ? h[1] : way === 'touch' && !phone ? (h[0] < 1 ? `Your car drives itself. ${n_('left')} and ${n_('right')} pick the lane` : h[1]) : h[1 + ['', 'touch', 'tap', 'tilt'].indexOf(way)] ?? h[2]; return typeof x === 'function' ? x() : x; };
let hints = [];

function controls(dt) {
  if (wheel() === 'touch') return touchDrive(dt);
  let steer = Input.steering(dt);
  if (!steer) for (const side of touches.values()) steer += side;
  if (!steer && wheel() === 'tilt') steer = tilt;
  steer = clamp(steer, -1, 1);
  const pressed = driftHeld || Input.down('drift');
  // Tap once: the car is in drift mode. Steer left and right to slide and swing. Let go of the arrows and it straightens.
  if (driftMode) {
    if (Math.abs(steer) > 0.15) driftIdle = 0;
    else if ((driftIdle += dt) > 0.3 && !pressed) driftMode = false;
  }
  // the drift button held on a straight is a brake, as in the big racers
  // and once you are slow it is the reverse gear: hold it, and steer as well
  const gas = autoGas() ? 1 : Math.max(Input.amount('gas'), gasHeld ? 1 : 0);
  const crawl = going(me) < 11;
  launch = pressed && gas > 0.5 && !autoGas() && (launch || (going(me) > -2.5 && going(me) < 9)); // standing with your foot on the gas: it goes, it does not back up
  driftFor = pressed && !launch && !me.drift && (Math.abs(steer) < 0.2 || crawl) ? driftFor + dt : 0;
  const brake = Math.max(Input.amount('brake'), brakeHeld ? 1 : 0, driftFor > (crawl ? 0.08 : 0.24) && !me.air ? 0.85 : 0);
  if (brake && crawl) driftMode = false;
  // nobody told a new player where the gas is
  lazy = gas || brake || me.speed > 12 ? 0 : lazy + dt;
  if (lazy > 1.6 && $('hint').textContent === '') { $('hint').textContent = phone ? 'Hold GAS to accelerate' : `Hold  ${n_('gas')}  to accelerate`; lazy = -4; setTimeout(() => { if (/accelerate$/.test($('hint').textContent)) $('hint').textContent = ''; }, 2600); }
  return { steer, drift: driftMode, flick: true, brake: brake < 0.05 ? 0 : brake, gas, help: phone ? 0.6 : 0, hand: true };
}

// ---------- race flow ----------

const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
// thrown out in a knockout: behind everybody, the later the better. In an aura battle only the aura counts.
const order = () => [...racers].sort((a, b) => ((a.out || b.out) && live.mode !== 'chase' ? (a.out && b.out ? b.out - a.out : a.out ? 1 : -1) : modes.value(a) !== undefined ? modes.value(b) - modes.value(a) : live.mode === 'aura' ? b.aura - a.aura : a.finished && b.finished ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.s - a.s));
function throwOut(r) {
  if (r.out || r.finished) return;
  r.out = r.finished = Math.max(0.01, time);
  r.place = racers.length - racers.filter((o) => o.out).length + 1;
  r.doneAt = played;
  Dj.impact(0.7);
  if (r !== me) { feed(`${r.name} is out`); if (!me.finished) { gain(AURA.survivor, 'still in'); moment(`${r.name.toUpperCase()} IS OUT`, 1300, 'gold'); } return; }
  state = 'finish';
  lose('finishedLast', 'ELIMINATED', 'finished last');
  payOut(r.place);
  $('hint').textContent = '';
  startEdit(r.place, celebrate);
}
// against the clock the medals count: gold is first, and so on
const placed = () => (live.mode === 'rush' ? [...GATES, 0].findIndex((n) => modes.gates >= n) + 1 : order().indexOf(me) + 1);
const size = () => (live.mode === 'rush' ? 4 : field);
function finishLine(r) {
  if (r.finished) return;
  if (open_()) { if (r !== me || !modes.over) return; }
  else if (live.mode === 'chase') { if (r.cop ? racers.some((o) => !o.cop && !o.out && !o.finished) : r.s < distance()) return; }
  else if (live.mode === 'duel' && modes.over) { if (r !== me) return; }
  else if (clocked() ? time < limit() : r.s < distance()) return;
  r.finished = time;
  r.place = r === me ? placed() : order().indexOf(r) + 1;
  r.doneAt = played;
  if (r !== me) { if (r.place === 1 && r.kind === 'ai') setTimeout(() => racers.includes(r) && say(r, Math.floor(Math.random() * TAUNTS.length), 6), 900); return; }
  // how you cross the line counts too
  if (backHeld || Input.down('back')) { gain(AURA.noLook, 'no look finish', true); moment('NO LOOK FINISH', 1500, 'gold'); }
  if (me.air) gain(AURA.airFinish, 'flying finish', true); else if (me.drift) gain(AURA.driftFinish, 'drift finish', true);
  if (room) room.send({ type: 'finished', time, aura: auraTotal });
  const list = order(), place = placed();
  state = 'finish';
  siren(0);
  if (place === 1) {
    const gap = list[1] ? me.s - list[1].s : 0;
    gain(AURA.win, 'victory', true);
    if (live.mode !== 'race') { /* the gap on the road says nothing here */ } else if (gap && gap < 22) gain(AURA.photo, 'photo finish', true); else if (gap > 170) gain(AURA.noContest, 'no contest', true);
    if (list.some((o) => o !== me && o.kind === 'ai' && rankOf(design(o.carId).stats) > rankOf(me.stats) + 60)) gain(AURA.underdog, 'beat a stronger car', true);
  } else if (place === list.length && list.length > 2 && live.mode !== 'rush') lose('finishedLast', 'AURA GONE', 'finished last');
  payOut(place);
  $('hint').textContent = '';
  startEdit(place, celebrate);
}
// the car jumps and flips (or the crowd laughs), then the numbers
function celebrate(place) {
  aura(me, live.mode === 'chase' && !room ? (place === 1 ? 'ESCAPED' : 'BUSTED') : live.mode === 'rush' ? ['GOLD', 'SILVER', 'BRONZE', 'TIME IS UP'][place - 1] : place === 1 ? 'YOU WIN' : place === 2 ? pick(SECOND) : place === 3 ? pick(THIRD) : `FINISHED ${place}TH`, 5.6, true);
  if (place === 1) { Dj.impact(); Dj.horn(); setTimeout(() => state === 'finish' && moment('+∞ AURA', 1600, 'gold'), 2300); setTimeout(() => state === 'finish' && moment(pick(WIN), 1500, 'gold'), 4100); }
  else { Dj.scratch(); setTimeout(Dj.sad, 550); shame($('shame')); setTimeout(() => state === 'finish' && moment(pick(LOSE), 1500, 'bad'), 2400); setTimeout(() => state === 'finish' && moment(pick(LOSE), 1400, 'bad'), 4100); }
  if (place === 1) for (let i = 0; i < 14; i++) fireworks.push(played + i * 0.38);
  finishIn = 5.8;
}
// a ghost needs a finish line, and a link has room for about six minutes
const canChallenge = () => !room && live.mode === 'race' && recorder.rows.length < 1790;
function showResults() {
  shot = null;
  slow = 0;
  $('shame').hidden = true;
  closePanel();
  $('hud').hidden = true;
  $('results').hidden = false;
  $('rematchBtn').hidden = !!room;
  $('againBtn').hidden = false;
  showOutcome();
  $('againBtn').textContent = room ? 'Back to the room' : 'Garage';
  $('shareBtn').textContent = canChallenge() ? 'Challenge a friend' : 'Share score';
  $('clipBtn').hidden = !VIDEO || !tape.best();
  setTimeout(() => { if (!$('results').hidden && !sheet) { const b = $('rematchBtn').hidden ? $('againBtn') : $('rematchBtn'); if (document.activeElement === document.body) b.focus({ preventScroll: true }); } }, 700); // Enter goes on, but not the one that skipped the edit
  refreshBoard();
}

// after an event of the Aura Road: the three goals, and the way to the next event
function showOutcome() {
  $('outcome').hidden = $('nextBtn2').hidden = !outcome;
  $('rematchBtn').classList.toggle('main', !outcome);
  if (!outcome) return;
  $('outcomeStars').textContent = STARS(outcome.got);
  $('outcomeGoals').replaceChildren(...quest.goals.map((g, i) => element('li', { className: outcome.got & (1 << i) ? 'done' : '', textContent: goalText(g, quest.mode) })));
  const next = quest.week ? null : nextLevel(quest);
  $('nextBtn2').textContent = next && outcome.got ? `Next: ${next.boss ? bossOf(next.map)[0] : MODES[next.mode][0]}` : 'Aura Road';
  $('nextBtn2').classList.toggle('main', !!(next && outcome.got));
  if (!(next && outcome.got)) $('rematchBtn').classList.add('main');
  $('nextBtn2').onclick = () => { if (next && outcome.got) return drivePart(next); const at = quest.week ? undefined : CHAPTERS[quest.chapter]; toMenu(); showRoad(at); openSheet('road'); };
  for (const id of outcome.gifts) setTimeout(() => { toast(`The ${design(id).name} is yours: ${allStars()} stars`, 6000); Dj.buy(); Dj.horn(); }, 2600);
  outcome.gifts = [];
  if (outcome.opened) setTimeout(() => toast(`New chapter: ${outcome.opened.name}`, 4000), 1200);
}

function payOut(place) {
  const rank = design(ride().car).rank, prize = Math.round(((PRIZE[place - 1] || 400) * (special ? 1 : BONUS[rank]) * (live.mode === 'rush' ? 0.5 + modes.gates / 20 : LONG_PAY[live.laps]) * (live.mode === 'chase' && !room ? (place === 1 ? 1.2 : 2) : live.mode === 'duel' ? (place === 1 ? 1.1 : 0.7) : 1) * LEVELS[live.hard].pay) / 10) * 10, style = auraTotal, most = racers.length > 1 && live.mode !== 'chase' && auraTotal > 0 && racers.every((r) => r === me || r.aura < auraTotal) ? MOST_AURA : 0;
  const beat = special?.ghost && time < special.ghost.time ? 1500 : 0, full = prize + style + most + beat, fresh = freshness(), base = Math.max(100, Math.round((full * (full > 0 ? fresh : 1)) / 10) * 10);
  const extra = finishDay({ earned, place, aura: auraTotal, map: track.id, special: special?.kind, clean: !earned['+wrecked'], time: me.finished });
  if (place === 1 && live.hard >= 2 && !special && !(save.hardWins ||= {})[track.id]) { save.hardWins[track.id] = 1; extra.push(['First win on Hard here: Insane is open', CROWN]); }
  if (place === 1 && live.hard === 3 && !special && !(save.insaneWins ||= {})[track.id]) { save.insaneWins[track.id] = 1; extra.push(['First win on Insane here', CROWN * 2]); }
  if (quest) { if (place <= 3) save.passed[track.id] ||= place; outcome = finishLevel(quest, { place, earned, aura: auraTotal, clean: !earned['+wrecked'], lost: live.mode === 'chase' && place > 1 }); extra.push(...outcome.lines); }
  if (live.mode === 'rush' && !special) { const key = `${track.id}${live.hard}`; if (modes.gates > ((save.rush ||= {})[key] || 0)) { if (save.rush[key]) extra.push([`New best: ${modes.gates} gates`, 1500]); save.rush[key] = modes.gates; } }
  const total = base + extra.reduce((sum, [, n]) => sum + n, 0);
  save.aura += total;
  const opened = special ? null : passMap(track.id, place, size());
  if (!room && !special && !save.passed[track.id]) (save.tries ||= {})[track.id] = (save.tries[track.id] || 0) + 1;
  $('newMap').hidden = !opened;
  if (opened) { $('newMapShot').src = `assets/ui/map_${opened.id}.webp`; $('newMapName').textContent = opened.name; $('newMapNote').textContent = opened.formula ? 'New map. You get a Formula car for it.' : 'New map unlocked'; $('newMap').onclick = () => { toMenu(); pickMap(opened.id); if (!room) $('soloBtn').click(); }; setTimeout(Dj.horn, 900); }
  const next = CARS.filter((c) => !save.owned.includes(c.id) && !!c.formula === !!track.formula).sort((x, y) => x.price - y.price)[0], ready = next && next.price <= wallet();
  $('unlocked').hidden = !next;
  $('unlocked').className = ready ? 'new' : '';
  $('unlocked').textContent = !next ? '' : ready ? `You can buy the ${next.name} now!` : `${(next.price - wallet()).toLocaleString('en')} more aura for the ${next.name}`;
  save.taught = (save.taught || 0) + 1;
  save.bestAura = Math.max(save.bestAura || 0, auraTotal);
  if (!room && !special) save.level = clamp(save.level + (place === 1 ? 1 : place >= 4 ? -1 : 0), 0, 12); // rivals adapt to you
  store();
  $('auraScore').textContent = auraTotal.toLocaleString('en');
  $('auraRank').textContent = titleOf(RANKS, auraTotal);
  $('auraBest').textContent = `Best ${save.bestAura.toLocaleString('en')} · ${earned.takedown || 0} takedowns · ${earned.flip || 0} flips · ${Math.round(earned.drift || 0)}s drifting`;
  const lines = [[`${live.mode === 'race' ? 'Finished' : MODES[live.mode][0]} ${live.mode === 'rush' ? `${modes.gates} gates` : live.mode === 'chase' && !room ? (place === 1 ? 'escaped' : `busted in ${clock(time)}`) : `${place} of ${field}`} · ${LEVELS[live.hard].name} · class ${rank}`, prize], [style < 0 ? 'Negative aura' : 'Style', style], ...(most ? [['Most style of all', most]] : []), ...(beat ? [[`Beat ${special.ghost.name}`, beat]] : []), ...(fresh < 1 && full > 0 ? [[`Race ${day().races} today: ${fresh * 100}% aura`, base - full]] : []), ...extra, ['Aura earned', total]];
  $('earned').replaceChildren(...lines.map(([label, n]) => {
    const li = document.createElement('li');
    if (extra.some(([text]) => text === label)) li.className = 'extra';
    li.append(Object.assign(document.createElement('span'), { textContent: label }), Object.assign(document.createElement('span'), { textContent: `${n < 0 ? '−' : '+'}${Math.abs(n).toLocaleString('en')}` }));
    return li;
  }));
}

function refreshBoard() {
  const list = order(), place = placed(), top = Math.max(...list.map((r) => r.aura));
  const gap = special?.ghost && me.finished ? special.ghost.time - me.finished : 0;
  $('resultTitle').textContent = gap ? (gap > 0 ? `You beat ${special.ghost.name} by ${gap.toFixed(1)} s` : `${special.ghost.name} wins by ${(-gap).toFixed(1)} s`) : place === 1 ? ({ aura: 'Most aura', knockout: 'Last one standing', crown: 'King of the road', bomb: 'Still in one piece', duel: `${list[1]?.name} beaten`, rush: `Gold: ${modes.gates} gates`, chase: room ? (me.cop ? 'All arrested' : 'You got away') : 'Escaped' }[live.mode] || 'Victory') : live.mode === 'rush' ? `${['', '', 'Silver', 'Bronze'][place] || 'Time is up'}: ${modes.gates} gates` : live.mode === 'chase' && (!room || me.out) ? 'Busted' : me.out ? `Out in place ${place}` : `You placed ${place}`;
  if (live.mode === 'rush' || (live.mode === 'chase' && !room)) list.splice(0, list.length, me);
  $('board').replaceChildren(...list.map((r, i) => {
    const li = document.createElement('li');
    for (const text of [i + 1, r.name, live.mode === 'crown' ? `crown ${Math.round(r.hold || 0)} s` : r.cop && room ? 'police' : r.out ? 'out' : r.finished ? clock(r.finished) : 'racing', `${Math.round(r.aura / 10) * 10 === 0 ? 0 : (Math.round(r.aura / 10) * 10).toLocaleString('en')} aura${r.aura === top && top > 0 ? '  ♛' : ''}`]) li.append(Object.assign(document.createElement('span'), { textContent: text }));
    if (r === me) li.className = 'me';
    return li;
  }));
}

// Rivals show off in an aura battle, better ones more often.
function farm(r, h) {
  if ((r.show = (r.show ?? 4 + Math.random() * 8) - h) > 0) return;
  r.show = 5 + Math.random() * 7;
  const got = Math.round((180 + Math.random() * 520) * (0.65 + r.mind.skill * 0.5) * [0.85, 1.1, 1.4, 1.75][live.hard] / 10) * 10;
  r.aura += got;
  if (me && Math.abs(r.s - me.s) < 90) { ring(r, 0xffb42e, 9); if (Math.random() < 0.4) say(r, Math.floor(Math.random() * TAUNTS.length)); }
}
function update(dt, realDt) {
  if (state === 'countdown') {
    if (show) return runShow(realDt);
    const was = Math.ceil(countdown);
    countdown -= realDt;
    const left = Math.ceil(countdown);
    if (left !== was && left > 0 && left < 4) { $('count').textContent = left; $('count').className = ''; void $('count').offsetWidth; $('count').className = `beat n${left}`; Dj.dun(3 - left); if (left === 3) Dj.riser(2.9); }
    if (countdown <= 0) $('count').textContent = '';
    if (countdown <= 0) {
      state = 'racing';
      moment('GO', 900, 'go');
      flash = 0.35;
      Dj.impact();
      if (startTap < 0.32) { me.speed = 13; me.nitro = Math.min(100, me.nitro + 20); gain(AURA.start, 'perfect start'); moment('PERFECT START', 900, 'gold'); flash = 0.3; }
      else if (startTap < 2.5) lose('eager', 'TOO EAGER', 'pressed too early');
      for (const r of racers) for (let i = 0; i < 6; i++) puff(track.place(r.s - 1.6, r.n + (i % 2 ? 0.8 : -0.8), 0.2, dummy.position), 0xdadade, { life: 1.1, from: 0.5, to: 3.4, alpha: 0.32, spread: 1.6 });
    }
    return;
  }
  follow(realDt);
  if (finishIn > 0 && (finishIn -= realDt) <= 0) showResults();
  track.hang(me, dt);
  modes.step(dt);
  siren(live.mode === 'chase' && !me.finished && !panel ? clamp(1.15 - modes.copNear / 90, 0, 1) * (room ? 0 : 1) : 0);
  if (hints.length && time > hints[0][0] && state === 'racing') $('hint').textContent = hintFor(hints.shift());
  // the combo waits while you are sliding or flying
  if (combo && !me.drift && !me.air && !(me.wreck > 0) && (comboLeft -= dt) <= 0) combo = 0;
  // small, even steps keep the physics the same on slow and fast computers
  const steps = Math.max(1, Math.ceil(dt / (1 / 90))), h = dt / steps, lead = live.catchup ? Math.max(...racers.map((r) => r.s)) : 0;
  for (let i = 0; i < steps; i++) {
    time += h;
    if (!me.finished) recorder.add(time, me);
    if (!me.finished) readySong();
    for (const p of track.panes) p.broken = Math.max(0, p.broken - h);
    for (const b of track.bottles) if (b.taken) b.taken = Math.max(0, b.taken - h);
    for (const r of racers) {
      if (r.off) continue;
      if (r.block) { r.speed = 0; continue; }
      if (r.kind === 'remote') { followRemote(r, h); continue; }
      const auto = r !== me || me.finished || (shot && !room) || (panel && room) || debug.auto;
      r.mind.calm = r === me && !me.finished && !debug.auto; // the short autopilot of a slow-motion shot keeps your nitro
      const input = auto ? think(r, r.mind, racers, track, h, event) : controls(h);
      const help = modes.pace(r) || (r.kind === 'ai' ? chasePace(me.s - r.s, live.hard) : live.catchup ? 1 + clamp((lead - r.s) / 1600, 0, 0.07) : 1);
      if (live.boost === 'endless' && !r.mode) r.nitro = Math.min(100, r.nitro + 16 * h);
      if (live.mode === 'aura' && r.kind === 'ai' && !r.finished) farm(r, h);
      // slipstream: close behind another car there is less air to push
      r.tow = !r.wreck && racers.some((o) => o !== r && !(o.wreck > 0) && o.s - r.s > 5 && o.s - r.s < 32 && o.route === r.route && Math.abs(o.n - r.n) < 1.7);
      if (r.tow) r.nitro = Math.min(100, r.nitro + 6 * h);
      r.braking = input.brake;
      if (r === me && r.finished && edit?.phase === 'hold' && (live.mode !== 'chase' || edit.win)) { // over the line at full speed: the edit cuts in while the car is still racing
        r.safe = 1;
        drive(r, input, h, track, () => {}, help);
        if (r.crash) stepCrash(r, h);
        continue;
      }
      if (r.finished) { // over the line: roll out, pull over and put on a show
        r.nitro = 0; r.mode = 0; r.safe = 1;
        if (r.speed > 0.5) r.speed *= Math.exp(-h * (r.place === 1 ? 0.85 : 1.1 + r.place * 0.12)); else r.speed = 0;
        const side = r.place === 1 ? 0 : (r.place % 2 ? 1 : -1) * (2 + (r.place % 3) * 2.2);
        r.n += (side - r.n) * Math.min(1, h * 1.2);
        r.s += r.speed * h * track.at(r.s, r.route).rate;
        r.yaw = r.travel = r.drift = r.steer = r.spin = 0;
        finishLine(r);
        continue;
      }
      drive(r, input, h, track, event, help * (r.tow ? 1.045 : 1));
      if (r.crash) stepCrash(r, h);
      finishLine(r);
    }
    wrongWay(h);
    collide(live.mode === 'chase' ? racers.filter((r) => !r.off) : racers, h, onWreck);
    if (canPlay()) for (const o of racers) {
      if (o === me || o.off) continue;
      const gap = o.s - me.s, was = passing.get(o) ?? gap;
      passing.set(o, gap);
      const near = o.route === me.route ? Math.abs(o.n - me.n) : 99;
      if (was > 0 && gap <= 0 && was < 6 && near > (me.air ? -1 : 1.9) && near < (me.air ? 9 : 3.3) && me.speed - o.speed > 4 && !(o.wreck > 0) && !(me.wreck > 0) && time - (o.passed || -9) > 6) { o.passed = time; if (me.air) { gain(AURA.flyover, `flew over ${o.name}`); moment('FLYOVER', 1000, 'gold'); } else gain(AURA.pass, 'close pass'); }
    }
    for (let k = wrecks.length - 1; k >= 0; k--) { wrecks[k].step(h); if (wrecks[k].age > 6) { wrecks[k].dispose(); wrecks.splice(k, 1); } }
  }
}

// The song of the edit is put in before the line, and started so early that its first beat comes just after you cross it.
let early = null;
function readySong() {
  const end = modes.ending(), kind = (end ? end.win : placed() === 1) ? 'win' : 'lose';
  if (!(end ? end.left < 9 : clocked() ? limit() - time < 12 : open_() ? live.mode === 'chase' : me.s > distance() - 900)) { early = null; return; }
  if (Math.abs(time - readyAt) > 1) { readyAt = time; if (early !== kind) Music.prepare(kind); }
  if (early || (!end && open_()) || me.wreck > 0 || me.crash || me.speed < 15) return;
  const left = end ? end.left : clocked() ? limit() - time : (distance() - me.s) / (me.speed * track.at(me.s, me.route).rate);
  if (left < Music.lead - (kind === 'win' ? 0.35 : 0.95) && Music.toEdit(kind)) early = kind;
}

// Facing the wrong way, or stuck: a warning, a short countdown, and the car is set down facing forwards. Turning round yourself is just as good.
let astray = 0, stuck = 0;
const lostSign = document.getElementById('wrongWay');
function wrongWay(h) {
  const free = canPlay() && !me.air && !(me.wreck > 0) && !me.finished && time > 2 && wheel() !== 'touch';
  if (!free) astray = stuck = 0;
  else {
    const back = Math.cos(me.yaw) < -0.15;
    astray = back ? astray + h : Math.max(0, astray - h * 6);
    stuck = !back && me.speed < 1.5 && Input.amount('gas') > 0.5 ? stuck + h : 0;
  }
  const n = astray > 0.9 ? Math.ceil(4.4 - astray) : stuck > 1.2 ? Math.ceil(4.6 - stuck) : 0, text = !(astray > 0.9 || stuck > 1.2) ? '' : `${astray > 0.9 ? 'Wrong way' : 'Stuck'}|${Math.max(1, n)}`;
  if (lostSign.dataset.now !== text) {
    lostSign.dataset.now = text;
    lostSign.hidden = !text;
    if (text) { const [what, count] = text.split('|'); lostSign.firstElementChild.textContent = what; lostSign.lastElementChild.textContent = `${what === 'Stuck' && !phone ? `Let go of ${n_('gas')} and hold ${n_('drift')} to back up. ` : ''}Back on track in ${count}`; }
  }
  if (astray > 4.4 || stuck > 4.6) { astray = stuck = 0; putBack(me, track, event); }
}

// what the modes may use, always as it is right now
const modes = createModes({ scene, soft: dot, Dj, moment, feed, gain, ring, get me() { return me; }, get racers() { return racers; }, get live() { return live; }, get track() { return track; }, get room() { return room; }, get time() { return time; }, get played() { return played; },
  send: (m) => room?.send(m), hit: (a, b) => { b.safe = 0; onWreck(a, b); }, wreckedAt: () => story.wreckedAt, finish: () => finishLine(me), get eye() { return camera.position; }, easy: () => wheel() === 'touch' || phone,
  out(r) { room?.send({ type: 'out', target: r.id }); throwOut(r); },
  crunch(r) { hitSound(0.9); Input.rumble(0.9, 260); flash = Math.max(flash, 0.25); rig.punch('takedown', Math.sign(me.n - r.n) || 1); const at = track.place((me.s + r.s) / 2, (me.n + r.n) / 2, 0.6 + me.h, dummy.position, me.route); for (let i = 0; i < 16; i++) puff(at, i % 4 ? 0xffc060 : 0xffffff, { life: 0.4, from: 0.14, to: 0.02, alpha: 1, glow: true, spread: 9, rise: 4 }); },
  wreckMe(by) { if (wreckCar(me)) { startCrash(me, Math.sign(me.n - by.n) || 1); driftMode = false; wrecked(by); } },
  say: (r) => { if (Math.random() < 0.6) say(r, Math.floor(Math.random() * TAUNTS.length)); },
  warn(text) { moment(text.toUpperCase(), 1500, 'bad'); Dj.dun(0); },
  blast(r) {
    const p = r.holder.position;
    for (let i = 0; i < 26; i++) puff(p, i % 3 ? 0xff8a28 : 0x1c1c1e, { life: 0.9, from: 0.6, to: 4.2, alpha: 0.8, glow: i % 3 !== 0, spread: 9, rise: 4 });
    ring(r, 0xff5a1e, 34);
    Dj.impact(1);
    if (r === me) { flash = 0.7; if (wreckCar(me)) { startCrash(me); wrecked(); } } else if (r.kind === 'ai') { r.safe = 0; if (wreckCar(r)) startCrash(r, 1); }
  } });

// ---------- friends ----------

const SHARED = ['s', 'n', 'yaw', 'travel', 'h', 'roll', 'flat', 'speed', 'mode', 'drift', 'spin', 'steer', 'pitch', 'route'];
let sendTimer = 0;
function sendState(dt) {
  if (!room || !me || state === 'menu' || show) return;
  sendTimer -= dt;
  if (sendTimer > 0) return;
  sendTimer = 0.05;
  room.send({ type: 'state', v: SHARED.map((k) => Math.round(me[k] * 1000) / 1000), wreck: me.wreck > 0, glow: me.glow > 0, aura: auraTotal, x: modes.mine() });
}
function followRemote(r, dt) {
  r.safe = Math.max(0, r.safe - dt);
  if (!r.seen) return;
  r.silent += dt;
  if (r.silent < 0.6) r.seen.s += r.seen.speed * Math.cos(r.seen.travel) * dt; // guess ahead between messages
  const k = Math.min(1, dt * 12), road = clamp(Math.round(r.seen.route), 0, track.roads.length - 1);
  if (road !== r.route) { r.route = road; r.n = r.seen.n; } // took a fork: n is measured from another line now
  for (const key of ['s', 'n', 'h', 'roll', 'flat', 'steer', 'pitch']) r[key] += (r.seen[key] - r[key]) * k;
  for (const key of ['yaw', 'travel']) r[key] = wrap(r[key] + wrap(r.seen[key] - r[key]) * k); // the short way round
  for (const key of ['speed', 'mode', 'drift', 'spin']) r[key] = r.seen[key];
}
function onMessage(m) {
  if (m.type === 'car') {
    if (CARS.some((c) => c.id === m.car && !c.formula) && Number.isInteger(m.paint)) { const f = CARS.some((c) => c.id === m.formula && c.formula) ? m.formula : 'corsa'; loadCar(f).catch(() => {}); profiles.set(m.from, { formula: f, formulaPaint: Number.isInteger(m.formulaPaint) ? m.formulaPaint & 0xffffff : design(f).paint, car: m.car, paint: m.paint & 0xffffff, name: cleanName(m.name), look: auraOf(m.look).id }); loadCar(m.car).catch(() => {}); showPlayers(); }
    return;
  }
  if (m.type === 'rules') {
    if (room.host || m.from !== 0) return; // only the owner decides
    hostRules = cleanRules(m.rules);
    if (CIRCUITS.some((c) => c.id === m.circuit) && state === 'menu' && m.circuit !== circuit) useMap(m.circuit);
    showSetup();
    return;
  }
  if (m.type === 'start') { if (!room.host && m.from === 0 && Array.isArray(m.ids) && m.ids.includes(room.id)) { hostRules = cleanRules(m.rules); race(m.circuit, m.ids, { ...hostRules, cop: m.ids.includes(m.cop) ? m.cop : m.ids[0] }); } return; }
  if (m.type === 'out') { const gone = racers.find((x) => x.id === m.target); if (gone && gone !== me && ['chase', 'bomb', 'knockout'].includes(live.mode) && gone.id === m.from) return throwOut(gone); if (gone && !room.host && m.from === 0) throwOut(gone); return; }
  const r = racers.find((x) => x.id === m.from);
  if (m.type === 'state' && r?.kind === 'remote' && Array.isArray(m.v) && m.v.length === SHARED.length && m.v.every(Number.isFinite)) {
    r.silent = 0;
    r.seen = Object.fromEntries(SHARED.map((k, i) => [k, m.v[i]]));
    r.wreck = m.wreck ? 0.3 : 0;
    r.glow = m.glow ? 0.3 : 0;
    if (Number.isFinite(m.aura)) r.aura = clamp(m.aura, -1e6, 1e7);
    modes.theirs(r, m.x);
  } else if (['crown', 'bomb', 'boom'].includes(m.type) && r) { modes.hear(m, r);
  } else if (m.type === 'caught' && r && Number.isInteger(m.lives)) { r.lives = clamp(m.lives, 0, 3); feed(`${r.name}: ${r.lives} ${r.lives === 1 ? 'life' : 'lives'} left`);
  } else if (m.type === 'wreck' && me && m.target === me.id) {
    if (wreckCar(me)) { startCrash(me, r ? Math.sign(me.n - r.n) : 0); wrecked(r); }
  } else if (m.type === 'finished' && r && !r.finished && Number.isFinite(m.time)) {
    r.finished = m.time;
    if (Number.isFinite(m.aura)) r.aura = clamp(m.aura, -1e6, 1e7);
    r.place = order().indexOf(r) + 1;
    r.doneAt = played;
    if (!$('results').hidden) refreshBoard();
  } else if (m.type === 'taunt' && r && TAUNTS[m.k]) { say(r, m.k); Dj.pop();
  } else if (m.type === 'gone' && r && r !== me) {
    scene.remove(r.holder, r.trail.mesh);
    racers = racers.filter((x) => x !== r);
    $('of').textContent = `/${racers.length}`;
    feed(`${r.name} left`);
  }
}
const sayCar = () => room?.send({ type: 'car', car: save.car, paint: paintOf(save.car), formula: save.formula, formulaPaint: paintOf(save.formula), name: save.name, look: save.look });
// the owner's choices go to everybody, also to a friend who has just come in
const sayRules = () => { if (room?.host) room.send({ type: 'rules', circuit, rules: chosen() }); };
const showPlayers = () => { if (room) $('roomPlayers').textContent = `${room.ids().length} of 4: ${room.ids().map((id) => (id === room.id ? 'You' : profiles.get(id)?.name || `Player ${id + 1}`)).join(', ')}`; };
// a link that puts a friend straight into this room
const invite = () => `${location.origin}${location.pathname}?room=${$('roomCode').textContent}`;
async function pass(button, text, url) {
  const old = button.textContent;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text, url });
    await navigator.clipboard.writeText(text ? `${text} ${url}` : url);
    button.textContent = 'Copied';
  } catch (e) { if (e.name !== 'AbortError') button.textContent = 'Could not copy'; }
  setTimeout(() => { button.textContent = old; }, 1600);
}
const tell = (text) => { $('roomStatus').textContent = text; };
const handlers = {
  ready(code) {
    if (state === 'menu') openSheet('friends');
    $('solo').hidden = true;
    $('room').hidden = false;
    $('roomCode').textContent = code;
    $('goBtn').hidden = !room.host;
    $('goBtn').disabled = room.ids().length < 2;
    tell(room.host ? 'Send the invite link or the code to your friends. You can close this window and choose a car.' : 'You are in. The owner of the room chooses the map and the rules, and starts.');
    showPlay();
    showSetup();
  },
  roster(ids) {
    showPlayers();
    $('goBtn').disabled = ids.length < 2;
    showPlay();
    sayCar();
    sayRules();
    showSetup();
  },
  message: onMessage,
  fail: (text) => leave(text),
};
function leave(text = '') {
  room?.leave();
  room = null;
  profiles.clear();
  $('solo').hidden = false;
  $('room').hidden = true;
  tell(text);
  live = { ...PLAIN };
  modes.clear();
  if (state !== 'menu') toMenu(); else { showPlay(); showSetup(); }
  if (text) toast(text);
}

// ---------- garage and menu ----------

function toMenu() {
  show = null; tail = null; tempo = 1; $('skipShow').hidden = true;
  special = quest = outcome = null;
  siren(0);
  trying = '';
  closePanel();
  $('hint').textContent = '';
  state = 'menu';
  resize();
  shot = null;
  slow = 0;
  $('menu').hidden = false;
  $('results').hidden = $('hud').hidden = $('shame').hidden = true;
  $('count').textContent = '';
  document.body.classList.remove('pedals');
  if (!mapOpen(circuit) && (!room || room.host)) circuit = mapOpen(save.map) ? save.map : CIRCUITS[0].id; // after a borrowed run on a map that is still closed
  shown = myCar();
  showCircuits();
  room?.lock(false);
  closeSheets();
  showCar();
}
const number = (n) => Math.round(n).toLocaleString('en');
// what each value is called, how it is written, and how full its bar is: [key, name, text, share]
const VALUES = [
  ['top', 'Top speed', (v) => `${Math.round(v * 3.6)} km/h`, (v) => (v - 58) / 60],
  ['accel', 'Acceleration', (v) => (v * 2.1).toFixed(0), (v) => (v - 9) / 40],
  ['grip', 'Handling', (v) => (v * 1.7).toFixed(0), (v) => (v - 19) / 40],
  ['nitro', 'Nitro', (v) => (v * 65).toFixed(0), (v) => (v - 0.8) / 0.7],
];
const element = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
let sure = ''; // spending asks once more: the first tap shows the price, the second one pays
function showCar() {
  clearRacers();
  document.body.classList.add('home');
  modes.clear();
  me = makeRacer(0, 'You', 'me', shown, paintOf(shown), 0);
  racers = [me];
  for (const x of [...me.flames, ...me.pools]) x.visible = false;
  showroom.show(shown, paintOf(shown), me.holder, level > 0);
  showInfo();
}
function showInfo() {
  const d = design(shown), owned = save.owned.includes(shown), stats = statsOf(shown);
  $('credits').textContent = number(wallet());
  $('lifeRank').textContent = titleOf(LIFE, save.aura);
  const up = LIFE.findIndex(([least]) => least > save.aura);
  $('lifeFill').style.width = `${up < 0 ? 100 : ((save.aura - LIFE[up - 1][0]) / (LIFE[up][0] - LIFE[up - 1][0])) * 100}%`;
  $('carRank').textContent = d.rank;
  $('carRank').className = `rank ${d.rank}`;
  $('carStyle').textContent = `${d.style}  ·  rank ${rankOf(stats)}`;
  $('carName').textContent = d.name;
  $('carBest').textContent = d.best;
  $('stats').replaceChildren(...VALUES.map(([key, name, text, share]) => {
    const now = clamp(share(stats[key]), 0.04, 1) * 100, plain = Math.min(now, clamp(share(d.stats[key]), 0.04, 1) * 100), step = tuneOf(shown, key), price = tunePrice(shown, key);
    const bar = element('i', {}, element('u', { style: `width:${plain}%` }), element('s', { style: `left:${plain}%;width:${now - plain}%` }));
    const row = element('div', { className: 'stat' }, element('span', { textContent: owned && step ? `${name}  +${step}` : name }), element('b', { textContent: text(stats[key]) }), bar);
    if (owned && step < STEPS) {
      const b = element('button', { textContent: sure === key ? number(price) : '+', className: sure === key ? 'sure' : '', title: `Upgrade ${name}: ${number(price)} aura` });
      b.setAttribute('aria-label', b.title);
      b.onclick = () => {
        if (sure !== key) { sure = key; if (price > wallet()) { sure = ''; toast(`This upgrade costs ${number(price)} aura. You have ${number(wallet())}.`); } showInfo(); return; }
        sure = '';
        if (tuneUp(shown, key)) { startSound(); Dj.buy(); toast(`${d.name}: ${name} +${step + 1}`); }
        showInfo();
      };
      row.append(b);
    }
    return row;
  }));
  $('paints').hidden = !owned || d.fixed;
  $('paints').replaceChildren(...paintsFor(shown).map((color) => {
    const b = element('button', { className: paintOf(shown) === color ? 'on' : '' });
    b.style.background = hex(color);
    b.setAttribute('aria-label', `Paint ${hex(color)}`);
    b.onclick = () => { save.paint[shown] = color; store(); showCar(); sayCar(); };
    return b;
  }));
  $('auraBtn').textContent = `Aura: ${auraOf(save.look).name}`;
  $('todayBadge').textContent = missions().filter((m) => !m.paid).length || '✓';
  if (!$('auras').hidden) showAuras();
  showCars();
  showPlay();
}
// the big button: race, buy, or start with friends
function showPlay() {
  const d = design(shown), owned = save.owned.includes(shown), b = $('soloBtn'), many = room?.ids().length || 0, rank = rankOf(statsOf(myCar()));
  b.disabled = owned ? !!room && (!room.host || many < 2) : d.price > wallet();
  b.textContent = !owned ? (d.price > wallet() ? `${number(d.price)} aura` : sure === 'buy' ? 'Tap again to buy' : `Buy  ${number(d.price)}`) : !room ? 'Race' : room.host ? (many < 2 ? 'Waiting…' : 'Start race') : 'Host starts';
  $('friendsBtn').textContent = room ? `Room ${$('roomCode').textContent}  ·  ${many} of 4` : 'Play with friends';
  $('rivals').textContent = !owned ? (d.price > wallet() ? `${number(d.price - wallet())} aura to go` : '') : room ? 'With friends all cars are made almost equal' : `Fair rivals: about rank ${rank}`;
}
const strip = new Map();
function showCars() {
  if (!strip.size) for (const c of CARS) {
    const b = element('button', {}, element('img', { src: `assets/ui/car_${c.id}.webp`, alt: '', loading: 'lazy' }), element('b', { className: `rank ${c.rank}`, textContent: c.rank }), element('span'));
    b.onclick = () => choose(c.id);
    strip.set(c.id, b);
    $('cars').append(b);
  }
  for (const c of CARS) {
    const b = strip.get(c.id), owned = save.owned.includes(c.id);
    b.hidden = !!c.formula !== onFormula();
    b.className = `${owned ? '' : 'locked'} ${c.id === shown ? 'on' : ''}`;
    b.lastChild.textContent = owned ? c.name : number(c.price);
  }
  const on = strip.get(shown), box = $('cars');
  if (box.clientWidth) box.scrollTo({ left: on.offsetLeft - box.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' });
}
function choose(id) {
  sure = '';
  shown = id;
  if (save.owned.includes(shown)) { save[onFormula() ? 'formula' : 'car'] = shown; store(); sayCar(); stock(shown); }
  showCar();
}
// the cars that can be in a race with this one: only these are fetched, the others would cost mobile data for nothing
const league = (id) => { const mine = rankOf(design(id).stats), far = (c) => Math.abs(rankOf(c.stats) - mine); return CARS.filter((c) => !!c.formula === !!design(id).formula).sort((a, b) => far(a) - far(b)).slice(0, 7); };
const stock = (id) => Promise.all(league(id).map((c) => loadCar(c.id).catch(() => {})));
const stocked = (id) => arrived.has(id) && league(id).filter((c) => arrived.has(c.id)).length >= Math.min(5, league(id).length);
const browse = (step) => { const list = CARS.filter((c) => !!c.formula === onFormula()); choose(list[(list.findIndex((c) => c.id === shown) + step + list.length) % list.length].id); };

// maps: a photo, the shape of the road, and what waits there
const ABOUT = { harbor: 'Through a warehouse, onto a cargo ship at full speed, then over the skyway or the old town.', coast: 'Cliffs at sunset, a glass tunnel under the sea and a leap past hot-air balloons.', downtown: 'Up over the rooftops, through a glass tower, past a helicopter and into the mall.', touge: 'A mountain pass at night with tight corners, an old mine and a broken bridge.',
  canyon: 'Red rocks, a ghost town and a jump over a steam train. The T-rex is faster than it looks.', monsoon: 'Rain, thunder and neon-wet streets, with a monster and a robot fighting over your head.', frost: 'Northern lights, an ice cave and a jump under the cable cars. Brake early.', gpark: 'A classic race track through the hills. Grandstands, pits and pure speed, no ramps.', gnight: 'A night race between the city walls, along the marina and through a tunnel.', farm: 'Golden fields, ramps everywhere, a leap over the barn and one through the beam of a flying saucer.', cloud: 'A road above the clouds. Whales swim past, and there is nothing below you.', dock: 'A night among the containers: one tight corner after another, made for drifting.', inferno: 'Round a live volcano, over a river of lava and through a glass tube below it. Mind the dragon.' };
const plans = new Map();
const planOf = (id) => { const { hard } = chosen(), key = `${id}${hard}`; if (!plans.has(key)) plans.set(key, createTrack(id, hard)); return plans.get(key); };
function useMap(id) {
  circuit = id;
  showCircuits();
  showSetup();
  if (!!design(shown).formula !== onFormula()) { shown = myCar(); sure = ''; showCar(); stock(shown); } else showPlay();
}
function pickMap(id) {
  if (room && !room.host) return toast('The owner of the room picks the map.');
  save.map = id;
  store();
  const back = sheet === 'maps' && room;
  closeSheets();
  useMap(id);
  sayRules();
  if (back) openSheet('friends');
}
// up and down in the garage: the next map that is open
function otherMap(d) {
  const open = CIRCUITS.filter((c) => mapOpen(c.id));
  if (open.length > 1) pickMap(open[(open.findIndex((c) => c.id === circuit) + d + open.length) % open.length].id); else toast(`Finish in the top 3 on ${CIRCUITS[0].name} to open the next map.`);
}
// mode, laps and difficulty: three buttons in the garage, and the whole list in a room
function setRule(key, value) {
  if (room && !room.host) return toast('The owner of the room decides that.');
  save.rules = cleanRules({ ...save.rules, [key]: value });
  store();
  if (key === 'hard') showCircuits();
  showSetup();
  sayRules();
}
function showSetup() {
  const r = chosen(), mine = !room || room.host, put = (id, name, value) => { $(id).replaceChildren(element('small', { textContent: name }), element('b', { textContent: value })); $(id).disabled = !mine; };
  put('modeBtn', 'Mode', MODES[r.mode][0]);
  const plain_ = !timed(r.mode) && !endless(r.mode, room);
  put('lapsBtn', plain_ ? 'Laps' : { chase: 'Waves', crown: 'Goal', bomb: 'Ends', rush: 'Ends', aura: 'Time' }[r.mode] || 'Timer', plain_ ? r.laps : r.mode === 'rush' ? 'No time left' : r.mode === 'chase' ? r.laps + 1 : longText(r, room));
  put('hardBtn', 'Difficulty', LEVELS[r.hard].name);
  put('skyBtn', 'Weather', WEATHER[r.sky]);
  $('roadStars').textContent = `★ ${allStars()}`;
  $('modeBtn').title = room && ROOM_TEXT[r.mode] || MODES[r.mode][1];
  $('mapLevel').textContent = `${(planOf(circuit).length / 1000).toFixed(1)} km a lap`;
  if (!room) return;
  const c = CIRCUITS.find((x) => x.id === circuit);
  $('roomShot').src = `assets/ui/map_${c.id}.webp`;
  $('roomMapName').textContent = c.name;
  $('roomMapNote').textContent = mine ? 'Change map' : 'Picked by the owner';
  $('roomMap').disabled = !mine;
  const line = (name, note, list, key) => element('div', { className: 'option' }, element('div', {}, element('b', { textContent: name }), element('small', { textContent: note })), element('div', { className: 'choice' }, ...list.filter(([v]) => mine || r[key] === v).map(([v, text]) => { const b = element('button', { textContent: text, className: r[key] === v ? 'on' : '', disabled: !mine }); b.dataset.id = `${key}${v}`; b.onclick = () => { setRule(key, v); $('roomRules').querySelector(`[data-id="${key}${v}"]`)?.focus({ preventScroll: true }); }; return b; })));
  $('roomRules').replaceChildren(
    line('Mode', ROOM_TEXT[r.mode] || MODES[r.mode][1], Object.entries(MODES).filter(([id]) => !ALONE.has(id)).map(([id, [name]]) => [id, name]), 'mode'),
    ...(r.mode === 'bomb' ? [] : [line($('lapsBtn').firstChild.textContent, '', Array.from({ length: MOST_LAPS }, (_, i) => [i + 1, plain_ ? String(i + 1) : longText({ ...r, laps: i + 1 }, room)]), 'laps')]),
    line('Difficulty', 'The road itself changes: gentle bends on Easy, more and sharper ones on Hard. Insane is for people who know every corner.', LEVELS.map((l, i) => [i, l.name]), 'hard'),
    line('Weather', 'The light and the rain change, the road stays the same.', Object.entries(WEATHER), 'sky'),
    ...Object.entries(ROOM_RULES).map(([key, [name, values, note]]) => line(name, note, Object.entries(values).map(([v, text]) => [v === 'true' ? true : v === 'false' ? false : v, text]), key)),
  );
}
$('modeBtn').onclick = () => { showModes(); openSheet('modes'); };
$('skyBtn').onclick = () => { const all = Object.keys(WEATHER); setRule('sky', all[(all.indexOf(chosen().sky) + 1) % all.length]); };
$('lapsBtn').onclick = () => setRule('laps', (chosen().laps % MOST_LAPS) + 1);
$('hardBtn').onclick = () => {
  const most = room || insane() ? LEVELS.length : 3, now = chosen().hard;
  if (now + 1 === 3 && most === 3) toast('Win on Hard here to open Insane.');
  setRule('hard', (now + 1) % most);
};
// all modes on one page
const MODE_PICTURE = { race: 'harbor', chase: 'downtown', crown: 'coast', bomb: 'inferno', rush: 'canyon', knockout: 'monsoon', aura: 'farm', duel: 'touge' };
function showModes() {
  $('modeList').replaceChildren(...Object.entries(MODES).filter(([id]) => !room || !ALONE.has(id)).map(([id, [name, text]]) => {
    const best = id === 'rush' && save.rush?.[`${circuit}${chosen().hard}`], b = element('button', { className: `mapCard ${chosen().mode === id ? 'on main_' : ''}` }, element('img', { src: `assets/ui/map_${MODE_PICTURE[id]}.webp`, alt: '' }), element('div', {}, element('b', { textContent: name }), element('p', { textContent: `${room && ROOM_TEXT[id] || text}${id === 'duel' ? ` Here: ${bossOf(circuit)[0]}.` : ''}${best ? ` Your best here: ${best}.` : ''}` })));
    b.onclick = () => { setRule('mode', id); closeSheets(); };
    return b;
  }));
}

// ---------- the Aura Road ----------
let chapter = 0;
const STARS = (got) => [1, 2, 4].map((b) => (got & b ? '★' : '☆')).join('');
function showRoad(open = CHAPTERS[current().chapter]) {
  chapter = open.nr - 1;
  const gift = GIFTS.find(([n, id]) => allStars() < n && !save.owned.includes(id));
  $('roadTotal').textContent = `★ ${allStars()} of ${MOST_STARS}${gift ? `  ·  free ${design(gift[1]).name} at ★ ${gift[0]}` : ''}`;
  $('chapters').replaceChildren(...CHAPTERS.map((c, i) => {
    const free = chapterOpen(c), got = c.levels.reduce((sum, l) => sum + starCount(l.id), 0), b = element('button', { className: `${i === chapter ? 'on' : ''} ${free ? '' : 'shut'} ${c.legend ? 'legend' : ''}` }, element('small', { textContent: c.legend ? `Legend ${i - CIRCUITS.length + 1}` : `Chapter ${c.nr}` }), element('b', { textContent: c.name }), element('span', { textContent: free ? `★ ${got}/${c.levels.length * 3}` : `Opens at ★ ${c.need}` }));
    b.onclick = () => { showRoad(c); focusOn($('chapters').children[i]); document.body.classList.remove('byKey'); };
    return b;
  }));
  $('chapters').children[chapter].scrollIntoView({ block: 'nearest', inline: 'center' });
  const c = CHAPTERS[chapter], next = current();
  $('roadShot').src = `assets/ui/map_${c.map.id}.webp`;
  $('levels').replaceChildren(...c.levels.map((l) => levelCard(l, levelOpen(l), l === next)));
}
function levelCard(l, open, next) {
  const got = gotOf(l), b = element('button', { className: `level ${open ? '' : 'shut'} ${l.boss ? 'boss' : ''} ${next ? 'main_' : ''}` },
    element('small', { textContent: `${l.nr ? `${l.nr}  ·  ` : ''}${LEVELS[l.hard].name}  ·  ${longText(l)}${l.sky ? `  ·  ${WEATHER[l.sky]}` : ''}` }), element('b', { textContent: l.boss ? bossOf(l.map)[0] : MODES[l.mode][0] }), element('strong', { textContent: STARS(got) }),
    element('ul', {}, ...l.goals.map((g, i) => element('li', { className: got & (1 << i) ? 'done' : '', textContent: goalText(g, l.mode) }))));
  b.onclick = () => (open ? drivePart(l) : toast(chapterOpen(CHAPTERS[l.chapter]) ? 'Get a star in the event before this one first.' : `This chapter opens at ${CHAPTERS[l.chapter].need} stars.`));
  return b;
}
async function drivePart(l) {
  if (room) return toast('Leave the room first: this is a road for one.');
  if (starting) return;
  closeSheets();
  circuit = l.map;
  shown = myCar();
  special = null;
  quest = l;
  fillPhone();
  Music.play();
  toast('Loading…', 1500);
  stock(myCar());
  for (const until = performance.now() + 30000; !stocked(myCar()) && performance.now() < until;) await new Promise((r) => setTimeout(r, 150));
  if (quest !== l) return;
  await race(l.map, null, { ...PLAIN, mode: l.mode, laps: l.laps, hard: l.hard, sky: l.sky });
}
$('roadBtn').onclick = () => { showRoad(); openSheet('road'); };
$('roomMap').onclick = () => openSheet('maps');
function showCircuits() {
  $('circuits').replaceChildren(...CIRCUITS.map((c, i) => {
    const open = mapOpen(c.id);
    const line = element('canvas', { width: 220, height: 220 }), b = element('button', { className: `mapCard ${c.id === circuit ? 'on' : ''} ${open ? '' : 'shut'}` }, element('img', { src: `assets/ui/map_${c.id}.webp`, alt: '' }), line, element('div', {}, element('b', { textContent: c.name }), element('small', { textContent: `${i + 1}  ·  ${(planOf(c.id).length / 1000).toFixed(1)} km a lap${c.formula ? '  ·  Formula cars only' : ''}` }), element('p', { textContent: open ? ABOUT[c.id] : `Finish in the top 3 on ${CIRCUITS[i - 1].name} to open it.` })), ...(save.crowns?.[c.id] ? [element('i', { className: 'crown', textContent: save.hardWins?.[c.id] ? '♛♛' : '♛', title: save.hardWins?.[c.id] ? 'You won here, also on Hard' : 'You won here' })] : []));
    outline(line, planOf(c.id));
    b.dataset.id = c.id;
    if (!open) b.prepend(element('i', { className: 'lock', textContent: '🔒' }));
    b.onclick = () => (open ? pickMap(c.id) : toast(`Finish in the top 3 on ${CIRCUITS[i - 1].name} first.`));
    return b;
  }));
  const c = CIRCUITS.find((x) => x.id === circuit);
  $('mapShot').src = `assets/ui/map_${c.id}.webp`;
  $('mapName').textContent = c.name;
  outline($('mapLine'), planOf(c.id));
}
// Building another map takes a moment, so its picture stands in front meanwhile.
let starting = false;
const nextFrame = () => new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });
async function race(id, ids, rules = chosen()) {
  if (starting) return;
  starting = true;
  const c = CIRCUITS.find((x) => x.id === id) || CIRCUITS[0], build = track.key !== `${c.id}${rules.hard}${rules.sky || ''}`;
  live = { ...rules };
  if (live.mode === 'chase' && !ids) await Promise.all(COP_CARS.map((x) => loadCar(x).catch(() => {})));
  if (live.mode === 'duel') await loadCar(bossOf(c.id)[1]).catch(() => {});
  if (build) {
    $('loaderShot').src = `assets/ui/map_${c.id}.webp`;
    $('loaderName').textContent = c.name;
    $('loaderText').textContent = `${rules.mode === 'race' ? '' : rules.mode === 'duel' ? `${bossOf(c.id)[0]}: “${bossOf(c.id)[3]}” ` : `${MODES[rules.mode][0]}. ${ids && ROOM_TEXT[rules.mode] || MODES[rules.mode][1]} `}${ABOUT[c.id]}`;
    $('loaderRules').textContent = `${longText(rules, !!ids)}  ·  ${LEVELS[rules.hard].name}`;
    $('loader').hidden = false;
    await nextFrame(); await nextFrame();
    try { await city.prepare({ ...c, sky: rules.sky || c.sky }); } catch { $('loader').hidden = true; starting = false; return toast('That map could not load. Check your internet and try again.'); }
  }
  try { setupRace(c.id, ids, live); if (build) { await nextFrame(); await nextFrame(); } } finally { $('loader').hidden = true; starting = false; }
}
$('carPrev').onclick = () => browse(-1);
$('carNext').onclick = () => browse(1);
// on slow internet the race waits until there are cars to race against
$('soloBtn').onclick = async () => {
  const b = $('soloBtn');
  b.blur();
  if (!save.owned.includes(shown)) {
    if (sure !== 'buy') { sure = 'buy'; showPlay(); return; }
    sure = '';
    if (!buyCar(shown)) return showInfo();
    save[onFormula() ? 'formula' : 'car'] = shown;
    store();
    sayCar();
    startSound(); Dj.buy(); Dj.impact(0.8); setTimeout(Dj.horn, 350);
    flash = 0.6;
    showroom.view.kick = 1;
    toast(`${design(shown).name} is yours`);
    return showInfo();
  }
  fillPhone();
  special = quest = null;
  if (room) { if (room.host) $('goBtn').click(); return; }
  b.disabled = true;
  b.textContent = 'Loading cars…';
  const until = performance.now() + 45000;
  stock(myCar());
  while (!stocked(myCar()) && performance.now() < until) await new Promise((r) => setTimeout(r, 150));
  if (state !== 'menu') return;
  if (!arrived.size) { showInfo(); toast('The cars could not be loaded. Check your internet and reload the page.', 6000); return; }
  race(circuit);
};
$('hostBtn').onclick = () => { if (room) return; Music.play(); tell('Creating room…'); room = createRoom(handlers); };
$('nameInput').value = save.name;
$('nameInput').onchange = () => { save.name = $('nameInput').value = cleanName($('nameInput').value); store(); sayCar(); };
$('nameInput').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
$('inviteBtn').onclick = (e) => pass(e.currentTarget, 'Race me in Aura Racer:', invite());
$('shareBtn').onclick = (e) => (canChallenge() ? challenge(e.currentTarget) : pass(e.currentTarget, `${$('auraRank').textContent}: ${auraTotal.toLocaleString('en')} aura in Aura Racer. Beat that:`, `${location.origin}${location.pathname}`));
$('cardBtn').onclick = () => { snapCard = true; };
$('rematchBtn').onclick = (e) => { e.currentTarget.blur(); fillPhone(); setupRace(track.id); };
$('joinForm').onsubmit = (e) => { e.preventDefault(); if (!room) Music.play(); join(); };
function join() {
  const code = $('codeInput').value.trim().toUpperCase();
  if (room) return;
  if (code.length !== 5) { tell('A room code has 5 letters or numbers.'); return; }
  $('codeInput').blur();
  tell('Joining…');
  room = joinRoom(code, handlers);
}
let lastCop = -1;
$('goBtn').onclick = (e) => {
  e.currentTarget.blur();
  const ids = room.ids();
  room.lock(true);
  const rules = chosen(), others = ids.filter((id) => id !== lastCop), cop = pick(others.length ? others : ids); // everybody gets to be the police
  lastCop = cop;
  room.send({ type: 'start', circuit, ids, rules, cop });
  race(circuit, ids, { ...rules, cop });
};
// Windows laptops often have two graphics chips and give the browser the weak one; a page cannot change that, but it can tell
$('gpuTip').hidden = !(/Intel|UHD|Iris|Vega|Radeon\(TM\) Graphics|Basic Render/i.test(gpu) && /Windows/.test(navigator.userAgent) && !/Arc\(TM\) [AB]/.test(gpu)) || !!save.tipSeen;
$('gpuTipOk').onclick = () => { save.tipSeen = true; store(); $('gpuTip').hidden = true; };
// the browser allows sound only after a first click or key
for (const type of ['pointerup', 'keydown']) addEventListener(type, () => { if (state === 'menu' && Music.title === 'Music') Music.play(); }, { once: true });
$('leaveBtn').onclick = () => leave();
$('againBtn').onclick = toMenu;

function refreshMusic() {
  $('playBtn').textContent = Music.playing ? '⏸' : '▶';
  $('trackName').textContent = Music.title;
  document.body.classList.toggle('tube', Music.station === 'trending');
  $('stationBtn').textContent = `Radio: ${{ trending: 'Trending', aura: 'Aura FM', mine: 'My songs' }[Music.station]}`;
  $('addSongs').hidden = Music.station !== 'mine';
}
Music.onchange = refreshMusic;
Music.onnotice = (text) => feed(text);
// the DJ's own sounds around every change of the song
Music.onbuild = (seconds) => Dj.riser(Math.max(0.6, seconds));
Music.ondrop = () => { Dj.impact(); flash = Math.max(flash, 0.35); };
Music.onrewind = () => { Dj.scratch(); setTimeout(() => Dj.riser(1.6), 480); };
$('stationBtn').onclick = (e) => { e.currentTarget.blur(); Music.change(); };
$('addSongs').onclick = (e) => { e.currentTarget.blur(); $('songFiles').click(); };
$('songFiles').onchange = (e) => { Music.add([...e.target.files]); e.target.value = ''; };
refreshMusic();
for (const [id, action] of [['playBtn', 'toggle'], ['nextBtn', 'next'], ['prevBtn', 'prev']]) {
  $(id).onclick = (e) => { e.currentTarget.blur(); Music[action](); setTimeout(refreshMusic, 100); };
}

// ---------- minimap and dashboard ----------

const map = $('map').getContext('2d'), plan = document.createElement('canvas');
let toMap;
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
// The roads of a track as lines: the main road, broken where it forks and where you fly, and then every side road.
function linesOf(t) {
  const lines = [], main = [];
  for (let s = 0; s <= t.length; s += 12) main.push([s, t.place(s, 0)]);
  let line = [];
  for (const [s, p] of main) { if (t.gap(s) || (t.forkAt(s) && t.forkAt(s + 12))) { if (line.length) lines.push(line); line = []; } else line.push(p); }
  lines.push([...line, main[0][1]]);
  for (const road of t.roads.slice(1)) lines.push(road.xs.map((x, i) => ({ x, z: road.zs[i] })));
  return lines;
}
// draws them into a square canvas and gives back how a place on the track lands in it
function outline(canvas, t, thin = 0.024, margin = 0.08) {
  const c = canvas.getContext('2d'), size = canvas.width, lines = linesOf(t), all = lines.flat(), xs = all.map((p) => p.x), zs = all.map((p) => p.z);
  const x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, k = (size * (1 - 2 * margin)) / Math.max(w, h);
  const to = (p) => [size / 2 + (p.x - x0 - w / 2) * k, size / 2 + (p.z - z0 - h / 2) * k];
  c.clearRect(0, 0, size, size);
  for (const [color, width] of [['#000a', size * thin * 2.3], ['#ffffffe6', size * thin]]) for (const points of lines) {
    c.beginPath();
    points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...to(p)));
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = c.lineJoin = 'round';
    c.stroke();
  }
  return to;
}
function drawMap() {
  plan.width = plan.height = 380;
  toMap = outline(plan, track, 0.021);
  const c = plan.getContext('2d');
  const a = toMap(track.place(0, -26)), b = toMap(track.place(0, 26));
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.strokeStyle = '#ff3b30';
  c.lineWidth = 6;
  c.stroke();
}
drawMap();

// Cars behind you that matter: a light at the lower edge of the screen, on the side where they are, brighter the closer they get
function showTail() {
  const box = $('tail'), list = state === 'racing' && !shot ? modes.threats().map((x) => ({ ...x, gap: me.s - x.r.s })).filter((x) => x.gap > 2.5 && x.gap < 95) : [];
  while (box.children.length < list.length) box.append(document.createElement('i'));
  [...box.children].forEach((el, i) => {
    const x = list[i];
    el.hidden = !x;
    if (!x) return;
    const side = clamp((x.r.n - me.n) / 5, -1, 1), near = clamp(1.1 - x.gap / 95, 0.15, 1);
    el.className = `${x.r.cop ? 'cop' : ''} ${x.now ? 'now' : ''}`;
    el.style.left = `${50 + (side || (i % 2 ? 0.2 : -0.2)) * 22 + Math.sign(side || (i % 2 ? 1 : -1)) * 14}%`;
    el.style.setProperty('--near', near.toFixed(2));
    const text = `${Math.round(x.gap)} m`;
    if (el.textContent !== text) el.textContent = text;
  });
}

function updateHud() {
  const list = order();
  const tell = modes.hud(), say_ = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; }, note = $('modeNote');
  say_('pos', tell?.pos ?? `${list.indexOf(me) + 1}`);
  if (tell?.of) say_('of', tell.of);
  say_('lap', tell?.lap ?? `LAP ${clamp(Math.floor(me.s / track.length) + 1, 1, live.laps)}/${live.laps}`);
  if (tell) {
    say_('noteMain', tell.note);
    say_('noteSub', clocked() ? `${clock(Math.max(0, limit() - time))} left  ·  ${tell.sub}` : tell.sub || '');
    note.className = `${tell.cls || ''} ${tell.gold ? 'gold' : ''} ${tell.fill === undefined ? '' : 'bar_'}`;
    note.dataset.bar = tell.bar || '';
    note.style.setProperty('--fill', clamp(tell.fill || 0, 0, 1).toFixed(3));
  } else if (live.mode === 'chase') {
    const others = racers.filter((r) => !r.cop && !r.out && !r.finished);
    say_('noteMain', me.cop ? `${others.length} STILL RUNNING` : '♥'.repeat(Math.max(0, me.lives)));
    say_('noteSub', me.cop ? 'Wreck them: three wrecks and they are arrested' : 'Reach the finish before the police gets you three times');
    note.className = '';
  }
  document.body.classList.toggle('alarm', !!tell && /danger/.test(tell.cls || ''));
  $('brief').classList.toggle('gone', time > 3.2 || !!show);
  showTail();
  $('clock').textContent = clock(time);
  $('speed').textContent = Math.round(me.speed * (save.miles ? 2.237 : 3.6));
  $('unit').textContent = save.miles ? 'MPH' : 'KM/H';
  $('nitro').style.width = `${me.nitro}%`;
  $('nitro').style.background = ['#ff9d1e', '#ff9d1e', '#2f9dff', '#a24bff'][me.mode];
  const zone = me.mode === NITRO.BASIC;
  Object.assign($('zone').style, { display: zone ? 'block' : 'none', left: `${me.startedFrom * PERFECT[1]}%`, width: `${me.startedFrom * (PERFECT[0] - PERFECT[1])}%` });
  $('auraTotal').textContent = auraTotal.toLocaleString('en');
  $('combo').hidden = combo < 2;
  $('combo').textContent = `×${WORTH[combo]}`;
  $('combo').style.color = hex(HEAT[combo]);
  $('combo').style.opacity = 0.35 + 0.65 * clamp(comboLeft / COMBO_SECONDS, 0, 1);
  $('auraFill').style.width = `${me.glow ? (me.glow / AURA_SECONDS) * 100 : auraBar * 100}%`;
  $('aura').classList.toggle('full', auraBar >= 1 || me.glow > 0);
  $('auraText').textContent = me.glow ? 'UNTOUCHABLE' : auraBar >= 1 ? phone ? 'TAP HERE' : `PRESS ${Input.nameOf('aura').toUpperCase()}` : titleOf(RANKS, auraTotal);
  $('gear').textContent = me.speed < 0.6 ? 'N' : going(me) < -0.3 ? 'R' : me.speed < 2 ? '1' : Math.min(6, 1 + Math.floor((me.speed / (me.stats.top * 1.3)) * 0.95 * 6));
  $('drift').hidden = !driftMode;
  $('drift').textContent = me.drift ? 'DRIFTING' : 'DRIFT READY  ← →';
  $('nitroText').textContent = me.tow && !me.mode ? 'SLIPSTREAM' : me.mode ? ['', 'TAP AGAIN IN THE BLUE', 'PERFECT', 'SHOCKWAVE'][me.mode] : me.nitro > 97 ? 'FULL: DOUBLE-TAP' : 'NITRO';
  $('nitroBtn').className = me.mode === NITRO.BASIC && me.nitro / me.startedFrom <= PERFECT[0] && me.nitro / me.startedFrom >= PERFECT[1] ? 'now' : me.nitro > 97 ? 'ready' : '';
  $('driftBtn').className = driftMode ? 'now' : '';
  showPaths();

  map.clearRect(0, 0, 380, 380);
  map.drawImage(plan, 0, 0);
  for (const s of [modes.gateAt, modes.spotAt]) if (s !== null) { const [x, y] = toMap(track.place(s, 0, 0, tmp)); map.beginPath(); map.arc(x, y, 13, 0, 7); map.lineWidth = 6; map.strokeStyle = modes.gateAt === null ? '#ffcf33' : '#4fd8a0'; map.stroke(); }
  for (const r of racers.filter((x) => !x.off).sort((a) => (a === me ? 1 : -1))) {
    const [x, y] = toMap(r.holder.position);
    map.beginPath();
    if (r === me) {
      const a = track.at(r.s, r.route).heading;
      map.save();
      map.translate(x, y);
      map.rotate(a);
      map.moveTo(0, -19);
      map.lineTo(13, 14);
      map.lineTo(0, 7);
      map.lineTo(-13, 14);
      map.closePath();
      map.restore();
      map.fillStyle = '#ffcf33';
    } else {
      map.arc(x, y, r === modes.holder ? 14 : 10, 0, 7);
      map.fillStyle = r.wreck > 0 ? '#777' : r === modes.holder ? (live.mode === 'bomb' ? '#ff3b20' : '#ffcf33') : r.cop ? (played * 3 % 1 < 0.5 ? '#ff3024' : '#3b78ff') : hex(r.paint);
    }
    map.strokeStyle = '#000';
    map.lineWidth = 4;
    map.stroke();
    map.fill();
  }
}
setInterval(() => {
  if (!$('results').hidden) refreshBoard();
  if (state !== 'racing') return document.body.classList.remove('alarm');
  const units = modes.rows();
  if (units) return $('standings').replaceChildren(...units.map(([name, text, gone]) => { const li = element('li', { className: gone ? 'gone' : 'cop' }); li.append(document.createElement('i'), `${name}  ${text}`); return li; }));
  $('standings').replaceChildren(...order().map((r) => {
    const li = document.createElement('li'), chip = document.createElement('i');
    chip.style.background = hex(r.paint);
    const gap = Math.round(r.s - me.s), away = r.kind === 'remote' && r.silent > 3;
    li.append(chip, r === me ? 'You' : `${r.name}  ${away ? 'away' : r.out ? 'out' : r.finished ? 'done' : live.mode === 'crown' ? `${Math.round(r.hold || 0)} s` : live.mode === 'bomb' ? (r === modes.holder ? 'BOMB' : room ? '×'.repeat(Math.min(3, r.booms || 0)) : `${gap > 0 ? '+' : ''}${gap} m`) : r.cop ? 'POLICE' : live.mode === 'aura' ? number(Math.round(r.aura / 10) * 10) : `${gap > 0 ? '+' : ''}${gap} m`}`);
    if (r === me) li.className = 'me';
    return li;
  }));
}, 300);

// ---------- drawing ----------

const eye = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), tmp = new THREE.Vector3(), forward = new THREE.Vector3();
const FLAME = [0, 0xff8a20, 0x3d9bff, 0xb060ff];
let snapCamera = true, tilted = 0;
const rig = createRig();

// Only the body moves on its springs: it squats, dives, leans out of a bend and sinks in after a jump. The wheels stay on the road.
const bump = (s) => Math.sin(s * 0.73) + Math.sin(s * 1.91 + 1) * 0.7 + Math.sin(s * 0.17 + 2) * 1.4;
function suspension(r, dt) {
  const u = r.sus, far = Math.min(dt, 0.05), steps = Math.ceil(far / 0.012), step = far / (steps || 1), { wheels } = r.model.userData;
  if (r.kind === 'remote' || r.kind === 'ghost') { // friends only send where they are; what they feel follows from that
    if (dt > 0) { r.pull += (clamp((r.speed - (r.was ?? r.speed)) / dt, -60, 60) - r.pull) * Math.min(1, 8 * dt); r.was = r.speed; }
    r.side = clamp(track.at(r.s, r.route).curve * r.speed * r.speed + r.drift * 14, -50, 50);
  }
  if (r.finished) r.pull = r.side = 0;
  const landed = u.air && !r.air && !r.crash;
  if (landed) { const drop = clamp(-(u.vy || 0), 2, 16); u.yv -= 0.5 + drop * 0.2; u.pv -= drop * 0.06; u.rv += (Math.random() - 0.5) * drop * 0.05; }
  u.air = r.air;
  u.vy = r.vy;
  const leanTo = r.air || r.crash ? 0 : r.spin > 0 ? Math.sin((r.spin / SPIN) * Math.PI) * 0.085 : clamp(r.side * 0.0042, -0.12, 0.12), pitchTo = r.air ? 0 : clamp(r.pull * 0.0016, -0.062, 0.055), rough = r.air ? 0 : bump(r.s) * Math.min(1, r.speed / 60) * 0.32;
  for (let i = 0; i < steps; i++) {
    u.pv += ((pitchTo - u.p) * 125 - u.pv * 9.5) * step;
    u.rv += ((leanTo - u.r) * 105 - u.rv * 8.5) * step;
    u.yv += ((r.air ? 0.05 : 0) - u.y) * 170 * step - u.yv * 8 * step + rough * step * 3;
    u.p = clamp(u.p + u.pv * step, -0.09, 0.08);
    u.r = clamp(u.r + u.rv * step, -0.13, 0.13);
    u.y = clamp(u.y + u.yv * step, -0.12, 0.07);
  }
  r.body.position.y = 0.62 + (r.crash ? 0 : u.y);
  r.body.rotation.set(u.p, 0, -r.roll + u.r);
  const sinP = Math.sin(u.p), sinR = Math.sin(u.r);
  for (const w of wheels) {
    const at = w.steer.position;
    w.home ??= at.y;
    // where the hub has to be inside the leaning body so that the tyre still touches the road; in the air it hangs down
    const to = r.crash ? 0 : r.air ? -0.085 : clamp(-(u.y + at.x * sinR - at.z * sinP), -0.1, 0.12);
    at.y = r.air || r.crash ? at.y + (w.home + to - at.y) * Math.min(1, dt * 14) : w.home + to;
  }
}

function pose(r, dt) {
  const road = track.at(r.s, r.route);
  track.place(r.s, r.n, r.h, r.holder.position, r.route);
  const round = r.spin > 0 ? whirl(1 - r.spin / SPIN) * Math.PI * 2 * (r.spinWay || 1) : 0;
  // a sliding car swings around its front wheels, not around its middle: the tail goes out, the nose stays on its line
  const slip = wrap(r.yaw - r.travel);
  if (!r.crash) {
    const a = road.heading + r.yaw + round, ahead = r.air || Math.cos(slip) < 0 ? 0 : 1.15, was = a - round - slip * Math.max(0, Math.cos(slip));
    r.hinge += (ahead - r.hinge) * (dt ? Math.min(1, dt * 7) : 0);
    r.holder.position.x += (Math.sin(was) - Math.sin(a)) * r.hinge;
    r.holder.position.z -= (Math.cos(was) - Math.cos(a)) * r.hinge;
  }
  r.holder.rotation.set(Math.atan(road.slope) * (r.air ? 0.3 : 1) + r.pitch, -(road.heading + r.yaw + round + r.flat), 0, 'YXZ');
  suspension(r, dt);
  if (r.finished && !r.crash && !r.air && played - r.doneAt > 0.5 && emote(r, played - r.doneAt - 0.5, r.place) && dt) {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.3, p = puff(tmp.set(Math.cos(a) * 1.4, 0.1, Math.sin(a) * 2.2).add(r.holder.position), i % 2 ? 0xffc24a : 0xd8d8dc, { life: 0.6, from: 0.3, to: i % 2 ? 0.05 : 2.4, alpha: i % 2 ? 1 : 0.4, glow: i % 2 === 1 }); p.velocity.set(Math.cos(a) * 5, 1.5, Math.sin(a) * 5); }
    if (r === me) { ring(me, HEAT[2 + Math.floor(Math.random() * 4)], 10); hitSound(0.35); }
  }
  if (r.crash) {
    // tumbling: the rigid body decides the pose, turning around the middle of the car
    r.holder.quaternion.copy(alongRoad(r.s, r.route)).multiply(r.crash.rotation);
    track.place(r.s, r.n, r.crash.position.y, r.holder.position, r.route).sub(lift.set(0, 0.62, 0).applyQuaternion(r.holder.quaternion));
    r.body.rotation.set(0, 0, 0);
    if (dt) puff(track.place(r.s, r.n, r.crash.position.y, lift, r.route), 0x3a3a3c, { life: 0.9, from: 0.6, to: 3, alpha: 0.35, rise: 1.5 });
    poseDebris(r.crash);
  }
  const { brakes, under } = r.model.userData;
  const braking = (r.braking && going(r) > -0.5) || r.drift || r.wreck > 0;
  for (const b of brakes) b.material.opacity = braking ? 1 : 0.3;
  if (r.model.userData.tailMaterial) r.model.userData.tailMaterial.emissiveIntensity = braking ? 5 : 1.4;
  if (under) { under.visible = !r.crash && r.h < 2.5 && !track.gap(r.s, r.route); under.position.y = r.on ? 0.03 : 0.03 - r.h; }
  const { wheels, radius } = r.model.userData;
  for (const w of wheels) {
    if (r.crash) continue;
    // the driven wheels spin up in a slide and under nitro, and the front ones nearly lock when the brake is on
    const grip = w.front ? (r.braking > 0.5 ? 0.35 : 1) : r.drift ? 1.45 : r.mode && r.speed < 40 ? 1.7 : 1;
    w.spin.rotation.x -= ((r.speed * (Math.cos(slip) < 0 ? -1 : grip)) / radius) * dt;
    // in a slide the front wheels point where the car really goes
    if (w.front) { const to = clamp(Math.abs(slip) > 0.12 && r.speed > 9 && Math.cos(slip) > 0 ? slip * 0.95 - r.steer * 0.06 : -r.steer * (0.16 + 0.44 * Math.exp(-r.speed / 16)), -0.62, 0.62); w.steer.rotation.y += (to - w.steer.rotation.y) * Math.min(1, dt * 14); }
  }
  for (const f of r.flames) {
    f.visible = r.mode > 0 && !(r.wreck > 0);
    if (f.visible) {
      f.material.color.set(FLAME[r.mode]);
      f.scale.set(0.8 + r.mode * 0.18 + Math.random() * 0.2, 0.8 + r.mode * 0.18 + Math.random() * 0.2, 0.7 + r.mode * 0.3 + Math.random() * 0.35);
      if (r === me && dt && Math.random() < 0.35) puff(f.getWorldPosition(tmp), FLAME[r.mode], { life: 0.12, from: 0.55, to: 0.15, alpha: 0.4, glow: true, spread: 0.3, rise: 0.2 }).velocity.set(Math.sin(road.heading + r.travel), 0, -Math.cos(road.heading + r.travel)).multiplyScalar(r.speed * 0.93);
    }
  }
  const light = r.crash || r.air ? 0 : 1, pulse = r.glow ? 1 + Math.sin(performance.now() / 90) * 0.15 : 0;
  r.pools.forEach((pool, i) => { pool.material.opacity = light * [city.night * 0.3, city.night * (braking ? 0.1 : 0.05) + (braking ? 0.05 : 0), Math.min(1, r.glow) * pulse * 0.8][i]; pool.visible = pool.material.opacity > 0.01; });
  r.model.userData.glowing.value = Math.min(1, r.glow) * pulse;
  r.holder.visible = !(r.safe > 0 && !r.air && !r.finished && time > 5 && !r.glow && r.wreck <= 0 && r.kind !== 'remote' && !shot && Math.sin(performance.now() / 45) < -0.75);

  if (dt && state !== 'menu' && !r.air && (r.drift || r.spin > 0 || r.skid > 0.15) && me && Math.abs(r.s - me.s) < 160) {
    r.holder.updateMatrixWorld();
    for (const side of [-1, 1]) {
      tmp.set(side * 0.78, 0.05, 1.35).applyMatrix4(r.holder.matrixWorld);
      // burning rubber: thick at the tyre, pulled along by the car, then it hangs over the road
      const slide = r.spin > 0 ? 1 : Math.min(1, r.drift ? Math.abs(slip) * 1.9 : r.skid * 0.7), near = (r === me ? 1 : 0.6) * (r.drift || r.spin > 0 ? 1 : r.skid * 0.5);
      if (Math.random() < 0.85 * near) { const q = puff(tmp, city.night > 0.5 ? 0xb9bcc6 : 0xf0f0f2, { life: 0.75 + Math.random() * 0.75, from: 0.45, to: 3.2 + slide * 1.9, alpha: 0.16 + slide * 0.2, rise: 1.1 }), away = r.speed * (0.7 + Math.random() * 0.24); q.velocity.x += Math.sin(road.heading + r.travel) * away; q.velocity.z -= Math.cos(road.heading + r.travel) * away; }
      dummy.position.copy(tmp);
      dummy.position.y = road.y + r.h + 0.022;
      dummy.rotation.set(0, -(road.heading + r.travel), 0);
      dummy.scale.set(1, 1, Math.max(0.6, (r.speed * dt) / 1.3));
      dummy.updateMatrix();
      skids.setMatrixAt(skidAt++ % 700, dummy.matrix);
      skids.count = Math.min(700, skidAt);
      skids.instanceMatrix.needsUpdate = true;
    }
  }
}

function film(dt) {
  if (!me) return;
  if (state === 'menu') showroom.update(dt, fingers.size > 0);
  const p = me.holder.position, portrait = camera.aspect < 1;
  let fov, tip = 0;
  if (shot) {
    const t = played - shot.start, q = shot.target.holder.position;
    const a = -track.at(shot.target.s, shot.target.route).heading + shot.side * (0.75 + t * 0.3);
    const show = state === 'finish', away = show ? (shot.target.place === 1 ? 10 : 7.4) : 6.6, jump = show ? Math.max(0, shot.target.body.position.y - 0.62) : 0;
    want.set(q.x + Math.sin(a) * away, q.y + 0.9 + (show ? 0.5 : t * 0.4), q.z + Math.cos(a) * away);
    if (show) { const b = shot.target, turn = shot.side * (0.5 + t * 0.16); track.place(b.s + Math.cos(turn) * away, clamp(b.n + Math.sin(turn) * away, 1 - HALF, HALF - 1), 1.25, want); } // stay on the road, looking back at the car
    want.y = Math.max(want.y, track.at(shot.target.s, shot.target.route).y + 0.7);
    if (shot.hit) {
      // a takedown: swings from behind you to the open side, and keeps you and the flying wreck in one picture
      const m = me.holder.position, road_ = track.at(me.s, me.route), k = Math.min(1, t / 0.55), go = k * k * (3 - 2 * k), side_ = shot.side, turn_ = road_.heading + Math.PI - side_ * (0.25 + go * 1.15 + t * 0.12), far_ = 6 + go * 2.2;
      want.set(m.x + Math.sin(turn_) * far_, m.y + 1.9 - go * 0.9, m.z - Math.cos(turn_) * far_);
      const lx = Math.cos(road_.heading), lz = Math.sin(road_.heading), off = (want.x - road_.x) * lx + (want.z - road_.z) * lz, most = track.half(me.s, me.route) - 0.6;
      if (Math.abs(off) > most) { want.x += lx * (Math.sign(off) * most - off); want.z += lz * (Math.sign(off) * most - off); }
      want.y = Math.max(want.y, road_.y + 0.6);
      eye.lerp(want, 1 - Math.exp(-dt * 11));
      tmp.copy(q).sub(m);
      if (tmp.length() > 26) tmp.setLength(26);
      look.lerp(tmp.multiplyScalar(0.55).add(m).setY((m.y + q.y) / 2 + 0.7), 1 - Math.exp(-dt * 12));
    } else {
    eye.lerp(want, Math.min(1, dt * 14));
    look.lerp(tmp.copy(q).setY(q.y + 0.6 + jump * 0.6), Math.min(1, dt * 16));
    }
    fov = shot.hit ? 54 : 50;
    snapCamera = true;
  } else if (state === 'countdown' && show) {
    fov = filmShow(dt);
    camera.fov = fov;
    snapCamera = true;
  } else if (state === 'countdown' && countdown > 1) {
    // 3: pushing in on the nose. 2: past the door, down at the wheel. 1: the normal camera, ready to go
    const inner = -Math.sign(me.n || 1), t = countdown > 2 ? 3 - Math.min(3, countdown) : 2 - countdown;
    if (countdown > 2) { track.place(me.s + 7.2 - t * 2.4, me.n + inner * (1.5 - t * 0.5), 0.55 + t * 0.12, eye); look.set(p.x, p.y + 0.6, p.z); fov = 40 - t * 6; }
    else { track.place(me.s + 1.6 - t * 6.5, me.n + inner * (2.5 + t * 0.5), 0.5 + t * 0.7, eye); track.place(me.s + 0.6 + t * 5, me.n, 0.55, look); fov = 48 + t * 8; }
    camera.fov = fov;
    snapCamera = true;
  } else if (!$('results').hidden) {
    const a = played / 7;
    const away = me.place === 1 ? 9 : 6.6;
    track.place(me.s + Math.cos(a) * away, clamp(me.n + Math.sin(a) * away, -HALF + 0.9, HALF - 0.9), 1.25, eye);
    look.set(p.x, p.y + 0.55 + Math.max(0, me.body.position.y - 0.62) * 0.6, p.z).add(tmp.copy(look).sub(eye).setY(0).normalize().set(-tmp.z, 0, tmp.x).multiplyScalar(-1.5)); // the car stands right of the numbers
    fov = 44;
    snapCamera = true;
  } else if (state === 'menu') {
    showroom.camera(eye, look, phone);
    fov = portrait ? 52 : phone ? 36 : 34;
    if (snapCamera) camera.fov = fov;
    snapCamera = true;
  } else {
    // seven cameras, see camera.js
    const boost = [0, 0.012, 0.02, 0.045][me.mode];
    const q = rig.frame({ me, track, mode: save.cam, dt, eye, look, snap: snapCamera, back: looksBack(), around: canPlay() ? Input.around() : 0, portrait, calm: !save.effects, zoom: save.zoom });
    if (tail) { // glide back behind the car
      tail.age += dt;
      const k = 1 - Math.min(1, tail.age / 0.5), f = k * k * (3 - 2 * k);
      eye.lerp(tmp.copy(tail.eye).add(p), f); look.lerp(tmp.copy(tail.look).add(p), f);
      if (tail.age >= 0.5) tail = null;
    }
    fov = q.fov + save.fov * 100;
    tip = q.lean;
    const shake = (boost + (me.wreck > 0 ? 0.12 : 0) + me.speed * 0.00008) * save.shake;
    eye.x += (Math.random() - 0.5) * shake;
    eye.y += (Math.random() - 0.5) * shake;
    if (snapCamera) camera.fov = fov;
    snapCamera = false;
  }
  camera.position.copy(eye);
  // a car right in front of the lens would block the view
  for (const r of racers) if (r !== me && r !== shot?.target && !show && r.holder.position.distanceTo(eye) < (state === 'finish' ? 7 : shot ? 5 : 4.6)) r.holder.visible = false;
  camera.lookAt(look);
  if (state !== 'menu' && !shot) { tilted += (me.drift * 0.025 - tilted) * Math.min(1, dt * 4); camera.rotateZ(tip - tilted * save.shake); }
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 5);
  camera.updateProjectionMatrix();
}

let last = performance.now(), frames = 0, since = 0, late = 0;
const BUDGET = 12.5; // milliseconds of work a picture may cost the graphics chip; 60 pictures a second leave 16.7
function setShare(x) {
  const at = place(), now = pace.share[at], to = Math.min(1, Math.max(leastShare(), x));
  if (Math.abs(to - now) < 0.015) return false;
  pace.share[at] = to;
  pace.held = 0;
  if (at === 'race') save.sharp = { gpu, level, share: to };
  resize();
  return true;
}
function keepSmooth(dt) {
  frames++;
  since += dt;
  pace.held += dt;
  if (dt > 0.0225) late++;
  if (since < 0.5) return;
  // many late pictures mean a slow computer, a single long one is only something being loaded
  const rate = frames / since, ms = watch.ms, bad = frames > 3 ? late / frames : 1;
  frames = since = late = 0;
  if (shot || !['menu', 'countdown', 'racing'].includes(state) || pace.locked) { pace.slow = 0; return; }
  const share = pace.share[place()];
  if (watch.works) {
    if (!ms) return;
    if (bad > 0.15 && ms > 10) {
      // a strong card sleeps in the menu and needs a moment to wake up, and the first seconds are full of loading
      if (!small && (state !== 'racing' || time < 5)) return;
      if (++pace.slow < (small ? (bad > 0.5 ? 1 : 2) : 5)) return; // one bad moment is no reason
      pace.slow = 0;
      if (!small && saving < 3) return setSaving(saving + 1);
      const to = share * Math.min(0.95, Math.max(0.75, Math.sqrt(BUDGET / ms)));
      pace.most = Math.max(leastShare(), to * 1.03);
      setShare(to);
    } else {
      if (bad < 0.05) pace.slow = 0;
      if (pace.held > 12) pace.most = 1; // it has been fine for a while: more may be possible again
      if (bad < 0.08 && ms < BUDGET * 0.78 && pace.held > 3) setShare(Math.min(pace.most, share * Math.min(1.12, Math.sqrt((BUDGET * 0.88) / ms))));
    }
    return;
  }
  // no clock on this chip (most phones): try smaller sizes, and go back if that changes nothing, because then the processor is busy
  if (rate >= 50 || state !== 'racing' || time < 4) { pace.slow = 0; return; }
  if (++pace.slow < 3) return;
  pace.slow = 0;
  pace.first ||= rate;
  if (!small && saving < 3) return setSaving(saving + 1);
  if (++pace.tries > 3 && rate < pace.first * 1.08) { pace.locked = true; setShare(Math.max(share, 0.8)); } else setShare(share * 0.86);
}
// before every race a little room upwards again, in case the computer was only busy for a while
function freshPace() {
  pace.slow = pace.first = pace.tries = 0;
  pace.most = Math.min(1, pace.most * 1.15);
  if (!small && saving && !pace.locked) saving--, setSaving(saving);
  resize();
}
const tint = new THREE.Color(), sunAt = new THREE.Vector3(), sunColor = new THREE.Color(), fireworks = [];
// where the sun stands in the picture, for the shafts of light
function sunShafts() {
  sunAt.copy(camera.position).addScaledVector(city.sun, 1000).project(camera);
  camera.getWorldDirection(tmp);
  const ahead = tmp.dot(city.sun), inTunnel = me && INSIDE.has(track.zone(me.s, me.route));
  lens.uniforms.sun.value.set(sunAt.x / 2 + 0.5, sunAt.y / 2 + 0.5, level > 1 && shafts && !inTunnel ? clamp((ahead - 0.45) * 2.2, 0, 1) * (city.night === 1 ? 0.3 : 0.75) : 0);
  lens.uniforms.sunColor.value.copy(sunColor.set(city.sunColor));
}
// a wave of light running over the road
const rings = Array.from({ length: 4 }, () => {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  mesh.visible = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  return { mesh, life: 0, size: 1, r: null };
});
let ringAt = 0;
function ring(r, color, size) {
  const x = rings[ringAt++ % rings.length];
  Object.assign(x, { life: 0.55, size, r });
  x.mesh.material.color.set(color);
}
function updateRings(dt) {
  for (const x of rings) {
    x.mesh.visible = x.life > 0;
    if (x.life <= 0) continue;
    x.life -= dt;
    const k = 1 - Math.max(0, x.life / 0.55);
    track.place(x.r.s, x.r.n, x.r.h + 0.25, x.mesh.position, x.r.route);
    x.mesh.scale.setScalar(1 + x.size * k ** 0.6);
    x.mesh.material.opacity = 0.8 * (1 - k);
  }
}
// your aura, visible: sparks rise around the car, more and hotter with every step of the combo
function auraSparks(dt) {
  if (!me || me.crash || state === 'menu' || !dt) return;
  const heat = me.glow ? 5 : combo > 1 ? combo : 0;
  if (Math.random() < heat * 0.16 + (me.glow ? 0.7 : 0)) {
    const a = Math.random() * 7;
    tmp.set(Math.cos(a) * 1.15, -0.45 + Math.random() * 0.5, Math.sin(a) * 2.2).applyMatrix4(me.body.matrixWorld);
    const road = track.at(me.s, me.route), p = puff(tmp, HEAT[heat], { life: 0.45, from: 0.16, to: 0.02, alpha: 0.9, glow: true });
    p.velocity.set(Math.sin(road.heading + me.travel) * me.speed * 0.93, 1.6 + Math.random() * 2, -Math.cos(road.heading + me.travel) * me.speed * 0.93);
  }
  while (fireworks.length && fireworks[0] < played) {
    fireworks.shift();
    const color = HEAT[2 + Math.floor(Math.random() * 4)], at = track.place(me.s + 45 + Math.random() * 60, (Math.random() - 0.5) * 60, 22 + Math.random() * 16, new THREE.Vector3());
    for (let i = 0; i < 26; i++) { const p = puff(at, i % 4 ? color : 0xffffff, { life: 1.3, from: 0.9, to: 0.15, alpha: 1, glow: true }); p.velocity.randomDirection().multiplyScalar(9 + Math.random() * 5); }
  }
}
// a picture of your car and your score, made for stories and chats
function makeCard() {
  snapCard = null;
  const c = document.createElement('canvas'), x = c.getContext('2d'), from = renderer.domElement;
  c.width = 1080;
  c.height = 1350;
  const k = Math.max(1080 / from.width, 1350 / from.height), w = 1080 / k, h = 1350 / k;
  const middle = clamp(from.width * 0.5 + from.width * 0.12, w / 2, from.width - w / 2);
  x.drawImage(from, middle - w / 2, (from.height - h) / 2, w, h, 0, 0, 1080, 1350);
  for (const [y0, y1] of [[520, 1350], [330, 0]]) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#06080d00'); g.addColorStop(1, '#06080df2'); x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), 1080, Math.abs(y1 - y0)); }
  const write = (text, y, size, color, weight = 700) => { x.font = `italic ${weight} ${size}px Bahnschrift, "Segoe UI", sans-serif`; x.fillStyle = color; x.fillText(text, 70, y, 940); };
  write('AURA RACER', 130, 64, '#ffcf33');
  write($('auraRank').textContent.toUpperCase(), 1010, 96, '#fff');
  write(`${auraTotal.toLocaleString('en')} AURA`, 1150, 132, '#ffdf8a');
  write(`${save.name ? `${save.name}  ·  ` : ''}${design(ride().car).name}  ·  ${track.name}`, 1215, 40, '#fff', 400);
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) write(`${location.host}${location.pathname.replace(/\/$/, '')}`, 1285, 34, '#ffffffb0', 400);
  c.toBlob(async (blob) => {
    const file = new File([blob], 'aura-card.png', { type: 'image/png' });
    try { if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'aura-card.png' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    $('cardBtn').textContent = 'Saved';
    setTimeout(() => { $('cardBtn').textContent = 'Save aura card'; }, 1600);
  });
}
// ---------- the aura around a car ----------
function wearAura(r, dt) {
  const own = !!auraOf(r.veil.id).edge, home = state === 'menu', bare = r.crash || r === ghost;
  // in a race it is calm, and it grows with the combo; Aura Mode lets it all out
  const want = bare ? 0 : home ? (own ? 0.95 : 0) : r.glow ? 1.2 : !own ? 0 : r === me ? 0.3 + combo * 0.1 : 0.5;
  r.veil.update(dt, performance.now() / 1000, want, home ? 0 : r.speed, renderer.domElement.height, r.glow > 0);
}

let offered = '';
const wins = () => Object.keys(save.crowns || {}).length;
const auraFree = (a) => save.looks.includes(a.id) || (a.need === 'crowns' ? wins() >= CIRCUITS.length : a.need === 'streak' ? (save.bestStreak || 0) >= 7 : false);
const auraNote = (a) => (auraFree(a) ? a.text : a.need === 'crowns' ? `${a.text}: ${wins()} of ${CIRCUITS.length}` : a.need === 'streak' ? `${a.text}: ${streak()} of 7` : a.text);
function showAuras() {
  $('auras').hidden = false;
  document.body.classList.add('picking');
  const now = trying || save.look;
  $('auraList').replaceChildren(...AURAS.map((a) => {
    const free = auraFree(a), swatch = element('i'), b = element('button', { className: a.id === now ? 'on' : '' }, swatch, element('b', { textContent: a.name }), element('small', { textContent: auraNote(a) }), element('em', { textContent: a.id === save.look ? 'Wearing' : free ? 'Wear' : a.need ? 'Locked' : offered === a.id ? `Tap again: ${number(a.price)}` : `${number(a.price)} aura` }));
    if (a.edge) swatch.style.background = `radial-gradient(circle at 50% 75%, ${hex(a.heart)}, ${hex(a.edge)} 55%, transparent 72%)`;
    b.onclick = () => {
      if (free) { save.look = a.id; if (!save.looks.includes(a.id)) save.looks.push(a.id); trying = offered = ''; store(); sayCar(); }
      else if (a.need) { trying = a.id; offered = ''; toast(`${a.name}: ${auraNote(a).toLowerCase()}`); }
      else if (offered === a.id && trying === a.id) {
        if (!pay(a.price)) { offered = ''; toast(`${number(a.price - wallet())} aura to go`); }
        else { save.looks.push(a.id); save.look = a.id; trying = offered = ''; store(); sayCar(); startSound(); Dj.buy(); Dj.impact(0.8); flash = 0.4; toast(`${a.name} is yours`); }
      } else { trying = a.id; offered = a.price <= wallet() ? a.id : ''; if (!offered) toast(`${number(a.price - wallet())} aura to go`); }
      const at = $('auraList').scrollLeft;
      showCar();
      $('auraList').scrollLeft = at;
    };
    return b;
  }));
}
$('auraBtn').onclick = showAuras;
$('auraDone').onclick = () => { $('auras').hidden = true; document.body.classList.remove('picking'); trying = offered = ''; showCar(); };

// ---------- today ----------
function showToday() {
  const n = streak(), raced = save.lastDay === day().k, run = runOfDay(), left = Math.max(0, FRESH - day().races);
  $('streakTitle').textContent = n ? `${n} ${n === 1 ? 'day' : 'days'} in a row` : 'Start a streak';
  $('streakDays').replaceChildren(...Array.from({ length: 7 }, (_, i) => element('li', { className: i < Math.min(7, n) ? 'done' : i === Math.min(7, n) && !raced ? 'next' : '' }, element('b', { textContent: i + 1 }), element('small', { textContent: `+${streakPay(i + 1) / 1000}k` }))));
  $('streakNote').textContent = `${raced ? 'Today counts. Come back tomorrow.' : `Finish a race today: +${number(streakPay(n + 1))} aura.`} ${left ? `${left} ${left === 1 ? 'race' : 'races'} left today at full aura, then a race pays less.` : `Your fresh aura is used up: a race now pays ${freshness() * 100}% until tomorrow.`}`;
  $('missionList').replaceChildren(...missions().map((m) => element('li', { className: m.paid ? 'done' : '' }, element('span', { textContent: m.text }), element('b', { textContent: m.paid ? 'Done' : `+${number(MISSION)}` }), element('i', {}, element('u', { style: `width:${(m.done / m.goal) * 100}%` })))), element('li', { className: `all ${missions().every((m) => m.paid) ? 'done' : ''}` }, element('span', { textContent: 'All three' }), element('b', { textContent: `+${number(ALL_THREE)}` })));
  $('runMap').src = `assets/ui/map_${run.map.id}.webp`;
  $('runName').textContent = `${run.car.name} on ${run.map.name}`;
  $('runNote').textContent = day().run ? `Your best today: ${clock(day().run)}. Everybody has the same car and the same map, so send your ghost around.` : `Everybody gets the same car and the same map today. +${number(RUN)} aura for finishing it.`;
  $('runBtn').disabled = !!room;
  const w = weekly();
  $('weekTitle').textContent = `Event of the week: ${CIRCUITS.find((c) => c.id === w.map).name}`;
  $('weekNote').textContent = `The same for everybody, ${daysLeft()} ${daysLeft() === 1 ? 'day' : 'days'} left. ${number(starPay(w))} aura for every star.`;
  $('weekCard').replaceChildren(levelCard(w, true));
}
$('todayBtn').onclick = () => { showToday(); openSheet('today'); };
async function lend(button, next) {
  if (starting) return;
  const old = button.textContent;
  button.disabled = true;
  button.textContent = 'Loading cars…';
  fillPhone();
  Music.play();
  try {
    await loadCar(next.car);
    stock(next.car);
    for (const until = performance.now() + 30000; !stocked(next.car) && performance.now() < until;) await new Promise((r) => setTimeout(r, 150));
    if (room) leave();
    special = next;
    quest = null;
    await race(next.map, null, { ...PLAIN, laps: next.ghost?.laps || 2, hard: next.ghost?.hard ?? 1 });
  } catch { special = null; toast('The car could not be loaded. Check your internet and try again.'); }
  button.disabled = false;
  button.textContent = old;
}
$('runBtn').onclick = (e) => { const { map, car } = runOfDay(); lend(e.currentTarget, { kind: 'run', map: map.id, car: car.id, paint: car.paint, tune: [0, 0, 0, 0], stats: statsWith(car.id, [0, 0, 0, 0]) }); };

// ---------- challenges ----------
let linkFor = null, link = '';
async function challengeLink() {
  if (linkFor === recorder) return link;
  const r = ride(), of = recorder;
  const text = await pack(of.rows, { map: track.id, laps: live.laps, hard: live.hard, car: r.car, paint: r.paint, tune: special?.tune || tuneList(r.car), time: me.finished, aura: auraTotal, name: save.name || 'A friend' });
  linkFor = of;
  return (link = `${location.origin}${location.pathname}#g=${text}`);
}
async function challenge(button) {
  if (!me?.finished) return;
  try { const url = await challengeLink(); await pass(button, `${save.name || 'I'} did ${clock(me.finished)} on ${track.name}. Race my ghost in Aura Racer:`, url); } catch { toast('This browser cannot make challenge links.'); }
}
function showChallenge(run) {
  const map_ = CIRCUITS.find((c) => c.id === run.map);
  $('chMap').src = `assets/ui/map_${run.map}.webp`;
  $('chTitle').textContent = `${run.name} wants to race you`;
  $('chText').textContent = `${clock(run.time)} on ${map_.name}, ${longText({ ...PLAIN, laps: run.laps })}, ${LEVELS[run.hard].name}. You get the same ${design(run.car).name}, so there are no excuses.`;
  $('chBtn').onclick = (e) => lend(e.currentTarget, { kind: 'ghost', ghost: run, map: run.map, car: run.car, paint: run.paint, tune: run.tune, stats: statsWith(run.car, run.tune) });
  openSheet('challenge');
  loadCar(run.car).catch(() => {});
}
setInterval(() => {
  const on = !!ghost && state === 'racing' && ghostLead !== null;
  $('ghostGap').hidden = !on;
  if (!on) return;
  $('ghostGap').textContent = `${ghostLead > 0 ? '+' : '−'}${Math.abs(ghostLead).toFixed(1)}  ${special.ghost.name}`;
  $('ghostGap').className = ghostLead > 0 ? 'behind' : '';
}, 100);

// ---------- the best moment as a video ----------
let clip = null, clipFile = null;
const sheetPicture = $('clipCanvas').getContext('2d');
function makeClip() {
  const best = tape.best();
  if (!best || clip) return;
  clipFile = null;
  openSheet('clip');
  $('clipTitle').textContent = 'Filming your best moment…';
  $('clipText').textContent = 'A few seconds. Keep this page open.';
  $('clipSave').hidden = $('clipVideo').hidden = true;
  $('clipCanvas').hidden = false;
  renderer.setPixelRatio(1);
  renderer.setSize(FILM_W, FILM_H, false);
  composer.setPixelRatio(1);
  composer.setSize(FILM_W, FILM_H);
  city.share = 1;
  output.material.uniforms.texel.value.set(1 / FILM_W, 1 / FILM_H);
  camera.aspect = FILM_W / FILM_H;
  const keep = racers.map((r) => [r, Object.fromEntries(['speed', 'mode', 'drift', 'glow', 's', 'route', 'steer'].map((k) => [k, r[k]]))]);
  clip = { best, t: best.time - 3, end: Math.min(tape.end() - 0.05, best.time + 2.1), age: 0, after: -1, side: Math.random() < 0.5 ? -1 : 1, keep, film: record($('clipCanvas')), stop: false };
}
function endClip(ready) {
  const { keep, film } = clip;
  clip = null;
  for (const [r, was] of keep) Object.assign(r, was);
  resize();
  const done = film.stop();
  if (!ready) return;
  done.then((file) => {
    if (sheet !== 'clip') return;
    clipFile = file;
    const video = $('clipVideo');
    if (video.src) URL.revokeObjectURL(video.src);
    video.src = URL.createObjectURL(file);
    video.hidden = false;
    $('clipCanvas').hidden = true;
    video.play().catch(() => {});
    $('clipTitle').textContent = 'Your best moment';
    $('clipText').textContent = 'It has no sound on purpose: add a trending song when you post it.';
    $('clipSave').hidden = false;
  }).catch(() => { $('clipTitle').textContent = 'The video did not work'; $('clipText').textContent = 'This browser stopped the recording. Try it again, or in Chrome.'; });
}
// flames, wheels, lights and auras of cars that are moved by the tape
function dressCars(dt, step, high) {
  for (const r of racers) {
    for (const f of r.flames) { f.visible = r.mode > 0; if (f.visible) { f.material.color.set(FLAME[r.mode]); f.scale.set(1.2, 1.2, 1.1 + Math.random() * 0.5); } }
    for (const w of r.model.userData.wheels) { w.spin.rotation.x += (r.speed / r.model.userData.radius) * step; if (w.front) w.steer.rotation.y = -clamp(r.drift ? -r.drift * 0.42 + r.steer * 0.12 : r.steer * 0.3, -0.5, 0.5); }
    for (const b of r.model.userData.brakes) b.material.opacity = r.drift ? 1 : 0.35;
    r.pools[2].visible = false;
    r.holder.updateMatrixWorld();
    updateTrail(r, step);
    r.veil.update(dt, performance.now() / 1000, r.glow ? 1.1 : auraOf(r.veil.id).edge ? 0.65 : 0, r.speed, high, r.glow > 0);
  }
}
const filmAt = new THREE.Vector3(), filmLook = new THREE.Vector3(), ahead_ = new THREE.Vector3(), beside = new THREE.Vector3();
function filmClip(dt) {
  const c = clip, gap = c.t - c.best.time, slowed = gap > -0.35 && gap < 0.75;
  if (sheet !== 'clip') return endClip(false);
  c.age += dt;
  const step = Math.min(dt, 0.06) * (slowed ? 0.4 : 1);
  c.t += step;
  if (gap >= -0.1) c.after = Math.max(0, c.after) + dt;
  if (c.t >= c.end) return endClip(true);
  tape.show(c.t);
  dressCars(dt, step, FILM_H);
  // first close behind the car, then a slow circle past its side while time almost stands still
  const p = me.holder.position, road = track.at(me.s, me.route), near = clamp((gap + 0.6) / 0.9, 0, 1), k = near * near * (3 - 2 * near);
  ahead_.set(Math.sin(road.heading), 0, -Math.cos(road.heading));
  beside.set(Math.cos(road.heading), 0, Math.sin(road.heading));
  const angle = Math.PI + c.side * (0.32 + k * (1.15 + Math.max(0, c.after) * 0.28)), far = 8 + k * 1.8;
  filmAt.copy(p).addScaledVector(ahead_, Math.cos(angle) * far).addScaledVector(beside, Math.sin(angle) * far);
  filmAt.y = Math.max(road.y + 0.7, p.y + 1.9 - k * 1.1);
  eye.copy(filmAt);
  filmLook.copy(p).setY(p.y + 0.55 + (1 - k) * 0.5);
  look.copy(filmLook);
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.fov = 62 - k * 8;
  camera.updateProjectionMatrix();
  for (const r of racers) if (r !== me && r.holder.position.distanceTo(eye) < 4) r.holder.visible = false;
  picture.scene = scene;
  renderer.toneMappingExposure = raceExposure * save.bright;
  lens.uniforms.drain.value = 0;
  lens.uniforms.blur.value = slowed ? 0 : 0.02;
  sunShafts();
  city.follow(p, me.s, performance.now() / 1000, me.route, camera.position);
  draw();
  drawTitle(sheetPicture, renderer.domElement, { text: c.best.text, points: c.best.points, name: save.name, car: design(me.carId).name, map: track.name, site: ['localhost', '127.0.0.1'].includes(location.hostname) ? '' : `${location.host}${location.pathname.replace(/\/$/, '')}` }, c.after, c.age);
}
// ---------- the edit between the finish line and the celebration ----------
let edit = null, warmed = false, readyAt = 0;
const SKIP_AFTER = 1.2, HOLD = 0.55, WAIT = 2.6; // a player is still hammering nitro at the line, so skipping waits a moment; and the edit waits at most this long for the first beat of its song
const heldCanvas = document.createElement('canvas'), heldPicture = new THREE.CanvasTexture(heldCanvas), front_ = new THREE.Vector3(), right_ = new THREE.Vector3(), nose_ = new THREE.Vector3();
heldPicture.generateMipmaps = false;
heldPicture.minFilter = THREE.LinearFilter;
effects.uniforms.held.value = heldPicture;
const rampNear = (x) => !x.route && track.ramps.some((q) => track.ahead(q.s - 45, x.s) < 45 + q.len + 15); // a camera down at the wheels would end up under it
// only the last stretch without a jump: rivals and police that fell back come in again somewhere else
const inOnePiece = (r, all) => { let from = 0; if (r !== me) all.forEach((x, i) => { if (x.route < 0 || (i && Math.abs(x.s - all[i - 1].s) > 40)) from = i + 1; }); return all.slice(from); };
const looks = (r) => inOnePiece(r, tape.samples(r)).map((x) => ({ ...x, air: x.y - track.at(x.s, x.route).y > 0.8 || rampNear(x) }));
function startEdit(place, after) {
  const samples = looks(me);
  if (samples.length < 8) return after(place); // too short a race to cut anything from
  edit = { win: place === 1, place, after, samples, age: 0, phase: 'hold', i: -1 };
  const kind = edit.win ? 'win' : 'lose', runs = Music.running(kind, 0.45);
  edit.early = !!runs;
  edit.song = runs || Music.toEdit(kind);
  early = null;
  edit.long = edit.song ? 60 / edit.song.bpm : 0.5;
  if (!edit.win) Dj.scratch();
}
function openEdit() {
  const e = edit, end = tape.end(), name = save.name || 'You', near_ = racers.filter((r) => r !== me && !r.off).sort((a, b) => Math.abs(a.s - me.s) - Math.abs(b.s - me.s))[0], winner = live.mode === 'chase' && !room ? near_ || me : order()[0], long = e.long, calm = save.effects < 1;
  if (room) { e.place = order().indexOf(me) + 1; e.win = e.place === 1; } // a photo finish with a friend is only sure when both times are here
  e.keep = racers.map((r) => [r, Object.fromEntries(['speed', 'mode', 'drift', 'glow', 's', 'route', 'steer'].map((k) => [k, r[k]]))]);
  e.calm = calm;
  const hits = readHits(e.song && HITS[e.song.id || e.song.file]);
  if (e.win) { // the same kind of edit never comes twice in a row
    const kinds = Object.keys(STYLES).filter((k) => k !== save.lastCut);
    save.lastCut = e.style = e.song?.cut || debug.cut || pick(kinds);
    store();
  }
  e.cuts = e.win ? planWin({ hits, style: e.style, calm, most: e.song?.end ? (e.song.end - e.song.from) / long : 99, samples: e.samples, moments: tape.list(1), end, long: e.long, name, car: design(me.carId).name, words: { win: pick(WIN) } })
    : planLose({ hits, title: { chase: 'busted', bomb: 'blown up', knockout: 'knocked out' }[live.mode], samples: e.samples, fails: tape.list(-1).map((m) => ({ ...m, crash: m.text === 'WRECKED' })), end, long, place: e.place, winner: winner === me || looks(winner).length < 8 ? null : winner, winnerName: winner.name, winnerSamples: looks(winner), words: { lose: pick(LOSE) } });
  e.age = 0;
  e.phase = 'cuts';
  const wide = Math.min(1600, renderer.domElement.width);
  if (heldCanvas.width !== wide || heldCanvas.height !== Math.round((wide * innerHeight) / innerWidth)) { heldPicture.dispose(); heldCanvas.width = wide; heldCanvas.height = Math.round((wide * innerHeight) / innerWidth); }
  heldCanvas.getContext('2d').drawImage(renderer.domElement, 0, 0, heldCanvas.width, heldCanvas.height);
  heldPicture.needsUpdate = true;
  effects.enabled = true;
  effects.uniforms.seed.value = Math.random() * 90;
  effects.uniforms.tear.value = e.win ? 0 : -1;
  document.body.classList.add('editing');
  document.body.classList.remove('cinema');
  for (const c of wrecks) for (const { mesh } of c.debris) mesh.visible = false;
  $('edit').hidden = false;
  $('editSkip').hidden = true;
  e.t = Math.max(0, Music.beats() ?? 0); // the edit's own clock, in beats
  e.off = 0;
  e.total = 0;
  if (e.win) Dj.rip();
  nextCut();
}
// While the car rolls out, the song starts just before its best part. The edit opens on that beat.
function holdEdit(dt) {
  const e = edit, t = Music.beats(), left = t === null ? (e.song ? WAIT : 0.95) - e.age : -t * e.long; // seconds until the first beat
  e.age += dt;
  me.doneAt = played; // the celebration comes after the edit
  if (left < 1.4 && !e.rise) { e.rise = true; if (e.win && left > 0.3) Dj.riser(left); }
  if (!e.win && left < 0.85 && !e.dead) { e.dead = e.age; Dj.off(); heldOff(); } // the television dies, noise, then the old tape
  if (e.age > (e.early && e.win ? 0.22 : HOLD) && left <= 0.02) return openEdit();
  if (e.dead) { const age = e.age - e.dead, fx = effects.uniforms; fx.time.value = e.age; fx.tv.value = Math.min(1, age / 0.42); fx.snow.value = age > 0.6 ? (e.calm ? 0.4 : 0.9) : 0; if (age > 0.6 && !e.hiss) { e.hiss = true; Dj.static(0.25); } }
}
function heldOff() {
  edit.calm = save.effects < 1;
  dress({ look: '', side: 1, froze: -1 }, 9, 0, edit.calm);
  const fx = effects.uniforms;
  fx.bars.value = fx.streaks.value = fx.bulge.value = 0;
  fx.zoom.value = 1;
  fx.tear.value = -1;
  effects.enabled = true;
  document.body.classList.add('editing');
}
// words stand where the car is not: below left or above left
const corner_ = new THREE.Vector3();
function titleSpot(cut) {
  const r = cut.of && racers.includes(cut.of) ? cut.of : me, u_ = r.model.userData, L = u_.length / 2, W = (u_.width || 1.9) / 2, H = u_.height || 1.3;
  let left = 9, top = -9, low = 9;
  for (let i = 0; i < 8; i++) {
    corner_.copy(r.holder.position).addScaledVector(right_, i & 1 ? W : -W).addScaledVector(nose_, i & 2 ? L : -L);
    corner_.y += i & 4 ? H : 0;
    corner_.project(camera);
    left = Math.min(left, corner_.x); top = Math.max(top, corner_.y); low = Math.min(low, corner_.y);
  }
  if (left > 0.15) return cut.side > 0 ? 'left' : 'right';
  return top > 0.62 && low > -0.35 ? 'left' : 'right';
}
function title(cut) {
  $('editWord').textContent = cut?.word || '';
  $('editSub').textContent = cut?.sub || '';
  $('edit').className = cut?.word ? `${cut.look} ${cut.small ? 'small' : ''} ${cut.arrow ? 'arrow' : ''} ${cut.arrow ? '' : titleSpot(cut)}` : cut?.look || '';
  if (cut?.word) { const t = $('editTitle'); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; }
}
function nextCut() {
  const e = edit, cut = e.cuts[++e.i];
  if (!cut) return false;
  Object.assign(cut, { age: 0, at: tapeAt(cut, 0, e.long), froze: -1, told: false, duns: 0 });
  for (const r of racers) r.trail.points.forEach((list) => (list.length = 0));
  title(null);
  $('editRec').hidden = !/vhs|grey/.test(cut.look);
  return true;
}
// puts everything back as it was at the line
function closeEdit() {
  if (!edit) return;
  for (const [r, was] of edit.keep || []) Object.assign(r, was);
  for (const r of racers) r.trail.points.forEach((list) => (list.length = 0));
  for (const c of wrecks) for (const { mesh } of c.debris) mesh.visible = true;
  edit = null;
  memory.on = false;
  effects.uniforms.way.value = 0;
  effects.enabled = false;
  document.body.classList.remove('editing');
  $('edit').hidden = true;
}
function endEdit() {
  const { after, win, place } = edit;
  closeEdit();
  Object.assign(me, { speed: Math.min(me.speed, 14), yaw: 0, travel: 0, drift: 0, steer: 0, spin: 0, mode: 0, h: 0, vy: 0, air: false, pitch: 0, roll: 0, flat: 0, rollRate: 0, flatRate: 0 }); // it was still racing when the edit began
  flash = win ? 1 : 0.25;
  snapCamera = true;
  after(place);
}
const canSkip = () => edit && edit.phase !== 'hold' && edit.total > SKIP_AFTER;
$('editSkip').onclick = () => canSkip() && endEdit();
// where the camera stands beside the car: to the side, up, ahead; then the point it looks at in the same way; then the lens
const SHOTS = {
  reveal: (L, W, k, a) => { const down = Math.max(0, 1 - a / 1.15) ** 2; return [2.5 + k * 0.5, 0.75, L / 2 + 3.7 - k * 0.6, 0, 0.62 + down * 3.2, 0.2, 38]; },
  hero: (L, W, k) => [2.7, 0.7, L / 2 + 3.4 - k * 0.7, 0, 0.6, 0.3, 36],
  lamp: (L, W, k) => [W / 2 + 0.55, 0.76, L / 2 + 1.25 - k * 0.3, W / 2 - 0.36, 0.6, L / 2 - 0.3, 30],
  wheel: (L, W, k) => [W / 2 + 1.5, 0.5, L * 0.34 + 0.9 - k * 0.5, W / 2 - 0.2, 0.42, L * 0.27, 38],
  low: (L, W, k) => [1.5 + k * 0.4, 0.38, L / 2 + 1.9, 0, 0.62, 0, 58],
  pipe: (L, W, k) => [1.15, 0.5, -L / 2 - 1.75 + k * 0.3, 0.25, 0.45, -L / 2 + 0.2, 42],
  tail: (L, W, k) => [2.1, 0.95, -L / 2 - 2.2 + k * 0.3, 0.25, 0.6, -L / 2 + 0.7, 40],
  drone: (L, W, k) => [2.2, 5.2 + k * 1.6, -5.2, 0, 0.3, 1, 48],
  chase: (L, W, k) => [0.9, 2, -L / 2 - 5 - k, 0, 0.7, 4, 52],
  line: (L, W, k) => [1.7 + k * 0.7, 0.5 + k * 0.2, L / 2 + 8.5 - k * 5.6, 0, 0.62, 0, 40],
};
// where the wheel or the lamp of this shot is in the picture, and how big: the next shot comes through it
const hub = new THREE.Vector3(), rim = new THREE.Vector3();
function roundThing(cut, r, L, W) {
  if (cut.cam === 'wheel') {
    const { wheels, radius } = r.model.userData;
    let best = 1e9;
    for (const w of wheels) { w.steer.getWorldPosition(tmp); const d = tmp.distanceToSquared(camera.position); if (d < best) { best = d; hub.copy(tmp); } }
    if (best === 1e9) return null;
    rim.copy(hub).y += (radius || 0.33) * 0.72;
  } else if (cut.cam === 'lamp') {
    hub.copy(r.holder.position).addScaledVector(right_, (W / 2 - 0.36) * cut.side).addScaledVector(nose_, L / 2 - 0.25);
    hub.y += 0.62;
    rim.copy(hub).y += 0.17;
  } else return null;
  hub.project(camera);
  rim.project(camera);
  return [hub.x / 2 + 0.5, hub.y / 2 + 0.5, Math.abs(rim.y - hub.y) / 2];
}
// which side of the car to film: away from the wall, but above all away from another car beside it
function aimCut(cut, r) {
  cut.aimed = true;
  tape.show(cut.peak ?? cut.at);
  const p = r.holder.position, road = track.at(r.s, r.route), rx = Math.cos(road.heading), rz = Math.sin(road.heading), lane_ = (p.x - road.x) * rx + (p.z - road.z) * rz;
  const near = racers.filter((o) => o !== r && o.holder.visible && o.holder.position.distanceTo(p) < 9).sort((a, b) => a.holder.position.distanceTo(p) - b.holder.position.distanceTo(p))[0];
  const beside_ = near ? (near.holder.position.x - p.x) * rx + (near.holder.position.z - p.z) * rz : 0;
  if (Math.abs(lane_) > 5) cut.side = -Math.sign(lane_); else if (Math.abs(beside_) > 1) cut.side = -Math.sign(beside_); else if (Math.abs(lane_) > 2.5) cut.side = -Math.sign(lane_);
}
function runEdit(dt) {
  const e = edit;
  if (state !== 'finish' || !me) return closeEdit();
  e.total = (e.total || 0) + dt;
  hush();
  if (ghost) ghost.holder.visible = false;
  e.age += dt;
  $('editSkip').hidden = !canSkip();
  if (room) { // friends still see the car where it really is
    const now_ = e.keep.map(([r]) => [r, { speed: r.speed, mode: r.mode, drift: r.drift, glow: r.glow, s: r.s, route: r.route, steer: r.steer }]);
    for (const [r, was] of e.keep) Object.assign(r, was);
    sendState(dt);
    for (const [r, was] of now_) Object.assign(r, was);
  }
  const fx = effects.uniforms, wide = $('game').clientWidth / Math.max(1, $('game').clientHeight);
  fx.aspect.value = wide;
  fx.time.value = e.total;
  Music.muffle(0);
  let cut = e.cuts[e.i];
  // the clock: it runs by itself and leans on the song, so it is exact to a few thousandths of a second and never jumps
  const heard = Music.beats();
  e.t += dt / e.long;
  if (heard !== null) { const lead = heard + 0.02 / e.long; if (Math.abs(lead - e.off - e.t) > 0.75) e.off = Math.round(lead - e.t); e.t += (lead - e.off - e.t) * Math.min(1, dt * 7); }
  // a transition begins a little before its hit, so that it arrives exactly on it
  while (e.cuts[e.i + 1] ? e.t >= e.cuts[e.i + 1].from - e.cuts[e.i + 1].lead : e.t >= cut.from + cut.beats) { if (!nextCut()) return endEdit(); cut = e.cuts[e.i]; }
  const b = e.t - cut.from, stop = Math.min(cut.stop ?? 1e9, tape.end() - 0.04), was = cut.at;
  cut.age = b < 0 ? 9 : b * e.long;
  if (b >= 0 && !cut.landed) { cut.landed = true; if (e.win) { if (cut.hit) Dj.cut(cut.hit); } else if (cut.hit) Dj.impact(cut.hit); else Dj.static(); }
  const k = glide(cut, b), r = cut.of && racers.includes(cut.of) ? cut.of : me;
  cut.at = Math.min(stop, tapeAt(cut, b, e.long));
  const step = Math.max(0, cut.at - was), gap = cut.peak ? (b - cut.on) * e.long : -9; // seconds since the hit
  cut.slowed = cut.peak && b > cut.on - 0.1 && b < cut.on + 1;
  if (cut.dun && b >= cut.freeze) cut.froze = b - cut.freeze;
  if (cut.froze >= 0 && cut.duns < 3 && cut.froze * 2 >= cut.duns) Dj.dun(cut.duns++);
  if (!cut.aimed) aimCut(cut, r);
  tape.show(cut.at);
  dressCars(dt, cut.at < stop ? step : 0, renderer.domElement.height);
  if (!cut.told && b >= (cut.say ?? cut.on ?? 0)) { cut.told = true; title(cut); if (cut.peak && !cut.dun) Dj.impact(0.8); if (cut.fail) Dj.fail(); }

  const p = r.holder.position, road = track.at(r.s, r.route), u_ = r.model.userData, L = u_.length, W = u_.width || 1.9;
  ahead_.set(Math.sin(road.heading), 0, -Math.cos(road.heading));
  beside.set(Math.cos(road.heading), 0, Math.sin(road.heading));
  const lane_ = (p.x - road.x) * beside.x + (p.z - road.z) * beside.z;
  front_.set(0, 0, -1).applyQuaternion(r.holder.quaternion).setY(0);
  if (front_.lengthSq() < 0.1 || r.crash) front_.copy(ahead_);
  front_.normalize();
  right_.set(-front_.z, 0, front_.x);
  nose_.copy(front_);
  let lens_;
  if (cut.cam === 'orbit') {
    const near = clamp((gap + 0.5) / 0.5, 0, 1), turn = near * near * (3 - 2 * near), angle = Math.PI - cut.side * (0.45 + turn * 1.25 + k * 0.4), far = 6.6 + turn * 1.2 + Math.max(0, u_.height - 1.5) * 2;
    eye.copy(p).addScaledVector(ahead_, Math.cos(angle) * far).addScaledVector(beside, Math.sin(angle) * far);
    eye.y = p.y + 1.7 - turn * 0.8;
    look.copy(p).setY(p.y + 0.6);
    lens_ = 54 - turn * 6;
  } else {
    const [x, y, z, lx, ly, lz, fov] = SHOTS[cut.cam](L, W, k, cut.age), side = cut.side;
    eye.copy(p).addScaledVector(right_, x * side).addScaledVector(front_, z);
    eye.y = p.y + y;
    look.copy(p).addScaledVector(right_, lx * side).addScaledVector(front_, lz);
    look.y = p.y + ly;
    lens_ = fov;
  }
  // stay between the walls and above the road
  const off = (eye.x - road.x) * beside.x + (eye.z - road.z) * beside.z, most = Math.max(HALF - 0.7, Math.abs(lane_) + 0.3);
  if (Math.abs(off) > most) eye.addScaledVector(beside, Math.sign(off) * most - off);
  const slope = track.surface(r.s + (eye.x - p.x) * ahead_.x + (eye.z - p.z) * ahead_.z, clamp(off, -most, most), r.route);
  eye.y = Math.max(eye.y, road.y + 0.32 + (slope ? slope.h + 0.25 : 0));
  const shake = (e.calm ? 0.2 : 1) * (0.006 + 0.05 * Math.max(0, 1 - cut.age / 0.25));
  eye.x += Math.sin(e.total * 13) * shake;
  eye.y += Math.sin(e.total * 17 + 1) * shake;
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.fov = camera.aspect < 1 ? lens_ * 1.45 : lens_;
  camera.updateProjectionMatrix();
  // nobody may stand in the picture
  tmp.copy(p).sub(eye);
  const deep = tmp.length();
  tmp.divideScalar(deep);
  for (const o of racers) {
    if (o === r) continue;
    front_.copy(o.holder.position).sub(eye);
    const along = front_.dot(tmp);
    if (front_.length() < 4 || (along > 0 && along < deep - 0.5 && Math.sqrt(Math.max(0, front_.lengthSq() - along * along)) < 2.6)) o.holder.visible = o.trail.mesh.visible = false;
  }
  picture.scene = scene;
  renderer.toneMappingExposure = raceExposure * save.bright;
  lens.uniforms.drain.value = 0;
  lens.uniforms.blur.value = cut.slowed || cut.froze >= 0 ? 0 : 0.014;
  sunShafts();
  city.follow(p, r.s, performance.now() / 1000, r.route, camera.position);
  street.streetAt.value.set(road.x, road.y, road.z);
  street.streetTo.value.copy(ahead_);
  city.street(street.streetRun.value, r.s, r.route);
  updateSound({ on: cut.froze < 0, ratio: (r.speed / (r.stats.top * 1.3)) * (cut.slowed ? 0.45 : 0.8), drift: r.drift, nitro: cut.froze < 0 ? r.mode : 0, air: false });
  dress(cut, cut.age, k, e.calm, b, e.long);
  passage(cut, b, e.spot);
  memory.on = !fx.way.value; // the picture before the next cut
  if (memory.on) e.spot = roundThing(cut, r, L, W);
  if (e.win) { fx.tear.value = e.t < 2 ? clamp(e.t / 2, 0, 1) : -1; // torn through on the second beat, gone on the third
    if (cut.last) fx.white.value = Math.max(0, (k - 0.9) / 0.1) * (e.calm ? 0.3 : 1); } else if (cut.last) fx.black.value = Math.max(0, (k - 0.88) / 0.12);
  draw();
}
$('clipBtn').onclick = (e) => { e.currentTarget.blur(); makeClip(); };
$('clipClose').onclick = () => { closeSheets(); $('clipVideo').pause(); };
$('clipSave').onclick = async () => {
  if (!clipFile) return;
  try { if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [clipFile] })) return await navigator.share({ files: [clipFile] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(clipFile), download: clipFile.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

let drawnAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  Input.poll(now, inRace() && !edit, act, (code) => (edit ? ['Enter', 'Start'].includes(code) && canSkip() && endEdit() : (document.body.classList.add('byKey'), menuKey(code))));
  if (photo && frozen()) { last = now; return drawPhoto(); }
  if (frozen()) {
    // paused: nothing moves, so a few pictures a second are plenty (settings and window size can still change)
    last = now;
    Music.muffle(0.55);
    if (now - drawnAt > 200) { drawnAt = now; draw(); }
    return;
  }
  const gone = (now - last) / 1000, realDt = Math.min(gone, 0.05);
  last = now;
  if (clip) return filmClip(realDt);
  if (edit && edit.phase !== 'hold') return runEdit(realDt);
  played += realDt;
  if (gone < 1.5) keepSmooth(gone); // a longer gap was a hidden tab
  if (slow > 0) { slow -= realDt; if (slow <= 0 && state !== 'finish') { if (shot && me && !(me.wreck > 0)) tail = { eye: eye.clone().sub(me.holder.position), look: look.clone().sub(me.holder.position), age: 0 }; shot = null; } }
  // time bends, it does not switch: a hard stop at the hit, slow motion, and gently back to full speed
  const paceTo = slow > 0 && !room ? (state === 'finish' ? 0.75 : hitStop > 0 ? 0.05 : 0.3) : 1;
  hitStop = Math.max(0, hitStop - realDt);
  tempo = state === 'finish' || room ? paceTo : tempo + (paceTo - tempo) * Math.min(1, realDt * (paceTo < tempo ? 26 : 5));
  const dt = realDt * tempo; // friends share one clock, so no slow motion online
  if (state !== 'menu') update(dt, realDt);
  sendState(realDt);
  if (state === 'menu') { for (const w of me?.model.userData.wheels || []) if (w.front) w.steer.rotation.y = -0.32; } else for (const r of racers) if (!r.off) pose(r, dt);
  modes.draw();
  for (const c of wrecks) poseDebris(c);
  Music.muffle(show ? 0.15 : state === 'countdown' ? 0.7 : shot && state !== 'finish' ? 0.62 : me?.air && state === 'racing' ? 0.45 : 0);
  moveGhost(dt);
  if (['racing', 'finish'].includes(state) && $('results').hidden) tape.add(time, racers);
  updateSay(realDt, camera.position);
  updatePuffs(dt);
  updateRings(dt);
  auraSparks(dt);
  film(realDt);
  const home = state === 'menu';
  picture.scene = home ? showroom.scene : scene;
  renderer.toneMappingExposure = home ? 0.95 : raceExposure * save.bright;
  if (home) lens.uniforms.sun.value.z = 0; else sunShafts();
  const intro = !!show?.now;
  $('intro').hidden = !intro;
  for (const r of racers) { if (!r.holder.visible) { r.trail.mesh.visible = false; continue; } r.holder.updateMatrixWorld(); updateTrail(r, dt); wearAura(r, realDt); }

  document.body.classList.toggle('cinema', !!shot || !!show);
  flash = Math.max(0, flash - realDt * 2.5);
  $('flash').style.opacity = flash * save.effects;
  const racing = me && state === 'racing' && !shot;
  gloom = Math.max(0, gloom - realDt * 0.55);
  if (gloom > 0.2 && me && !me.crash && state === 'racing' && Math.random() < 0.5) puff(tmp.copy(me.holder.position).setY(me.holder.position.y + 1), 0x17171b, { life: 0.9, from: 0.5, to: 2.6, alpha: 0.4 * gloom, rise: 2 });
  lens.uniforms.drain.value = Math.min(0.9, (shot && state !== 'finish' ? 0.3 : 0) + gloom * 0.85);
  lens.uniforms.blur.value = racing ? clamp((me.speed - 60) / 1500 + [0, 0.018, 0.026, 0.045][me.mode] + (me.glow ? 0.012 : 0), 0, 0.075) * save.blur : 0;
  tint.set(racing && me.glow ? 0xffb030 : racing && me.mode ? FLAME[me.mode] : 0).multiplyScalar(0.07);
  lens.uniforms.tint.value.lerp(tint, Math.min(1, realDt * 6));

  if (me && (state === 'racing' || state === 'countdown')) updateHud();
  updateSound({ on: state === 'racing' || state === 'countdown' || (state === 'finish' && me?.speed > 2), ratio: state === 'countdown' && !show ? 0.1 + 0.09 * Math.max(0, Math.sin(countdown * 7)) : me ? me.speed / (me.stats.top * 1.3) : 0, drift: me && (me.drift || me.spin > 0), nitro: me?.mode || 0, air: me?.air });
  $('carWait').hidden = !home || !!me?.model.children.length;
  if (home) street.streetRun.value.set(0, 0, 0, 0);
  if (me && !home) {
    city.follow(me.holder.position, me.s, now / 1000, me.route, camera.position);
    const road = track.at(me.s, me.route);
    street.streetAt.value.set(road.x, road.y, road.z);
    street.streetTo.value.set(Math.sin(road.heading), 0, -Math.cos(road.heading));
    city.street(street.streetRun.value, me.s, me.route);
  }
  if (!warmed && state === 'countdown') { warmed = effects.enabled = true; draw(); effects.enabled = false; } // prepared here, so the edit begins without a hitch
  draw();
  if (edit) holdEdit(realDt);
  if (snapCard) makeCard();
}

document.body.classList.toggle('touch', phone);
showCar();
showCircuits();
showSetup();
if (phone && !document.fullscreenElement && matchMedia('(display-mode: browser)').matches) setTimeout(() => state === 'menu' && toast('Tap ⛶ for full screen'), 1500);
// first what the player looks at, then the possible rivals; every other car waits until somebody looks at it
await loadCar(shown).catch(() => {});
stock(myCar()).then(() => {
  city.landmarks();
  loadCrash();
});
for (const id of ['hostBtn', 'joinBtn']) $(id).disabled = false;
const debug = { cut: "", modes, get quest() { return quest; }, drivePart, CHAPTERS, set time(x) { time = x; }, get time() { return time; }, openMaps() { for (const c of CIRCUITS) save.passed[c.id] = 1; showCircuits(); }, pickMap, get racers() { return racers; }, get me() { return me; }, get state() { return state; }, get track() { return track; }, held: Input.heldKeys, Input, rig, get live() { return live; }, get hostRules() { return hostRules; }, setRule, get photo() { return photo; }, menuKey, settings, save, event, think, tapNitro, renderer, composer, camera, gpu, get level() { return level; }, get saving() { return saving; }, draw, bloom, lens, setSaving, setShare, watch, small: () => small, reLevel: setLevel, keepSmooth, pace, Music, get drifting() { return driftMode; }, wrecks, startCrash, wreckCar, auraMode, fillAura() { auraBar = 1; }, get combo() { return combo; }, get score() { return auraTotal; }, setCountdown(x) { countdown = x; }, auto: false, showroom, picture, follow, lose, swipe, offers, get lane() { return lane; }, get story() { return story; }, set aura(x) { save.aura = x; }, showInfo, choose, toMenu, race, get recorder() { return recorder; }, get tape() { return tape; }, get edit() { return edit; }, startEdit, celebrate, endEdit, finishLine_: finishLine, dress, get ghost() { return ghost; }, get special() { return special; }, link: challengeLink, get earned() { return earned; }, finishLine };
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.debug = debug; // for testing only, not on the public site
window.loading.done();
const invited = new URLSearchParams(location.search).get('room')?.toUpperCase();
unpack(/^#g=([\w-]+)$/.exec(location.hash)?.[1] || '').then((run) => { if (run) { history.replaceState(null, '', location.pathname); showChallenge(run); } else if (location.hash.startsWith('#g=')) toast('This challenge link is broken. Ask your friend to send it again.', 6000); });
addEventListener('hashchange', () => /^#g=/.test(location.hash) && location.reload());
if (invited) { history.replaceState(null, '', location.pathname); $('codeInput').value = invited.slice(0, 5); openSheet('friends'); join(); }
requestAnimationFrame(frame);
