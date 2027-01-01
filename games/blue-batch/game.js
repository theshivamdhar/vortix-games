// Blue Batch: puts everything together. Input, first-person view, screens, and the room with friends.
import * as THREE from 'three';
import { createSim, DT, blendQ, LEVER } from './sim.js';
import { PEOPLE, STORY, chapter, goalOf, newsOf, RANKS, rankOf } from './story.js';
import { buildLand } from './land.js';
import { makeVan } from './van.js';
import { makeClutter } from './clutter.js';
import { makeEffects, makeRope } from './effects.js';
import { thing, roadThing, group, box, mat, tagSprite, STEEL, GLOW, add, tube, bake } from './parts.js';
import { person, pose, cleanLook, SUITS, SKINS, HATS, FACES } from './people.js';
import { targets, SPOT, HOME, SEAT, SEATS, SOLIDS, WINCH, TALL, FOOD, TOOLS, NAMES, SUP, JOBS, TEST, SHAKE, LOOK, GUNS, roundAt, inside } from './layout.js';
import { YARD, STOPS, PUMPS, SHOP, LENGTH, TRAILS, FORK, JOIN } from './world.js';
import { makeVoice } from './voice.js';
import { melt } from './scenery.js';
import { newBody, walk, eyes, toWorld } from './walk.js';
import { wake, play, ambience, setVolume, setMusic, songName } from './sound.js';
import { miniGame } from './mini.js';
import { makePost } from './post.js';
import { hostRoom, joinRoom } from './net.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const saved = (() => { try { return JSON.parse(localStorage.blueBatch || '{}'); } catch { return {}; } })();
const my = { name: '', suit: Math.floor(Math.random() * 7), skin: 0, hat: 7, face: 0, sense: 1, volume: 0.8, music: 0.7, trip: 1, earned: 0, bank: 0, trips: 0, wins: 0, bags: 0, camW: 0, camD: 0, gfx: 'auto', own2: [], ...saved };
my.stars ??= my.wins * 3; my.spent ??= Object.values(my.up || {}).reduce((a, l) => a + l * (l + 1), 0); my.stars = Math.max(my.stars, my.spent); // stars buy parts for the RV
const save = () => { try { localStorage.blueBatch = JSON.stringify(my); } catch { /* private window */ } };

// ---------- the picture ----------
let touch = matchMedia('(pointer: coarse)').matches; // fingers
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
THREE.Texture.DEFAULT_ANISOTROPY = 8; // signs and roads stay readable when you look along them
// how much the computer can do. The picture is never drawn smaller than the screen: a slow computer loses soft shadows and glow first, never sharpness
const LEVELS = [{ x: 1, tap: 1.2, soft: 0, map: 1024, every: 2, fine: 90, seeTo: 48400 }, { x: 1, tap: 1.5, soft: 0, map: 1024, every: 2, fine: 220, seeTo: 78400 }, { x: 1.25, tap: 1.75, soft: 0, map: 2048, every: 2, fine: 450, seeTo: 120000 }, { x: 1.25, tap: 2, soft: 1, map: 2048, every: 1, fine: 1100, seeTo: 160000 }, { x: 2, tap: 2.5, soft: 1, map: 2048, every: 1, fine: 1600, seeTo: 160000 }];
let level = 3, sharp = 1, fast60 = 0; const ratioOf = () => (my.gfx === 'fast' && !touch ? 0.85 : LEVELS[level][touch ? 'tap' : 'x']); // only who asks for Fast gets a little less
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.autoClear = false;
const quality = () => { level = my.gfx === 'high' ? 4 : my.gfx === 'fast' ? 0 : clamp(my.level ?? (touch ? 1 : 3), 0, 4); const l = LEVELS[level], n = l.map; fancy = !!l.soft; sharp = Math.min(devicePixelRatio, ratioOf()); renderer.setPixelRatio(sharp); if (sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; } resize(); };
const post = makePost(renderer); let fancy = true, tick = 0; // fancy: with the soft shadows and the glow of post.js
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(74, 1, 0.05, 1500); scene.add(camera);
const sun = new THREE.DirectionalLight(0xffffff, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 140 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
const beams = [-1, 1].map((s) => { const l = new THREE.SpotLight(0xfff1cc, 0, 70, 0.5, 0.6, 1.1); l.position.set(s * 1.4, 0.35, -7.3); l.target.position.set(s * 1.8, -1.6, -24); return l; });
const van = makeVan(), clutter = makeClutter(van.group); scene.add(van.group); for (const l of beams) van.group.add(l, l.target);
const fx = makeEffects(scene), hose = makeRope(scene, 0x17181c, {}, 0.032), rope = makeRope(scene);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 88 : 74; camera.updateProjectionMatrix(); };
addEventListener('resize', () => (sharp !== Math.min(devicePixelRatio, ratioOf()) ? quality() : resize()));

// your own hands
const hands = group(camera), palms = [];
function dressHands() {
  hands.clear(); palms.length = 0;
  for (const s of [-1, 1]) { const h = group(hands), suit = mat(SUITS[cleanLook(my).suit], { roughness: 0.62 }), glove = mat(0x4aa3e0, { roughness: 0.5 }); const cuff = mat(0x23262d, { roughness: 0.6 }); h.userData.f = []; box(0.115, 0.1, 0.14, glove, 0, 0, 0, h, 0.022); { const a = group(h, -s * 0.06, 0.012, -0.01); box(0.036, 0.042, 0.085, glove, 0, 0, -0.02, a, 0.012); h.userData.f.push([a, group(a), s]); } box(0.13, 0.116, 0.035, cuff, 0, 0, 0.085, h, 0.01); box(0.122, 0.112, 0.95, suit, 0, 0, 0.56, h, 0.02); h.userData.s = s; h.position.set(s * 0.3, -0.5, -0.4); h.traverse((o) => { o.castShadow = false; }); palms.push(h); }
}
const grip = group(camera); let gripKind = '';
const wagon = (paint, roof) => { const g = group(scene), body = group(g), k = mat(paint, { metalness: 0.5, roughness: 0.25 }); box(1.9, 0.55, 4.6, k, 0, 0.62, 0, body, 0.14); for (const x of [-0.85, 0.85]) for (const z of [-1.5, 1.5]) tube(0.36, 0.28, 0x141416, x, 0.36, z, body, 0.36, 0, Math.PI / 2); for (const x of [-0.62, 0.62]) box(0.34, 0.16, 0.05, mat(0xfff3c8, GLOW(0xfff3c8, 2)), x, 0.7, -2.31, body, 0.02); roof(body); bake(body); g.visible = false; return g; };
const glassy = () => mat(0x1c2733, { roughness: 0.05 });
const copShow = wagon(0x15181f, (g) => { const w = mat(0xf4f5f7, { metalness: 0.3, roughness: 0.3 }); box(1.92, 0.4, 1.7, w, 0, 0.66, 0.1, g, 0.06); box(1.6, 0.55, 2.3, glassy(), 0, 1.12, 0.2, g, 0.16); box(1.55, 0.08, 1.7, w, 0, 1.4, 0.25, g, 0.03); });
const copLights = [[-0.45, 0xff2020], [0.45, 0x2050ff]].map(([x, c]) => box(0.7, 0.14, 0.26, mat(c, GLOW(c, 3)), x, 1.52, 0.2, copShow, 0.04));
const rivalShow = wagon(0x0b0c10, (g) => { box(1.65, 0.6, 1.5, glassy(), 0, 1.15, -0.35, g, 0.14); box(1.6, 0.08, 1.2, 0x0b0c10, 0, 1.46, -0.3, g, 0.03); for (const x of [-0.88, 0.88]) box(0.12, 0.3, 1.9, 0x0b0c10, x, 0.98, 1.3, g, 0.03); box(1.7, 0.3, 0.1, 0x0b0c10, 0, 0.98, 2.24, g, 0.03); box(2, 0.12, 0.16, 0xb9c0c8, 0, 0.5, -2.36, g, 0.04); for (const x of [-0.5, 0, 0.5]) box(0.22, 0.12, 0.06, mat(0xfff3c8, GLOW(0xfff3c8, 2)), x, 1.56, -0.8, g, 0.02); });
const dentists = [-0.42, 0.42].map((x, i) => { const p = person({ suit: 7 % SUITS.length, skin: i, hat: 0, face: 2 }); p.position.set(x, 0.62, 1.2); rivalShow.add(p); return p; });
// the police: each inspector has a face of their own. With a torch for the visit, with a gun when it gets serious
const COPS = { plum: { skin: 1, face: 3 }, prune: { skin: 2, face: 4 }, quince: { skin: 3, face: 1 }, swat: { skin: 0, face: 1, cop: 2 }, dent: { suit: 6, skin: 0, hat: 6, face: 3, cop: 0 } }, visitors = {}, cops = new Map(); let tailZ = 60, wreck = 0;
const visitor = (who) => visitors[who] || (visitors[who] = withTorch(person({ cop: 1, ...COPS[who] })));
function withTorch(plum) { van.group.add(plum); plum.visible = false; const t = group(plum.userData.hand, 0.18, 0.02, 0); tube(0.03, 0.2, 0x17171a, 0, 0, 0, t, 0.03, Math.PI / 2); tube(0.045, 0.06, 0x3a3f48, 0, 0, -0.12, t, 0.045, Math.PI / 2); const c = add(new THREE.ConeGeometry(0.75, 3, 20, 1, true).translate(0, -1.5, 0), new THREE.MeshBasicMaterial({ color: 0xfff2b8, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }), 0, 0, -0.14, t, Math.PI / 2); c.castShadow = c.receiveShadow = false; return plum; }
// bullets leave a short bright line
const lines = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 1), new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })); m.visible = false; m.t = 0; scene.add(m); return m; }); let lineN = 0;
function trace(a, b) { const m = lines[lineN++ % lines.length], A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); if (A.distanceTo(camera.position) < 1.3) A.add(new THREE.Vector3(0.14, -0.1, -0.35).applyQuaternion(camera.quaternion)); fx.spray('spark', A.toArray(), 3, [S.rv.v[0], 1, S.rv.v[2]], 1.5); fx.spray('fire', A.toArray(), 2, S.rv.v, 0.3); fx.spray('dust', b, 2, [0, 0.6, 0], 0.5); m.position.copy(A).lerp(B, 0.5); m.lookAt(B); m.scale.z = A.distanceTo(B); m.visible = true; m.t = 0.07; }
const arrow = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true, toneMapped: false })); arrow.renderOrder = 9; arrow.scale.y = 1.5; scene.add(arrow);
const spot = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: 0x35c8ff, depthTest: false, transparent: true, toneMapped: false })); spot.renderOrder = 9; spot.visible = false; scene.add(spot); // from outside your head: what E will do
const mine = person(my, true); scene.add(mine); // in first person nobody sees your own body, but it has a shadow
let self = null; // your own body, for the other cameras
const driverBody = group(van.group); let driverMe = null;

// the character next to the menu
const stage = new THREE.Scene(), stageCam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); stageCam.position.set(0, 1.35, 5.1); stageCam.lookAt(0, 1.03, 0);
stage.add(new THREE.HemisphereLight(0xdff2ff, 0x59402a, 2.6)); { const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(2, 4, 4); stage.add(l); }
let model = null; const trial = {}; const redress = () => { if (model) stage.remove(model); model = person({ ...my, ...trial }); model.rotation.y = Math.PI; stage.add(model); dressHands(); if (driverMe) { driverBody.remove(driverMe); driverMe = null; } if (self) { self.removeFromParent(); self = null; } };

// ---------- state ----------
let R = null, sim = null, S = null, land = null, landKey = '', room = null, host = true, myId = 0, lobby = [], running = false, demo = true, left = 0, me = newBody(), aim = null, goal = null, time = 0, sentAt = 0, paused = false;
const roadProps = new Map(), people = new Map(), things = new Map(), propMesh = new Map(), templates = new Map(), snaps = []; let clock = 0;
const crates = []; let shakeT = 0, watchT = 0, dealWas = '', mini = null, picked = my.trip, introT = 0, saveT = 0, songT = 0, songWas = 0;

async function prepare(seed, biome) { // the land of a trip
  const key = `${seed},${biome}`; if (landKey === key) return; landKey = key;
  const next = await buildLand(renderer, seed, biome); if (landKey !== key) return next.free();
  land?.free(); land = next; scene.add(land.group); const k = land.sky;
  scene.background = scene.environment = null; scene.background = k.texture; scene.environment = k.env; scene.environmentIntensity = k.light * 1.08; scene.fog = new THREE.Fog(k.fog, 120, 780); sun.color.set(k.sun); sun.intensity = k.power * 0.82; renderer.toneMappingExposure = k.exposure;
  for (const l of beams) { l.intensity = land.world.biome.dark ? 260 : 0; l.visible = !!land.world.biome.dark; }
  { const l = land.lamp, t = renderer.getRenderTarget(); renderer.setRenderTarget(post.main); for (const on of [true, false]) { l.visible = on; renderer.compile(scene, camera); } renderer.setRenderTarget(t); } // both kinds of picture are prepared now, not in the middle of the drive
  for (const l of van.lamps) l.intensity = land.world.biome.dark ? 8 : 9;
}
let lastTail = null;
const bubbleSprite = (t) => { const c = document.createElement('canvas'), q = c.getContext('2d'); q.font = '800 44px system-ui'; const w = Math.min(900, q.measureText(t).width + 60); c.width = w; c.height = 104; q.font = '800 44px system-ui'; q.fillStyle = '#fffdf4'; q.beginPath(); q.roundRect(2, 2, w - 4, 76, 30); q.fill(); q.beginPath(); q.moveTo(w / 2 - 14, 76); q.lineTo(w / 2, 102); q.lineTo(w / 2 + 14, 76); q.fill(); q.fillStyle = '#17202a'; q.textAlign = 'center'; q.fillText(t, w / 2, 55, w - 40); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 8; s.scale.set(w / 330, 104 / 330, 1); return s; };
const lampOf = () => (land?.world.biome.dark ? 8 : 9);
function clean() { for (const m of [people, things, propMesh, cops]) { for (const o of m.values()) (o.g || o).removeFromParent(); m.clear(); } for (const b of crates) b.removeFromParent(); crates.length = 0; mini = null; tailZ = 60; roadProps.clear(); snaps.length = 0; S = null; aim = goal = null; }
function begin(seed, players, wanted) { // the owner starts a trip
  sim?.free(); clean(); me = newBody(); left = 0;
  sim = createSim(R, players, seed, wanted ?? (demo ? undefined : chapter(picked).map), demo ? {} : { trip: picked, up: bestParts(), own: my.own || [] }); prepare(sim.seed, sim.biome);
}
async function startDemo() { running = false; demo = true; begin(Math.floor(Math.random() * 1e9), [{ id: 0, name: '' }]); sim.land.troubles.length = 0; }

