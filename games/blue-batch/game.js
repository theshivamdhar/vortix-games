// Blue Batch: puts everything together. Input, first-person view, screens, and the room with friends.
import * as THREE from 'three';
import { createSim, DT, blendQ, MATE, goalOf } from './sim.js';
import { buildLand } from './land.js';
import { makeVan } from './van.js';
import { makeEffects, makeRope } from './effects.js';
import { person, pose, thing, roadThing, group, box, mat, tagSprite, cleanLook, STEEL, GLOW, SUITS, SKINS, HATS, FACES, add, tube, bake } from './parts.js';
import { targets, SPOT, HOME, SEAT, WINCH, FOOD, TOOLS, NAMES, inside } from './layout.js';
import { STOPS, PUMPS, SHOP } from './world.js';
import { melt } from './scenery.js';
import { newBody, walk, eyes, toWorld } from './walk.js';
import { wake, play, ambience, setVolume } from './sound.js';
import { hostRoom, joinRoom } from './net.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const saved = (() => { try { return JSON.parse(localStorage.blueBatch || '{}'); } catch { return {}; } })();
const my = { name: '', suit: Math.floor(Math.random() * SUITS.length), skin: 0, hat: Math.floor(Math.random() * 6), face: 0, sense: 1, volume: 0.8, ...saved };
const save = () => { try { localStorage.blueBatch = JSON.stringify(my); } catch { /* private window */ } };

// ---------- the picture ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
let sharp = Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(sharp); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.autoClear = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(74, 1, 0.05, 1500); scene.add(camera);
const sun = new THREE.DirectionalLight(0xffffff, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 140 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
const beams = [-1, 1].map((s) => { const l = new THREE.SpotLight(0xfff1cc, 0, 70, 0.5, 0.6, 1.1); l.position.set(s * 1.4, 0.35, -7.3); l.target.position.set(s * 1.8, -1.6, -24); return l; });
const van = makeVan(); scene.add(van.group); for (const l of beams) van.group.add(l, l.target);
const fx = makeEffects(scene), rope = makeRope(scene), hose = makeRope(scene, 0x17181c, {}, 0.032);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 88 : 74; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

// your own hands
const hands = group(camera), palms = [];
function dressHands() {
  hands.clear(); palms.length = 0;
  for (const s of [-1, 1]) { const h = group(hands), suit = mat(SUITS[cleanLook(my).suit], { roughness: 0.62 }), glove = mat(0x4aa3e0, { roughness: 0.5 }); box(0.105, 0.1, 0.13, glove, 0, 0, 0, h, 0.035); box(0.035, 0.05, 0.07, glove, -s * 0.06, 0.03, -0.01, h, 0.015); for (let i = 0; i < 3; i++) box(0.024, 0.045, 0.07, glove, (i - 1) * 0.031, -0.012, -0.075, h, 0.012); box(0.12, 0.12, 0.05, 0x2a2d36, 0, 0, 0.085, h, 0.02); tube(0.1, 0.95, suit, 0, 0, 0.56, h, 0.062, -Math.PI / 2, 0, 14); h.userData.s = s; h.position.set(s * 0.3, -0.5, -0.4); h.traverse((o) => { o.castShadow = false; }); palms.push(h); }
}
const grip = group(camera); let gripKind = '';
const copShow = group(van.group); { const g = group(copShow), k = mat(0x15181f, { metalness: 0.5, roughness: 0.25 }), w = mat(0xf4f5f7, { metalness: 0.3, roughness: 0.3 }); box(1.9, 0.55, 4.6, k, 0, 0.62, 0, g, 0.14); box(1.92, 0.4, 1.7, w, 0, 0.66, 0.1, g, 0.06); box(1.6, 0.55, 2.3, mat(0x1c2733, { roughness: 0.05 }), 0, 1.12, 0.2, g, 0.16); box(1.55, 0.08, 1.7, w, 0, 1.4, 0.25, g, 0.03); for (const x of [-0.85, 0.85]) for (const z of [-1.5, 1.5]) tube(0.36, 0.28, 0x141416, x, 0.36, z, g, 0.36, 0, Math.PI / 2); bake(g); }
const copLights = [[-0.45, 0xff2020], [0.45, 0x2050ff]].map(([x, c]) => box(0.7, 0.14, 0.26, mat(c, GLOW(c, 3)), x, 1.52, 0.2, copShow, 0.04));
const cop = person({ suit: 5, skin: 1, hat: 3, face: 3 }); cop.position.set(1.0, 0.32, -0.3); cop.rotation.y = -Math.PI / 2; copShow.add(cop);
const arrow = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true, toneMapped: false })); arrow.renderOrder = 9; arrow.scale.y = 1.5; scene.add(arrow);
const mine = person(my, true); scene.add(mine); // nobody sees your own body, but it has a shadow
const driverBody = group(van.group); let driverMe = null;

// the character next to the menu
const stage = new THREE.Scene(), stageCam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); stageCam.position.set(0, 1.35, 5.1); stageCam.lookAt(0, 1.03, 0);
stage.add(new THREE.HemisphereLight(0xdff2ff, 0x59402a, 2.6)); { const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(2, 4, 4); stage.add(l); }
let model = null; const redress = () => { if (model) stage.remove(model); model = person(my); model.rotation.y = Math.PI; stage.add(model); dressHands(); if (driverMe) { driverBody.remove(driverMe); driverMe = null; } };

// ---------- state ----------
let R = null, sim = null, S = null, land = null, landKey = '', room = null, host = true, myId = 0, lobby = [], running = false, demo = true, left = 0, me = newBody(), aim = null, goal = null, time = 0, sentAt = 0, paused = false;
const roadProps = new Map(), people = new Map(), things = new Map(), propMesh = new Map(), templates = new Map(), snaps = []; let clock = 0;
const bag = new THREE.Group(); { const g = group(bag); box(0.5, 0.34, 0.2, 0x5c3a21, 0, 0, 0, g, 0.05); box(0.52, 0.05, 0.22, mat(0xd8a531, STEEL), 0, 0.04, 0, g, 0.02); for (let i = 0; i < 3; i++) box(0.26, 0.05, 0.13, 0x59b368, -0.08 + i * 0.08, 0.2 + i * 0.02, 0, g, 0.01); bake(g); }
const bags = [];

async function prepare(seed, biome) { // the land of a trip
  const key = `${seed},${biome}`; if (landKey === key) return; landKey = key;
  const next = await buildLand(renderer, seed, biome); if (landKey !== key) return next.free();
  land?.free(); land = next; scene.add(land.group); const k = land.sky;
  scene.background = scene.environment = null; scene.background = k.texture; scene.environment = k.env; scene.environmentIntensity = k.light * 1.08; scene.fog = new THREE.Fog(k.fog, 120, 780); sun.color.set(k.sun); sun.intensity = k.power * 0.82; renderer.toneMappingExposure = k.exposure;
  for (const l of beams) l.intensity = land.world.biome.dark ? 260 : 0; for (const l of van.lamps) l.intensity = land.world.biome.dark ? 8 : 9;
}
const lampOf = () => (land?.world.biome.dark ? 8 : 9);
function clean() { for (const m of [people, things, propMesh]) { for (const o of m.values()) (o.g || o).removeFromParent(); m.clear(); } for (const b of bags) b.removeFromParent(); bags.length = 0; roadProps.clear(); snaps.length = 0; S = null; aim = goal = null; }
function begin(seed, players, wanted) { // the owner starts a trip
  sim?.free(); clean(); me = newBody(); left = 0;
  sim = createSim(R, players, seed, wanted, demo ? {} : { trip: my.trip || 1, up: my.up || {}, own: my.own || [] }); prepare(sim.seed, sim.biome);
}
async function startDemo() { running = false; demo = true; begin(Math.floor(Math.random() * 1e9), [{ id: 0, name: '' }]); sim.land.troubles.length = 0; }