// ---------- keys, mouse, fingers ----------
const keys = new Set(), stick = { x: 0, z: 0 }; let using = false, charge = -1, jump = false, look = null, finger = null;
const fingers = () => { touch = true; document.body.classList.add('touch'); }; if (touch) fingers(); else addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !touch) { fingers(); quality(); } }, true);
// the whole screen: by button, by the key F (Esc leaves it), and by itself on a phone with the first tap
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement), alone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true, canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
async function fullScreen(on = !isFull()) {
  const d = document.documentElement; try { if (!on) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { if (!canFull) return; if (!isFull()) await (d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen()); await screen.orientation?.lock?.('landscape'); } } catch { /* not every phone can turn the picture by itself */ }
}
const showFull = () => { document.body.classList.toggle('isfull', isFull()); for (const b of document.querySelectorAll('.full')) { if (b.id !== 'bFull') b.textContent = isFull() ? 'Turn off' : 'Turn on'; b.ariaLabel = isFull() ? 'Leave full screen' : 'Full screen'; b.hidden = !canFull || alone; if (b.parentElement.tagName === 'LABEL') b.parentElement.hidden = b.hidden; } $('iosTip').hidden = canFull || alone || !touch; };
for (const b of document.querySelectorAll('.full')) b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); noFull = isFull(); fullScreen(); b.blur(); };
// on a phone no button is needed: every tap brings the full screen back, until you turn it off yourself
let noFull = false; for (const e of ['pointerup', 'click']) addEventListener(e, (ev) => { if (touch && !noFull && canFull && !alone && !isFull() && !ev.target.closest?.('.full, input, select')) fullScreen(true); }, true); for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { showFull(); resize(); });
const locked = () => document.pointerLockElement === $('game');
const lock = () => { if (!touch) try { $('game').requestPointerLock()?.catch?.(() => {}); } catch { /* not allowed right now */ } };
const act = (a, more = {}) => { if (host) doIt(0, { a, ...more }); else room?.send({ type: 'do', a, ...more }); };
function doIt(id, m) { if (!sim || !running) return; const d = Array.isArray(m.dir) && m.dir.length === 3 ? m.dir.map((v) => clamp(Number(v) || 0, -1, 1)) : undefined; if (m.a === 'use') sim.use(id, String(m.id)); if (m.a === 'mini') sim.mini(id, String(m.id), Number(m.score)); if (m.a === 'shift') sim.shift(id, { to: m.to, by: m.by }); if (m.a === 'song') sim.radio++; if (m.a === 'shoot') sim.shoot(id, d); if (m.a === 'trade') sim.trade(id, Number(m.to ?? -1)); if (m.a === 'emote') sim.emote(id, Number(m.n)); if (m.a === 'throw') sim.throw(id, Number(m.power) || 0, d); if (m.a === 'horn') sim.horn(id); if (m.a === 'rescue') sim.rescue(id); }
let gaze = [0, 0, -1]; const facing = () => gaze; // where your eyes look, wherever the camera is
const holding = () => S?.items.find((i) => i.by === myId)?.kind || (S?.hose?.by === myId ? 'nozzle' : S?.rope?.by === myId ? 'rope' : '');
const openMini = (t) => { mini = miniGame($('mini'), t.mini, play, (score) => { mini = null; $('mini').hidden = true; if (score !== null) act('mini', { id: t.id, score }); }); $('mini').hidden = false; using = false; };
function press() { if (mini) return mini.down(); using = true; introT = 0; if (!S || !running || me.stun > 0) return; if (aim?.mini) return openMini(aim); if (!aim && me.sit >= 0) { me.up = true; return; } if (aim && !aim.info && !aim.hold) { act('use', { id: aim.id }); kick = 1; } else if (!aim && holding()) act('throw', { power: 0, dir: facing() }); }
// guns: where the bullet goes. It helps you a little, and more on a phone or when you see yourself from behind
let trigger = false, shotT = 0, recoil = 0; const armed = () => GUNS[holding()];
function aimed() {
  const e = toWorld(me, S.rv), from = [e[0], e[1] + me.eye, e[2]], list = S.cops.filter((c) => !c.dead).map((c) => { const p = c.f ? inVan(c.p) : c.p; return [p[0], p[1] + 1.05, p[2]]; }); if (S.chase && !S.chase.out && lastTail) list.push([lastTail.position.x, lastTail.position.y + 0.95, lastTail.position.z]);
  let best = null, wide = camNow() === 'top' ? 0.5 : touch ? 0.24 : camNow() ? 0.16 : 0.08; const flat = camNow() === 'top'; for (const p of list) { const d = p.map((v, i) => v - from[i]), l = Math.hypot(...d), u = d.map((v) => v / l), a = flat ? Math.abs(Math.atan2(Math.sin(Math.atan2(u[0], u[2]) - Math.atan2(gaze[0], gaze[2])), Math.cos(Math.atan2(u[0], u[2]) - Math.atan2(gaze[0], gaze[2])))) : Math.acos(clamp(u[0] * gaze[0] + u[1] * gaze[1] + u[2] * gaze[2], -1, 1)); if (a < wide) { wide = a; best = u; } } return best;
}
function shoot() { const g = armed(), it = S.items.find((i) => i.by === myId); if (!g || !it || time < shotT || me.stun > 0) return; if (it.load) { shotT = time + 0.15; return; } shotT = time + g.wait; kick = 1; { const r = g.n > 1 ? 0.07 : 0.025; recoil += r; me.pitch = clamp(me.pitch + r, -1.5, 1.5); } shake = Math.max(shake, g.n > 1 ? 0.5 : 0.22); act('shoot', { dir: aimed() || gaze }); }
function fire(down) {
  if (mini) return down ? mini.down() : mini.up();
  if (!S || !running) return; if (!down) trigger = false; if (armed() && S.driver !== myId && !aim?.hold) { if (down) { trigger = true; shoot(); } return; }
  if (S.driver === myId) { if (down) act('horn'); return; }
  if (down) { if (aim?.hold || holding() === 'ext') using = true; else charge = 0; return; }
  if (charge >= 0) { const full = Math.min(1, charge / 0.7); act('throw', { power: holding() ? 3 + full * 8 : 1, dir: facing() }); kick = 1; } charge = -1; using = false;
}
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return; if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey) { fullScreen(); return; } if (['Space', 'Tab'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  if (!running) return; if (mini) { if (e.code === 'KeyE' || e.code === 'Space') mini.down(); if (e.code === 'KeyG' || e.code === 'KeyQ') mini.close(); return; } if (e.code === 'KeyE') press(); if (e.code === 'Space') jump = true; if (e.code === 'Tab') phone(); if (e.code === 'KeyN') act('song'); if (e.code === 'KeyV') talk(); if (e.code === 'KeyC') nextCam(); if (e.code === 'KeyT') swapJobs(); const digit = /^Digit[1-5]$/.test(e.code) ? +e.code.slice(5) : 0; if (digit && digit < 5 && S?.driver !== myId) { act('emote', { n: digit - 1 }); } if (S?.driver === myId) { if (e.code === 'KeyX') act('shift', { by: 1 }); if (e.code === 'KeyZ') act('shift', { by: -1 }); if (/^Digit[1-5]$/.test(e.code)) { const n = +e.code.slice(5); act('shift', { to: S.rv.lever === 'M' ? n : LEVER[n - 1] }); } } if (e.code === 'KeyG' || e.code === 'KeyQ') act('throw', { power: 0, dir: facing() }); if (e.code === 'KeyR') act('rescue'); if (e.code === 'KeyH') $('help').hidden = !$('help').hidden; if (e.code === 'KeyP') pause(true);
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (mini && (e.code === 'KeyE' || e.code === 'Space')) mini.up(); if (e.code === 'KeyE') using = false; });
addEventListener('wheel', (e) => { if (running && S?.driver === myId && !paused && time - wheelT > 0.16) { wheelT = time; act('shift', { by: e.deltaY < 0 ? 1 : -1 }); } }, { passive: true }); let wheelT = 0, hold1 = false;
// by hand: T changes places. With Ray; with the friend you look at; or you ask the driver for the wheel
function swapJobs(to) { if (!S || !running || mini) return; if (to === undefined) { const q = aim?.id?.startsWith('mate') ? +aim.id.slice(4) : NaN, others = S.players.filter((p) => p.id !== myId && p.id !== 99); to = S.solo ? -1 : Number.isFinite(q) ? q : S.driver === myId ? S.want?.id ?? others[0]?.id : S.driver >= 0 && S.driver !== myId ? S.driver : others[0]?.id; } if (to !== undefined) { play('click'); act('trade', { to }); } }
addEventListener('blur', () => { keys.clear(); trigger = using = false; charge = -1; });
addEventListener('contextmenu', (e) => e.preventDefault());
const turnHead = (dx, dy) => { if (mini) return; me.yaw -= dx; me.pitch = clamp(me.pitch - dy, -1.5, 1.5); if (me.seat) me.yaw = clamp(me.yaw, -2.4, 2.4); sway.x += dx; sway.y += dy; };
document.addEventListener('mousemove', (e) => { if (locked() && running) turnHead(e.movementX * 0.0021 * my.sense, e.movementY * 0.0021 * my.sense); });
document.addEventListener('pointerlockchange', () => { if (!locked() && running && !touch) pause(true); });
$('game').addEventListener('pointerdown', (e) => { if (!running) return; if (introT && introT < 10) introT = 0; if (e.pointerType === 'mouse') { if (!locked()) lock(); if (e.button === 0) { if (locked() || !look) fire(true); } if (e.button === 2) press(); } look = { id: e.pointerId, x: e.clientX, y: e.clientY }; $('game').setPointerCapture(e.pointerId); });
$('game').addEventListener('pointermove', (e) => { if (look?.id !== e.pointerId || locked()) return; turnHead((e.clientX - look.x) * 0.005 * my.sense, (e.clientY - look.y) * 0.005 * my.sense); look.x = e.clientX; look.y = e.clientY; });
const letGo = (e) => { if (e.pointerType === 'mouse') { if (e.button === 0) fire(false); if (e.button === 2) using = false; } if (look?.id === e.pointerId) look = null; }; $('game').addEventListener('pointerup', letGo); $('game').addEventListener('pointercancel', letGo);
const pad = $('pad'), nub = pad.firstElementChild, drag = (e) => { if (e.pointerId !== finger) return; const r = pad.getBoundingClientRect(), x = e.clientX - r.x - r.width / 2, z = e.clientY - r.y - r.height / 2, d = Math.hypot(x, z), k = d > 48 ? 48 / d : 1; stick.x = d > 9 ? (x * k) / 48 : 0; stick.z = d > 9 ? -(z * k) / 48 : 0; nub.style.translate = `${x * k}px ${z * k}px`; };
pad.onpointerdown = (e) => { finger = e.pointerId; pad.setPointerCapture(finger); drag(e); }; pad.onpointermove = drag; pad.onpointerup = pad.onpointercancel = () => { finger = null; stick.x = stick.z = 0; nub.style.translate = '0 0'; };
// driving with thumbs: slide left and right to steer, two pedals
const slide = $('wheel'), knob = slide.firstElementChild; let thumb = null; const steerTo = (e) => { if (e.pointerId !== thumb) return; const r = slide.getBoundingClientRect(), w = r.width / 2 - 42, x = clamp(e.clientX - r.x - r.width / 2, -w, w); stick.x = Math.abs(x) < 5 ? 0 : x / w; knob.style.translate = `${x}px 0`; };
slide.onpointerdown = (e) => { thumb = e.pointerId; slide.setPointerCapture(thumb); steerTo(e); }; slide.onpointermove = steerTo; slide.onpointerup = slide.onpointercancel = () => { thumb = null; stick.x = 0; knob.style.translate = '0 0'; };
const pedals = { bGas: 0, bBrake: 0 }; for (const k in pedals) { const set = (v) => () => { pedals[k] = v; stick.z = pedals.bGas - pedals.bBrake; if (v && k === 'bGas' && S?.driver === myId && S.rv.lever === 'P') act('shift', { to: 'D' }); }; $(k).onpointerdown = set(1); $(k).onpointerup = $(k).onpointercancel = $(k).onpointerleave = set(0); }
$('bHorn').onpointerdown = () => act('horn'); $('swap').onclick = () => swapJobs(); $('prompt').onpointerdown = () => { if (touch) press(); }; $('prompt').onpointerup = $('prompt').onpointercancel = () => (using = false);
let fireX = null; $('bAct').addEventListener('pointerdown', (e) => { fireX = [e.clientX, e.clientY]; $('bAct').setPointerCapture(e.pointerId); }); $('bAct').addEventListener('pointermove', (e) => { if (!fireX) return; turnHead((e.clientX - fireX[0]) * 0.005 * my.sense, (e.clientY - fireX[1]) * 0.005 * my.sense); fireX = [e.clientX, e.clientY]; }); // the fire button also turns your head
$('bUse').onpointerdown = press; $('bUse').onpointerup = $('bUse').onpointercancel = () => { mini?.up(); using = false; }; $('bAct').onpointerdown = () => fire(true); $('bAct').onpointerup = $('bAct').onpointercancel = () => { fireX = null; fire(false); }; $('bJump').onpointerdown = () => { jump = hold1 = true; }; $('bJump').onpointerup = $('bJump').onpointercancel = () => (hold1 = false); $('mini').onpointerdown = () => mini?.down(); $('mini').onpointerup = () => mini?.up(); $('bPhone').onclick = () => phone(); $('phone').onclick = () => phone(); $('bPause').onclick = () => pause(true); $('bCam').onclick = () => nextCam();
const phone = () => { $('phone').hidden = !$('phone').hidden; hud.slow = 0; };
for (const k of LEVER) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => act('shift', { to: k }); $('gears').append(b); }
function pause(on) { if (on && !running) return; if (on) mini?.close(); paused = on; $('pause').hidden = !on; if (on) { $('resume').after($('settings')); keys.clear(); using = false; charge = -1; if (locked()) document.exitPointerLock(); } else lock(); }
$('resume').onclick = () => pause(false); $('quit').onclick = () => { if (room) location.reload(); else { paused = false; $('pause').hidden = true; startDemo(); show('menu'); } };