// ---------- keys, mouse, fingers ----------
const keys = new Set(), touch = matchMedia('(pointer: coarse)').matches, stick = { x: 0, z: 0 }; let using = false, charge = -1, jump = false, look = null, finger = null;
if (touch) document.body.classList.add('touch');
const locked = () => document.pointerLockElement === $('game');
const lock = () => { if (!touch) try { $('game').requestPointerLock()?.catch?.(() => {}); } catch { /* not allowed right now */ } };
const act = (a, more = {}) => { if (host) doIt(0, { a, ...more }); else room?.send({ type: 'do', a, ...more }); };
function doIt(id, m) { if (!sim || !running) return; const d = Array.isArray(m.dir) && m.dir.length === 3 ? m.dir.map((v) => clamp(Number(v) || 0, -1, 1)) : undefined; if (m.a === 'use') sim.use(id, String(m.id)); if (m.a === 'throw') sim.throw(id, Number(m.power) || 0, d); if (m.a === 'horn') sim.horn(id); if (m.a === 'rescue') sim.rescue(id); }
const facing = () => camera.getWorldDirection(new THREE.Vector3()).toArray();
const holding = () => S?.items.find((i) => i.by === myId)?.kind || (S?.hook.by === myId ? 'hook' : S?.hose?.by === myId ? 'nozzle' : '');
function press() { using = true; if (!S || !running || me.stun > 0) return; if (aim && !aim.info && !aim.hold) { act('use', { id: aim.id }); kick = 1; } else if (!aim && holding()) act('throw', { power: 0, dir: facing() }); }
function fire(down) {
  if (!S || !running) return;
  if (S.driver === myId) { if (down) act('horn'); return; }
  if (down) { if (aim?.hold || holding() === 'ext') using = true; else charge = 0; return; }
  if (charge >= 0) { const full = Math.min(1, charge / 0.7); act('throw', { power: holding() ? 3 + full * 8 : 1, dir: facing() }); kick = 1; } charge = -1; using = false;
}
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return; if (['Space', 'Tab'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  if (!running) return; if (e.code === 'KeyE') press(); if (e.code === 'Space') jump = true; if (e.code === 'KeyG' || e.code === 'KeyQ') act('throw', { power: 0, dir: facing() }); if (e.code === 'KeyF') fire(true); if (e.code === 'KeyR') act('rescue'); if (e.code === 'KeyH') $('help').hidden = !$('help').hidden; if (e.code === 'KeyP') pause(true);
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyE') using = false; if (e.code === 'KeyF') fire(false); });
addEventListener('blur', () => { keys.clear(); using = false; charge = -1; });
addEventListener('contextmenu', (e) => e.preventDefault());
const turnHead = (dx, dy) => { me.yaw -= dx; me.pitch = clamp(me.pitch - dy, -1.5, 1.5); if (me.seat) me.yaw = clamp(me.yaw, -2.4, 2.4); sway.x += dx; sway.y += dy; };
document.addEventListener('mousemove', (e) => { if (locked() && running) turnHead(e.movementX * 0.0021 * my.sense, e.movementY * 0.0021 * my.sense); });
document.addEventListener('pointerlockchange', () => { if (!locked() && running && !touch) pause(true); });
$('game').addEventListener('pointerdown', (e) => { if (!running) return; if (e.pointerType === 'mouse') { if (!locked()) lock(); if (e.button === 0) { if (locked() || !look) fire(true); } if (e.button === 2) press(); } look = { id: e.pointerId, x: e.clientX, y: e.clientY }; $('game').setPointerCapture(e.pointerId); });
$('game').addEventListener('pointermove', (e) => { if (look?.id !== e.pointerId || locked()) return; turnHead((e.clientX - look.x) * 0.005 * my.sense, (e.clientY - look.y) * 0.005 * my.sense); look.x = e.clientX; look.y = e.clientY; });
const letGo = (e) => { if (e.pointerType === 'mouse') { if (e.button === 0) fire(false); if (e.button === 2) using = false; } if (look?.id === e.pointerId) look = null; }; $('game').addEventListener('pointerup', letGo); $('game').addEventListener('pointercancel', letGo);
const pad = $('pad'), nub = pad.firstElementChild, drag = (e) => { if (e.pointerId !== finger) return; const r = pad.getBoundingClientRect(), x = e.clientX - r.x - r.width / 2, z = e.clientY - r.y - r.height / 2, d = Math.hypot(x, z), k = d > 48 ? 48 / d : 1; stick.x = d > 9 ? (x * k) / 48 : 0; stick.z = d > 9 ? -(z * k) / 48 : 0; nub.style.translate = `${x * k}px ${z * k}px`; };
pad.onpointerdown = (e) => { finger = e.pointerId; pad.setPointerCapture(finger); drag(e); }; pad.onpointermove = drag; pad.onpointerup = pad.onpointercancel = () => { finger = null; stick.x = stick.z = 0; nub.style.translate = '0 0'; };
$('bUse').onpointerdown = press; $('bUse').onpointerup = $('bUse').onpointercancel = () => (using = false); $('bAct').onpointerdown = () => fire(true); $('bAct').onpointerup = $('bAct').onpointercancel = () => fire(false); $('bJump').onpointerdown = () => (jump = true); $('bPause').onclick = () => pause(true);
function pause(on) { if (on && !running) return; paused = on; $('pause').hidden = !on; if (on) { keys.clear(); using = false; charge = -1; if (locked()) document.exitPointerLock(); } else lock(); }
$('resume').onclick = () => pause(false); $('quit').onclick = () => { if (room) location.reload(); else { paused = false; $('pause').hidden = true; startDemo(); show('menu'); } };

// ---------- the room ----------
const inputs = new Map(), myName = () => $('name').value.trim().slice(0, 10) || `Cook ${myId + 1}`, mySelf = () => ({ id: myId, name: myName(), look: cleanLook(my), money: purse(), bank: my.bank || 0 });
const purse = () => Math.max(100, Math.floor(my.pocket ?? 150)); // you never start a trip with an empty pocket
const show = (id) => { for (const p of ['menu', 'lobby', 'end']) $(p).hidden = p !== id; $('hud').hidden = !running; $('stage').hidden = running || id === 'end' || !id; document.body.classList.toggle('playing', running); };
const roster = () => $('players').replaceChildren(...lobby.map((p) => { const li = document.createElement('li'), dot = document.createElement('i'); dot.style.background = `#${SUITS[cleanLook(p.look).suit].toString(16).padStart(6, '0')}`; li.append(dot, p.name); return li; }));
function start() { if (room) room.open = false; inputs.clear(); demo = false; lobby = lobby.map((p) => (p.id === myId ? mySelf() : p)); begin(undefined, lobby.map((p) => ({ ...p }))); running = true; show(null); const all = sim.out(1, true); if (room) room.send({ ...all, type: 'start' }); $('help').hidden = false; clearTimeout(start.t); start.t = setTimeout(() => ($('help').hidden = true), 14000); lock(); }
function fail(text) { room = null; host = true; myId = 0; startDemo(); $('note').textContent = text; show('menu'); if (locked()) document.exitPointerLock(); }
const enter = () => { wake(); my.name = $('name').value.trim(); save(); };
$('solo').onclick = () => { if (!R) return; enter(); host = true; myId = 0; room = null; lobby = [mySelf()]; $('again').hidden = false; $('endWait').hidden = true; start(); };
$('host').onclick = () => {
  if (!R) return; enter(); host = true; myId = 0; $('note').textContent = 'Opening a room…';
  room = hostRoom({
    ready: (code) => { lobby = [mySelf()]; $('roomCode').textContent = code; $('start').hidden = false; $('wait').hidden = true; $('again').hidden = false; $('endWait').hidden = true; $('note').textContent = ''; roster(); show('lobby'); }, fail,
    join: (id, m) => { lobby.push({ id, name: String(m.name || `Cook ${id + 1}`).slice(0, 10), look: cleanLook(m.look), money: Number(m.money) || 0, bank: Number(m.bank) || 0 }); roster(); room.send({ type: 'lobby', players: lobby }); },
    leave: (id) => { lobby = lobby.filter((p) => p.id !== id); if (running) sim?.leave(id); roster(); room.send({ type: 'lobby', players: lobby }); },
    data: (id, m, join) => { if (m.type === 'hello' && !lobby.some((p) => p.id === id)) join(id, m); if (m.type === 'tell' && running && Array.isArray(m.p)) sim?.tell(id, m); if (m.type === 'do') doIt(id, m); if (m.type === 'purse') { const p = lobby.find((q) => q.id === id); if (p) { p.money = Number(m.money) || 0; p.bank = Number(m.bank) || 0; } } },
  });
};
$('joinForm').onsubmit = (e) => {
  e.preventDefault(); const code = $('code').value.trim().toUpperCase(); if (code.length !== 5) return ($('note').textContent = 'A room code has 5 letters.');
  enter(); host = false; $('note').textContent = 'Joining…';
  room = joinRoom(code, { fail, gone: () => fail('The room owner left.'), data: (m) => {
    if (m.type === 'welcome') { myId = m.id; const { name, look: l, money, bank } = mySelf(); room.send({ type: 'hello', name, look: l, money, bank }); $('roomCode').textContent = code; $('start').hidden = true; $('wait').hidden = false; $('again').hidden = true; $('endWait').hidden = false; $('note').textContent = ''; show('lobby'); }
    if (m.type === 'lobby') { lobby = m.players; roster(); }
    if (m.type === 'start') { sim?.free(); sim = null; clean(); me = newBody(); demo = false; running = true; prepare(m.seed, m.biome); show(null); $('help').hidden = false; setTimeout(() => ($('help').hidden = true), 14000); lock(); }
    if (m.type === 'start' || m.type === 'state') { if (demo) return; const q = m.players.find((p) => p.id === myId); if (m.type === 'start' && q) { me.p = [...q.p]; me.tele = q.tele; me.knocks = q.knock.n; } snaps.push(m); if (snaps.length > 12) snaps.shift(); for (const o of m.props) roadProps.set(o.i, o); for (const i of m.gone) roadProps.delete(i); for (const n of m.events || []) hear(n); if (m.over && running) finish(m.over); }
  } });
};
$('start').onclick = $('again').onclick = start; $('toMenu').onclick = () => { if (room) location.reload(); else { startDemo(); show('menu'); } };
function finish(o) {
  running = false; paused = false; $('pause').hidden = true; if (locked()) document.exitPointerLock();
  $('endTitle').textContent = o.gone ? 'THE BUYER LEFT' : !o.won ? 'ORDER TOO SMALL' : o.late ? 'LATE, BUT DEAL!' : 'DEAL!'; $('stars').textContent = '★★★'.slice(0, o.stars) + '☆☆☆'.slice(0, 3 - o.stars); $('money').textContent = `$${o.money.toLocaleString('en')}`;
  $('endText').textContent = `${o.boxes} boxes delivered (order: ${o.goal})${o.boxes ? ` · ${o.purity}% pure` : ''}`; $('bill').replaceChildren(...o.bill.map(([k, v]) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = k; b.textContent = `${v < 0 ? '-' : ''}$${Math.abs(v).toLocaleString('en')}`; li.append(a, b); return li; }));
  const cut = o.split?.find((p) => p.id === myId) || { share: 0, pocket: purse(), bank: my.bank || 0, made: 0 }; my.bank = cut.bank; my.pocket = cut.pocket;
  $('split').replaceChildren(...(o.split || []).map((p) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), i = document.createElement('i'); a.textContent = p.name; b.textContent = `+${cash(p.share)}`; i.textContent = `pocket ${cash(p.pocket)}`; if (p.id === myId) li.className = 'me'; li.append(a, i, b); return li; }));
  $('splitName').textContent = (o.split?.length || 1) > 1 ? `SPLIT BETWEEN ${o.split.length}` : 'YOUR PAY'; $('account').textContent = `Your account: ${cash(my.bank)}`;
  if (o.won && host) my.trip = (my.trip || 1) + 1; save(); if (host && S?.own) my.own = S.own.filter((k) => k === 'disco' || k === 'bobble'); save(); garage(); $('again').textContent = o.won && host ? `Next trip: ${goalOf(my.trip || 1, lobby.length)} boxes` : 'Try again';
 $('awards').replaceChildren(...o.awards.map((t) => Object.assign(document.createElement('li'), { textContent: t }))); if (o.money > (my.best || 0)) { my.best = o.money; save(); } $('best').textContent = `Your best: $${(my.best || 0).toLocaleString('en')}`; show('end'); play(o.won ? 'cash' : 'fail');
}

const cash = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en')}`;
// the wardrobe
const dress = (k, list, by) => { my[k] = (((my[k] | 0) + by) % list.length + list.length) % list.length; save(); redress(); };
for (const [k, list] of [['suit', SUITS], ['skin', SKINS], ['hat', HATS], ['face', FACES]]) { const row = document.createElement('div'), a = document.createElement('button'), b = document.createElement('button'), l = document.createElement('span'); a.textContent = '‹'; b.textContent = '›'; l.textContent = k; a.ariaLabel = `previous ${k}`; b.ariaLabel = `next ${k}`; a.onclick = () => dress(k, list, -1); b.onclick = () => dress(k, list, 1); row.append(a, l, b); $('wardrobe').append(row); }
$('name').value = my.name; $('sense').value = my.sense; $('volume').value = my.volume; $('sense').oninput = () => { my.sense = +$('sense').value; save(); }; $('volume').oninput = () => { my.volume = +$('volume').value; setVolume(my.volume); save(); }; setVolume(my.volume);

// what you earn buys a better RV; in a room the RV of the owner counts
const PARTS = [['engine', 'Engine', 'faster uphill'], ['tyres', 'Tyres', 'more grip'], ['burner', 'Burner', 'cooks faster'], ['freezer', 'Freezer', 'freezes faster']];
function garage() {
  my.up ||= {}; for (const el of document.querySelectorAll('.garage')) {
    const head = document.createElement('p'); head.textContent = `Trip ${my.trip || 1} · Account ${cash(my.bank || 0)} · Pocket ${cash(purse())}`;
    el.replaceChildren(head, ...PARTS.map(([k, name, what]) => { const l = my.up[k] || 0, price = 3000 * (l + 1), b = document.createElement('button'), t = document.createElement('b'), i = document.createElement('i'), c = document.createElement('span'); t.textContent = `${name} ${'●'.repeat(l)}${'○'.repeat(4 - l)}`; i.textContent = what; c.textContent = l >= 4 ? 'MAX' : `$${price.toLocaleString('en')}`; b.append(t, i, c); b.disabled = l >= 4 || (my.bank || 0) < price; b.onclick = () => { my.bank -= price; my.up[k] = l + 1; save(); if (!host) room?.send({ type: 'purse', money: purse(), bank: my.bank }); garage(); wake(); play('cash'); }; return b; }));
  }
}