// ---------- the room ----------
const voice = makeVoice(() => voiceShow()); function voiceShow() { const s = voice.state; $('vBtn').textContent = { off: 'Voice chat: off (click to talk)', on: 'Voice chat: ON', asking: 'Allow the microphone…', blocked: 'Microphone blocked. Click to try again' }[s]; $('vBtn').classList.toggle('on', s === 'on'); $('vBtn2').textContent = s === 'on' ? 'MIC ON' : 'MIC'; }
function talk() { if (!room) return; wake(); voice.toggle(); }
$('vBtn').onclick = talk; $('vBtn2').onclick = talk;
const tellRoom = () => { const peers = room.peers(); voice.link(room.peer, 0); voice.room(peers); room.send({ type: 'lobby', players: lobby, peers }); };
const inputs = new Map(), myName = () => $('name').value.trim().slice(0, 10) || `Cook ${myId + 1}`, mySelf = () => ({ id: myId, name: myName(), look: cleanLook(my), money: purse(), bank: my.bank || 0, up: my.up || {} });
const cleanUp = (u) => Object.fromEntries(PARTS.map(([k]) => [k, clamp(Math.floor(Number(u?.[k]) || 0), 0, 4)])), bestParts = () => { const o = {}; for (const u of [my.up, ...lobby.map((p) => p.up)]) for (const [k, l] of Object.entries(cleanUp(u))) o[k] = Math.max(o[k] || 0, l); return o; }; // friends bring their upgrades along: the best of each part counts
const purse = () => Math.max(100, Math.floor(my.pocket ?? 150)); // you never start a trip with an empty pocket
const show = (id) => { for (const p of ['menu', 'lobby', 'end']) $(p).hidden = p !== id; $('hud').hidden = !running; $('stage').hidden = running || id === 'end' || !id; document.body.classList.toggle('playing', running); if (id === 'menu') { $('t-set').prepend($('settings')); menu(); } $('vBtn2').hidden = !room; };
function intro(trip, n, biome) { const c = chapter(trip); text('introN', trip > STORY.length ? 'THE LEGEND GOES ON' : `CHAPTER ${trip}`); text('introT', c.name); text('introP', c.text); text('introG', `Cook ${goalOf(trip, n)} bags${c.pure ? `, at least ${c.pure}% pure` : ''} · fill the tank · sell to Mama Okra`); $('introL').replaceChildren(...newsOf(trip).map(([, a, b]) => { const li = document.createElement('li'), t = document.createElement('b'), d = document.createElement('span'); t.textContent = trip === 1 ? a : `NEW: ${a}`; d.textContent = b; li.append(t, d); return li; })); introT = 11; hud.plan = ''; $('phone').hidden = true; clearTimeout(intro.t); $('help').hidden = true; if (my.trips < 2) intro.t = setTimeout(() => { $('help').hidden = false; intro.t = setTimeout(() => ($('help').hidden = true), 16000); }, 11000); }
const roster = () => { const u = bestParts(), l = PARTS.filter(([k]) => u[k]).map(([k, n]) => `${n} ${'●'.repeat(u[k])}`).join(' · '); text('crewRV', lobby.length > 1 && l ? `Your RV, best parts of everybody: ${l}` : ''); $('players').replaceChildren(...lobby.map((p) => { const li = document.createElement('li'), dot = document.createElement('i'); dot.style.background = `#${SUITS[cleanLook(p.look).suit].toString(16).padStart(6, '0')}`; li.append(dot, p.name); return li; })); };
function start() { if (my.gfx === 'auto' && level < 4 && fast60 > (level < (my.top ?? 4) ? 90 : 400)) { my.level = level + 1; delete my.top; fast60 = 0; quality(); save(); } if (room) room.open = false; inputs.clear(); demo = false; lobby = lobby.map((p) => (p.id === myId ? mySelf() : p)); begin(undefined, lobby.map((p) => ({ ...p }))); running = true; show(null); const all = sim.out(1, true); if (room) room.send({ ...all, type: 'start' }); intro(picked, lobby.length); lock(); }
function fail(text) { voice.off(); room = null; host = true; myId = 0; startDemo(); $('note').textContent = text; show('menu'); if (locked()) document.exitPointerLock(); }
const enter = () => { if (touch) fullScreen(true); wake(); my.name = $('name').value.trim(); save(); };
$('solo').onclick = () => { if (!R) return; enter(); host = true; myId = 0; room = null; lobby = [mySelf()]; $('again').hidden = false; $('endWait').hidden = true; start(); };
$('host').onclick = () => {
  if (!R) return; enter(); host = true; myId = 0; $('note').textContent = 'Opening a room…';
  room = hostRoom({
    ready: (code) => { lobby = [mySelf()]; $('roomCode').textContent = code; $('start').hidden = false; $('wait').hidden = true; $('again').hidden = false; $('endWait').hidden = true; $('note').textContent = ''; roster(); show('lobby'); }, fail,
    join: (id, m) => { lobby.push({ id, name: String(m.name || `Cook ${id + 1}`).slice(0, 10), look: cleanLook(m.look), money: Number(m.money) || 0, bank: Number(m.bank) || 0, up: cleanUp(m.up) }); roster(); tellRoom(); },
    leave: (id) => { lobby = lobby.filter((p) => p.id !== id); if (running) sim?.leave(id); roster(); tellRoom(); },
    data: (id, m, join) => { if (m.type === 'hello' && !lobby.some((p) => p.id === id)) join(id, m); if (m.type === 'tell' && running && Array.isArray(m.p)) sim?.tell(id, m); if (m.type === 'do') doIt(id, m); if (m.type === 'purse') { const p = lobby.find((q) => q.id === id); if (p) { p.money = Number(m.money) || 0; p.bank = Number(m.bank) || 0; } } },
  });
};
$('joinForm').onsubmit = (e) => {
  e.preventDefault(); const code = $('code').value.trim().toUpperCase(); if (code.length !== 5) return ($('note').textContent = 'A room code has 5 letters.');
  enter(); host = false; $('note').textContent = 'Joining…';
  room = joinRoom(code, { fail, gone: () => fail('The room owner left.'), data: (m) => {
    if (m.type === 'welcome') { myId = m.id; const { name, look: l, money, bank, up } = mySelf(); room.send({ type: 'hello', name, look: l, money, bank, up }); $('roomCode').textContent = code; $('start').hidden = true; $('wait').hidden = false; $('again').hidden = true; $('endWait').hidden = false; $('note').textContent = ''; show('lobby'); }
    if (m.type === 'lobby') { lobby = m.players; roster(); voice.link(room.peer, myId); voice.room(m.peers); }
    if (m.type === 'start') { sim?.free(); sim = null; clean(); me = newBody(); demo = false; running = true; prepare(m.seed, m.biome); show(null); intro(m.trip, m.players.length); lock(); }
    if (m.type === 'start' || m.type === 'state') { if (demo) return; const q = m.players.find((p) => p.id === myId); if (m.type === 'start' && q) { me.p = [...q.p]; me.tele = q.tele; me.knocks = q.knock.n; } snaps.push(m); if (snaps.length > 12) snaps.shift(); for (const o of m.props) roadProps.set(o.i, o); for (const i of m.gone) roadProps.delete(i); for (const n of m.events || []) hear(n); if (m.over && running) finish(m.over); }
  } });
};
$('playCh').onclick = () => $('solo').click(); $('start').onclick = $('again').onclick = () => { if (touch) fullScreen(true); start(); }; $('toMenu').onclick = () => { if (room) location.reload(); else { startDemo(); show('menu'); } };
function finish(o) {
  running = false; paused = false; mini = null; $('mini').hidden = $('pause').hidden = true; if (locked()) document.exitPointerLock();
  $('endTitle').textContent = o.gone ? 'THE BUYER LEFT' : !o.won ? 'NOT WHAT SHE ORDERED' : o.late ? 'LATE, BUT DEAL!' : 'DEAL!'; $('stars').textContent = '★★★'.slice(0, o.stars) + '☆☆☆'.slice(0, 3 - o.stars); $('money').textContent = cash(o.money);
  $('endText').textContent = o.why || `${o.chapter}: ${o.boxes} bags, ${o.purity}% pure`; $('bill').replaceChildren(...o.bill.map(([k, v]) => row(k, cash(v))));
  my.stars += o.stars; const cut = o.split?.find((p) => p.id === myId) || { share: 0, pocket: purse(), bank: my.bank || 0, made: 0, bags: 0 }, before = rankOf(my.earned).name; my.bank = cut.bank; my.pocket = cut.pocket; my.earned += cut.share + Math.max(0, cut.made); my.trips++; my.bags += cut.bags; my.pure = Math.max(my.pure || 0, o.boxes ? o.purity : 0); if (o.won) { my.wins++; if (o.trip === my.trip) my.trip++; if (host) picked = o.trip + 1; }
  $('split').replaceChildren(...(o.split || []).map((p) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), i = document.createElement('i'); a.textContent = p.name; b.textContent = `+${cash(p.share)}`; i.textContent = `pocket ${cash(p.pocket)}`; if (p.id === myId) li.className = 'me'; li.append(a, i, b); return li; }));
  $('splitName').textContent = (o.split?.length || 1) > 1 ? `SPLIT BETWEEN ${o.split.length}` : 'YOUR PAY'; const now = rankOf(my.earned); $('account').textContent = `+${'★'.repeat(o.stars) || '0 ★'} for the RV · Your account: ${cash(my.bank)}${now.name !== before ? ` · NEW RANK: ${now.name}!` : ''}`;
  if (host && S?.own) my.own = S.own.filter((k) => k === 'disco' || k === 'bobble'); if (o.money > (my.best || 0)) my.best = o.money; save(); garage(); $('again').textContent = o.won && host ? `Next: ${chapter(picked).name}` : 'Try again';
  $('awards').replaceChildren(...o.awards.map((t) => Object.assign(document.createElement('li'), { textContent: t }))); $('best').textContent = `Your best trip: ${cash(my.best || 0)}`; show('end'); play(o.won ? 'cash' : 'fail');
}
const row = (k, v) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = k; b.textContent = v; li.append(a, b); return li; };
// the menu: story, look, garage and everything about you. All of it is kept on this computer.
function menu() {
  picked = Math.min(picked, my.trip); const r = rankOf(my.earned), c = chapter(picked);
  $('chapters').replaceChildren(...Array.from({ length: STORY.length + 1 }, (_, i) => { const last = i === STORY.length, n = last ? Math.max(my.trip, STORY.length + 1) : i + 1, li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('i'), m = document.createElement('span'), d = document.createElement('span'), open = n <= my.trip, q = chapter(n); m.textContent = last ? 'Endless' : `Chapter ${n}`; d.textContent = !open ? 'locked' : n < my.trip ? 'done' : last ? 'any map' : q.map; a.append(m, d); b.append(a, q.name); b.disabled = !open; b.className = `${n < my.trip ? 'did' : ''} ${n === picked || (last && picked > STORY.length) ? 'on' : ''}`; b.onclick = () => { picked = n; play('click'); menu(); }; li.append(b); return li; }));
  const t = document.createElement('b'), e = document.createElement('em'); t.textContent = c.name; e.textContent = `${goalOf(picked, 1)} bags alone, 2 more per friend${c.pure ? ` · ${c.pure}% pure or better` : ''}`; $('brief').replaceChildren(t, c.text, e); { const k = document.createElement('i'), n = document.createElement('b'), p = document.createElement('p'), g = document.createElement('em'); k.textContent = picked > STORY.length ? 'The legend goes on' : `Chapter ${picked} of ${STORY.length}`; n.textContent = c.name; p.textContent = c.text; g.textContent = e.textContent; $('nowT').replaceChildren(k, n, p, g); }
  text('plN', my.name || 'New cook'); text('plR', r.next ? `${r.name} · ${cash(r.next[0] - my.earned)} to ${r.next[1]}` : `${r.name} · the top`); $('plB').style.width = `${r.next ? ((my.earned - r.from) / (r.next[0] - r.from)) * 100 : 100}%`; text('plM', `Account ${cash(my.bank)}`); text('plP', `Pocket ${cash(purse())}`);
  const s = (k, v) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(k, b); return d; }; $('stats').replaceChildren(s('Rank', r.name), s('Earned so far', cash(my.earned)), s('Account', cash(my.bank)), s('Pocket', cash(purse())), s('Trips', my.trips), s('Deals closed', my.wins), s('Bags packed', my.bags), s('Best purity', my.pure ? `${my.pure}%` : 'none yet'), s('Best trip', cash(my.best || 0)), s('Chapters done', `${Math.min(my.trip - 1, STORY.length)} of ${STORY.length}`), Object.assign(document.createElement('p'), { textContent: 'Your money, chapters, looks and upgrades are kept in this browser, on this device. They are still here when you come back.' })); garage();
}
for (const b of $('tabs').children) b.onclick = () => { for (const o of $('tabs').children) { o.classList.toggle('on', o === b); $(`t-${o.dataset.t}`).hidden = o !== b; } menu(); }; $('tabs').firstElementChild.classList.add('on');

const cash = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en')}`;
// the wardrobe. Some things cost money: that is what your own account is for
const PRICE = { suit8: 2500, suit9: 4000, suit10: 9000, hat8: 3000, hat9: 5000, hat10: 25000 };
const dress = (k, list, by) => { const n = ((((trial[k] ?? my[k]) | 0) + by) % list.length + list.length) % list.length, id = k + n; if (PRICE[id] && !my.own2.includes(id)) trial[k] = n; else { delete trial[k]; my[k] = n; save(); } redress(); pay(); };
function pay() { const l = Object.entries(trial).map(([k, n]) => [k, n, PRICE[k + n]]), b = $('buyLook'); b.hidden = !l.length; if (!l.length) return; const [k, n, price] = l[0]; b.disabled = (my.bank || 0) < price; b.textContent = b.disabled ? `This ${k} costs ${cash(price)}. You have ${cash(my.bank)}` : `Buy this ${k} for ${cash(price)}`; b.onclick = () => { my.bank -= price; my.own2.push(k + n); my[k] = n; delete trial[k]; save(); wake(); play('cash'); redress(); pay(); menu(); }; }
for (const [k, list] of [['suit', SUITS], ['skin', SKINS], ['hat', HATS], ['face', FACES]]) { const row = document.createElement('div'), a = document.createElement('button'), b = document.createElement('button'), l = document.createElement('span'); a.textContent = '‹'; b.textContent = '›'; l.textContent = k; a.ariaLabel = `previous ${k}`; b.ariaLabel = `next ${k}`; a.onclick = () => dress(k, list, -1); b.onclick = () => dress(k, list, 1); row.append(a, l, b); $('wardrobe').append(row); }
$('gfx').value = my.gfx; $('gfx').onchange = () => { my.gfx = $('gfx').value; quality(); save(); }; quality(); $('name').value = my.name; $('sense').value = my.sense; $('volume').value = my.volume; $('sense').oninput = () => { my.sense = +$('sense').value; save(); }; $('volume').oninput = () => { my.volume = +$('volume').value; setVolume(my.volume); save(); }; setVolume(my.volume); $('music').value = my.music; $('music').oninput = () => { my.music = +$('music').value; setMusic(my.music); save(); }; setMusic(my.music); $('name').oninput = () => { my.name = $('name').value.trim(); save(); text('plN', my.name || 'New cook'); };

// the RV belongs to the crew, so nobody pays for it with money: every trip gives stars, and stars buy parts. In a room everybody brings their parts along
const PARTS = [['burner', 'Burner', 'cooks faster'], ['freezer', 'Freezer', 'slabs freeze faster'], ['engine', 'Engine', 'pulls harder uphill'], ['tyres', 'Tyres', 'more grip on the trail']];
function garage() {
  my.up ||= {}; const free = my.stars - my.spent; text('starsT', `${free} ★ to spend`); for (const el of document.querySelectorAll('.garage')) {
    el.replaceChildren(...PARTS.map(([k, name, what]) => { const l = my.up[k] || 0, price = 2 * (l + 1), b = document.createElement('button'), t = document.createElement('b'), i = document.createElement('i'), c = document.createElement('span'); t.textContent = `${name} ${'●'.repeat(l)}${'○'.repeat(4 - l)}`; i.textContent = what; c.textContent = l >= 4 ? 'MAX' : `${price} ★`; b.append(t, i, c); b.disabled = l >= 4 || free < price; b.onclick = () => { my.spent += price; my.up[k] = l + 1; save(); menu(); wake(); play('cash'); }; return b; }));
  }
}