// ---------- what to do next ----------
function nextStep() {
  const hold = holding(), t = S.trouble, P = S.pot, still = Math.abs(S.rv.speed) < 1.2, tool = (k, id, text) => { if (hold === k) return { id, text }; if (FOOD.includes(hold) || ['tray', 'slab', 'box', 'chicken'].includes(hold)) return { text: `Drop the ${NAMES[hold].toLowerCase()} (G)${NAMES[k] ? `, then get the ${NAMES[k].toLowerCase()}` : ' first'}` }; if (hold) return { id: SPOT[hold] || HOME[hold] ? hold : '', text: `Put the ${NAMES[hold].toLowerCase()} away (G drops it)` }; const it = S.items.find((i) => i.kind === k); return { item: it, text: it && it.by !== null ? `Someone has the ${NAMES[k].toLowerCase()}` : `Get the ${NAMES[k].toLowerCase()}` }; };
  const yard = land.world.yardOf(...(me.f ? [S.rv.p[0], S.rv.p[2]] : [me.p[0], me.p[2]])), ahead = STOPS.find((q) => q > S.rv.s - 6), pump = 'nozzle0';
  if (S.driver === myId && !t && !S.chase && (S.fuel < 0.35 || S.rv.s > (ahead || 1e9) - 140)) {
    if (land.world.onYard(S.rv.p[0], S.rv.p[2]) && S.fuel < 0.9) return { text: still ? (S.solo ? 'Leave the seat (E) and fill the tank' : 'Wait here while your crew fills the tank') : 'Stop next to the pumps' };
    if (ahead && ahead - S.rv.s > 0 && (S.fuel < 0.9)) return { text: `Fuel ${Math.round(S.fuel * 100)}% · pumps in ${Math.round(ahead - S.rv.s)} m, on the ${land.world.stops[STOPS.indexOf(ahead)].side > 0 ? 'right' : 'left'}` };
  }
  if (S.driver === myId) { if (S.chase && !t) return { text: `POLICE! Stay above ${Math.ceil(S.chase.speed * 3.6)} km/h` }; if (t) { if (t.kind === 'mud') return { text: S.hook.on !== null ? 'FULL GAS!' : 'Keep the gas on while the crew pushes' }; if (t.kind === 'tree') return { text: S.hook.on !== null ? 'Hooked: REVERSE to pull the log away' : S.solo ? 'Stop. Leave the seat (E), get the chainsaw' : 'Stop here and let the crew cut the log' }; return { text: still ? (S.solo ? 'Leave the seat (E) and fix it' : 'Wait, your crew is fixing it') : 'STOP the RV!' }; } return { text: `Drive to the buyer · ${Math.max(0, Math.round((1 - S.progress) * 2.2 * 10) / 10)} km` }; }
  if (P.fire) return tool('ext', 'pot', 'Spray the fire! (hold)');
  if (t && t.kind === 'mud') return S.hook.on !== null ? { text: 'Rope is on. The driver pulls you out!' } : hold === 'hook' ? { prop: 'stump', text: 'Hook the stump ahead' } : hold ? tool('none') : { id: 'push', text: 'Go out the back and push, or use the winch' };
  if (t && still && t.kind === 'tire') return t.step === 1 ? tool('tire', 'wheel', 'Outside, back left: put the spare on') : tool('wrench', 'wheel', t.step ? 'Outside, back left: tighten it (hold)' : 'Outside, back left: unscrew the flat tyre (hold)');
  if (t && still && t.kind === 'engine') return tool('water', 'hood', 'Outside, at the front: pour in the water (hold)');
  if (hold === 'nozzle') return S.fuel < 0.995 ? { id: 'cap', text: `Red cap, left side of the RV: hold to fill · ${Math.round(S.fuel * 100)}%` } : { id: pump, text: 'Tank full! Hang up the nozzle (or G)' };
  if (hold === 'chicken' && !yard) return { text: 'Click to throw the chicken, or G to drop it' };
  if (t && still && t.kind === 'fuel') return S.can ? tool('gas', 'cap', 'Outside, left side: fill the tank (hold)') : hold ? { text: `Drop the ${NAMES[hold].toLowerCase()} (G), then call for fuel` } : { id: 'cap', text: 'Outside, left side: call for fuel (E)' };
  if (t && still && t.kind === 'tree') return S.hook.on !== null ? { text: 'The driver must REVERSE now' } : hold === 'hook' ? { prop: 'log', text: 'Hook the log' } : { ...tool('saw', '', 'Outside, on the road: cut the log (hold)'), ...(hold === 'saw' ? { prop: 'log' } : {}) };
  if (S.fuse) return hold ? { text: 'Drop what you hold (G), then fix the fuses' } : { id: 'fuse', text: 'Power is out! Fuse box, back right (press E)' };
  if (S.vent) return hold ? { text: 'Drop what you hold (G), then climb on the roof' } : { id: 'vent', text: 'Back door, ladder, roof: clear the vent!' };
  if (yard && !S.hose && S.fuel < 0.9 && (S.stop || (still && !me.f)) && yard && Math.hypot(...yard.into(S.rv.p[0], S.rv.p[2]).map((v, i) => v - [13, 0][i])) < 13) return { id: pump, text: hold ? 'Fuel stop: drop what you hold (G), take the nozzle' : me.f ? 'FUEL STOP! Go outside, take the nozzle' : 'Take the fuel nozzle from the pump' };
  if (yard && !me.f && still) return { shop: Math.hypot(...yard.into(me.p[0], me.p[2]).map((v, i) => v - [25, 0][i])) > 6, text: 'The shop is open! Then back to the RV' };
  if (yard && S.stop && S.fuel >= 0.9) return { text: 'Tank is full. Off we go!' };
  if (!t && !me.f && hold !== 'hook') return { text: 'Run back to the RV!' };
  if (hold === 'box') return { id: 'rack', text: 'Pack the box' }; if (hold === 'slab') return { id: 'table', text: S.table ? 'The table is full: smash first (G drops)' : 'Slab on the smash table' }; if (hold === 'tray') return { id: 'cooler', text: 'Into the freezer' }; if (hold === 'hook') return { id: 'winch', text: 'Put the hook back' };
  if (TOOLS.includes(hold)) return { id: hold, text: `Hang up the ${NAMES[hold].toLowerCase()}` };
  if (FOOD.includes(hold)) return P.has.includes(hold) || P.done ? { text: 'Not needed now. Drop it (G)' } : { id: 'pot', text: `${NAMES[hold]} into the pot` };
  const loose = S.items.find((i) => i.kind === 'box' && i.by === null && i.f); if (loose) return { item: loose, text: 'Take the candy box' };
  const full = P.has.length === 3; if (full && !P.done && (P.temp > 138 ? P.heat > 1 : P.heat < 2 && P.temp < 118)) return { id: 'knob', text: P.temp > 138 ? 'TOO HOT! Turn the heat down' : 'Turn the heat up' };
  if (P.done) return { id: 'pot', text: 'Pour the batch into a tray' }; if (S.table) return { id: 'table', text: 'SMASH it into candy!' }; if (S.cool.some((c) => c?.t >= 1)) return { id: 'cooler', text: 'Take the frozen slab' };
  if (S.rack.length >= S.goal) return { text: 'All packed! Extra boxes are extra money' };
  if (!full) { const f = FOOD.find((k) => !P.has.includes(k)); return { id: f, text: `Get ${NAMES[f].toLowerCase()}` }; }
  return { id: 'pot', text: P.heat === 3 ? 'Watch the heat, then turn it down' : 'Cooking…' };
}
const spotOf = (g) => { if (!g) return null; if (g.shop || g.id === 'nozzle0') { const o = land.world.yardOf(...(me.f ? [S.rv.p[0], S.rv.p[2]] : [me.p[0], me.p[2]])); return o ? { c: g.shop ? o.out(SHOP.x0 - 0.4, 1.9, 0) : o.out(PUMPS[0][0], 1.4, PUMPS[0][1]), f: 0 } : null; } if (g.shop === false) return null; if (g.item) return g.item.by === null ? { c: g.item.p, f: g.item.f } : null; if (g.prop) { const o = [...roadProps.values()].filter((p) => p.kind === g.prop).sort((a, b) => far2(a.p) - far2(b.p))[0]; return o ? { c: (holding() === 'hook' && o.end) || o.p, f: 0 } : null; } const c = SPOT[g.id] || HOME[g.id]; return c ? { c, f: 1 } : null; };
const far2 = (p) => (p[0] - S.rv.p[0]) ** 2 + (p[2] - S.rv.p[2]) ** 2;

// ---------- drawing the trip ----------
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), sway = { x: 0, y: 0 }; let kick = 0, shake = 0;
const inVan = (p) => van.group.localToWorld(v1.fromArray(p)).toArray();
const template = (kind, make) => { if (!templates.has(kind)) { const g = new THREE.Group(); for (const [geo, m, cast] of melt(make(kind))) { const o = new THREE.Mesh(geo, m); o.castShadow = cast && !m.transparent; o.receiveShadow = true; g.add(o); } templates.set(kind, g); } return templates.get(kind).clone(); };
function hear([n, x, y, z]) { const d = x === undefined ? 0 : camera.position.distanceTo(v1.set(x, y, z)); play(n, demo ? 0 : 1 / (1 + d * d * 0.012)); const p = [x, y, z]; if (x === undefined) return; if (n === 'smash') fx.spray('gem', p, 1), fx.spray('gem', inVan([-1.5, 1, 0.5]), 22, [0, 2, 0], 1.6); if (n === 'crash' && d < 14) { shake = 1; fx.spray('spark', p, 14, [0, 2, 0], 4); } if (n === 'bonk') fx.spray('star', [x, y + 1.7, z], 9, [0, 1, 0], 1.6); if (n === 'coin') fx.spray('star', p, 5, [S.rv.v[0] * 0.7, 2, S.rv.v[2] * 0.7], 1.4); if (n === 'rocks') shake = 0.8; if (n === 'cash') fx.spray('cash', [x, y + 0.6, z], 16, [0, 3, 0], 1.6); if (n === 'plop') fx.spray('steam', inVan([1.55, 1.35, -1.6]), 5, [0, 1, 0], 0.4); if (n === 'bang') { shake = 1; fx.spray('dust', inVan([-1.9, -0.8, 3]), 16, [0, 1, 0], 3); } }

function drawTrip(dt) {
  const rv = S.rv; van.group.position.fromArray(rv.p); van.group.quaternion.fromArray(rv.q); van.group.updateMatrixWorld(); van.update(S, dt, time);
  const driving = S.driver === myId && !demo;
  // people
  for (const [id, o] of people) if (!S.players.some((p) => p.id === id)) { o.g.removeFromParent(); people.delete(id); }
  for (const p of S.players) {
    if (p.id === myId || demo) continue; let o = people.get(p.id);
    if (!o) { const g = person(p.look), l = tagSprite(p.name, '#ffe28a'); l.position.y = 2.15; g.add(l); people.set(p.id, (o = { g, f: -1, l })); }
    const parent = p.f ? van.group : scene; if (o.f !== p.f) { parent.add(o.g); o.f = p.f; }
    const seat = p.id === S.driver; o.g.position.fromArray(p.p); o.g.rotation.y = seat ? 0 : p.yaw; o.l.position.y = seat ? 1.7 : p.stun > 0 ? 1.1 : 2.15;
    pose(o.g, p, dt, { seat, hold: S.items.some((i) => i.by === p.id) || S.hook.by === p.id || S.hose?.by === p.id, work: !!p.on, steer: rv.steer });
    if (p.on) working(p.on, dt, p);
  }
  // your own shadow, and your body at the wheel
  mine.visible = !driving && !demo; if (mine.visible) { const w = toWorld(me, rv); mine.position.fromArray(w); mine.rotation.y = me.yaw + (me.f ? Math.atan2(-v2.set(0, 0, -1).applyQuaternion(q1.fromArray(rv.q)).x, -v2.z) : 0); pose(mine, { move: me.moved, pitch: me.pitch, stun: me.stun, act: 0, air: !me.ground }, dt, { hold: !!holding() }); }
  if (driving && !driverMe) { driverMe = person(my); driverMe.userData.head.visible = false; driverMe.position.fromArray(SEAT); driverMe.position.z += 0.06; driverBody.add(driverMe); } driverBody.visible = driving; if (driving) driverMe.userData.head.visible = false; if (driving) pose(driverMe, { move: 0, pitch: 0, stun: 0, act: 0 }, dt, { seat: true, steer: rv.steer });
  if (demo && !driverMe) { driverMe = person(my); driverMe.position.fromArray(SEAT); driverBody.add(driverMe); } if (demo) { driverBody.visible = true; driverMe.userData.head.visible = true; pose(driverMe, { move: 0, pitch: 0, stun: 0, act: 0 }, dt, { seat: true, steer: rv.steer }); }
  // things
  for (const [id, o] of things) if (!S.items.some((i) => i.id === id)) { o.g.removeFromParent(); things.delete(id); }
  for (const it of S.items) {
    let o = things.get(it.id); if (!o) things.set(it.id, (o = { g: template(it.kind, thing), f: -1 }));
    const who = it.by === null ? null : it.by === myId && !demo ? 'me' : it.by, home = who === null ? (it.f ? van.group : scene) : who === 'me' ? null : people.get(who)?.g.userData.hand;
    o.g.visible = who !== 'me' && !(who !== null && !home); if (!o.g.visible) continue; if (o.g.parent !== home) home.add(o.g);
    if (who === null) { o.g.position.fromArray(it.p); o.g.quaternion.fromArray(it.q); } else { o.g.position.set(0, 0, 0); o.g.rotation.set(0, 0, 0); }
  }
  // things on the road
  for (const [i, o] of propMesh) if (!roadProps.has(i)) { o.removeFromParent(); propMesh.delete(i); }
  for (const [i, o] of roadProps) { let m = propMesh.get(i); const near = far2(o.p) < 48000; if (!m) { if (!near) continue; m = template(o.kind, roadThing); scene.add(m); propMesh.set(i, m); } m.visible = near; m.position.fromArray(o.p); m.quaternion.fromArray(o.q); }
  S.cash.forEach((c, i) => { let b = bags[i]; if (!b) { b = bags[i] = bag.clone(); scene.add(b); } b.visible = !!c && far2(c) < 40000; if (c) { b.position.fromArray(c); b.position.y += 0.1 + Math.sin(time * 3 + i) * 0.06; b.rotation.y = time * 1.2; if (b.visible && Math.random() < dt * 3) fx.spray('star', [c[0], c[1] + 0.3, c[2]], 1, [0, 0.6, 0], 0.4); } });
  // police
  const cz = S.cops > 0 ? (S.cops > 6.5 ? (S.cops - 6.5) * 9 : S.cops < 0.8 ? -(0.8 - S.cops) * 45 : 0) : 0; copShow.visible = S.cops > 0 || !!S.chase; if (copShow.visible) { if (S.chase) copShow.position.set(Math.sin(time * 0.9) * 1.6, -1.2, 11 + Math.sin(time * 1.7) * 1.6 + Math.max(0, S.chase.safe / S.chase.need - 0.6) * 60); else copShow.position.set(-4.2, -1.2 - rv.susp[0] + 0.33, -0.5 + cz); copLights.forEach((l, i) => (l.visible = Math.floor(time * 7) % 2 === i)); pose(cop, { move: 0, pitch: 0.1, stun: 0, act: 0 }, dt, { seat: true }); }
  // rope
  const end = S.hook.by !== null ? (S.hook.by === myId ? camera.localToWorld(v2.set(0.2, -0.3, -0.5)) : people.get(S.hook.by)?.g.userData.hand.getWorldPosition(v2)) : S.hook.on !== null && roadProps.has(S.hook.on) ? v2.fromArray(roadProps.get(S.hook.on).end || roadProps.get(S.hook.on).p) : null;
  if (end) { const from = van.group.localToWorld(new THREE.Vector3(...WINCH)); rope.set(from, end, S.hook.on !== null ? 0.05 : 0.5); } else rope.set(null);
  if (S.hose) { const to = S.hose.by === myId ? camera.localToWorld(v2.set(0.16, -0.34, -0.42)) : people.get(S.hose.by)?.g.userData.hand.getWorldPosition(v2); hose.set(to ? new THREE.Vector3(...S.hose.at) : null, to, 0.9); } else hose.set(null);
  for (const l of van.lamps) l.intensity = S.fuse ? (Math.random() < 0.06 ? 3 : 0.15) : lampOf();
  // clouds of things
  const P = S.pot, sp = Math.abs(rv.speed), puff = (rate) => Math.random() < rate * dt, snowy = land?.world.id === 'snow';
  if (P.fire) { for (let i = 0; i < 3; i++) if (puff(45)) fx.spray('fire', inVan([1.55 + (Math.random() - 0.5) * 0.5, 1.2, -1.6 + (Math.random() - 0.5) * 0.5]), 1, [rv.v[0], 1.4, rv.v[2]], 0.5); if (puff(14)) fx.spray('smoke', inVan([1.4, 1.8, -1.6]), 1, [rv.v[0], 0.8, rv.v[2]], 0.4); if (puff(12)) fx.spray('ember', inVan([1.55, 1.4, -1.6]), 1, [rv.v[0], 1.5, rv.v[2]], 1); }
  else if (P.has.length && P.temp > 70 && puff(P.temp > 135 ? 26 : 9)) fx.spray(P.temp > 135 ? 'smoke' : 'steam', inVan([1.55, 1.4, -1.6]), 1, [rv.v[0], 0.7, rv.v[2]], 0.2);
  if (S.vent && puff(16)) fx.spray('smoke', inVan([(Math.random() - 0.5) * 3, 2, Math.random() * 8 - 4]), 1, [rv.v[0], 0, rv.v[2]], 0.5);
  if (sp > 5) for (const x of [-1.7, 1.7]) if (puff((Math.abs(rv.n) > 7.2 ? 26 : snowy ? 12 : 3) * Math.min(2, sp / 9))) fx.spray(snowy ? 'snowdust' : 'dust', inVan([x, -1.1, 3.6]), 1, [rv.v[0] * 0.3, 0.6, rv.v[2] * 0.3], 0.7);
  if (rv.slip && sp > 4 && puff(26)) fx.spray(snowy ? 'snowdust' : 'smoke', inVan([Math.random() < 0.5 ? -1.7 : 1.7, -1.1, 3]), 1, [0, 0.4, 0], 0.4);
  const t = S.trouble; if (t?.kind === 'engine' && puff(30)) fx.spray('steam', inVan([(Math.random() - 0.5) * 2, 1, -6.5]), 1, [0, 1.6, 0], 0.5); if (t?.kind === 'mud' && t.spin && puff(50)) fx.spray('mud', inVan([Math.random() < 0.5 ? -1.7 : 1.7, -1, 3.5]), 2, v2.set(0, 4, 5).applyQuaternion(van.group.quaternion).toArray(), 1.6);
  if (snowy && puff(70)) { const a = Math.random() * 6.3, r = 3 + Math.random() * 14; const p = [camera.position.x + Math.cos(a) * r, camera.position.y + 4 + Math.random() * 4, camera.position.z + Math.sin(a) * r]; if (!(sp < 60 && inside(...van.group.worldToLocal(v2.fromArray(p)).toArray()))) fx.spray('snow', p, 1, [0.6, -1, 0.3], 0.5); }
}
function working(id, dt, p) { const at = SPOT[id] ? inVan(SPOT[id]) : null, r = Math.random(); if (id === 'pot' && at) { if (r < dt * 60) { const e = p.f ? inVan([p.p[0], p.p[1] + 1.3, p.p[2]]) : p.p; fx.spray('foam', e.map((v, i) => v + (at[i] - v) * 0.3), 1, at.map((v, i) => (v - e[i]) * 3 + S.rv.v[i]), 0.5); } } else if (id === 'wheel' && at) { if (r < dt * 14) fx.spray('spark', at, 3, [0, 1, 0], 1.6); } else if (id === 'hood' && at) { if (r < dt * 40) fx.spray('water', [at[0], at[1] + 0.25, at[2]], 2, [0, -0.5, 0], 0.4); } else if (id === 'cap' && at) { if (r < dt * 30) fx.spray('fuel', at, 1, [0, 0, 0], 0.4); } else if (id[0] === 'p' && roadProps.has(+id.slice(1)) && r < dt * 40) { const o = roadProps.get(+id.slice(1)).p; fx.spray('chip', [o[0], o[1] + 0.4, o[2]], 3, [0, 2.4, 0], 2); } }