// ---------- what to do next ----------
const buyerAt = () => S.deal.at && { at: S.deal.at[0] };
function nextStep() {
  const hold = holding(), t = S.trouble, P = S.pot, rv = S.rv, still = Math.abs(rv.speed) < 1.2, deal = S.deal, name = (k) => NAMES[k].toLowerCase(), wheel = S.driver === myId;
  const tool = (k, id, text) => { if (hold === k) return { id, text }; if (hold) return HOME[hold] ? { id: hold, text: `Put the ${name(hold)} away (G drops it)` } : { text: `Drop the ${name(hold)} (G), then get the ${name(k)}` }; const it = S.items.find((i) => i.kind === k); return { item: it, text: it && it.by !== null ? `Someone has the ${name(k)}` : `Get the ${name(k)}` }; };
  const yard = land.world.yardOf(...(me.f ? [rv.p[0], rv.p[2]] : [me.p[0], me.p[2]])), nextStop = STOPS.find((q) => q > rv.s - 6), side = nextStop && land.world.stops[STOPS.indexOf(nextStop)].side > 0 ? 'right' : 'left', pump = yard && { at: yard.out(PUMPS[0][0], 1.4, PUMPS[0][1]) };
  const jobs = !S.solo && S.players.length > 1 ? S.jobs?.[myId] : null, has = (j) => !jobs || jobs.includes(j), others = (list) => S.items.some((i) => list.includes(i.kind) && i.by !== null && i.by !== myId);
  const forkSide = land.world.forkDir > 0 ? ['right', 'left'] : ['left', 'right'], hideAt = land.world.hide, gapH = hideAt.s - rv.s;
  const bad = S.raid ? S.raid.checks.filter((q) => !q[1]).map((q) => q[0]) : [];
  if (wheel) {
    if (deal.step !== 'come') return { text: rv.lever === 'P' ? 'Parked! Leave the wheel (E) and do the deal' : 'Put it in P, then leave the wheel (E)' };
    if (t?.kind === 'mud') return { text: t.step ? 'Hold W! The winch pulls you out' : S.solo ? 'Stuck! Leave the wheel (E) and use the winch in front' : 'Stuck! Your crew hooks up the winch' };
    if (t) return { text: still ? (S.solo ? 'Leave the wheel (E) and fix it' : 'Wait, your crew is fixing it') : 'STOP the RV!' };
    if (S.cops.some((c) => !c.dead)) return { text: S.cops.some((c) => c.f && !c.dead) ? (S.solo ? 'He is inside! E: leave the wheel and fight, or stay still and pay' : 'He is inside! Your crew must fight, or pay') : 'DRIVE AWAY! (W)' };
    if (S.want) return { text: `${S.players.find((p) => p.id === S.want.id)?.name} wants to drive. E: give them the wheel` };
    if (S.raid) return { text: S.raid.look ? 'Smile. Do not touch anything.' : still ? 'Good. Now stand still' : 'POLICE! Pull over to the right and stop (S)' };
    const atPump = land.world.onYard(rv.p[0], rv.p[2]), beside = yard && Math.hypot(...yard.into(rv.p[0], rv.p[2]).map((v, i) => v - [13, 0][i])) < 12.5;
    if (atPump && S.fuel < 0.9 && !S.chase) return { text: !beside ? 'Drive right up to the pumps' : still ? (S.solo ? 'Leave the wheel (E) and fill the tank' : 'Wait here while your crew fills up') : 'Stop next to the pumps' };
    if (rv.lever === 'P' || rv.lever === 'N') return { text: `You are in ${rv.lever}. Move the lever to D (X, or the mouse wheel)` };
    if (rv.lever === 'R') return { text: 'Reverse. X twice brings you back to D' };
    if (S.chase) return { text: `LOSE THEM! Stay above ${Math.ceil(S.chase.speed * 3.6)} km/h` };
    if (nextStop && nextStop - rv.s > 0 && nextStop - rv.s < 700 && (S.fuel < 0.35 || nextStop - rv.s < 140) && S.fuel < 0.9) return { text: `Fuel ${Math.round(S.fuel * 100)}% · pumps in ${Math.round(nextStop - rv.s)} m, on the ${side}` };
    if (rv.s < FORK + 20 && rv.s > FORK - 260) return { text: S.trip === 1 ? `Keep ${forkSide[0]} at the fork: over the mountain` : `Fork${rv.s > FORK ? '' : ` in ${Math.round(FORK - rv.s)} m`}: ${forkSide[0]} = mountain · ${forkSide[1]} = highway` };
    if (S.slide === 1) return { text: 'ROCKS! Steer around them, do not stop' };
    if (S.hid) return { text: S.solo ? 'Hidden. Leave the wheel (E) and cook in peace' : 'Hidden! Heat falls, half clock. Drive on when the crew is ready' };
    if (!S.route && gapH > 0 && gapH < 130) return { text: `Hideout in ${Math.round(gapH)} m on the ${hideAt.side > 0 ? 'right' : 'left'}: park under the net to cook in peace` };
    if (!S.route && Math.abs(land.world.river.s - rv.s) < 45) return { text: 'Old bridge: slowly, stay in the middle' };
    if (rv.s > LENGTH - 200) return { text: 'Stop at the lights, that is the buyer' };
    return { text: rv.trail ? 'Mountain trail: slow over the bumps' : `Drive to the buyer · ${Math.max(0.1, Math.round((LENGTH - rv.s) / 100) / 10)} km` };
  }
  if (P.fire && (has('cook') || hold === 'ext' || !others(['ext']))) return tool('ext', 'pot', 'Spray the fire! (hold)');
  const gun = () => S.items.find((i) => GUNS[i.kind] && i.by === null && i.kind !== 'shotgun') || S.items.find((i) => GUNS[i.kind] && i.by === null), shootIt = touch ? 'FIRE button' : 'click';
  if (S.cops.some((c) => !c.dead)) { const c = S.cops.find((q) => !q.dead); if (GUNS[hold]) return { at: c.f ? null : c.p, loc: c.f ? [c.p[0], c.p[1] + 1.9, c.p[2]] : null, text: `SHOOT! (${shootIt})` }; return { item: gun(), text: hold ? 'Throw it at him, or drop it (G) and take a gun' : 'Take a gun from the tool wall, or stand still and pay' }; }
  if (S.raid && GUNS[hold]) return { id: hold, text: 'POLICE! Hang the gun on the wall' };
  if (S.chase && S.chase.angry && !(P.psi > 0.62)) { if (GUNS[hold]) return S.doors.back || !me.in ? { text: `Shoot the car behind you! (${shootIt})` } : { id: 'back', text: 'Open the back door, then shoot their car' }; if (!hold && (has('guard') || has('pack')) && gun()) return { item: gun(), text: 'They shoot at you! Take a gun' }; }
  if (S.fork && S.solo) return { id: 'seat', text: 'THE ROAD SPLITS! Take the wheel and choose your road' };
  if (S.raid) {
    if (S.panel && has('pack')) return { id: 'panel', text: 'POLICE! Close the bookshelf' }; if (P.heat && has('cook')) return { id: 'knob', text: 'POLICE! Turn the stove off' };
    if (S.players.find((p) => p.id === myId)?.mask) return { id: 'mask', text: 'Take off the gas mask' };
    const free = [1, 2, 0].find((i) => !S.players.some((p) => p.sit === i)); if (me.sit < 0) return { id: `sit${free ?? 1}`, text: 'Sit down and act natural' };
    return { text: bad.length ? `Still wrong: ${bad[0].toLowerCase()}` : S.raid.look ? 'Smile. Do not move.' : 'Good. Stay in your seat' };
  }
  if (P.psi > 0.62 && has('cook')) return { id: 'valve', text: 'Pressure! Open the red valve' };
  if (deal.step === 'hand') return hold === 'duffel' ? { ...buyerAt(), text: 'Give the duffel bag to Mama Okra' } : { item: S.items.find((i) => i.kind === 'duffel' && i.by === null), text: S.items.some((i) => i.kind === 'duffel' && i.by !== null) ? 'Go outside to the deal' : 'Pick up the duffel bag' };
  if (deal.step === 'test') return { at: null, text: 'Watch the table: her chemist tests your Blue' }; if (deal.step === 'shake' || deal.step === 'done') return { text: 'Deal!' };
  if (deal.step === 'offer') return { ...buyerAt(), text: me.f ? 'Go outside and shake hands' : deal.pushed ? 'Shake hands on it' : 'Shake hands, or ask the bookkeeper for more' };
  if (t?.kind === 'mud') {
    if (hold === 'rope') return { at: [land.world.mud.post[0], land.world.mud.post[1] + 1, land.world.mud.post[2]], text: 'Pull the rope to the yellow post and hook it on' };
    if (has('guard')) return t.step ? { id: 'hook', text: 'Front of the RV: run the winch (hold E)' } : hold ? { text: `Drop the ${name(hold)} (G), then go to the winch` } : S.rope ? { text: 'Someone has the rope' } : { id: 'hook', text: 'Outside, at the front: take the winch rope' };
    if (t.step || !has('cook')) return { id: 'push', text: t.step ? 'Behind the RV: PUSH! (hold E)' : 'Go outside, behind the RV: get ready to push' };
  }
  if (t && still && t.kind === 'tire' && has('guard')) { const n = `Wheel ${t.step + 1}/6 · `, go = (text) => ({ id: 'wheel', text: n + text }), get = (k, text) => { const q = tool(k, 'wheel', text); return { ...q, text: n + q.text }; };
    if (t.step === 0) return go('outside, back left: pump the jack (hold)'); if (t.step === 1) return get('wrench', 'unscrew the 5 nuts (hold)'); if (t.step === 2) return hold && hold !== 'wrench' ? { text: `${n}drop the ${name(hold)} (G)` } : go('pull the flat wheel off'); if (t.step === 3) return hold === 'flat' ? { text: `${n}drop the flat wheel (G)` } : get('tire', 'push the spare wheel on'); if (t.step === 4) return get('wrench', 'tighten the 5 nuts (hold)'); return go('let the jack down (hold)'); }
  if (t && still && t.kind === 'engine' && has('guard')) return tool('water', 'hood', 'Outside, at the front: pour in the water (hold)');
  if (hold === 'nozzle') return S.fuel < 0.995 ? { id: 'cap', text: `Red cap, left side of the RV: hold to fill · ${Math.round(S.fuel * 100)}%` } : { ...pump, text: 'Tank full! Hang up the nozzle (or G)' };
  if (SUP.includes(hold)) { const l = toWorld(me, rv), p = v1.set(l[0] - rv.p[0], l[1] - rv.p[1], l[2] - rv.p[2]).applyQuaternion(q1.fromArray(rv.q).invert()), d = p.x > 1.5 && p.z < 2.5 ? 'side' : 'back'; return S.doors[d] ? { loc: d === 'side' ? [2, 1, -3] : [0, 1, 5.1], text: 'Bring the crate in, or throw it through the door (+$20)' } : { id: d, text: 'Open the door for the crate' }; }
  if (hold === 'chicken' && !yard) return { text: 'Click to throw the chicken, or G to drop it' };
  if (t && still && t.kind === 'fuel' && has('guard')) return S.can ? tool('gas', 'cap', 'Outside, left side: fill the tank (hold)') : hold ? { text: `Drop the ${name(hold)} (G), then call for fuel` } : { id: 'cap', text: 'Outside, left side: call for fuel (E)' };
  if (S.fuse && has('guard')) return hold ? { text: 'Drop what you hold (G), then fix the fuses' } : { id: 'fuse', text: 'Power is out! Fuse box, back right (press E)' };
  if (S.vent && has('guard')) return hold ? { text: 'Drop what you hold (G), then climb on the roof' } : (me.in ? { id: 'back', text: 'Smoke! Go out the back door' } : me.f && me.p[1] > TALL - 0.2 ? { id: 'vent', text: 'Pull out the old filter (hold)' } : { loc: [1.27, 1, 5.3], text: 'Climb the ladder to the roof' });
  const parked = yard && (S.stop || (still && !me.f)) && Math.hypot(...yard.into(rv.p[0], rv.p[2]).map((v, i) => v - [13, 0][i])) < 13, around = yard ? S.crates.map((c, i) => c && Math.hypot(c[0] - rv.p[0], c[2] - rv.p[2]) < 60 && { c, i, n: S.stock[FOOD[i % 3]] }).filter(Boolean).sort((a, b) => a.n - b.n) : [], low = around.length && around[0].n < (S.feat?.includes('supplies') ? 4 : 2);
  if (parked && !S.hose && S.fuel < 0.9 && has('guard')) return { ...pump, text: hold ? `Fuel stop: drop the ${name(hold)} (G), take the nozzle` : me.f ? 'FUEL STOP! Go outside, take the nozzle' : 'Take the fuel nozzle from the pump' };
  if (parked && low && (has('pack') || has('guard'))) return hold ? { text: `Drop the ${name(hold)} (G), then get supplies` } : { at: around[0].c, text: `Red pickup: grab a crate of ${name(FOOD[around[0].i % 3])} (${around[0].n} left in the RV)` };
  if (yard && !me.f && still) return { at: Math.hypot(...yard.into(me.p[0], me.p[2]).map((v, i) => v - [25, 0][i])) > 6 ? yard.out(SHOP.x0 - 0.4, 1.9, 0) : null, text: 'The shop is open! Then back to the RV' };
  if (!me.in && me.sit < 0 && deal.step === 'come') return me.f && me.p[1] > TALL - 0.2 ? { loc: [1.27, 2.7, 5.2], text: 'Back down the ladder and inside' } : { loc: [0, 1, 5.3], text: t ? 'Help with the repair' : 'Back into the RV' };
  if (S.fumes > 0.42 && me.in && !S.players.find((p) => p.id === myId)?.mask) return { id: 'mask', text: 'Fumes! Put on a gas mask, or open a door' };
  if (hold === 'box') return { id: 'rack', text: 'Hide the bag behind the bookshelf' };
  if (hold === 'slab') return { id: 'table', text: S.table ? 'The table is full: finish it first (G drops)' : 'Slab on the smash table' }; if (hold === 'tray') return { id: 'cooler', text: 'Into the freezer' };
  if (TOOLS.includes(hold)) return { id: hold, text: `Hang up the ${name(hold)}` };
  const next = S.recipe[P.has.length];
  if (jobs && FOOD.includes(hold) && hold !== next && !P.done && S.recipe.indexOf(hold) > P.has.length) return { text: `Keep it ready: ${name(next)} goes in first` };
  if (FOOD.includes(hold)) return P.done || hold !== next ? { id: hold, text: P.done ? 'Not needed now. Put it back' : `Not yet! First ${name(next)}. Put it back` } : { id: 'pot', text: `${NAMES[hold]} into the pot` };
  const loose = S.items.find((i) => i.kind === 'box' && i.by === null && i.f); if (loose && (has('pack') || has('guard'))) return { item: loose, text: 'Pick up the bag' };
  if (deal.step === 'load' && (S.rack.length >= S.goal || (S.left < 45 && S.rack.length))) return { id: 'rack', text: 'Take the duffel bag from behind the bookshelf' };
  const full = P.has.length === 3, cook = has('cook'), radio = S.feat?.includes('police') && !S.wild && !(S.scanT > 0) && S.deal.step === 'come' && { id: 'scan', text: 'Front right: listen to the police radio' };
  if (cook && P.stir) return { id: 'pot', text: 'STIR the mix' }; if (cook && full && !P.done && !P.heat) return { id: 'knob', text: 'Turn the stove on (red knob)' };
  if (has('pack')) { if (S.table?.left) return { id: 'table', text: 'Weigh a bag: exactly 100 g' }; if (S.table) return { id: 'table', text: 'SMASH the slab!' }; }
  if (cook && P.done && S.cool.some((c) => !c)) return { id: 'pot', text: 'Pour the batch into a tray' }; if (has('pack') && S.cool.some((c) => c?.t >= 1)) return { id: 'cooler', text: 'Take the frozen slab' };
  if (!cook) { // packer or lookout with a free moment
    if (has('guard') && radio) return radio; const after = S.recipe[P.has.length + (others([next]) ? 1 : 0)]; if (has('pack') && !full && !P.done && after && S.stock[after] && !others([after])) return { id: after, text: `Help the cook: bring ${name(after)}` };
    if (radio) return radio; return { text: has('guard') ? S.wild || !(S.scanT > 0) ? 'Quiet right now. The roof chair has the best view' : `All quiet. Next radio check in ${Math.ceil(S.scanT || 0)}s` : 'Wait for the next slab. Wave (1) or sit down' };
  }
  if (jobs && !full && !P.done && others([next])) return { text: `${S.players.find((p) => S.items.some((i) => i.by === p.id && i.kind === next))?.name || 'Someone'} brings the ${name(next)}` };
  if (!full && !P.done) { const enough = S.rack.length >= S.goal; if (S.stock[next]) return { id: next, text: enough ? `Order done. Extra bags pay more: take the ${name(next)}` : `Take the ${name(next)}` }; return enough ? { text: 'All bags hidden. Sit down and enjoy the ride' } : { text: nextStop && nextStop > rv.s ? `No ${name(next)} left! Bones has crates at the fuel stop in ${Math.round(nextStop - rv.s)} m` : `No ${name(next)} left! Call a friend at the shelf ($150)`, id: nextStop && nextStop > rv.s ? undefined : next }; }
  if (P.done) return { id: 'cooler', text: 'Freezer is full. Wait for a slab' };
  if (radio && S.heat > 12 && has('guard') && P.psi < 0.35) return { ...radio, text: 'It cooks. Meanwhile: listen to the police radio' };
  return { id: 'pot', text: P.psi > 0.35 ? 'Cooking… keep an eye on the pressure clock' : `Cooking… ${Math.round(P.cook * 100)}%` };
}
const spotOf = (g) => { if (!g) return null; if (g.loc) return { c: g.loc, f: 1 }; if (g.at) return { c: g.at, f: 0 }; if (g.item) return g.item.by === null ? { c: g.item.p, f: g.item.f } : null; if (g.id?.startsWith('sit')) { const p = SEATS[+g.id.slice(3)].p; return { c: [p[0], p[1] + 0.4, p[2]], f: 1 }; } const c = SPOT[g.id] || HOME[g.id]; return c ? { c, f: 1 } : null; };
const far2 = (p) => (p[0] - S.rv.p[0]) ** 2 + (p[2] - S.rv.p[2]) ** 2;

// ---------- cameras ----------
// Walking and driving each remember their own view. You always act from your own eyes: the camera is only moved afterwards.
if (touch && my.camT === undefined) { my.camT = 1; my.camD = 1; } // on a phone you start behind the RV: there you see the whole road
const CAMS = { walk: [['', 'First person'], ['back', 'Over your shoulder'], ['top', 'From above']], drive: [['', 'Cockpit'], ['chase', 'Behind the RV'], ['far', 'Far behind'], ['nose', 'Front bumper']] };
const atWheel = () => S?.driver === myId, camNow = () => (S?.deal.step === 'shake' && S.deal.by === myId ? '' : atWheel() ? CAMS.drive[my.camD]?.[0] || '' : CAMS.walk[my.camW]?.[0] || '');
let note = '', noteT = 0, camK = 1, camYaw = null, wasCam = ''; const tellMe = (t, s = 2.2) => { note = t; noteT = s; };
function nextCam() { if (!S) return; const list = atWheel() ? CAMS.drive : CAMS.walk, k = atWheel() ? 'camD' : 'camW'; my[k] = ((my[k] | 0) + 1) % list.length; save(); play('click'); tellMe(`Camera: ${list[my[k]][1]}`, 1.4); }
const c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), c3 = new THREE.Vector3(), cq = new THREE.Quaternion(), cr = new THREE.Quaternion(), UPY = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
function blocked(p) { // would the camera be inside of something here?
  const l = van.group.worldToLocal(c3.copy(p)); if (me.in && me.f && l.y < 2.05) for (const o of SOLIDS) if (l.x > o.x0 - 0.08 && l.x < o.x1 + 0.08 && l.y > o.y0 - 0.08 && l.y < o.y1 + 0.08 && l.z > o.z0 - 0.08 && l.z < o.z1 + 0.08) return true;
  if (me.in && me.f) return Math.abs(l.x) > 1.76 || l.z > 4.86 || l.z < -4.95 || l.y > 2.38 || l.y < 0.15 || (l.x > 1.15 && l.z > 1 && l.z < 3.2 && l.y < 2.05);
  if (inside(l.x, l.y, l.z)) return true; for (const o of SOLIDS) if (l.x > o.x0 - 0.14 && l.x < o.x1 + 0.14 && l.y > o.y0 - 0.14 && l.y < o.y1 + 0.14 && l.z > o.z0 - 0.14 && l.z < o.z1 + 0.14) return true;
  if (p.y < land.world.ground(p.x, p.z) + 0.22) return true; const o = land.world.yardOf(p.x, p.z); if (o) { const [x, z] = o.into(p.x, p.z), y = p.y - o.y; for (const b of YARD) if (x > b.x0 - 0.14 && x < b.x1 + 0.14 && z > b.z0 - 0.14 && z < b.z1 + 0.14 && y > b.y0 - 0.14 && y < b.y1 + 0.14) return true; }
  return false;
}
function placeCamera(dt, cam) {
  const rv = S.rv; let near = 0.05; const roof = me.f && !me.in; cq.fromArray(rv.q);
  if (cam === 'back') { // stops before a wall instead of looking through it
    if (me.stun > 0) { camera.position.y += Math.max(0, 1.5 - me.eye); if (me.stun > 0.25) camera.rotateZ(-0.45 * Math.min(1, me.stun * 2)); } // you lie on the floor, the camera does not
    c1.copy(camera.position); c2.set(0.68, 0.2, 2.35).applyQuaternion(camera.quaternion); let k = 0; for (let i = 1; i <= 16; i++) { c3.copy(c1).addScaledVector(c2, i / 16); if (blocked(new THREE.Vector3().copy(c3))) break; k = i / 16; }
    camK = wasCam === cam ? Math.min(k, camK + dt * 2.2) : k; camera.position.addScaledVector(c2, camK); if (self) self.visible = self.visible && camK > 0.26;
  } else if (cam === 'top') { // the roof is simply cut off: only what is below this height is drawn
    const f = toWorld(me, rv), room = me.f && me.in, h = room ? 6.3 : 8.6; c1.set(0, 1, 0); if (me.f) c1.applyQuaternion(cq); camera.position.fromArray(f).addScaledVector(c1, h - (me.sit >= 0 ? 0.4 : 0)); near = room ? h - 2.06 : h - 3.25;
    cr.setFromAxisAngle(UPY, me.yaw); camera.quaternion.copy(cr); if (me.f) camera.quaternion.premultiply(cq); camera.quaternion.multiply(cr.setFromAxisAngle(RIGHT, -Math.PI / 2)); void roof;
  } else if (cam === 'chase' || cam === 'far') {
    c1.set(0, 0, -1).applyQuaternion(cq); const yaw = Math.atan2(-c1.x, -c1.z); if (camYaw === null || wasCam !== cam) camYaw = yaw; camYaw += Math.atan2(Math.sin(yaw - camYaw), Math.cos(yaw - camYaw)) * Math.min(1, dt * 3.4);
    const a = camYaw + me.yaw, [d, h, look, low] = cam === 'far' ? [20, 11, 14, 0] : touch ? [12.6, 7.4, 13, -0.4] : [12.8, 6.2, 11, 0.3], p = c2.set(rv.p[0] + Math.sin(a) * d, rv.p[1] + h - me.pitch * 7, rv.p[2] + Math.cos(a) * d); p.y = Math.max(p.y, land.world.ground(p.x, p.z) + 1.3); camera.position.copy(p); camera.up.set(0, 1, 0); camera.lookAt(rv.p[0] - Math.sin(a) * look, rv.p[1] + low, rv.p[2] - Math.cos(a) * look);
  } else if (cam === 'nose') { camera.position.copy(van.group.localToWorld(c1.set(0, 0.75, -7.5))); camera.quaternion.setFromAxisAngle(UPY, me.yaw).multiply(cr.setFromAxisAngle(RIGHT, me.pitch * 0.6)).premultiply(cq); }
  if (!['chase', 'far'].includes(cam)) camYaw = null;
  if (Math.abs(camera.near - near) > 0.001) { camera.near = near; camera.updateProjectionMatrix(); } wasCam = cam; camera.updateMatrixWorld();
}
// a body on board stays between the walls, also when it lies on the floor
function putBody(g, p) {
  const out = (S.doors.side && p.p[2] > -3.6 && p.p[2] < -2.4) || (S.doors.back && p.p[2] > 4.2 && Math.abs(p.p[0]) < 0.7); g.position.fromArray(p.p);
  if (p.f && !out && !(p.sit >= 0) && inside(p.p[0], p.p[1] + 0.1, p.p[2])) { const down = p.stun > 0, x = down ? 0.7 : 1.44; g.position.x = clamp(p.p[0], -x, x); g.position.z = clamp(p.p[2], down ? -3.1 : -4.8, down ? 3.4 : 4.56); if (down) { g.rotation.y = Math.cos(p.yaw) >= 0 ? 0 : Math.PI; return; } }
  g.rotation.y = p.sit >= 0 ? SEATS[p.sit].yaw : p.yaw;
}
function drawSelf(dt, mineS, on) {
  if (!self) { self = person(my); scene.add(self); } const home = me.f ? van.group : scene; if (self.parent !== home) home.add(self); self.visible = true;
  putBody(self, { f: me.f, p: me.p, yaw: me.yaw, stun: me.stun, sit: me.sit }); pose(self, { move: me.moved, pitch: me.pitch, stun: me.stun, act: mineS.act, air: !me.ground && !me.climb, mask: mineS.mask }, dt, { seat: me.sit >= 0 ? 'crew' : false, gest: mineS.gest, hold: !!holding(), work: !!on || !!mini, aim: !!armed() }); if (kick > 0.9) self.userData.kick = 1;
}

// ---------- drawing the trip ----------
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), sway = { x: 0, y: 0 }; let kick = 0, shake = 0;
const inVan = (p) => van.group.localToWorld(v1.fromArray(p)).toArray();
const template = (kind, make) => { if (!templates.has(kind)) { const g = new THREE.Group(); for (const [geo, m, cast] of melt(make(kind))) { const o = new THREE.Mesh(geo, m); o.castShadow = cast && !m.transparent; o.receiveShadow = true; g.add(o); } templates.set(kind, g); } return templates.get(kind).clone(); };
function hear([n, x, y, z, ...to]) { if (n === 'trace') return demo ? 0 : trace([x, y, z], to); if (x !== undefined) { if (n === 'ting') fx.spray('spark', [x, y, z], 9, [S.rv.v[0], 1, S.rv.v[2]], 2.5); if (n === 'thud') fx.spray('star', [x, y, z], 6, [0, 1, 0], 1.6); if (n === 'blast') { shake = 1; wreck = 7; fx.spray('fire', [x, y, z], 40, [0, 2, 0], 4); fx.spray('smoke', [x, y + 0.5, z], 30, [0, 3, 0], 2.5); fx.spray('ember', [x, y, z], 40, [0, 5, 0], 6); } } const d = x === undefined ? 0 : camera.position.distanceTo(v1.set(x, y, z)); play(n, demo ? 0 : 1 / (1 + d * d * 0.012)); const p = [x, y, z]; if (x === undefined) return; if (n === 'smash') fx.spray('gem', p, 1), fx.spray('gem', inVan([-1.5, 1, 0.5]), 22, [0, 2, 0], 1.6); if (n === 'crash' && d < 14) { shake = 1; fx.spray('spark', p, 14, [0, 2, 0], 4); } if (n === 'bonk') fx.spray('star', [x, y + 1.7, z], 9, [0, 1, 0], 1.6); if (n === 'coin') fx.spray('star', p, 5, [S.rv.v[0] * 0.7, 2, S.rv.v[2] * 0.7], 1.4); if (n === 'rocks') shake = 0.8; if (n === 'cash') fx.spray('cash', [x, y + 0.6, z], 16, [0, 3, 0], 1.6); if (n === 'plop') fx.spray('steam', inVan([1.55, 1.35, -1.6]), 5, [0, 1, 0], 0.4); if (n === 'hiss') fx.spray('steam', p, 26, [S.rv.v[0] - 2, 1.4, S.rv.v[2]], 1); if (n === 'bang') { shake = 1; if (S.pot.fire) fx.spray('ember', p, 30, [S.rv.v[0], 3, S.rv.v[2]], 3); else fx.spray('dust', inVan([-1.9, -0.8, 3]), 16, [0, 1, 0], 3); } }

function drawTrip(dt) {
  const rv = S.rv; van.group.position.fromArray(rv.p); van.group.quaternion.fromArray(rv.q); van.group.updateMatrixWorld(); van.update(S, dt, time); S.cookStep = hud.step || 0; clutter.update(S, dt, time, (n, l) => { if (!demo && me.f) play(n, l * (S.driver === myId ? 0.5 : 1)); }, running && !demo && S.driver !== myId);
  const driving = S.driver === myId && !demo;
  // people
  for (const [id, o] of people) if (!S.players.some((p) => p.id === id)) { o.g.removeFromParent(); people.delete(id); }
  for (const p of S.players) {
    if (p.id === myId || demo) continue; let o = people.get(p.id);
    if (!o) { const g = person(p.look), l = tagSprite(p.name, '#ffe28a'); l.position.y = 2.15; g.add(l); people.set(p.id, (o = { g, f: -1, l })); }
    const parent = p.f ? van.group : scene; if (o.f !== p.f) { parent.add(o.g); o.f = p.f; }
    const seat = p.id === S.driver, sits = !seat && p.sit >= 0; if (seat) { o.g.position.fromArray(p.p); o.g.rotation.y = 0; } else putBody(o.g, p); o.l.position.y = seat || sits ? 1.7 : p.stun > 0 ? 1.1 : 2.15;
    if (o.say !== p.say) { o.say = p.say; if (o.b) { o.b.material.map.dispose(); o.b.material.dispose(); o.b.removeFromParent(); o.b = null; } if (p.say) { o.b = bubbleSprite(p.say); o.g.add(o.b); } } if (o.b) o.b.position.y = o.l.position.y + 0.36; { const v = voice.talks(p.id); if (v !== !!o.v) { o.v = v; o.l.material.color.set(v ? 0x6affa0 : 0xffffff); o.l.scale.set(v ? 1.56 : 1.3, v ? 0.31 : 0.26, 1); } if (voice.has(p.id)) voice.loud(p.id, 1 / (1 + Math.max(0, camera.position.distanceTo(o.g.getWorldPosition(v2)) - 7) * 0.05) + 0.12); }
    pose(o.g, p, dt, { seat: sits ? 'crew' : seat, gest: S.deal.step === 'shake' && S.deal.by === p.id ? 'shake' : p.gest, beat: S.deal.t, hold: S.items.some((i) => i.by === p.id) || S.hose?.by === p.id, work: !!p.on, steer: rv.steer, aim: !!GUNS[S.items.find((i) => i.by === p.id)?.kind] }); if (p.act !== o.act) { o.act = p.act; o.g.userData.kick = 1; }
    if (p.on) working(p.on, dt, p); if (p.gest === 'five' && o.gest !== 'five') fx.spray('star', o.g.localToWorld(v1.set(0.3, 1.75, -0.4)).toArray(), 7, [S.rv.v[0] * p.f, 1, S.rv.v[2] * p.f], 1.2); o.gest = p.gest;
  }
  // your own shadow, and your body at the wheel
  const cam = demo ? '' : camNow(), third = !driving && !!cam; if (self) self.visible = third && me.stun >= 0;
  mine.visible = !driving && !demo && me.sit < 0 && !third; if (mine.visible) { const w = toWorld(me, rv); mine.position.fromArray(w); mine.rotation.y = me.yaw + (me.f ? Math.atan2(-v2.set(0, 0, -1).applyQuaternion(q1.fromArray(rv.q)).x, -v2.z) : 0); pose(mine, { move: me.moved, pitch: me.pitch, stun: me.stun, act: 0, air: !me.ground }, dt, { hold: !!holding(), aim: !!armed() }); }
  if (driving && !driverMe) { driverMe = person(my); driverMe.userData.head.visible = false; driverMe.position.fromArray(SEAT); driverMe.position.z += 0.06; driverBody.add(driverMe); } driverBody.visible = driving && cam !== 'nose'; if (driving) driverMe.userData.head.visible = !!cam; if (driving) pose(driverMe, { move: 0, pitch: 0, stun: 0, act: 0 }, dt, { seat: true, steer: rv.steer });
  if (demo && !driverMe) { driverMe = person(my); driverMe.position.fromArray(SEAT); driverBody.add(driverMe); } if (demo) { driverBody.visible = true; driverMe.userData.head.visible = true; pose(driverMe, { move: 0, pitch: 0, stun: 0, act: 0 }, dt, { seat: true, steer: rv.steer }); }
  // things
  for (const [id, o] of things) if (!S.items.some((i) => i.id === id)) { o.g.removeFromParent(); things.delete(id); }
  for (const it of S.items) {
    let o = things.get(it.id); if (!o) things.set(it.id, (o = { g: template(it.kind, thing), f: -1 }));
    if (it.kind === 'x') continue; const who = it.by === null ? null : it.by === myId && !demo ? 'me' : it.by, home = who === null ? (it.f ? van.group : scene) : who === 'me' ? (third && self ? self.userData.hand : null) : people.get(who)?.g.userData.hand;
    o.g.visible = !!home; if (!o.g.visible) continue; if (o.g.parent !== home) home.add(o.g);
    if (who === null) { o.g.position.fromArray(it.p); o.g.quaternion.fromArray(it.q); } else { o.g.position.set(0, 0, 0); o.g.rotation.set(0, 0, 0); }
  }
  // things on the road
  for (const [i, o] of propMesh) if (!roadProps.has(i)) { o.removeFromParent(); propMesh.delete(i); }
  for (const [i, o] of roadProps) { let m = propMesh.get(i); const near = far2(o.p) < 48000; if (!m) { if (!near) continue; m = template(o.kind, roadThing); scene.add(m); propMesh.set(i, m); } m.visible = near; if (near && o.kind.startsWith('rock')) { const go = Math.hypot(m.position.x - o.p[0], m.position.z - o.p[2]) / Math.max(dt, 0.001); if (go > 2 && go < 60) { if (Math.random() < dt * go * 1.6) fx.spray('dust', [o.p[0], o.p[1] - 0.4, o.p[2]], 1, [0, 0.7, 0], 0.8); if (camera.position.distanceTo(m.position) < 16) shake = Math.max(shake, 0.25); } } m.position.fromArray(o.p); m.quaternion.fromArray(o.q); }
  S.crates.forEach((c, i) => { let b = crates[i]; if (!b) { b = crates[i] = template(SUP[i % 3], thing); b.scale.setScalar(0.92); scene.add(b); } b.visible = !!c && far2(c) < 40000; if (c) { b.position.fromArray(c); b.rotation.y = (land.world.yardOf(c[0], c[2])?.yaw || 0) + Math.sin(i * 9) * 0.06; } });
  // the police and the gang on foot
  for (const [id, o] of cops) if (!S.cops.some((c) => c.id === id)) { o.g.removeFromParent(); cops.delete(id); }
  for (const c of demo ? [] : S.cops) {
    let o = cops.get(c.id); if (!o) { const g = person({ cop: 1, ...COPS[c.who] }); g.userData.hand.add(template(c.who === 'swat' ? 'shotgun' : 'pistol', thing)); const bar = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff4030, depthTest: false, transparent: true, toneMapped: false })); bar.renderOrder = 8; bar.position.y = 2.1; g.add(bar); o = { g, bar, f: -1, shots: c.shots, yaw: c.yaw, all: c.hp }; cops.set(c.id, o); }
    const home = c.f ? van.group : scene; if (o.f !== c.f) { home.add(o.g); o.g.position.fromArray(c.p); o.f = c.f; } o.g.position.lerp(v1.fromArray(c.p), Math.min(1, dt * 14)); o.g.rotation.y += Math.atan2(Math.sin(c.yaw - o.g.rotation.y), Math.cos(c.yaw - o.g.rotation.y)) * Math.min(1, dt * 12); o.bar.visible = !c.dead; o.bar.scale.set(Math.max(0.02, (c.hp / o.all) * 0.8), 0.07, 1);
    if (o.shots !== c.shots) { o.shots = c.shots; o.g.userData.kick = 1; } o.g.visible = !(c.dead && c.t > 7 && Math.floor(time * 9) % 2); pose(o.g, { move: c.move, pitch: c.flinch ? -0.3 : 0, stun: c.dead ? 0.9 : 0, dead: c.dead, act: 0 }, dt, { aim: true });
  }
  for (const m of lines) if (m.visible && (m.t -= dt) <= 0) m.visible = false;
  // who is behind you: Plum or the Dentists. For a check, Plum parks beside you and walks along the RV
  const w = land?.world, on = S.raid || S.chase, dent = S.chase?.who === 'dent', beside = S.raid?.look > 0, show = dent ? rivalShow : copShow; tailZ += ((!on ? 75 : beside ? 0 : S.chase ? S.chase.gap : 12) - tailZ) * Math.min(1, dt * (on ? 1.6 : 0.5));
  for (const g of [copShow, rivalShow]) g.visible = tailZ < 65 && !demo && (on ? g === show : g === lastTail); if (on) lastTail = show;
  for (const p of dentists) p.visible = !S.chase?.out && !wreck;
  if (wreck) { wreck = on ? 0 : Math.max(0, wreck - dt); if (lastTail) { lastTail.visible = wreck > 0; lastTail.rotation.z += (0.22 - lastTail.rotation.z) * Math.min(1, dt * 3); const p = lastTail.position; if (Math.random() < dt * 40) fx.spray('fire', [p.x, p.y + 0.9, p.z], 1, [0, 1.5, 0], 0.7); if (Math.random() < dt * 22) fx.spray('smoke', [p.x, p.y + 1.4, p.z], 1, [0, 2.4, 0], 0.5); } tailZ = 75; copLights.forEach((l) => (l.visible = false)); }
  else if (lastTail?.visible && !S.chase?.out) { const n = S.rv.n + (beside || (S.raid && tailZ < 9) ? -4 : Math.sin(time * 0.9) * 0.7), z = S.rv.s - tailZ, a = w.beside(z - 1.5, n), b = w.beside(z + 1.5, n), ya = w.ground(a.x, a.z), yb = w.ground(b.x, b.z); lastTail.position.set((a.x + b.x) / 2, (ya + yb) / 2 + 0.03, (a.z + b.z) / 2); const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)), cx = Math.cos(yaw) * 0.85, cz = -Math.sin(yaw) * 0.85, m = lastTail.position; lastTail.rotation.set(Math.atan2(yb - ya, 3), yaw, Math.atan2(w.ground(m.x + cx, m.z + cz) - w.ground(m.x - cx, m.z - cz), 1.7), 'YXZ'); { const u = m.y; m.y = Math.max(u, (w.ground(m.x + cx, m.z + cz) + w.ground(m.x - cx, m.z - cz)) / 2 + 0.03); } copLights.forEach((l, i) => (l.visible = Math.floor(time * 7) % 2 === i)); if (dent) dentists.forEach((p, i) => pose(p, { move: 0, pitch: 0, stun: 0, act: Math.floor(time / 1.5 + i) }, dt, {})); }
  for (const k in visitors) visitors[k].visible = false; if (beside) { // up the steps, through the side door, a slow walk to the shelf and back
    const plum = visitor(S.insp || 'plum'), age = LOOK - S.raid.look, { p, to, go } = roundAt(age), walks = go > 0.2; plum.visible = true; plum.position.fromArray(p);
    const crew = S.players.find((q) => q.id !== S.driver) || S.players[0], seen = me.f && me.in ? me.p : crew.p, at = walks ? to : S.raid.point || S.raid.bad.length ? seen : age < 6.5 ? SPOT.rack : SPOT.sugar, want = Math.atan2(-(at[0] - p[0]), -(at[2] - p[2])); plum.rotation.y += Math.atan2(Math.sin(want - plum.rotation.y), Math.cos(want - plum.rotation.y)) * Math.min(1, dt * 6);
    pose(plum, { move: walks ? go : 0, pitch: Math.sin(time * 1.1) * 0.12, stun: 0, act: 0 }, dt, { hold: walks, gest: walks ? '' : S.raid.point ? 'point' : S.raid.bad.length ? 'no' : 'think', lift: 0.1 }); }
  if (S.hose) { const to = S.hose.by === myId ? third && self ? self.userData.hand.getWorldPosition(v2) : camera.localToWorld(v2.set(0.16, -0.34, -0.42)) : people.get(S.hose.by)?.g.userData.hand.getWorldPosition(v2); hose.set(to ? new THREE.Vector3(...S.hose.at) : null, to, 0.9); } else hose.set(null);
  { const r = S.rope, from = r && new THREE.Vector3(...inVan([0, WINCH[1], WINCH[2] - 0.15])), to = !r ? null : r.at ? v2.fromArray(r.at) : r.by === myId ? third && self ? self.userData.hand.getWorldPosition(v2) : camera.localToWorld(v2.set(0.16, -0.34, -0.42)) : people.get(r.by)?.g.userData.hand.getWorldPosition(v2); rope.set(to ? from : null, to, r?.at ? (S.trouble?.pull ? 0.03 : 0.35) : 0.6); }
  for (const l of van.lamps) l.intensity = S.fuse ? (Math.random() < 0.06 ? 3 : 0.15) : lampOf();
  // clouds of things
  const P = S.pot, sp = Math.abs(rv.speed), puff = (rate) => Math.random() < rate * dt, snowy = land?.world.id === 'snow';
  if (P.fire) { for (let i = 0; i < 3; i++) if (puff(45)) fx.spray('fire', inVan([1.55 + (Math.random() - 0.5) * 0.5, 1.2, -1.6 + (Math.random() - 0.5) * 0.5]), 1, [rv.v[0], 1.4, rv.v[2]], 0.5); if (puff(14)) fx.spray('smoke', inVan([1.4, 1.8, -1.6]), 1, [rv.v[0], 0.8, rv.v[2]], 0.4); if (puff(12)) fx.spray('ember', inVan([1.55, 1.4, -1.6]), 1, [rv.v[0], 1.5, rv.v[2]], 1); }
  else if (P.has.length && P.temp > 70 && puff(P.temp > 135 ? 26 : 9)) fx.spray(P.temp > 135 ? 'smoke' : 'steam', inVan([1.55, 1.4, -1.6]), 1, [rv.v[0], 0.7, rv.v[2]], 0.2);
  if (P.psi > 0.7 && puff(30)) fx.spray('steam', inVan(SPOT.valve), 1, [rv.v[0] - 0.6, 0.8, rv.v[2]], 0.3); if (S.fumes > 0.3 && puff(S.fumes * 14)) fx.spray('steam', inVan([(Math.random() - 0.5) * 3, 1.9, Math.random() * 8 - 4]), 1, [rv.v[0], -0.1, rv.v[2]], 0.3);
  if (S.vent && puff(16)) fx.spray('smoke', inVan([(Math.random() - 0.5) * 3, 2, Math.random() * 8 - 4]), 1, [rv.v[0], 0, rv.v[2]], 0.5);
  if (sp > 5) for (const x of [-1.7, 1.7]) if (puff((rv.trail ? 24 : Math.abs(rv.n) > 7.2 ? 26 : snowy ? 12 : 3) * Math.min(2, sp / 9))) fx.spray(snowy ? 'snowdust' : 'dust', inVan([x, -1.1, 3.6]), 1, [rv.v[0] * 0.3, 0.6, rv.v[2] * 0.3], 0.7);
  if (rv.slip && sp > 4 && puff(26)) fx.spray(snowy ? 'snowdust' : 'smoke', inVan([Math.random() < 0.5 ? -1.7 : 1.7, -1.1, 3]), 1, [0, 0.4, 0], 0.4);
  if (S.trouble?.kind === 'mud' && (S.trouble.spin || S.trouble.pull) && puff(50)) fx.spray('mud', inVan([Math.random() < 0.5 ? -1.7 : 1.7, -1.05, 3.5]), 2, [rv.v[0], 2.4, rv.v[2]], 1.8);
  const t = S.trouble; if (t?.kind === 'engine' && puff(30)) fx.spray('steam', inVan([(Math.random() - 0.5) * 2, 1, -6.5]), 1, [0, 1.6, 0], 0.5);
  if (snowy && puff(70)) { const a = Math.random() * 6.3, r = 3 + Math.random() * 14; const p = [camera.position.x + Math.cos(a) * r, camera.position.y + 4 + Math.random() * 4, camera.position.z + Math.sin(a) * r]; if (!(sp < 60 && inside(...van.group.worldToLocal(v2.fromArray(p)).toArray()))) fx.spray('snow', p, 1, [0.6, -1, 0.3], 0.5); }
}
function working(id, dt, p) { const at = SPOT[id] ? inVan(SPOT[id]) : null, r = Math.random(); if (id === 'pot' && at) { if (r < dt * 60) { const e = p.f ? inVan([p.p[0], p.p[1] + 1.3, p.p[2]]) : p.p; fx.spray('foam', e.map((v, i) => v + (at[i] - v) * 0.3), 1, at.map((v, i) => (v - e[i]) * 3 + S.rv.v[i]), 0.5); } } else if (id === 'wheel' && at) { if (S.trouble && [1, 4].includes(S.trouble.step) && r < dt * 9) fx.spray('spark', at, 2, [-0.6, 0.6, 0], 0.9); } else if (id === 'hood' && at) { if (r < dt * 40) fx.spray('water', [at[0], at[1] + 0.25, at[2]], 2, [0, -0.5, 0], 0.4); } else if (id === 'cap' && at) { if (r < dt * 30) fx.spray('fuel', at, 1, [0, 0, 0], 0.4); } }