function firstPerson(dt) {
  const mineS = S.players.find((p) => p.id === myId); if (!mineS || !land) return;
  if (mineS.tele !== me.tele) { me.tele = mineS.tele; me.p = [...mineS.p]; me.f = 1; me.in = true; me.lift = 0; me.near = null; me.v = [0, 0, 0]; if (me.seat && S.driver !== myId) { me.yaw = Math.PI; me.pitch = -0.1; } blink = 1; }
  if (mineS.knock.n !== me.knocks) { me.knocks = mineS.knock.n; me.v = [...mineS.knock.v]; me.stun = mineS.knock.t; me.ground = false; shake = 0.7; }
  const K = (...c) => (c.some((k) => keys.has(k)) ? 1 : 0), hold = holding();
  const want = { x: clamp(K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft') + stick.x, -1, 1), z: clamp(K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') + stick.z, -1, 1), run: K('ShiftLeft', 'ShiftRight') || Math.hypot(stick.x, stick.z) > 0.95, jump, slow: hold === 'tire' ? 0.7 : 1, fast: mineS.fast > 0 ? 1.4 : 1 };
  if (paused) { want.x = want.z = 0; want.jump = false; } const n = Math.hypot(want.x, want.z); jump = false; const raw = { x: want.x, z: want.z }; if (n > 1) { want.x /= n; want.z /= n; }
  S.me = myId; S.land = land.world; S.props = [...roadProps.values()].filter((o) => far2(o.p) < 3000);
  for (const s of walk(me, S, land.world, dt, want)) play(s, 0.8);
  eyes(me, S.rv, camera, time); blink = Math.max(0, blink - dt * 2.6); { const atWheel = S.driver === myId, fov = (camera.aspect < 1 ? 88 : 74) + (atWheel ? Math.min(12, Math.abs(S.rv.speed) * 0.55) : 0); if (Math.abs(fov - camera.fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); } if (atWheel) camera.rotateY(-S.rv.steer * 0.13); } shake = Math.max(0, shake - dt * 2); if (shake) { camera.position.x += (Math.random() - 0.5) * shake * 0.05; camera.position.y += (Math.random() - 0.5) * shake * 0.05; camera.rotateZ((Math.random() - 0.5) * shake * 0.04); } if (S.smoke > 0.2 && me.f) camera.rotateZ(Math.sin(time * 1.6) * 0.05 * S.smoke);
  // what are you looking at?
  camera.updateMatrixWorld(); const eye = camera.position.toArray(), dir = facing(), le = van.group.worldToLocal(v1.fromArray(eye)).toArray(), ld = v1.fromArray(dir).applyQuaternion(q1.copy(van.group.quaternion).invert()).toArray(); let best = null, score = 1e9;
  if (me.stun <= 0) for (const t of targets(S, { id: myId, f: me.f, p: me.p, money: mineS.money, bank: mineS.bank })) {
    const e = t.f ? le : eye, d = t.f ? ld : dir, to = [t.c[0] - e[0], t.c[1] - e[1], t.c[2] - e[2]], far = Math.hypot(...to), reach = (t.id === 'wheel' || t.id === 'push' || t.id === 'winch' || t.id === 'cap' ? 2.7 : 2.3) + t.r; if (far > reach && !t.seat) continue;
    const along = to[0] * d[0] + to[1] * d[1] + to[2] * d[2], miss = Math.max(0, Math.sqrt(Math.max(0, far * far - along * along)) - t.r); if (t.seat) { best = t; break; } if (along < 0 && far > t.r) continue; if (miss > 0.1 + far * 0.07) continue;
    if (t.f && !['back', 'side', 'vent', 'wheel', 'cap', 'winch', 'hood', 'push'].includes(t.id) && !me.f) continue; // not through the wall
    if (['wheel', 'cap', 'winch', 'hood', 'push'].includes(t.id) && me.f && inside(...me.p.map((v, i) => (i === 1 ? v + 0.1 : v)))) continue;
    const sc = miss * 5 + far * 0.35 + t.r * 0.8 + (t.info ? 0.5 : 0) - (aim?.id === t.id ? 0.25 : 0); if (sc < score) { score = sc; best = t; }
  }
  aim = best; const on = using && aim?.hold ? aim.id : ''; if (on) { working(on, dt, me); }
  if (charge >= 0) charge += dt;
  // tell the owner of the room where you are
  const msg = { type: 'tell', f: me.f, p: me.p.map((v) => +v.toFixed(3)), yaw: +me.yaw.toFixed(3), pitch: +me.pitch.toFixed(3), move: +me.moved.toFixed(2), air: !me.ground, tele: me.tele, on, ix: raw.x, iz: -raw.z };
  if (host) sim.tell(0, msg); else if (time - sentAt > 0.04) { sentAt = time; room.send(msg); }
  // your hands
  const driving = S.driver === myId, kind = hold, tool = ['wrench', 'ext', 'saw', 'nozzle', 'chicken'].includes(kind), busy = !!on || (using && kind === 'ext'); hands.visible = grip.visible = !driving && me.stun <= 0.25;
  if (gripKind !== kind) { gripKind = kind; grip.clear(); if (kind && kind !== 'hook') { const m = template(kind, thing); m.traverse((o) => { o.castShadow = false; }); grip.add(m); } raise = 1; }
  raise = Math.max(0, raise - dt * 5); kick = Math.max(0, kick - dt * 4); sway.x *= Math.exp(-dt * 9); sway.y *= Math.exp(-dt * 9); const b = Math.min(1, me.moved / 3.5), sx = Math.cos(me.bob) * 0.016 * b - clamp(sway.x, -0.3, 0.3) * 0.12, sy = -Math.abs(Math.sin(me.bob)) * 0.02 * b + clamp(sway.y, -0.3, 0.3) * 0.1 - raise * 0.25 - (me.ground ? 0 : 0.03), pull = charge > 0 ? Math.min(1, charge / 0.7) : 0, hit = Math.sin(kick * Math.PI), wob = busy ? Math.sin(time * 34) * 0.012 : 0;
  const big = { tire: [0, -0.52, -0.95], tray: [0, -0.34, -0.62], slab: [0, -0.34, -0.6], box: [0, -0.38, -0.66] }[kind], at = tool ? [0.2, -0.27, -0.5] : big || [0.12, -0.31, -0.55]; if (kind === 'water' || kind === 'gas') { at[1] = -0.4; at[2] = -0.8; }
  grip.position.set(at[0] + sx + wob, at[1] + sy + pull * 0.12 + wob, at[2] + pull * 0.14 - hit * 0.2); grip.rotation.set((busy && (kind === 'water' || kind === 'gas') ? -1.05 : 0) + (tool ? 0.12 : 0) + pull * 0.35, (tool ? 0.12 : 0), kind === 'wrench' && busy ? Math.sin(time * 11) * 0.7 : 0);
  const wide = { tire: 0.5, tray: 0.33, slab: 0.31, box: 0.23, water: 0.17, gas: 0.17 }[kind] || 0.12, pushing = busy && aim?.id === 'push';
  palms.forEach((h, i) => { const s = i ? 1 : -1; const step = Math.sin(me.bob) * s, go = Math.min(1, me.moved / 3); let x = s * (0.33 - go * 0.03), y = -0.43 + go * 0.05 + step * 0.055 * go + Math.sin(time * 1.7) * 0.006, z = -0.44 - step * 0.13 * go, rx = 0.42 - go * 0.08, ry = s * 0.3; if (!me.ground && !me.climb && !me.f) { y += 0.1; x += s * 0.06; } if (kind && kind !== 'hook') { x = at[0] + s * (tool ? 0.05 : wide); y = at[1] - (tool ? 0.02 + (i ? 0.03 : 0) : 0.03); z = at[2] + (tool ? (i ? 0.14 : -0.1) : 0.02); rx = 0.3; ry = tool ? s * 0.45 : -s * 0.1; } else if (pushing) { x = s * 0.24; y = -0.16 + Math.sin(time * 9 + i * 2) * 0.012; z = -0.6; rx = 0.5; } else if (busy) { x = s * 0.16; y = -0.22 + Math.sin(time * 16 + i * 3) * 0.05; z = -0.55; } else if (kind === 'hook') { if (i) { x = 0.2; y = -0.3; z = -0.5; } } else if (i) { x -= hit * 0.2; y += hit * 0.24; z -= hit * 0.28; } else if (me.climb) y += Math.sin(me.bob) * 0.1; if (me.climb && i) y -= Math.sin(me.bob) * 0.1;
    h.position.x += (x + sx + wob - h.position.x) * Math.min(1, dt * 18); h.position.y += (y + sy + (kind ? pull * 0.12 : 0) - h.position.y) * Math.min(1, dt * 18); h.position.z += (z + (kind ? pull * 0.14 - hit * 0.2 : 0) - h.position.z) * Math.min(1, dt * 18); h.rotation.set(rx, ry, 0); });
  if (using && kind === 'ext' && !on && Math.random() < dt * 60) fx.spray('foam', camera.localToWorld(v1.set(0.2, -0.15, -0.8)).toArray(), 1, dir.map((v, i) => v * 6 + S.rv.v[i]), 0.6);
  goal = nextStep(); const g = spotOf(goal); arrow.visible = !!g && aim?.id !== goal.id; if (g) { arrow.position.fromArray(g.f ? inVan(g.c) : g.c); arrow.position.y += 0.42 + Math.sin(time * 5) * 0.05; arrow.rotation.y = time * 3; arrow.scale.setScalar(clamp(camera.position.distanceTo(arrow.position) * 0.16, 0.55, 3)); }
}
let raise = 0, blink = 0;
function road() { // for the driver: which way the next bend goes, how far, and whether you are too fast for it
  const w = land.world, s = S.rv.s; let near = null, top = 0;
  for (let d = 0; d < 95; d += 4) { const c = w.at(s + d).curve, a = Math.abs(c); if (!near && a > 0.0125) near = { d, dir: Math.sign(c) }; if (near && Math.sign(c) === near.dir) top = Math.max(top, a); else if (near && a > 0.0125) break; }
  if (!near) return null; const fast = Math.max(0, S.rv.speed) ** 2 * top > 6.5 * w.biome.grip + near.d * 0.09;
  return { text: `${near.dir > 0 ? '↱' : '↰'} ${near.d < 6 ? '' : `${near.d} m`}`, note: fast ? 'BRAKE!' : top > 0.028 ? 'HAIRPIN' : top > 0.02 ? 'SHARP' : 'BEND', fast };
}
const text = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
function hud() {
  const m = Math.max(0, S.left), k = holding(), driving = S.driver === myId; text('boxes', `${S.rack.length}/${S.goal}`); { const c = Math.abs(S.left); text('clock', `${S.left < 0 ? '+' : ''}${Math.floor(c / 60)}:${String(Math.floor(c % 60)).padStart(2, '0')}`); } text('clockName', S.left < 0 ? 'LATE' : 'TIME'); $('clock').classList.toggle('bad', m < 60); $('done').style.width = $('dot').style.left = `${S.progress * 100}%`;
  text('role', driving ? `DRIVER · ${Math.round(Math.abs(S.rv.speed) * 3.6)} km/h` : 'CREW'); $('role').classList.toggle('drive', driving); text('swap', S.solo ? (driving ? `you cook in ${Math.ceil(Math.max(0, S.swapIn))}s · E: swap now` : `you drive in ${Math.ceil(Math.max(0, S.swapIn))}s`) : `swap ${Math.ceil(Math.max(0, S.swapIn))}s`); $('fade').style.opacity = blink; $('dark').style.opacity = S.fuse && me.f ? 0.5 : 0;
  const turn = driving && !S.trouble ? road() : null; $('turn').hidden = !turn; if (turn) { text('turnA', turn.text); text('turnB', turn.note); $('turn').classList.toggle('fast', turn.fast); }
  const job = S.chase ? [`OUTRUN THE POLICE · ${Math.ceil(S.chase.left)}s`, S.chase.safe / S.chase.need] : S.rush ? [`RUSH ORDER: ${Math.max(0, S.rush.need - S.rack.length)} more · ${Math.ceil(S.rush.left)}s · +$${S.rush.pay}`, S.rush.left / 75] : null; $('job').hidden = !job; if (job) { text('jobT', job[0]); $('jobB').style.width = `${job[1] * 100}%`; }
  { const p = S.players.find((q) => q.id === myId); text('pocket', cash(p?.money || 0)); if (p && hud.money !== undefined && p.money !== hud.money) { $('pocketChip').classList.remove('up', 'down'); void $('pocketChip').offsetWidth; $('pocketChip').classList.add(p.money > hud.money ? 'up' : 'down'); } hud.money = p?.money; text('fast', p?.fast > 0 ? `⚡ ${Math.ceil(p.fast)}s` : ''); }
  $('fuelB').style.width = `${S.fuel * 100}%`; $('fuel').classList.toggle('low', S.fuel < 0.2); text('fuelT', `${Math.round(S.fuel * 100)}%`); text('own', (S.own || []).map((k) => ({ sprinkles: '✨', donuts: '🍩', chains: '⛓️', disco: '🪩', bobble: '🤠' })[k] || '').join(' '));
  text('tips', S.bonus ? `Team ${S.bonus < 0 ? '-' : '+'}$${Math.abs(Math.round(S.bonus))}` : ''); text('msg', S.msg); text('goal', goal?.text || '');
  const key = touch ? 'USE' : 'E'; $('prompt').hidden = !aim || driving; if (aim) { text('pKey', aim.info ? '' : key); text('pText', `${aim.hold ? 'Hold: ' : ''}${aim.text}`); $('prompt').classList.toggle('info', !!aim.info); }
  text('held', k ? NAMES[k] : ''); const t = S.trouble, w = using && aim?.hold ? (t && ['wheel', 'hood', 'push'].includes(aim.id) || aim.id[0] === 'p' && aim.id !== 'pot' && aim.id !== 'push' ? t?.work || 0 : aim.id === 'cap' ? S.fuel : aim.id === 'vent' ? S.vent : aim.id === 'pot' ? 1 - S.pot.fire : 0) : charge > 0.12 && k ? Math.min(1, charge / 0.7) : 0; $('ring').style.setProperty('--p', w); $('ring').hidden = !w; $('haze').style.opacity = S.smoke && me.f && inside(...me.p.map((v, i) => (i === 1 ? Math.max(0, v) : v))) ? S.smoke * 0.55 : 0; $('stun').style.opacity = me.stun > 0.25 ? 0.7 : 0; $('cops').hidden = !(S.cops > 0.5 && S.cops < 5); document.body.classList.toggle('steer', driving);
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
  requestAnimationFrame(frame); const real = (now - last) / 1000, dt = Math.min(0.05, real); last = now; if (real < 0.5) { slowT += real; frames++; if (slowT > 3) { const fps = frames / slowT; if (fps < 40 && sharp > 0.6 && document.visibilityState === 'visible') { sharp = Math.max(0.6, sharp * 0.82); renderer.setPixelRatio(sharp); resize(); } slowT = frames = 0; } }
  time += dt;
  if (sim && (running || demo) && !(paused && !room)) {
    left = Math.min(left + dt, 0.1); while (left >= DT) { sim.step(); left -= DT; events.push(...sim.events); sim.events.length = 0; }
    S = sim.out(left / DT, roadProps.size === 0); for (const o of S.props) roadProps.set(o.i, o); for (const i of S.gone) roadProps.delete(i);
    for (const e of events) hear(e);
    if (room && running) { netT += dt; if (netT > 0.05 || S.over) { netT = 0; room.send({ ...sim.out(1), events: [...waiting, ...events] }); waiting = []; } else waiting.push(...events); } events = [];
    if (S.over) { if (demo) return startDemo(); finish(S.over); }
  } else if (!host && running) S = guestState(dt) || S;
  if (S && land) {
    if (running && !demo) { drawTrip(dt); firstPerson(dt); hud(); } else { drawTrip(dt); hands.visible = grip.visible = arrow.visible = false; const a = time * 0.09 + 2.4, p = van.group.localToWorld(v1.set(Math.sin(a) * 11 + 1.5, 2.6 + Math.sin(time * 0.2), Math.cos(a) * 12)); const g = land.world.ground(p.x, p.z) + 1; camera.position.set(p.x, Math.max(p.y, g), p.z); camera.lookAt(van.group.localToWorld(v2.set(innerWidth > 900 ? 2.5 : 0, 0.8, 0))); }
    sun.target.position.copy(van.group.position).lerp(camera.position, 0.5); const s = 48 / 1024; sun.target.position.x = Math.round(sun.target.position.x / s) * s; sun.target.position.z = Math.round(sun.target.position.z / s) * s; sun.position.copy(sun.target.position).addScaledVector(land.sky.dir, 70); land.update(camera.position, dt, time, S.got);
    const c = camera.position, far = c.distanceTo(van.group.position), me1 = running && me.f && inside(...me.p); ambience(demo || paused ? { near: 0, dead: 1 } : { speed: S.rv.speed, gas: S.rv.gas, inside: me1 || S.driver === myId, near: 1 / (1 + Math.max(0, far - 6) * 0.08), fire: S.pot.fire ? 1 : 0, boil: S.pot.has.length && S.pot.temp > 85 ? 1 : 0, saw: S.players.some((p) => p.on[0] === 'p' && /\d/.test(p.on)) ? 1 : 0, spray: using && holding() === 'ext' ? 1 : 0, radioOn: S.radio, dead: S.trouble && ['engine', 'fuel'].includes(S.trouble.kind) });
    fx.update(dt, renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360)));
  }
  renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setScissorTest(false); renderer.clear(); renderer.render(scene, camera);
  if (!$('stage').hidden && model) { const r = $('stage').getBoundingClientRect(); if (r.width > 20) { pose(model, { move: 0, pitch: Math.sin(time) * 0.08, stun: 0, act: Math.floor(time / 3) }, dt, {}); model.rotation.y = Math.PI + Math.sin(time * 0.7) * 0.5; stageCam.aspect = r.width / r.height; stageCam.updateProjectionMatrix(); renderer.setScissorTest(true); renderer.setScissor(r.x, innerHeight - r.bottom, r.width, r.height); renderer.setViewport(r.x, innerHeight - r.bottom, r.width, r.height); renderer.clearDepth(); renderer.render(stage, stageCam); } }
}
let waiting = [];
redress(); garage(); show('menu'); $('note').textContent = 'Loading…';
for (const q of STOPS) { const i = document.createElement('u'); i.textContent = '⛽'; i.style.left = `${(q / 2200) * 100}%`; $('track').append(i); }
import('./vendor/rapier.js').then(async (m) => { await m.default.init(); R = m.default; await startDemo(); $('note').textContent = ''; document.body.classList.add('ready'); requestAnimationFrame(frame); }).catch((e) => { console.error(e); $('note').textContent = 'The game could not load. Please reload the page.'; });
window.debug = { get sim() { return sim; }, get S() { return S; }, get me() { return me; }, get aim() { return aim; }, get goal() { return goal; }, keys, press, fire, stop: () => (using = false), THREE, scene, sun, get land() { return land; }, get ready() { return !!R && !!land; }, renderer, camera, prepare, spotOf, roadProps, map: (b) => begin(7, lobby, b) };