function firstPerson(dt) {
  const mineS = S.players.find((p) => p.id === myId); if (!mineS || !land) return;
  if (mineS.tele !== me.tele) { me.tele = mineS.tele; me.p = [...mineS.p]; me.f = mineS.f; me.in = !!mineS.f; if (!mineS.f) { me.yaw = mineS.yaw; me.pitch = -0.1; } me.lift = 0; me.near = null; me.v = [0, 0, 0]; if (me.seat && S.driver !== myId) { me.yaw = Math.PI; me.pitch = -0.1; } blink = mineS.sit >= 0 || me.sit >= 0 ? 0.25 : 1; }
  me.sit = mineS.sit; if (mini && (me.stun > 0 || S.driver === myId || S.over)) mini.close(); mini?.update(dt);
  if (me.ups === undefined) me.ups = mineS.up; if (mineS.up !== me.ups) { me.ups = mineS.up; me.stun = Math.min(me.stun, 0.05); }
  const shaking = S.deal.step === 'shake' && S.deal.by === myId; if (dealWas !== S.deal.step) { if (S.deal.step === 'test' && !me.f) watchT = 1.6; if (shaking) mini?.close(); dealWas = S.deal.step; } watchT = Math.max(0, watchT - dt);
  if (mineS.knock.n !== me.knocks) { me.knocks = mineS.knock.n; me.v = [...mineS.knock.v]; me.stun = mineS.knock.t; me.ground = false; shake = 0.7; }
  const K = (...c) => (c.some((k) => keys.has(k)) ? 1 : 0), hold = holding();
  const want = { x: clamp(K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft') + stick.x, -1, 1), z: clamp(K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') + stick.z, -1, 1), run: K('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.z) > 0.95, jump, slow: hold === 'tire' ? 0.7 : 1, fast: mineS.fast > 0 ? 1.4 : 1 };
  if (paused || mini || shaking) { want.x = want.z = 0; want.jump = false; } const n = Math.hypot(want.x, want.z); jump = false; const raw = { x: want.x, z: want.z }; if (n > 1) { want.x /= n; want.z /= n; }
  S.me = myId; S.land = land.world; S.props = [...roadProps.values()].filter((o) => far2(o.p) < 3000);
  for (const s of walk(me, S, land.world, dt, want)) play(s, 0.8);
  if ((shaking || watchT) && !me.f) { const g = land.gate, at = g.localToWorld(shaking ? v1.set(2.6, 1.3, 0.15) : v1.set(1.35, 1.3, -1.7)), dx = at.x - me.p[0], dz = at.z - me.p[2], y = Math.atan2(-dx, -dz), k = Math.min(1, dt * 4); me.yaw += Math.atan2(Math.sin(y - me.yaw), Math.cos(y - me.yaw)) * k; me.pitch += (Math.atan2(at.y - me.p[1] - me.eye, Math.hypot(dx, dz)) - (shaking ? 0.06 : 0) - me.pitch) * k; }
  eyes(me, S.rv, camera, time); blink = Math.max(0, blink - dt * 2.6); { const atWheel = S.driver === myId, fov = (camera.aspect < 1 ? 88 : 74) + (atWheel ? Math.min(6, Math.abs(S.rv.speed) * 0.26) : 0); if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); } if (atWheel) camera.rotateY(-S.rv.steer * 0.07); } shake = Math.max(0, shake - dt * 2); if (shake) { camera.position.x += (Math.random() - 0.5) * shake * 0.05; camera.position.y += (Math.random() - 0.5) * shake * 0.05; camera.rotateZ((Math.random() - 0.5) * shake * 0.04); } { const d = Math.max(mineS.dizzy || 0, S.smoke > 0.2 && me.f ? S.smoke * 0.5 : 0); if (d > 0.05) { camera.rotateZ(Math.sin(time * 1.6) * 0.1 * d); camera.rotateX(Math.sin(time * 1.1) * 0.04 * d); } }
  // what are you looking at? From outside your head it is enough to stand in front of it
  const cam = camNow(), loose = !!cam && S.driver !== myId, flatLook = cam === 'top';
  camera.updateMatrixWorld(); gaze = camera.getWorldDirection(new THREE.Vector3()).toArray(); const eye = camera.position.toArray(), dir = gaze, le = van.group.worldToLocal(v1.fromArray(eye)).toArray(), ld = v1.fromArray(dir).applyQuaternion(q1.copy(van.group.quaternion).invert()).toArray(); let best = null, score = 1e9; S.players.forEach((p) => { if (p.id !== myId && people.get(p.id)) p.p = people.get(p.id).g.position.toArray(); });
  const roof = me.f && !me.in && le[1] > 3; if (me.stun <= 0 && !mini && !shaking) for (const t of targets(S, { id: myId, f: me.f, p: me.p, money: mineS.money, bank: mineS.bank, mask: mineS.mask, sit: mineS.sit })) {
    const e = t.f ? le : eye, d = t.f ? ld : dir, to = [t.c[0] - e[0], t.c[1] - e[1], t.c[2] - e[2]], far = Math.hypot(...to), reach = (t.id === 'wheel' || t.id === 'cap' ? 2.7 : 2.3) + t.r; if (far > reach && !t.seat) continue;
    let along = to[0] * d[0] + to[1] * d[1] + to[2] * d[2], miss = Math.max(0, Math.sqrt(Math.max(0, far * far - along * along)) - t.r); if (t.seat) { best = t; break; }
    if (loose) { const h = Math.hypot(d[0], d[2]) || 1, x = d[0] / h, z = d[2] / h; along = to[0] * x + to[2] * z; miss = Math.max(0, Math.abs(to[0] * z - to[2] * x) - t.r) * 0.7 + (flatLook ? 0 : Math.max(0, Math.abs(to[1] - (d[1] / h) * along) - t.r - 0.3) * 0.5); if (along < -0.25 || miss > 0.42) continue; } else { if (along < 0 && far > t.r) continue; if (miss > 0.12 + far * 0.08) continue; }
    if (t.f && !['back', 'side', 'vent', 'wheel', 'cap', 'hood', 'hook', 'push'].includes(t.id) && !me.f) continue; // not through the wall
    if (t.roof && !roof) continue; if (roof && t.f && t.c[1] < TALL && inside(...t.c)) continue; // not through the roof
    if (['wheel', 'cap', 'hood', 'hook', 'push'].includes(t.id) && me.f && inside(...me.p.map((v, i) => (i === 1 ? v + 0.1 : v)))) continue;
    const sc = miss * 5 + far * 0.35 + t.r * 0.8 + (t.info ? 0.5 : 0) - (aim?.id === t.id ? 0.25 : 0) + (t.mate ? 1.1 : 0) - (goal?.id === t.id || (goal?.at && !t.f && t.id !== 'bones' && Math.hypot(goal.at[0] - t.c[0], goal.at[2] - t.c[2]) < 0.1) ? 0.4 : 0); if (sc < score) { score = sc; best = t; }
  }
  aim = best; { const r = recoil * Math.min(1, dt * 9); recoil -= r; me.pitch -= r; } if (trigger) shoot(); const on = using && aim?.hold ? aim.id : ''; if (on) { working(on, dt, me); }
  if (charge >= 0) charge += dt;
  // tell the owner of the room where you are
  const msg = { type: 'tell', f: me.f, p: me.p.map((v) => +v.toFixed(3)), yaw: +me.yaw.toFixed(3), pitch: +me.pitch.toFixed(3), move: +me.moved.toFixed(2), air: !me.ground, tele: me.tele, on, ix: raw.x, iz: -raw.z, hand: !paused && (keys.has('Space') || hold1) ? 1 : 0, up: me.up ? 1 : 0, busy: mini ? 1 : 0 };
  if (host) sim.tell(0, msg); else if (time - sentAt > 0.04) { sentAt = time; room.send(msg); }
  // your hands
  const driving = S.driver === myId, kind = hold, tool = ['wrench', 'ext', 'nozzle', 'chicken', 'rope', 'pistol', 'revolver', 'shotgun'].includes(kind), gunny = !!GUNS[kind], busy = !!on || (using && kind === 'ext'); hands.visible = grip.visible = !driving && !cam && me.stun <= 0.25;
  if (gripKind !== kind) { gripKind = kind; grip.clear(); if (kind) { const m = template(kind, thing); m.traverse((o) => { o.castShadow = false; }); grip.add(m); } raise = 1; }
  raise = Math.max(0, raise - dt * 5); kick = Math.max(0, kick - dt * 4); sway.x *= Math.exp(-dt * 9); sway.y *= Math.exp(-dt * 9); const b = Math.min(1, me.moved / 3.5), sx = Math.cos(me.bob) * 0.016 * b - clamp(sway.x, -0.3, 0.3) * 0.12, sy = -Math.abs(Math.sin(me.bob)) * 0.02 * b + clamp(sway.y, -0.3, 0.3) * 0.1 - raise * 0.25 - (me.ground ? 0 : 0.03), pull = charge > 0 ? Math.min(1, charge / 0.7) : 0, hit = Math.sin(kick * Math.PI), wob = busy ? Math.sin(time * 34) * 0.012 : 0;
  const big = { tire: [0, -0.52, -0.95], tray: [0, -0.34, -0.62], slab: [0, -0.34, -0.6], box: [0, -0.38, -0.66], sup0: [0, -0.46, -0.72], sup1: [0, -0.46, -0.72], sup2: [0, -0.46, -0.72], duffel: [0, -0.44, -0.72] }[kind], at = gunny ? [0.17, kind === 'shotgun' ? -0.22 : -0.19, kind === 'shotgun' ? -0.42 : -0.55] : tool ? [0.2, -0.27, -0.5] : big || [0.12, -0.31, -0.55]; if (kind === 'water' || kind === 'gas') { at[1] = -0.4; at[2] = -0.8; }
  grip.position.set(at[0] + sx + wob, at[1] + sy + pull * 0.12 + wob, at[2] + pull * 0.14 - hit * 0.2); grip.rotation.set((busy && (kind === 'water' || kind === 'gas') ? -1.05 : 0) + (gunny ? hit * 0.35 - (S.items.find((i) => i.by === myId)?.load ? 0.7 : 0) : tool ? 0.12 : 0) + pull * 0.35, gunny ? 0.03 : tool ? 0.12 : 0, kind === 'wrench' && busy ? Math.sin(time * 11) * 0.7 : 0);
  const wide = { tire: 0.5, tray: 0.33, slab: 0.31, box: 0.23, water: 0.17, gas: 0.17, sup0: 0.3, sup1: 0.3, sup2: 0.3, duffel: 0.3 }[kind] || 0.12;
  palms.forEach((h, i) => { const s = i ? 1 : -1; const step = Math.sin(me.bob) * s, go = Math.min(1, me.moved / 3); let x = s * (0.33 - go * 0.03), y = -0.43 + go * 0.05 + step * 0.055 * go + Math.sin(time * 1.7) * 0.006, z = -0.44 - step * 0.13 * go, rx = 0.42 - go * 0.08, ry = s * 0.3; if (!me.ground && !me.climb && !me.f) { y += 0.1; x += s * 0.06; } if (kind) { x = at[0] + s * (tool ? 0.05 : wide); y = at[1] - (tool ? 0.02 + (i ? 0.03 : 0) : 0.03); z = at[2] + (tool ? (i ? 0.14 : -0.1) : 0.02); rx = 0.3; ry = tool ? s * 0.45 : -s * 0.1; } else if (mini) { x = s * 0.2; y = -0.3 + Math.sin(time * 7 + i * 3) * 0.03; z = -0.5; } else if (busy) { x = s * 0.16; y = -0.22 + Math.sin(time * 16 + i * 3) * 0.05; z = -0.55; } else if (i && !mineS.gest) { x -= hit * 0.2; y += hit * 0.24; z -= hit * 0.28; } else if (me.climb) y += Math.sin(me.bob) * 0.1; if (me.climb && i) y -= Math.sin(me.bob) * 0.1;
    let curl = kind || mini || busy ? 1.15 : me.climb ? 1.2 : 0.42 + Math.sin(time * 1.3 + i) * 0.05, roll = 0; const g2 = mineS.gest; if (i && g2 && !kind && !shaking) { if (g2 === 'five') { x = 0.13; y = -0.06 + Math.sin(time * 9) * 0.01; z = -0.6; rx = 1.45; ry = 0; curl = 0.02; } else if (g2 === 'wave' || g2 === 'help') { x = 0.26; y = -0.04; z = -0.6; rx = 1.4; ry = 0; roll = Math.sin(time * 12) * 0.4; curl = 0.05; } else if (g2 === 'thumb') { x = 0.2; y = -0.16; z = -0.55; rx = 0.1; ry = 0.4; roll = -1.5; curl = 1.5; } else if (g2 === 'point') { x = 0.16; y = -0.17; z = -0.55; rx = 0.05; ry = 0.1; curl = 1.4; } }
    if (i && shaking && land.okraHand) { camera.updateMatrixWorld(); const q = camera.worldToLocal(land.okraHand(v1)); shakeT = Math.min(1, shakeT + dt * 1.6); const e = shakeT * shakeT * (3 - 2 * shakeT); x = 0.3 + (q.x - 0.02 - 0.3) * e - sx; y = -0.4 + (q.y + 0.01 + 0.4) * e - sy; z = -0.35 + (q.z + 0.07 + 0.35) * e; rx = Math.atan2(0.5 + y, 0.5) * e + 0.1; ry = Math.atan2(0.42 - x, 0.2 - z) * e; roll = -1.35; h.rotation.order = 'YXZ'; curl = S.deal.t < SHAKE - 0.9 ? 1.05 : 0.2; h.position.x = x + sx; h.position.y = y + sy; h.position.z = z; } else if (!shaking) { shakeT = 0; h.rotation.order = 'XYZ'; }
    h.userData.c = (h.userData.c ?? curl) + (curl - (h.userData.c ?? curl)) * Math.min(1, dt * 12); h.userData.r = (h.userData.r || 0) + (roll - (h.userData.r || 0)) * Math.min(1, dt * 14); h.userData.f.forEach(([a, b, th], j) => { const c = th ? h.userData.c * (g2 === 'thumb' && i ? 0 : 0.5) : j === (h.userData.s > 0 ? 0 : 3) && g2 === 'point' && i ? 0 : h.userData.c; a.rotation.x = -c * 0.85; b.rotation.x = -c * 1.05; });
    h.position.x += (x + sx + wob - h.position.x) * Math.min(1, dt * 18); h.position.y += (y + sy + (kind ? pull * 0.12 : 0) - h.position.y) * Math.min(1, dt * 18); h.position.z += (z + (kind ? pull * 0.14 - hit * 0.2 : 0) - h.position.z) * Math.min(1, dt * 18); h.rotation.set(rx, ry, h.userData.r); });
  if (using && kind === 'ext' && !on && Math.random() < dt * 60) fx.spray('foam', camera.localToWorld(v1.set(0.2, -0.15, -0.8)).toArray(), 1, dir.map((v, i) => v * 6 + S.rv.v[i]), 0.6);
  goal = nextStep(); const g = spotOf(goal); arrow.visible = !!g && !mini && (!aim || aim.id !== goal.id); spot.visible = loose && !!aim && !mini; if (spot.visible) { spot.position.fromArray(aim.f ? inVan(aim.c) : aim.c); spot.rotation.y = time * 4; spot.scale.setScalar(1 + Math.sin(time * 7) * 0.15); } if (g) { arrow.position.fromArray(g.f ? inVan(g.c) : g.c); arrow.position.y += 0.42 + Math.sin(time * 5) * 0.05; arrow.rotation.y = time * 3; arrow.scale.setScalar(clamp(camera.position.distanceTo(arrow.position) * 0.16, 0.55, 3)); }
  if (loose) drawSelf(dt, mineS, on); placeCamera(dt, cam);
}
let raise = 0, blink = 0;
function road() { // for the driver: which way the next bend goes, how far, and whether you are too fast for it
  const w = land.world, s = S.rv.s; let near = null, top = 0;
  for (let d = 0; d < 95; d += 4) { const c = w.at(s + d).curve, a = Math.abs(c); if (!near && a > 0.0125) near = { d, dir: Math.sign(c) }; if (near && Math.sign(c) === near.dir) top = Math.max(top, a); else if (near && a > 0.0125) break; }
  if (!near) return null; const fast = Math.max(0, S.rv.speed) ** 2 * top > 6.5 * w.biome.grip + near.d * 0.09;
  return { text: `${near.dir > 0 ? '↱' : '↰'} ${near.d < 6 ? '' : `${near.d} m`}`, note: fast ? 'BRAKE!' : top > 0.028 ? 'HAIRPIN' : top > 0.02 ? 'SHARP' : 'BEND', fast };
}
// on a phone there are no keys, so the hints name the buttons
const say = (t) => (!touch ? t : t.replace(/ \((?:E|S|W|click)\)/g, '').replace(/ \((?:press E|X, or the mouse wheel)\)/g, '').replace(/\((.*?)hold E\)/g, '($1hold USE)').replace(/hold W!/gi, 'Hold GAS!').replace(/\bE:/g, 'USE:').replace(/ \(G drops it\)| \(G drops\)| \(G\)|, or G to drop it| \(or G\)/g, '').replace(/^Click to throw/, 'THROW').replace(/X twice brings/, 'Tap D: it brings'));
const text = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const crewOf = (p) => (p.id === S.driver ? 'at the wheel' : p.sit >= 0 ? 'sitting' : p.stun > 0 ? 'knocked out' : !p.f ? 'outside' : p.on ? 'working' : 'in the lab');
const KEYS = { drive: '<b>W / S</b> gas and brake · <b>A / D</b> steer<br><b>Z / X</b> or mouse wheel: gear lever P R N D M<br><b>1 to 5</b> gears in M · <b>Space</b> handbrake<br><b>Click</b> horn · <b>E</b> leave the wheel · <b>T</b> swap · <b>R</b> stuck<br><b>C</b> camera · <b>F</b> full screen, <b>Esc</b> leaves it', cook: '<b>W A S D</b> walk · <b>Shift</b> run · <b>Space</b> jump<br><b>E</b> use, take, sit · hold it for long jobs<br><b>Hold click</b> throw · <b>G</b> drop<br><b>1 2 3 4</b> wave, thumbs up, point, help<br><b>Click</b> shoot, with a gun in your hand · <b>T</b> swap jobs<br><b>C</b> camera · <b>V</b> voice chat · <b>Tab</b> phone · <b>N</b> next song<br><b>F</b> full screen, <b>Esc</b> leaves it · <b>H</b> help' };
const zoneBar = (id, v, bad) => { $(id).lastElementChild.firstElementChild.style[id === 'tempG' ? 'left' : 'width'] = `${clamp(v, 0, 1) * 100}%`; $(id).classList.toggle('bad', !!bad); };
function hud(dt) {
  const m = Math.max(0, S.left), k = holding(), driving = S.driver === myId, mineS = S.players.find((q) => q.id === myId), rv = S.rv; const bags = S.rack.length + S.sold.length; text('boxes', `${bags}/${S.goal}`); { const c = Math.abs(S.left); text('clockT', `${S.left < 0 ? '+' : ''}${Math.floor(c / 60)}:${String(Math.floor(c % 60)).padStart(2, '0')}`); } text('clockName', S.left < 0 ? 'LATE' : S.go ? 'TIME' : 'NOT YET'); $('clock').classList.toggle('wait', !S.go); $('clock').classList.toggle('bad', m < 60); $('done').style.width = $('dot').style.left = `${S.progress * 100}%`;
  const team = !S.solo && S.players.length > 1, myJobs = (team && S.jobs?.[myId]) || []; text('role', driving ? 'DRIVER' : `${myJobs.length && myJobs.length < 3 ? myJobs.map((j) => JOBS[j][0]).join(' + ') : ''}${mineS?.sit >= 0 ? ' · sitting (walk to get up)' : ''}`);
  { const key = team ? JSON.stringify(S.jobs) + S.players.map((p) => p.name) : ''; if (hud.jobs !== key) { hud.jobs = key; $('crewJobs').hidden = !team; $('crewJobs').replaceChildren(...(team ? S.players : []).map((p) => { const li = document.createElement('li'), a = document.createElement('b'), b = document.createElement('span'), l = S.jobs?.[p.id] || []; a.textContent = p.id === myId ? 'You' : p.name; b.textContent = l.length > 2 ? 'EVERYTHING ELSE' : l.map((j) => JOBS[j][0]).join(' + '); li.className = `${p.id === myId ? 'me' : ''} ${l[0] || ''}`; li.append(a, b); if (p.id !== myId) li.onclick = () => swapJobs(p.id); return li; })); if (team && myJobs.length) tellMe(myJobs.length > 2 ? 'YOUR JOB: COOK AND PACK' : `YOUR JOB: ${JOBS[myJobs[0]][0]} · ${JOBS[myJobs[0]][1]}`, 4.5); } } noteT = Math.max(0, noteT - dt); document.body.classList.toggle('third', !!camNow()); $('role').classList.toggle('drive', driving); { const n = Math.ceil(Math.max(0, S.swapIn)), nowT = 'T: now'; text('swap', S.deal.step !== 'come' || (!touch && (!S.go || n > 25)) ? '' : touch ? (!S.go || n > 25 ? 'swap' : `swap · ${n}s`) : S.solo ? (driving ? `you cook in ${n}s · ${nowT}` : `you drive in ${n}s · ${nowT}`) : `swap in ${n}s · ${nowT}`); } $('fade').style.opacity = blink; $('dark').style.opacity = S.fuse && (me.in || driving) && !['chase', 'far', 'nose'].includes(camNow()) ? 0.5 : 0;
  const turn = driving && !S.trouble && S.deal.step === 'come' ? road() : null; $('turn').hidden = !turn; if (turn) { text('turnA', turn.text); text('turnB', turn.note); $('turn').classList.toggle('fast', turn.fast); }
  const job = S.chase ? [`LOSE ${S.chase.who === 'dent' ? 'THE DENTISTS' : 'THE POLICE'} · ${Math.ceil(S.chase.left)}s`, S.chase.safe / S.chase.need] : S.rush ? [`RUSH ORDER: ${Math.max(0, S.rush.need - S.rack.length)} more · ${Math.ceil(S.rush.left)}s · +$${S.rush.pay}`, S.rush.left / 110] : null; $('job').hidden = !job || !!S.raid || !!S.bust; if (job) { text('jobT', job[0]); $('jobB').style.width = `${clamp(job[1], 0, 1) * 100}%`; }
  $('hud').classList.toggle('calm', !!(S.raid || S.bust || S.deal.step !== 'come')); $('raid').hidden = !S.raid && !S.bust; if (S.bust) { const b = S.bust, k = `${b.who}${b.fight > 0}`; text('raidT', b.fight > 0 ? 'SHOOTOUT!' : `${b.who === 'dent' ? 'ROBBED' : 'BUSTED'} IN ${Math.ceil(b.left)}s`); if (hud.raid !== k) { hud.raid = k; $('raidL').replaceChildren(...(b.fight > 0 ? ['Take cover, keep moving', 'Put them all down'] : ['Stand still: you pay', 'Or take a gun and fight']).map((t) => Object.assign(document.createElement('li'), { textContent: t, className: 'say' }))); } } else if (S.raid) { text('raidT', S.raid.look ? `${PEOPLE[S.insp][0].split(' ')[1].toUpperCase()} IS LOOKING · ${Math.ceil(S.raid.look)}s` : `POLICE CHECK · ${Math.ceil(S.raid.left)}s`); const key = S.raid.checks.map((q) => q.join()).join(); if (key !== hud.raid) { hud.raid = key; $('raidL').replaceChildren(...S.raid.checks.map(([t, ok]) => Object.assign(document.createElement('li'), { textContent: t, className: ok ? 'ok' : '' }))); } }
  const al = !introT && !mini && S.alarm; $('alarm').hidden = !al; if (al) { text('alarmT', al.title); text('alarmS', say(al.sub)); if (hud.alarm !== al.n) { hud.alarm = al.n; $('alarm').classList.remove('on'); void $('alarm').offsetWidth; $('alarm').classList.add('on'); } } document.body.classList.toggle('alarmed', !!al); plan();
  const c = S.call?.t > 0 && !introT && !al ? S.call : null; $('call').hidden = !c; if (c && hud.call !== c.n) { hud.call = c.n; const [who, tint] = PEOPLE[c.who]; text('callW', who); text('callT', c.text); text('callF', who.replace('The ', '')[0]); $('callF').style.background = tint; }
  text('pocket', cash(mineS?.money || 0)); if (mineS && hud.money !== undefined && mineS.money !== hud.money) { $('pocketChip').classList.remove('up', 'down'); void $('pocketChip').offsetWidth; $('pocketChip').classList.add(mineS.money > hud.money ? 'up' : 'down'); } if (mineS?.money !== hud.money) hud.showT = 5; hud.showT = Math.max(0, (hud.showT || 0) - dt); hud.money = mineS?.money; { const yard = !!land.world.yardOf(rv.p[0], rv.p[2]); $('pocketChip').hidden = !yard && !hud.showT; $('fuel').hidden = !(driving || yard || S.fuel < 0.35); $('heat').hidden = !S.feat?.includes('police') || S.heat < 20; } text('fast', mineS?.fast > 0 ? `⚡ ${Math.ceil(mineS.fast)}s` : '');
  $('fuelB').style.width = `${S.fuel * 100}%`; $('fuel').classList.toggle('low', S.fuel < 0.2); $('heatB').style.width = `${S.heat}%`; $('heat').classList.toggle('low', S.heat > 75); text('own', (S.own || []).map((q) => ({ sprinkles: '✨', donuts: '🍩', chains: '⛓️', disco: '🪩', bobble: '🤠' })[q] || '').join(' '));
  text('tips', S.bonus ? `Team ${S.bonus < 0 ? '-' : '+'}$${Math.abs(Math.round(S.bonus))}` : ''); $('tips').classList.toggle('minus', S.bonus < 0); text('msg', introT || mini || al ? '' : noteT ? note : S.msg); text('goal', say(goal?.text || '')); clearHud(mineS, driving);
  introT = Math.max(0, introT - dt); $('intro').hidden = !introT; document.body.classList.toggle('opening', !!introT);
  // the driver's instruments
  $('dash').hidden = !driving; if (driving) { text('kmh', `${Math.round(Math.abs(rv.speed) * 3.6)}`); [...$('gears').children].forEach((b, i) => b.classList.toggle('on', LEVER[i] === rv.lever)); $('rpm').firstElementChild.style.width = `${clamp((rv.rpm - 500) / 4000, 0, 1) * 100}%`; $('rpm').classList.toggle('red', rv.rpm > 3860); text('gearT', rv.hand ? 'HANDBRAKE' : rv.lever === 'M' ? `Gear ${rv.gear} of 5 · X up, Z down` : rv.lever === 'D' ? `Automatic, gear ${rv.gear}` : { P: 'Parked · X moves the lever', R: 'Reverse', N: 'Neutral' }[rv.lever]); }
  // the cook's instruments
  hud.step = 0; const lab = !driving && me.f && S.deal.step !== 'offer'; $('lab').hidden = !lab || !!mini; if (lab) { const P = S.pot, key = `${S.recipe}${P.has}${P.done}`, st = stepNow(); hud.step = st; [...$('steps').children].forEach((b, i) => b.classList.toggle('on', i + 1 === st)); $('mix').hidden = P.has.length > 2 || P.done; $('tempG').hidden = P.has.length < 3 || !!P.done; $('psiG').hidden = P.psi < 0.05; $('fumG').hidden = S.fumes < 0.12; if (key !== hud.mix) { hud.mix = key; $('mix').replaceChildren(...S.recipe.map((f, i) => Object.assign(document.createElement('b'), { textContent: i + 1, title: NAMES[f], className: P.has.includes(f) ? 'did' : i === P.has.length && !P.done ? 'now' : '' }))); [...$('mix').children].forEach((b, i) => { b.style.background = { sugar: '#b9c2ca', syrup: '#c98a2a', dye: '#1f8fd6' }[S.recipe[i]]; b.textContent = NAMES[S.recipe[i]].replace('Blue c', 'C')[0]; }); } zoneBar('tempG', P.temp / 185); zoneBar('psiG', P.psi, P.psi > 0.62); zoneBar('fumG', S.fumes, S.fumes > 0.42); }
  const key = touch ? 'USE' : 'E'; $('prompt').hidden = !!mini || driving || (!aim && !(me.sit >= 0)); if (aim) { text('pKey', aim.info ? '' : key); text('pText', `${aim.hold ? 'Hold: ' : ''}${aim.text}`); $('prompt').classList.toggle('info', !!aim.info); } else { text('pKey', key); text('pText', 'Stand up'); $('prompt').classList.remove('info'); }
  { const g = armed(), it = g && S.items.find((i) => i.by === myId), hp = mineS?.hp ?? 100; text('held', g && it ? `${NAMES[k]} ${it.load ? 'loading…' : `${it.ammo ?? g.mag} / ${g.mag}`}` : k ? NAMES[k] : ''); document.body.classList.toggle('armed', !!g && !driving); document.body.classList.toggle('carry', !!k && !g); document.body.classList.toggle('brawl', !k && S.cops.some((c) => !c.dead)); if (touch) text('bAct', g ? 'FIRE' : k ? 'THROW' : 'HIT'); if (touch) text('bUse', driving ? 'LEAVE' : 'USE'); $('hp').hidden = hp >= 100 && !S.cops.some((c) => !c.dead); $('hp').firstElementChild.style.width = `${hp}%`; if (hp < (hud.hp ?? 100) - 4) { $('hit').classList.remove('on'); void $('hit').offsetWidth; $('hit').classList.add('on'); shake = Math.max(shake, 0.5); } hud.hp = hp; } const t = S.trouble, w = using && aim?.hold ? (t && ['wheel', 'hood', 'hook', 'push'].includes(aim.id) ? t.work : aim.id === 'cap' ? S.fuel : aim.id === 'vent' ? S.vent : aim.id === 'pot' ? 1 - S.pot.fire : 0) : charge > 0.12 && k ? Math.min(1, charge / 0.7) : 0; $('ring').style.setProperty('--p', w); $('ring').hidden = !w;
  { const room = me.f && !(driving && camNow()) && inside(...me.p.map((v, i) => (i === 1 ? Math.max(0, v) : v))), f = clamp((S.fumes - 0.25) * 0.5, 0, 0.32) * (mineS?.mask ? 0.4 : 1); $('haze').style.opacity = room ? Math.max(S.smoke * 0.36, f) : 0; $('haze').classList.toggle('toxic', f > S.smoke * 0.36); } $('maskv').classList.toggle('on', !!mineS?.mask && !camNow()); $('stun').style.opacity = me.stun > 0.25 ? 0.7 : 0; document.body.classList.toggle('steer', driving);
  if (songWas !== S.radio) { songWas = S.radio; songT = 5; text('song', `♪ ${songName(S.radio)} · N: next`); } songT = Math.max(0, songT - dt); $('song').style.opacity = songT ? 1 : 0;
  if (!$('help').hidden && hud.help !== driving) $('help').innerHTML = KEYS[driving ? 'drive' : 'cook']; hud.help = $('help').hidden ? null : driving;
  if (!$('phone').hidden && (hud.slow = (hud.slow || 0) - dt) <= 0) { hud.slow = 0.4; text('phT', S.chapter); text('phS', `${S.goal} bags${S.pure ? `, at least ${S.pure}% pure` : ''}, to Mama Okra`); const q = S.rack.length ? Math.round((S.rack.reduce((a, b) => a + b, 0) / S.rack.length) * 100) : 0; const line = (a, b) => { const d = document.createElement('div'), e = document.createElement('b'); e.textContent = b; d.append(a, e); return d; }; $('phG').replaceChildren(line('Your account', cash(mineS?.bank || 0)), line('Your pocket', cash(mineS?.money || 0)), line('Bags hidden', `${S.rack.length} of ${S.goal}`), line('Purity so far', q ? `${q}%` : 'nothing packed'), line('Supplies left', `${Math.min(...FOOD.map((f) => S.stock[f]))} batches`), line('To the buyer', `${(Math.max(0, LENGTH - rv.s) / 1000).toFixed(1)} km`)); $('phC').replaceChildren(...S.players.map((p) => { const li = document.createElement('li'), a = document.createElement('b'), i = document.createElement('i'), b = document.createElement('b'); a.textContent = p.name; i.textContent = crewOf(p); b.textContent = p.id === 99 ? '' : cash(p.money); li.append(a, i, b); return li; })); $('phK').innerHTML = `${KEYS.cook}<br>${KEYS.drive}`; }
  // your money is written down all the time, so it is still yours if the window closes
  if (mineS && (saveT += dt) > 3) { saveT = 0; if (my.pocket !== mineS.money || my.bank !== mineS.bank) { my.pocket = mineS.money; my.bank = mineS.bank; save(); } }
}

// the kitchen is a line of five places with the numbers 1 to 5: which one is next for you?
const stepNow = () => { const id = goal?.id || (goal?.item?.kind === 'box' ? 'rack' : ''), P = S.pot; if (FOOD.includes(id) || (id === 'pot' && P.has.length < 3)) return 1; if (id === 'cooler' || (id === 'pot' && P.done)) return 3; return id === 'pot' || id === 'knob' || id === 'valve' ? 2 : id === 'table' ? 4 : id === 'rack' ? 5 : 0; };
// the plan of the trip, always in the same place: what is done, what comes next
function plan() {
  const s = S.rv.s, bags = S.rack.length + S.sold.length, list = [[`Cook ${S.goal} bags`, bags >= S.goal, true], ['Fill the tank', S.fuel > 0.9 || s > STOPS[0] + 60, s > 250 && s < STOPS[0] + 60], [S.trip === 1 ? 'Over the mountain' : 'Mountain or highway', s > JOIN, s > STOPS[0] + 60 && s < JOIN], ['Sell to Mama Okra', !!S.over, s > JOIN]], key = JSON.stringify(list);
  if (hud.plan !== key) { hud.plan = key; $('plan').replaceChildren(...list.map(([t, ok, now]) => Object.assign(document.createElement('li'), { textContent: t, className: ok ? 'ok' : now ? 'now' : '' }))); }
}
// what must never be missed: what to do now, a question, the police, and whether you wear a mask
const PHASE = { cook: ['COOK', '#1d8fd6'], drive: ['DRIVE', '#f0762a'], police: ['POLICE', '#d8322a'], run: ['ESCAPE', '#d8322a'], fight: ['FIGHT', '#d8322a'], fix: ['REPAIR', '#c98a12'], hide: ['HIDDEN', '#2f8f4e'], deal: ['DEAL', '#8a4fd0'], fuel: ['FUEL STOP', '#c98a12'], danger: ['DANGER', '#d8322a'], pack: ['PACK', '#2f8f4e'], guard: ['LOOKOUT', '#c98a12'], stuck: ['STUCK', '#8a5a2c'] };
const m1 = new THREE.Vector3();
function clearHud(mineS, driving) {
  const y = land.world.onYard(S.rv.p[0], S.rv.p[2]); let ph = S.deal.step !== 'come' && (S.deal.step !== 'load' || S.rack.length >= S.goal) ? 'deal' : S.cops.some((c) => !c.dead) ? 'fight' : S.raid ? 'police' : S.chase ? 'run' : S.pot.fire || S.pot.psi > 0.62 || S.vent || S.fuse ? 'danger' : S.trouble ? 'fix' : driving ? (S.slide === 1 ? 'danger' : S.hid ? 'hide' : 'drive') : y && /fuel|nozzle|pump|crate|shop|tank/i.test(goal?.text || '') ? 'fuel' : S.hid ? 'hide' : (!S.solo && S.players.length > 1 && S.jobs?.[myId]?.[0]) || 'cook'; if (S.trouble?.kind === 'mud' && !S.pot.fire) ph = 'stuck'; if (hud.ph !== ph) { hud.ph = ph; $('phase').style.background = PHASE[ph][1]; } text('phase', hud.step && ['cook', 'pack', 'guard', 'hide'].includes(ph) ? `STEP ${hud.step}` : PHASE[ph][0]);
  const words = goal?.text?.replace(/[\d.]+/g, '').slice(0, 16); if (hud.goal !== words) { hud.goal = words; $('todo').classList.remove('new'); void $('todo').offsetWidth; $('todo').classList.add('new'); }
  document.body.classList.toggle('police', !!S.raid || (S.chase && S.chase.who !== 'dent') || (S.bust && S.bust.who !== 'dent'));
  const on = mineS?.mask, need = !on && me.in && S.fumes > 0.42 && !S.raid, late = on && S.raid; $('maskChip').hidden = !on && !need; text('maskChip', late ? 'TAKE THE MASK OFF! Hooks on the left wall' : on ? 'GAS MASK ON' : 'FUMES! PUT A MASK ON'); $('maskChip').classList.toggle('bad', !!(late || need));
  // where it is: an arrow at the edge of the screen when you look somewhere else
  const g = spotOf(goal), mk = $('mark'); let show = !!g && !mini && !introT && !driving && (!aim || aim.id !== goal.id); if (show) { m1.fromArray(g.f ? inVan(g.c) : g.c); const far = camera.position.distanceTo(m1); m1.y += 0.35; m1.project(camera); const back = m1.z > 1; let x = back ? -m1.x : m1.x, yy = back ? -m1.y : m1.y; const out = back || Math.abs(x) > 0.86 || Math.abs(yy) > 0.72; if (out) { const k = Math.max(Math.abs(x) / 0.86, Math.abs(yy) / 0.62, 0.001); x /= k; yy /= k; } show = out || far > 3; if (show) { mk.style.left = `${(x * 0.5 + 0.5) * 100}%`; mk.style.top = `${(0.5 - yy * 0.5) * 100}%`; text('markD', `${Math.max(1, Math.round(far))} m`); mk.firstElementChild.style.rotate = out ? `${Math.atan2(x * innerWidth, yy * innerHeight)}rad` : '180deg'; mk.classList.toggle('out', out); } } mk.hidden = !show;
  // who is talking
  if (room) { const l = S.players.filter((p) => (p.id === myId ? voice.on && voice.mine > 0.06 : voice.talks(p.id))).map((p) => p.name).join(', '); text('talkers', l ? `🔊 ${l}` : voice.on ? '🎤 on (V)' : voice.state === 'blocked' ? 'microphone blocked' : 'V: voice chat'); }
}

// ---------- every frame ----------
function guestState(dt) { // a little behind the owner, so that everything moves smoothly between two messages
  const last = snaps[snaps.length - 1]; if (!last) return null; const wantT = last.t - 0.1; clock += dt; if (Math.abs(clock - wantT) > 0.35) clock = wantT; else clock += (wantT - clock) * Math.min(1, dt * 2);
  let i = snaps.length - 1; while (i > 0 && snaps[i].t > clock) i--; const a = snaps[i], b = snaps[i + 1] || a, k = b === a ? 0 : clamp((clock - a.t) / (b.t - a.t), 0, 1), L = (x, y) => x.map((v, j) => v + (y[j] - v) * k);
  const mix = (x, y) => (x && x.f === y.f && x.by === y.by ? { ...y, p: L(x.p, y.p), q: blendQ(x.q, y.q, k) } : y);
  for (const o of b.props) { const x = a.props.find((p) => p.i === o.i); if (x && roadProps.has(o.i)) roadProps.set(o.i, { ...o, p: L(x.p, o.p), q: blendQ(x.q, o.q, k) }); }
  return { ...last, rv: { ...b.rv, p: L(a.rv.p, b.rv.p), q: blendQ(a.rv.q, b.rv.q, k), v: L(a.rv.v, b.rv.v), susp: L(a.rv.susp, b.rv.susp), spin: a.rv.spin + (b.rv.spin - a.rv.spin) * k, steer: a.rv.steer + (b.rv.steer - a.rv.steer) * k }, items: b.items.map((o) => mix(a.items.find((x) => x.id === o.id), o)), players: last.players.map((p) => { const y = b.players.find((x) => x.id === p.id) || p, x = a.players.find((z) => z.id === p.id); return p.id === myId ? p : x && x.f === y.f && x.tele === y.tele ? { ...y, p: L(x.p, y.p), yaw: x.yaw + Math.atan2(Math.sin(y.yaw - x.yaw), Math.cos(y.yaw - x.yaw)) * k } : y; }) };
}
let last = performance.now(), slowT = 0, frames = 0, netT = 0, events = [];
function frame(now) {
  requestAnimationFrame(frame); const real = (now - last) / 1000, dt = Math.min(0.05, real); last = now; if (landKey !== frame.land) { frame.land = landKey; frame.wait = time + 6; } if (real < 0.5 && time > frame.wait) { slowT += real; frames++; if (slowT > 4) { const fps = frames / slowT; if (document.visibilityState === 'visible' && my.gfx === 'auto') { if (fps < 38 && level > 0) { my.top = level - 1; my.level = level - (fps < 24 && level > 2 ? 2 : 1); fast60 = 0; quality(); save(); } else if (fps > 56) fast60 += slowT; } slowT = frames = 0; } }
  time += dt;
  if (sim && (running || demo) && !(paused && !room)) {
    left = Math.min(left + dt, 0.1); while (left >= DT) { sim.step(); left -= DT; events.push(...sim.events); sim.events.length = 0; }
    S = sim.out(left / DT, roadProps.size === 0); for (const o of S.props) roadProps.set(o.i, o); for (const i of S.gone) roadProps.delete(i);
    for (const e of events) hear(e);
    if (room && running) { netT += dt; if (netT > 0.05 || S.over) { netT = 0; room.send({ ...sim.out(1), events: [...waiting, ...events] }); waiting = []; } else waiting.push(...events); } events = [];
    if (S.over) { if (demo) return startDemo(); finish(S.over); }
  } else if (!host && running) S = guestState(dt) || S;
  if (S && land) {
    land.world.route = S.route || 0; land.S = S;
    if (running && !demo) { drawTrip(dt); firstPerson(dt); hud(dt); } else { drawTrip(dt); hands.visible = grip.visible = arrow.visible = spot.visible = false; if (camera.near !== 0.05) { camera.near = 0.05; camera.updateProjectionMatrix(); } const a = time * 0.09 + 2.4, p = van.group.localToWorld(v1.set(Math.sin(a) * 11 + 1.5, 2.6 + Math.sin(time * 0.2), Math.cos(a) * 12)); const g = land.world.ground(p.x, p.z) + 1; camera.position.set(p.x, Math.max(p.y, g), p.z); camera.lookAt(van.group.localToWorld(v2.set(innerWidth > 900 ? 2.5 : 0, 0.8, 0))); }
    sun.target.position.copy(van.group.position).lerp(camera.position, 0.5); const s = 48 / 1024; sun.target.position.x = Math.round(sun.target.position.x / s) * s; sun.target.position.z = Math.round(sun.target.position.z / s) * s; sun.position.copy(sun.target.position).addScaledVector(land.sky.dir, 70); land.fine = LEVELS[level].fine; land.seeTo = LEVELS[level].seeTo; land.update(camera.position, dt, time);
    const c = camera.position, far = c.distanceTo(van.group.position), me1 = running && me.f && inside(...me.p); ambience(demo ? { near: 0, dead: 1, radioOn: 1 } : paused ? { near: 0, dead: 1 } : { rpm: S.rv.rpm, mood: S.chase || S.bust || (S.raid && !S.raid.look) ? (S.raid ? 'hide' : 'chase') : ['test', 'offer', 'shake', 'done', 'hand'].includes(S.deal.step) ? 'deal' : S.hid || S.raid ? 'hide' : '', roar: land.roar || 0, mask: S.players.find((p) => p.id === myId)?.mask ? 1 : 0, talk: S.players.some((p) => voice.talks(p.id)) ? 1 : 0, speed: S.rv.speed, gas: S.rv.gas, inside: me1 || S.driver === myId, near: 1 / (1 + Math.max(0, far - 6) * 0.08), fire: S.pot.fire ? 1 : 0, boil: S.pot.has.length && S.pot.temp > 85 ? 1 : 0,  spray: using && holding() === 'ext' ? 1 : 0, radioOn: S.radio, dead: S.trouble && ['engine', 'fuel'].includes(S.trouble.kind) });
    fx.update(dt, renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360)));
  }
  renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setScissorTest(false); { const n = LEVELS[level].every; renderer.shadowMap.autoUpdate = n < 2; if (n > 1) renderer.shadowMap.needsUpdate = ++tick % n === 0; } post.render(scene, camera, time, !fancy, clamp(devicePixelRatio / sharp - 1, 0, 1) * 0.5 + 0.18);
  if (!$('stage').hidden && model) { const r = $('stage').getBoundingClientRect(); if (r.width > 20) { pose(model, { move: 0, pitch: Math.sin(time) * 0.08, stun: 0, act: Math.floor(time / 3) }, dt, {}); model.rotation.y = Math.PI + Math.sin(time * 0.7) * 0.5; stageCam.aspect = r.width / r.height; stageCam.updateProjectionMatrix(); renderer.setScissorTest(true); renderer.setScissor(r.x, innerHeight - r.bottom, r.width, r.height); renderer.setViewport(r.x, innerHeight - r.bottom, r.width, r.height); renderer.clearDepth(); renderer.render(stage, stageCam); } }
}
let waiting = [];
redress(); garage(); showFull(); show('menu');
for (const q of STOPS) { const i = document.createElement('u'); i.textContent = '⛽'; i.style.left = `${(q / LENGTH) * 100}%`; $('track').append(i); }
for (const [a, b] of TRAILS) { const i = document.createElement('s'); i.style.left = `${(a / LENGTH) * 100}%`; i.style.width = `${((Math.min(b, LENGTH) - a) / LENGTH) * 100}%`; $('track').append(i); }
$('menu').addEventListener('pointerdown', () => wake());
import('./vendor/rapier.js').then(async (m) => { await m.default.init(); R = m.default; await startDemo(); $('note').textContent = ''; document.body.classList.add('ready'); requestAnimationFrame(frame); }).catch((e) => { console.error(e); $('load').lastElementChild.textContent = 'The game could not load. Please reload the page.'; });
window.debug = { post, get sim() { return sim; }, get S() { return S; }, get me() { return me; }, get aim() { return aim; }, get goal() { return goal; }, get mini() { return mini; }, get my() { return my; }, act, hud, keys, press, fire, stop: () => (using = false), THREE, scene, sun, get land() { return land; }, get ready() { return !!R && !!land; }, renderer, camera, prepare, spotOf, roadProps, get level() { return level; }, set level(v) { my.gfx = 'auto'; my.level = v; fast60 = 0; frame.wait = 1e9; quality(); }, get fancy() { return fancy; }, set fancy(v) { fancy = v; }, map: (b) => begin(7, lobby, b) };
