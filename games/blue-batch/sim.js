// The whole trip: physics (Rapier) and rules. Only the owner of a room runs this, 60 steps a second.
// Players walk on their own computer (walk.js) and tell this file where they are.
import { makeWorld, ROAD } from './world.js';
import { SOLIDS, HX, HOME, SPOT, FOOD, TOOLS, NAMES, WHEELS, WHEEL_R, FLAT, SEAT, WINCH, inside, upon, targets } from './layout.js';

export const TIME = 420, SWAP = 75, DT = 1 / 60;
const LAND = 1, RV = 2, ITEM = 4, BODY = 8, HEAVY = 16;
const groups = (me, others) => ((me << 16) | others) >>> 0;
const rand = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SHAPE = { sugar: [0.17, 0.2, 0.12, 2], syrup: [0.12, 0.2, 0.12, 2], dye: [0.15, 0.15, 0.15, 1.5], tray: [0.3, 0.05, 0.2, 2], slab: [0.28, 0.05, 0.18, 2.5], box: [0.2, 0.16, 0.2, 2.5], wrench: [0.06, 0.04, 0.24, 2], ext: [0.13, 0.28, 0.13, 5], saw: [0.12, 0.13, 0.35, 5], tire: [0.5, 0.5, 0.16, 14], water: [0.15, 0.22, 0.2, 6], gas: [0.15, 0.22, 0.2, 6], flat: [0.5, 0.5, 0.16, 14], goat: [0.24, 0.32, 0.42, 14] };
const LOOSE = { boulder: [0.8, 0.7, 0.8, 420], cow: [0.45, 0.75, 1.05, 330], cone: [0.2, 0.35, 0.2, 2], barrel: [0.35, 0.5, 0.35, 18], crate: [0.45, 0.45, 0.45, 12], sign: [0.45, 1.1, 0.06, 9], stump: [0.6, 0.6, 0.6, 0], log: [4.6, 0.5, 0.5, 750], piece: [1.5, 0.5, 0.5, 70], gone: [0, 0, 0, 0] };
export const MASS = 3200;

// small vector helpers on plain arrays
export const turn = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
export const back = (q, v) => turn([-q[0], -q[1], -q[2], q[3]], v);
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = (q) => [-q[0], -q[1], -q[2], q[3]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], times = (a, k) => [a[0] * k, a[1] * k, a[2] * k], len = (a) => Math.hypot(...a);
const V = (a) => ({ x: a[0], y: a[1], z: a[2] }), arr = (v) => [v.x, v.y, v.z], Q = (q) => ({ x: q[0], y: q[1], z: q[2], w: q[3] }), qarr = (q) => [q.x, q.y, q.z, q.w];
const yawQ = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const blendQ = (a, b, k) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = [0, 1, 2, 3].map((i) => a[i] * (1 - k) + b[i] * s * k), n = Math.hypot(...q) || 1; return q.map((v) => v / n); };

export function createSim(R, people, seed = Math.floor(Math.random() * 1e9), wanted) {
  const world = new R.World({ x: 0, y: -12, z: 0 }), land = makeWorld(seed, wanted), biome = land.biome;
  world.timestep = DT;
  const fixed = world.createRigidBody(R.RigidBodyDesc.fixed());
  const net = (c) => world.createCollider(R.ColliderDesc.trimesh(new Float32Array(c.pos), new Uint32Array(c.idx)).setFriction(1).setCollisionGroups(groups(LAND, 0xffff)), fixed);
  net(land.cells); net(land.strip(-ROAD, ROAD)); net(land.strip(-ROAD - 3.5, -ROAD, 0.4, 0)); net(land.strip(ROAD, ROAD + 3.5, 0, 0.4));
  for (const o of land.trees) if (land.nearest(o.x, o.z).d < 45) world.createCollider(R.ColliderDesc.cylinder(3, o.r).setTranslation(o.x, o.y + 2.5, o.z).setCollisionGroups(groups(LAND, 0xffff)), fixed);
  for (const o of land.houses) if (!o.float && o.name !== 'gas') world.createCollider(R.ColliderDesc.cylinder(4, o.r).setTranslation(o.x, o.y + 3, o.z).setCollisionGroups(groups(LAND, 0xffff)), fixed);

  // ---------- the RV: a heavy box on four springs ----------
  const p0 = land.at(0), rvBody = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p0.x, p0.y + 1.3, p0.z).setRotation(Q(yawQ(-p0.h))).setCanSleep(false).setAdditionalMassProperties(MASS, { x: 0, y: -0.55, z: -0.4 }, { x: 11000, y: 12500, z: 4200 }, { x: 0, y: 0, z: 0, w: 1 }));
  const doors = {};
  for (const o of SOLIDS) {
    const c = world.createCollider(R.ColliderDesc.cuboid((o.x1 - o.x0) / 2, (o.y1 - o.y0) / 2, (o.z1 - o.z0) / 2).setTranslation((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, (o.z0 + o.z1) / 2).setDensity(0).setFriction(o.tag === 'floor' ? 0.55 : 0.3).setRestitution(0.1).setCollisionGroups(groups(RV, LAND | ITEM | HEAVY)), rvBody);
    if (o.tag === 'back' || o.tag === 'side') doors[o.tag] = c;
  }
  // a thick floor and thick walls outside of the thin ones: nothing fast slips through
  world.createCollider(R.ColliderDesc.cuboid(1.7, 0.2, 4.6).setTranslation(0, -0.45, -0.3).setDensity(0).setFriction(0.3).setCollisionGroups(groups(RV, LAND | HEAVY)), rvBody);
  const car = world.createVehicleController(rvBody);
  car.indexUpAxis = 1; car.setIndexForwardAxis = 2;
  WHEELS.forEach(([x, z], i) => {
    car.addWheel({ x, y: -0.3, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.45, WHEEL_R);
    car.setWheelSuspensionStiffness(i, 26); car.setWheelSuspensionCompression(i, 3.2); car.setWheelSuspensionRelaxation(i, 4.2); car.setWheelMaxSuspensionTravel(i, 0.35); car.setWheelMaxSuspensionForce(i, 60000); car.setWheelSideFrictionStiffness(i, 0.9);
  });
  const rv = { p: arr(rvBody.translation()), q: qarr(rvBody.rotation()), v: [0, 0, 0], w: [0, 0, 0], a: [0, 0, 0], speed: 0, steer: 0, s: 0, n: 0, susp: [0.4, 0.4, 0.4, 0.4], spin: 0, gas: 0, brake: 0 };
  let rvWas = { p: rv.p, q: rv.q };
  const toRV = (p) => back(rv.q, sub(p, rv.p)), fromRV = (l) => add(rv.p, turn(rv.q, l)), velAt = (p) => { const r = sub(p, rv.p), w = rv.w; return [rv.v[0] + w[1] * r[2] - w[2] * r[1], rv.v[1] + w[2] * r[0] - w[0] * r[2], rv.v[2] + w[0] * r[1] - w[1] * r[0]]; };

  // ---------- the state everybody sees ----------
  const s = {
    seed, biome: land.id, t: 0, left: TIME, solo: people.length === 1, goal: Math.min(8, 2 + people.length * 2), msg: '', msgT: 0, driver: -1, swapIn: SWAP, over: null, events: [],
    pot: { has: [], temp: 20, heat: 0, cook: 0, done: 0, fire: 0, q: 1 }, cool: [null, null], table: null, rack: [], doors: { back: 0, side: 0 }, radio: 0, vent: 0, smoke: 0, cops: 0, trouble: null, hook: { by: null, on: null }, bonus: 0,
    cash: land.cash.map((c) => [c.x, c.y + 0.25, c.z]), items: [], props: [], rv, progress: 0,
  };
  const players = people.map((p, i) => ({ id: p.id, name: p.name, look: p.look || {}, f: 1, p: [i * 0.5 - 0.6, 0, 2.2 + (i % 2) * 0.8], v: [0, 0, 0], yaw: 0, pitch: 0, move: 0, air: 0, hold: null, inp: { ix: 0, iz: 0 }, on: '', knock: { n: 0, v: [0, 0, 0] }, stun: 0, act: 0, stats: { bonk: 0, boxes: 0, fixes: 0, fell: 0, smash: 0 } }));
  s.players = players;
  let nextId = 1, told = {}, eventIn = 35, lastEvent = '', crashT = 0, flipT = 0, stuckT = 0, movedBy = '', caught = false, waitT = 0, driftT = 0, trouble0 = 0, rope = null, bestS = -99;
  const done = new Set(), say = (m, t = 3) => { s.msg = m; s.msgT = t; }, sound = (n, p) => s.events.push(p ? [n, ...p.map((v) => +v.toFixed(1))] : [n]);
  const worldOf = (p) => (p.f ? fromRV(p.p) : p.p), eye = (p) => { const w = worldOf(p); return p.f ? add(w, turn(rv.q, [0, 1.55, 0])) : add(w, [0, 1.55, 0]); };
  const dirOf = (p) => { const d = [-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)]; return p.f ? turn(rv.q, d) : d; };

  // ---------- things you can carry ----------
  function body(it, p, q, v) {
    const [x, y, z, m] = SHAPE[it.kind];
    it.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...p).setRotation(Q(q)).setLinvel(...v).setCcdEnabled(true).setAngularDamping(0.6).setLinearDamping(0.05));
    const shape = it.kind === 'tire' || it.kind === 'flat' ? R.ColliderDesc.cylinder(z, x).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }) : it.kind === 'dye' ? R.ColliderDesc.ball(x) : ['syrup', 'ext'].includes(it.kind) ? R.ColliderDesc.cylinder(y, x) : R.ColliderDesc.cuboid(x, y, z);
    world.createCollider(shape.setMass(m).setFriction(it.kind === 'goat' ? 0.2 : 0.7).setRestitution(0.25).setCollisionGroups(groups(ITEM, LAND | RV | ITEM | BODY | HEAVY)), it.body);
    it.p0 = it.wp = p; it.q0 = it.wq = q; it.home = false;
  }
  const make = (kind, p, more) => { const it = { id: nextId++, kind, by: null, f: 1, p: [0, 0, 0], q: [0, 0, 0, 1], home: false, body: null, q1: 1, ...more }; s.items.push(it); if (p) body(it, p, rv.q, velAt(p)); return it; };
  const unbody = (it) => { if (it.body) world.removeRigidBody(it.body); it.body = null; };
  const remove = (it) => { unbody(it); s.items.splice(s.items.indexOf(it), 1); for (const p of players) if (p.hold === it.id) p.hold = null; };
  const goHome = (it) => { unbody(it); for (const p of players) if (p.hold === it.id) p.hold = null; Object.assign(it, { by: null, home: true, f: 1, p: HOME[it.kind], q: it.kind === 'tire' ? [Math.SQRT1_2, 0, 0, Math.SQRT1_2] : [0, 0, 0, 1] }); };
  const held = (p) => s.items.find((i) => i.id === p.hold);
  const take = (p, it) => { unbody(it); it.home = false; it.by = p.id; p.hold = it.id; sound('grab', worldOf(p)); };
  function release(p, power = 0, dir) {
    if (s.hook.by === p.id) { s.hook.by = null; return; }
    const it = held(p); if (!it) return;
    p.hold = null; it.by = null;
    const d = dir || dirOf(p), e = eye(p), frame = p.f ? velAt(e) : [0, 0, 0], heavy = SHAPE[it.kind][3] > 9 ? 0.6 : 1;
    let from = add(e, add(times(d, 0.55), [0, -0.25, 0]));
    if (p.f) { const l = toRV(from); if (inside(...toRV(e))) { l[0] = clamp(l[0], -HX + 0.3, HX - 0.3); l[1] = clamp(l[1], 0.35, 2.1); l[2] = clamp(l[2], -5, s.doors.back && Math.abs(l[0]) < 0.6 ? 5.4 : 4.6); } from = fromRV(l); }
    body(it, from, p.f ? mul(rv.q, yawQ(p.yaw)) : yawQ(p.yaw), add(frame, add(times(d, power * heavy), [0, power * 0.18, 0])));
    if (power > 3) it.body.setAngvel({ x: rand(-5, 5), y: rand(-5, 5), z: rand(-5, 5) }, true);
    it.from = p.id; it.fly = power > 3 ? 1.2 : 0;
    sound(power > 3 ? 'throw' : 'drop', from);
  }
  for (const k of TOOLS) goHome(make(k));

  // ---------- things on the road ----------
  const props = [];
  function prop(kind, p, q, v = [0, 0, 0]) {
    const [x, y, z, m] = LOOSE[kind], o = { i: props.length, kind, awake: 2 };
    o.body = world.createRigidBody((m ? R.RigidBodyDesc.dynamic() : R.RigidBodyDesc.fixed()).setTranslation(...p).setRotation(Q(q)).setLinvel(...v).setAngularDamping(kind === 'boulder' ? 1.5 : 0.7).setLinearDamping(0.1));
    const shape = kind === 'boulder' ? R.ColliderDesc.ball(x) : kind === 'barrel' || kind === 'stump' ? R.ColliderDesc.cylinder(y, x) : kind === 'log' || kind === 'piece' ? R.ColliderDesc.cylinder(x, y).setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }) : R.ColliderDesc.cuboid(x, y, z);
    world.createCollider(shape.setMass(m || 1).setFriction(0.9).setRestitution(0.1).setCollisionGroups(groups(HEAVY, LAND | RV | ITEM | HEAVY | (m < 100 && m ? BODY : 0))), o.body);
    if (m) o.body.sleep();
    o.p = o.p0 = p; o.q = o.q0 = q; props.push(o);
    return o;
  }
  for (const l of land.loose) prop(l.kind, [l.x, l.y + LOOSE[l.kind][1] + (l.kind === 'log' ? 0.05 : 0.01), l.z], yawQ(l.kind === 'log' || l.kind === 'sign' ? -l.h : l.yaw));

  // ---------- people get knocked over ----------
  for (const p of players) { p.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...add(fromRV(p.p), [0, 0.85, 0]))); world.createCollider(R.ColliderDesc.capsule(0.5, 0.3).setCollisionGroups(groups(BODY, ITEM | HEAVY)), p.body); }
  function knock(p, v, time = 1.3) {
    if (p.stun > 0.2 || p.id === s.driver) return;
    release(p, 1.5);
    p.stun = time; p.stats.bonk++;
    p.knock = { n: p.knock.n + 1, v, t: time };
    sound('bonk', worldOf(p));
  }
  function crash(dv) {
    if (crashT > 0) return;
    crashT = 0.8; sound('crash', rv.p);
    const l = back(rv.q, dv), hard = len(dv);
    for (const p of players) if (p.f && p.id !== s.driver && (hard > 4.5 || Math.random() < 0.5)) knock(p, [clamp(-l[0], -6, 6), 3, clamp(-l[2], -8, 8)]);
    if (s.rack.length && hard > 4 && Math.random() < 0.6) { const b = s.rack.pop(); const it = make('box', fromRV([1.1, 1.3, 2]), { q1: b * 0.9 }); it.body.applyImpulse(V(turn(rv.q, [-5, 6, 0])), true); say('A BOX FELL OFF THE RACK!'); }
  }

  // ---------- the wheel changes hands ----------
  function swap() {
    if (s.solo || !players.length) return;
    const old = players.find((p) => p.id === s.driver), next = pick(players.filter((p) => p !== old));
    if (!next) return;
    if (old) { old.f = 1; old.p = [0, 0.05, -3.2]; old.tele = (old.tele || 0) + 1; }
    release(next); s.driver = next.id; s.swapIn = SWAP; next.f = 1; next.p = [...SEAT];
    say(`${next.name.toUpperCase()} IS DRIVING NOW!`); sound('horn');
  }

  // ---------- what a button press does ----------
  const find = (p, id) => targets(view(), viewOf(p)).find((t) => t.id === id && !t.info);
  const near = (p, t) => { const a = t.f ? toRV(eye(p)) : eye(p); return len(sub(a, t.c)) < 3.6 + t.r; };
  s.use = (pid, id) => {
    const p = players.find((q) => q.id === pid); if (!p || p.stun > 0 || s.over) return;
    const t = find(p, id); if (!t || t.hold || !near(p, t)) return;
    const it = held(p), pot = s.pot, w = worldOf(p);
    p.act++;
    if (FOOD.includes(id)) take(p, make(id));
    else if (id === 'pot') { if (pot.done) { const tray = make('tray', null, { q1: pot.q }); Object.assign(pot, { has: [], cook: 0, done: 0, q: 1 }); take(p, tray); sound('pour', w); } else cookIn(it); }
    else if (id === 'knob') { pot.heat = (pot.heat + 1) % 4; sound('click', w); }
    else if (id === 'cooler') { if (it) { s.cool[s.cool.findIndex((c) => !c)] = { t: 0, q: it.q1 }; remove(it); sound('drop', w); } else { const k = s.cool.findIndex((c) => c?.t >= 1), slab = make('slab', null, { q1: s.cool[k].q }); s.cool[k] = null; take(p, slab); } }
    else if (id === 'table') {
      if (it) { s.table = { q: it.q1, hits: 0 }; remove(it); sound('drop', w); }
      else if (++s.table.hits >= 5) { for (let k = 0; k < 2; k++) make('box', fromRV([-1.45, 1.15, 0.25 + k * 0.55]), { q1: s.table.q }); s.table = null; p.stats.smash++; sound('ding', w); say('TWO BOXES! Pack them on the rack', 2.5); }
      else sound('smash', w);
    } else if (id === 'rack') pack(it, p);
    else if (TOOLS.includes(id)) { goHome(it); sound('click', w); }
    else if (id === 'seat') { if (s.driver === p.id) { s.driver = -1; p.p = [-0.1, 0, -3.3]; p.tele = (p.tele || 0) + 1; } else { release(p); s.driver = p.id; } }
    else if (id === 'back' || id === 'side') { s.doors[id] = 1 - s.doors[id]; doors[id].setEnabled(!s.doors[id]); sound('door', w); }
    else if (id === 'radio') { s.radio = 1 - s.radio; sound('click', w); }
    else if (id === 'winch') { if (s.hook.on || s.hook.by !== null) { s.hook = { by: null, on: null }; rope = null; } else s.hook = { by: p.id, on: null }; sound('click', w); }
    else if (id === 'wheel') { remove(it); s.trouble.step = 2; s.trouble.work = 0; sound('drop', w); say('Now tighten it with the wrench'); }
    else if (id[0] === 'i') { const o = s.items.find((i) => `i${i.id}` === id); if (o) take(p, o); }
    else if (id[0] === 'c') { s.cash[+id.slice(1)] = null; s.bonus += 100; p.stats.boxes += 0.2; sound('cash', w); say(`${p.name} found $100!`, 1.8); }
    else if (id[0] === 'p') { const o = props[+id.slice(1)]; s.hook = { by: null, on: o.i }; rope = { o, at: o.kind === 'log' ? [logEnd(o), 0, 0] : [0, 0, 0], long: Math.max(3, len(sub(hookAt(o), fromRV(WINCH)))) }; sound('click', w); say(o.kind === 'log' ? 'HOOKED! Now REVERSE!' : o.kind === 'stump' ? 'HOOKED! Now FULL GAS!' : 'HOOKED!', 3); }
  };
  s.throw = (pid, power, dir) => { const p = players.find((q) => q.id === pid); if (!p || p.stun > 0 || s.over || p.id === s.driver) return; p.act++;
    if (p.hold !== null || s.hook.by === p.id) return release(p, power ? clamp(power, 2, 11) : 0, dir);
    const e = eye(p), d = dir || dirOf(p);
    sound('swing', e);
    for (const o of players) if (o !== p) { const to = sub(add(worldOf(o), [0, 1, 0]), e), far = len(to); if (far < 2.1 && (to[0] * d[0] + to[1] * d[1] + to[2] * d[2]) / far > 0.6) { const push = add(times(d, 6), [0, 3, 0]); knock(o, o.f ? back(rv.q, push) : push, 1); } }
    for (const b of [...s.items.filter((i) => i.body), ...props.filter((o) => LOOSE[o.kind][3] && LOOSE[o.kind][3] < 100)]) { const to = sub(arr(b.body.translation()), e), far = len(to); if (far < 2 && (to[0] * d[0] + to[1] * d[1] + to[2] * d[2]) / far > 0.7) b.body.applyImpulse(V(times(add(d, [0, 0.4, 0]), b.body.mass() * 5)), true); }
  };
  s.rescue = (pid) => { if ((pid === s.driver || s.solo) && !s.trouble && Math.abs(rv.speed) < 2 && s.t > (told.rescue || 0)) { told.rescue = s.t + 8; upright('Back on the road!'); } };
  s.horn = (pid) => { if (pid === s.driver) { sound('horn', rv.p); for (const o of props) if (o.kind === 'cow' && len(sub(o.p, rv.p)) < 30) { o.body.applyImpulse(V(add(times(turn(o.q, [0, 0, 1]), 900), [0, 700, 0])), true); sound('moo', o.p); } } };
  function cookIn(it) { if (!it || s.pot.has.includes(it.kind) || s.pot.fire || s.pot.done) return false; s.pot.has.push(it.kind); remove(it); sound('plop', fromRV(SPOT.pot)); if (s.pot.has.length === 3) say(s.pot.heat ? 'All in! Watch the heat' : 'All in! Turn on the heat', 3); return true; }
  function pack(it, p) { s.rack.push(it.q1); if (p) p.stats.boxes++; remove(it); sound('ding', fromRV(SPOT.rack)); say(s.rack.length >= s.goal ? 'ALL PACKED! Drive to the buyer!' : `Box ${s.rack.length} of ${s.goal} packed!`, 2); }
  const logEnd = (o) => { const e = o.kind === 'log' ? 4 : 0, a = add(o.p, turn(o.q, [e, 0, 0])), b = add(o.p, turn(o.q, [-e, 0, 0])); return Math.abs(land.nearest(a[0], a[2]).n - 0.01) >= Math.abs(land.nearest(b[0], b[2]).n) ? e : -e; };
  const hookAt = (o) => (rope?.o === o ? add(o.p, turn(o.q, rope.at)) : o.kind === 'log' ? add(o.p, turn(o.q, [logEnd(o), 0, 0])) : o.p);

  // ---------- driving ----------
  function drive() {
    const d = players.find((p) => p.id === s.driver), t = s.trouble;
    const f = turn(rv.q, [0, 0, -1]), speed = rv.v[0] * f[0] + rv.v[1] * f[1] + rv.v[2] * f[2];
    let steer = 0, gas = 0, brake = 0;
    if (d) { steer = clamp(d.inp.ix, -1, 1); const want = -clamp(d.inp.iz, -1, 1); if (want > 0) speed < -0.8 ? (brake = 1) : (gas = want); else if (want < 0) speed > 0.8 ? (brake = -want) : (gas = want * 0.6); }
    else if (s.solo) [steer, gas, brake] = autopilot(speed);
    else brake = 0.4;
    const flat = t?.kind === 'tire', dead = t && (t.kind === 'engine' || t.kind === 'fuel'), off = Math.abs(rv.n) > ROAD + 0.5, grip = biome.grip * (off ? 0.8 : 1), top = flat ? (t.step ? 0 : 4) : off ? 12 : 21;
    if (dead) gas = 0;
    if (flat && t.step) { gas = 0; brake = 1; }
    if (Math.abs(speed) > (gas < 0 ? 6 : top)) gas = 0;
    if (!gas && Math.abs(speed) < 0.7) brake = Math.max(brake, 0.5);
    rv.steer += (steer - rv.steer) * 0.12;
    rv.gas = gas; rv.brake = brake;
    const angle = -rv.steer * (0.55 / (1 + Math.abs(speed) * 0.075)), force = gas * MASS * 1.9 * (1 - 0.45 * Math.max(0, speed) / 21);
    WHEELS.forEach((_, i) => {
      const bad = flat && i === FLAT;
      if (i < 2) car.setWheelSteering(i, angle);
      car.setWheelEngineForce(i, i > 1 ? DRIVE * force * 2 : 0);
      car.setWheelBrake(i, brake * 62 * (0.4 + 0.6 * grip) + (bad ? 14 : 1.2));
      car.setWheelFrictionSlip(i, (bad ? 0.7 : 1.7) * grip);
      car.setWheelRadius(i, bad ? 0.34 : WHEEL_R);
    });
    car.updateVehicle(DT, undefined, groups(RV, LAND | HEAVY));
    const drag = 0.012 * len(rv.v);
    rvBody.applyImpulse(V(times(rv.v, -drag * MASS * DT)), true);
    if (t?.kind === 'mud') { const v = rvBody.linvel(); rvBody.setLinvel({ x: v.x * 0.86, y: v.y, z: v.z * 0.86 }, true); rvBody.setAngvel({ x: rvBody.angvel().x, y: rvBody.angvel().y * 0.85, z: rvBody.angvel().z }, true); if (gas) { t.spin = 1; if (Math.random() < 0.1) rvBody.applyImpulse(V([0, MASS * 0.5, 0]), true); } else t.spin = 0; }
    // the winch rope pulls both ends together once it is tight
    if (rope) {
      const a = fromRV(WINCH), b = hookAt(rope.o), to = sub(b, a), far = len(to), dir = times(to, 1 / (far || 1)), stretch = far - rope.long;
      if (far > 24 || !props.includes(rope.o)) { rope = null; s.hook = { by: null, on: null }; say('The rope snapped!'); sound('crash', a); }
      else if (stretch > 0) {
        const vb = arr(rope.o.body.linvel()), va = velAt(a), closing = (vb[0] - va[0]) * dir[0] + (vb[1] - va[1]) * dir[1] + (vb[2] - va[2]) * dir[2], pull = clamp(stretch * 26000 + closing * 3500, 0, 30000) * DT;
        rvBody.applyImpulseAtPoint(V(times(dir, pull * 0.6)), V(a), true);
        rope.o.body.applyImpulseAtPoint(V(times(dir, -pull)), V(b), true);
      }
    }
  }
  const DRIVE = -1; // the nose points to -z
  function autopilot(speed) {
    const t = s.trouble, crew = players[0], out = crew && !crew.f;
    const look = 7 + Math.abs(speed) * 0.8, here = land.nearest(rv.p[0], rv.p[2]);
    let n = 0;
    const ahead = props.filter((o) => LOOSE[o.kind][3] > 100 && o.kind !== 'log').map((o) => { const q = land.nearest(o.p[0], o.p[2]); return { ds: q.s - here.s, n: q.n }; }).filter((o) => o.ds > 2 && o.ds < 34 && Math.abs(o.n) < 8).sort((a, b) => a.ds - b.ds)[0];
    if (ahead) n = ahead.n > 0 ? Math.max(-4.6, ahead.n - 4.4) : Math.min(4.6, ahead.n + 4.4);
    const log = props.find((o) => o.kind === 'log' && len(sub(o.p, rv.p)) < 40);
    if (log && !t) { const q = land.nearest(log.p[0], log.p[2]); n = q.n > 0 ? -4.4 : 4.4; }
    const aim = land.beside(here.s + look, n), l = toRV([aim.x, rv.p[1], aim.z]);
    let steer = clamp(Math.atan2(l[0], -l[2]) * 2.4, -1, 1), want = 14 - Math.min(6, Math.abs(land.at(here.s + 22).curve) * 260);
    if (t?.kind === 'tire' || t?.kind === 'engine' || t?.kind === 'fuel') return [steer, 0, 1];
    if (t?.kind === 'tree') { if (s.hook.on !== null && rope?.o.kind === 'log') { const b = land.beside(here.s - 9, 0), m = toRV([b.x, rv.p[1], b.z]); return [clamp(Math.atan2(m[0], m[2]) * 2, -1, 1), out && len(sub(worldOf(crew), rv.p)) < 4 ? 0 : -0.6, 0]; } const gap = t.s - 11 - here.s; if (gap < 1) return [steer, 0, 1]; want = Math.min(want, 2 + gap * 0.45); }
    if (s.vent) want = Math.min(want, 5);
    if (t) stuckT = 0;
    if (t?.kind === 'mud') return [0, 1, 0];
    if (out && len(sub(worldOf(crew), rv.p)) < 45 && waitT < 25) { waitT += DT; stuckT = 0; return [steer, 0, 1]; }
    if (!out) waitT = 0;
    if (here.s > bestS + 4) { bestS = here.s; stuckT = 0; } else stuckT += DT;
    if (stuckT > 14) { stuckT = 0; upright('Shaken loose!'); }
    if (stuckT % 7 > 4) return [-steer, -1, 0];
    return [steer, speed < want ? 0.8 : 0, speed > want + 2 ? 0.5 : 0];
  }
  function upright(why) {
    const p = land.beside(clamp(rv.s + 3, 0, land.length - 5), 0);
    // whatever the RV was hanging on rolls off the road
    for (const o of props) if (o.body && o.kind !== 'log' && LOOSE[o.kind][3] && Math.hypot(o.p[0] - p.x, o.p[2] - p.z) < 11) { const q = land.nearest(o.p[0], o.p[2]), to = land.beside(q.s, q.n > 0 ? 10 : -10); o.body.setTranslation({ x: to.x, y: land.ground(to.x, to.z) + 1, z: to.z }, true); }
    rvBody.setTranslation({ x: p.x, y: p.y + 1.5, z: p.z }, true); rvBody.setRotation(Q(yawQ(-p.h)), true); rvBody.setLinvel({ x: 0, y: 0, z: 0 }, true); rvBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    for (const it of s.items) if (it.body && it.f) it.body.setTranslation(V(add([p.x, p.y + 1.5, p.z], turn(yawQ(-p.h), [0, 1, 1]))), true);
    rv.p = arr(rvBody.translation()); rv.q = qarr(rvBody.rotation()); rv.v = [0, 0, 0]; rvWas = { p: rv.p, q: rv.q };
    rope = null; s.hook = { by: null, on: null }; flipT = 0; say(why); sound('horn');
  }

  // ---------- breakdowns ----------
  function troubles() {
    if (!s.trouble) {
      const i = land.troubles.findIndex((t, k) => !done.has(k) && rv.s > t.s - (t.kind === 'tree' ? 75 : 0));
      if (i < 0) return;
      const t = land.troubles[i];
      if (t.kind === 'mud' && rv.s > t.s + 5) { done.add(i); return; }
      if (t.kind === 'mud' && Math.abs(rv.n) > 7.5) return;
      s.trouble = { kind: t.kind, s: t.s, i, step: 0, work: 0, spin: 0 }; trouble0 = s.t;
      if (t.kind === 'tire') { rvBody.applyImpulse(V(turn(rv.q, [0, MASS * 1.6, 0])), true); sound('bang', rv.p); } else sound(t.kind === 'tree' ? 'horn' : 'fail', rv.p);
      say({ tire: 'BANG! FLAT TYRE!', tree: 'TREE ON THE ROAD!', mud: 'STUCK IN THE MUD!', engine: 'ENGINE OVERHEATED!', fuel: 'OUT OF FUEL!' }[t.kind], 4);
    }
    const t = s.trouble, busy = (id) => players.filter((p) => p.on === id && p.stun <= 0 && ((x) => x && x.hold && near(p, x))(targets(view(), viewOf(p)).find((x) => x.id === id && !x.info)));
    const fixed = (text) => { done.add(t.i); for (const p of players) if (p.on) p.stats.fixes++; s.trouble = null; say(text, 3); sound('ding'); if (s.t - trouble0 < 45) s.bonus += 50; };
    if (t.kind === 'tire' && (t.step === 0 || t.step === 2)) { const n = busy('wheel').length; if (n) { t.work += DT * n / 2.4; if (Math.random() < 0.08) sound('ratchet', fromRV(SPOT.wheel)); } if (t.work >= 1) { if (t.step === 0) { t.step = 1; t.work = 0; const o = make('flat', fromRV([-2.6, -0.3, 3])); o.body.applyImpulse(V(turn(rv.q, [-30, 25, 10])), true); say('Now put the spare tyre on'); sound('drop', rv.p); } else fixed('TYRE FIXED! GO GO GO!'); } }
    if (t.kind === 'engine') { if (busy('hood').length) { t.work += DT / 3; if (Math.random() < 0.12) sound('pour', fromRV(SPOT.hood)); } if (t.work >= 1) fixed('ENGINE COOLED! GO!'); }
    if (t.kind === 'fuel') { if (busy('cap').length) { t.work += DT / 3; if (Math.random() < 0.12) sound('pour', fromRV(SPOT.cap)); } if (t.work >= 1) fixed('TANK FULL! GO!'); }
    if (t.kind === 'mud') {
      const n = busy('push').length, towed = rope?.o.kind === 'stump';
      if (t.spin) t.work += DT * (n * 0.13 + (towed ? 0.22 : 0)); else t.work += DT * n * 0.03;
      if (t.work >= 1) { rope = null; s.hook = { by: null, on: null }; fixed('FREE! JUMP BACK IN!'); rvBody.applyImpulse(V(turn(rv.q, [0, MASS * 0.6, -MASS * 6])), true); }
    }
    if (t.kind === 'tree') {
      const log = props.find((o) => o.kind === 'log' && Math.abs(land.nearest(o.p[0], o.p[2]).s - t.s) < 60);
      if (log) {
        if (busy(`p${log.i}`).length) { t.work += DT / 3.2; if (Math.random() < 0.3) sound('saw', log.p); }
        const q = land.nearest(log.p[0], log.p[2]), along = turn(log.q, [1, 0, 0]), road = land.at(q.s), lined = Math.abs(along[0] * Math.sin(road.h) - along[2] * Math.cos(road.h));
        if (t.work >= 1) { const at = log.p, lq = log.q; if (rope?.o === log) { rope = null; s.hook = { by: null, on: null }; } world.removeRigidBody(log.body); log.body = null; log.kind = 'gone'; for (const x of [-3.1, 0, 3.1]) { const o = prop('piece', add(at, turn(lq, [x, 0.1, 0])), lq); o.body.wakeUp(); o.body.applyImpulse(V([x * 60, 160, rand(-80, 80)]), true); } fixed('TIMBER! Road is open!'); }
        else if (lined > 0.72 || Math.abs(q.n) > 8 || Math.abs(q.s - t.s) > 12) { if (rope?.o === log) { rope = null; s.hook = { by: null, on: null }; } fixed('LOG MOVED! Drive around it!'); }
      }
      if (s.trouble && rv.s > t.s + 9) fixed('Well... that works too!');
    }
  }

  // ---------- surprises ----------
  function surprises() {
    if ((eventIn -= DT) < 0 && !s.trouble && rv.s < land.length - 120) {
      const e = pick(['goat', 'cops', 'vent'].filter((x) => x !== lastEvent && !(x === 'cops' && s.solo && s.driver >= 0)));
      lastEvent = e; eventIn = rand(38, 55);
      if (e === 'goat' && !s.items.some((i) => i.kind === 'goat')) { const it = make('goat', fromRV([0, 1.6, 3.6])); it.think = 1; say('A GOAT?! Throw it out!', 3.5); sound('goat', rv.p); }
      if (e === 'cops') { s.cops = 9; caught = false; say('POLICE! Get ready to freeze...', 3); sound('siren'); }
      if (e === 'vent') { s.vent = 0.001; say('SMOKE! Something blocks the vent on the ROOF!', 4); sound('fail'); }
    }
    if (s.cops > 0) {
      const was = s.cops; s.cops -= DT;
      if (was > 5 && s.cops <= 5) say('ACT NATURAL. DO NOT MOVE!', 4);
      if (s.cops < 4.4 && s.cops > 0.5 && movedBy && !caught) { caught = true; if (s.rack.length) s.rack.pop(); else s.bonus -= 100; say(`${movedBy} MOVED! Police took ${s.rack.length ? 'a box' : '$100'}.`, 3.5); sound('fail'); }
      if (was > 0.5 && s.cops <= 0.5 && !caught) { s.bonus += 100; say('They bought it! +$100', 2.5); sound('cash'); }
    }
    if (s.vent) {
      s.smoke = Math.min(1, s.smoke + DT / 14);
      for (const p of players) if (p.on === 'vent' && len(sub(toRV(eye(p)), SPOT.vent)) < 3.4 && (s.vent += DT / 1.6) >= 1) { s.vent = 0; p.stats.fixes++; say(`${p.name} cleared the vent!`, 2.5); sound('ding'); }
    } else s.smoke = Math.max(0, s.smoke - DT / 4);
  }

  function kitchen() {
    const pot = s.pot, full = pot.has.length === 3;
    driftT += DT;
    const goal = [20, 78, 116 + Math.sin(driftT * 0.35) * 14, 185][pot.heat];
    pot.temp += (goal - pot.temp) * DT * (goal > pot.temp ? 0.13 : 0.2);
    if (full && !pot.done && !pot.fire) {
      if (pot.temp > 95) pot.cook += DT * clamp((pot.temp - 90) / 30, 0, 1.3) / 13;
      if (pot.temp > 135) pot.q = Math.max(0.3, pot.q - DT * 0.05);
      if (pot.cook >= 1) { pot.done = 1; say('BATCH READY! Pour it into a tray', 3); sound('ding', fromRV(SPOT.pot)); }
    }
    if (!pot.fire && pot.has.length && pot.temp > 162) { pot.fire = 1; say('FIRE! FIRE! FIRE!', 3); sound('fire', fromRV(SPOT.pot)); }
    if (pot.fire) {
      for (const p of players) {
        const l = p.f ? p.p : [9, 9, 9], it = held(p), close = Math.hypot(l[0] - 1.55, l[2] + 1.6);
        if (p.on === 'pot' && it?.kind === 'ext' && close < 3.4) pot.fire -= DT / 1.8; else if (close < 0.95 && l[1] < 1 && it?.kind !== 'ext') knock(p, [-6, 3, rand(-2, 2)], 1.2);
      }
      if (pot.fire <= 0) { Object.assign(pot, { has: [], fire: 0, cook: 0, done: 0, heat: 0, temp: 60, q: 1 }); say('Fire is out. The batch is gone...', 3); sound('ding'); }
      else pot.fire = Math.min(1, pot.fire + DT * 0.05);
    }
    for (const c of s.cool) if (c && c.t < 1 && (c.t += DT / 11) >= 1) { say('A slab is frozen!', 2); sound('ding', fromRV(SPOT.cooler)); }
  }

  // ---------- one step ----------
  function bodies() {
    for (const p of players) {
      p.stun = Math.max(0, p.stun - DT);
      const w = p.id === s.driver ? fromRV(SEAT) : worldOf(p);
      p.body.setNextKinematicTranslation(V(add(w, [0, 0.85, 0])));
      if (!p.f && len(sub(w, rv.p)) > 75) { p.f = 1; p.p = [0.3, 2.9, 1.5]; p.tele = (p.tele || 0) + 1; p.stats.fell++; say(`${p.name} was left behind and fell from the sky!`, 3); sound('bonk', rv.p); }
      if (s.hook.by === p.id && len(sub(w, fromRV(WINCH))) > 20) { s.hook.by = null; say('The rope is too short'); }
    }
    for (const it of [...s.items]) {
      if (!it.body) continue;
      it.p0 = it.wp; it.q0 = it.wq; it.wp = arr(it.body.translation()); it.wq = qarr(it.body.rotation());
      const l = toRV(it.wp), on = inside(...l) || upon(...l), v = arr(it.body.linvel());
      it.fly = Math.max(0, (it.fly || 0) - DT);
      if (it.wp[1] < land.ground(it.wp[0], it.wp[2]) - 3 || (!on && len(sub(it.wp, rv.p)) > 70)) { TOOLS.includes(it.kind) ? goHome(it) : remove(it); continue; }
      if (it.kind === 'goat') {
        const up = turn(it.wq, [0, 1, 0]); it.body.applyTorqueImpulse(V([(up[2]) * -1.2, 0, up[0] * 1.2]), true);
        if ((it.think -= DT) < 0) { it.think = rand(0.7, 1.5); const g = pick(players), a = sub(g.f ? fromRV(g.p) : g.p, it.wp), n = Math.hypot(a[0], a[2]) || 1; it.body.setLinvel(V(add(on ? velAt(it.wp) : [0, 0, 0], [(a[0] / n) * 5, 4, (a[2] / n) * 5])), true); it.body.setRotation(Q(yawQ(Math.atan2(a[0], a[2]))), true); it.fly = 0.6; it.from = -9; sound('goat', it.wp); }
        if (!on && len(sub(it.wp, rv.p)) > 9) { remove(it); s.bonus += 50; say('Bye bye, goat! +$50', 2.5); continue; }
      }
      // a flying thing hits heads
      if (it.fly > 0 && !(it.kind === 'goat' && s.t < (it.rest || 0))) for (const p of players) if (p.id !== it.from && p.id !== s.driver && p.stun <= 0) { const c = add(worldOf(p), [0, 0.9, 0]), rel = sub(v, p.f ? velAt(c) : [0, 0, 0]); if (len(rel) > 3.5 && Math.abs(c[1] - it.wp[1]) < 1 && Math.hypot(c[0] - it.wp[0], c[2] - it.wp[2]) < 0.6) { const push = add(times(rel, 0.7), [0, 2.5, 0]); knock(p, p.f ? back(rv.q, push) : push, 1.1); it.fly = 0; it.rest = s.t + 4; } }
      if (FOOD.includes(it.kind) && Math.hypot(l[0] - 1.55, l[2] + 1.6) < 0.42 && l[1] > 0.8 && l[1] < 1.6 && cookIn(it)) continue;
      if (it.kind === 'box' && l[0] > 1.1 && l[2] > 1.1 && l[2] < 3.1 && l[1] > 0.4 && l[1] < 2 && it.fly > 0) pack(it, players.find((p) => p.id === it.from));
    }
    for (const o of props) {
      if (!o.body) continue;
      if (o.body.isSleeping()) { if (o.awake > 0) o.awake--; o.p0 = o.p; o.q0 = o.q; continue; }
      const p = arr(o.body.translation());
      if (o.kind === 'cow' && o.awake < 3 && len(sub(p, o.p)) > 0.06) { sound('moo', p); o.awake = 60; }
      o.awake = Math.max(o.awake, 3); o.p0 = o.p; o.q0 = o.q; o.p = p; o.q = qarr(o.body.rotation());
    }
  }

  const strip = (p) => ({ id: p.id, name: p.name, look: p.look, f: p.f, p: p.p, yaw: p.yaw, pitch: p.pitch, move: p.move, air: p.air, stun: p.stun, act: p.act, on: p.on, hold: p.hold, knock: p.knock, tele: p.tele || 0 });
  const viewOf = (p) => p;
  const view = () => ({ ...s, props: props.filter((o) => o.body && len(sub(o.p, rv.p)) < 45).map(outProp) });
  const outProp = (o) => ({ i: o.i, kind: o.kind, p: o.p, q: o.q, end: o.kind === 'log' ? hookAt(o) : undefined });

  s.step = () => {
    if (s.over) return;
    s.t += DT; s.left -= DT; s.msgT = Math.max(0, s.msgT - DT); crashT = Math.max(0, crashT - DT);
    movedBy = players.find((p) => p.id !== s.driver && p.move > 0.4)?.name || '';
    if (!s.solo && (s.swapIn -= DT) <= 0) { if (s.trouble) s.swapIn = 5; else swap(); }
    if (!s.solo && Math.abs(s.swapIn - 4) < DT) say('ROLES SWAP IN 4 SECONDS...', 2);
    drive();
    const before = rv.v;
    world.step();
    rvWas = { p: rv.p, q: rv.q };
    rv.p = arr(rvBody.translation()); rv.q = qarr(rvBody.rotation()); rv.v = arr(rvBody.linvel()); rv.w = arr(rvBody.angvel());
    const dv = sub(rv.v, before), f = turn(rv.q, [0, 0, -1]);
    if (len(dv) > 1.9 && s.t > 2 && !(s.trouble?.kind === 'mud')) crash(dv);
    const acc = back(rv.q, times(dv, 1 / DT)); rv.a = lerp3(rv.a, acc.map((x) => clamp(x, -14, 14)), 0.18);
    rv.speed = rv.v[0] * f[0] + rv.v[1] * f[1] + rv.v[2] * f[2]; rv.spin += (rv.speed * DT) / WHEEL_R;
    rv.susp = WHEELS.map((_, i) => car.wheelSuspensionLength(i) ?? 0.45); rv.slip = WHEELS.some((_, i) => i > 1 && Math.abs(car.wheelSideImpulse(i) || 0) > MASS * 0.045);
    const q = land.nearest(rv.p[0], rv.p[2]); rv.s = q.s; rv.n = q.n; s.progress = clamp(q.s / land.length, 0, 1);
    if (turn(rv.q, [0, 1, 0])[1] < 0.35) { if ((flipT += DT) > 2.5) upright('Back on its wheels!'); } else flipT = 0;
    if (q.d > 95 || rv.p[1] < land.ground(rv.p[0], rv.p[2]) - 4) upright('Back to the road!');
    bodies(); kitchen(); troubles(); surprises();
    if (rv.s >= land.length || s.left <= 0) finish();
  };
  function finish() {
    const late = s.left <= 0 && rv.s < land.length, n = s.rack.length, q = n ? s.rack.reduce((a, b) => a + b, 0) / n : 0, won = !late && n >= s.goal;
    const money = late ? 0 : Math.max(0, Math.round((n * 500 * q + s.bonus + (won ? s.left * 3 : 0)) / 10) * 10);
    const best = (k) => players.reduce((a, b) => (b.stats[k] > a.stats[k] ? b : a), players[0]), awards = [];
    if (players.length) { for (const [k, text] of [['boxes', 'Best packer'], ['fixes', 'Top mechanic'], ['bonk', 'Most knocked over'], ['fell', 'Left behind most']]) { const b = best(k); if (b?.stats[k] > 0) awards.push(`${text}: ${b.name}`); } }
    s.over = { won, late, boxes: n, goal: s.goal, purity: Math.round(q * 100), money, stars: late ? 0 : !won ? (n ? 1 : 0) : q > 0.93 && s.left > 60 ? 3 : 2, awards };
  }

  // k: how far we are between the last two steps (0..1), so that pictures move smoothly
  s.out = (k = 1, all = false) => {
    const pose = { p: lerp3(rvWas.p, rv.p, k), q: blendQ(rvWas.q, rv.q, k) }, local = (p, q) => [back(pose.q, sub(p, pose.p)), mul(inv(pose.q), q)];
    const items = s.items.map((it) => {
      const o = { id: it.id, kind: it.kind, by: it.by, f: 1, p: it.p, q: it.q };
      if (it.body) { const p = lerp3(it.p0, it.wp, k), q = blendQ(it.q0, it.wq, k), [lp, lq] = local(p, q); if (inside(...lp) || upon(...lp)) { o.p = lp; o.q = lq; } else { o.f = 0; o.p = p; o.q = q; } it.f = o.f; it.p = o.p; }
      return o;
    });
    return { type: 'state', t: s.t - DT * (1 - k), seed, biome: s.biome, left: s.left, solo: s.solo, goal: s.goal, msg: s.msgT > 0 ? s.msg : '', driver: s.driver, swapIn: s.swapIn, over: s.over, pot: s.pot, cool: s.cool, table: s.table, rack: s.rack, doors: s.doors, radio: s.radio, vent: s.vent, smoke: s.smoke, cops: s.cops, trouble: s.trouble, hook: s.hook, bonus: s.bonus, cash: s.cash, progress: s.progress,
      rv: { ...rv, ...pose }, items, players: players.map(strip), props: props.filter((o) => o.body && (all || o.awake > 0)).map((o) => ({ i: o.i, kind: o.kind, p: lerp3(o.p0, o.p, k), q: blendQ(o.q0, o.q, k), end: o.kind === 'log' ? hookAt(o) : undefined })), gone: props.filter((o) => !o.body).map((o) => o.i) };
  };
  // what a player says about themselves
  s.tell = (id, m) => {
    const p = players.find((q) => q.id === id); if (!p) return;
    const n = (v, a = 1) => clamp(Number(v) || 0, -a, a);
    p.inp = { ix: n(m.ix), iz: n(m.iz) }; p.on = String(m.on || ''); p.move = n(m.move, 9);
    if (id === s.driver) { p.f = 1; p.p = [...SEAT]; p.yaw = n(m.yaw, 1e4); p.pitch = n(m.pitch, 1.6); return; }
    if ((m.tele | 0) !== (p.tele || 0)) return; // still where they were before being put somewhere else
    p.f = m.f ? 1 : 0; p.p = [0, 1, 2].map((i) => n(m.p[i], 1e5)); p.yaw = n(m.yaw, 1e4); p.pitch = n(m.pitch, 1.6); p.air = m.air ? 1 : 0;
  };
  s.leave = (id) => { const i = players.findIndex((p) => p.id === id); if (i < 0) return; release(players[i]); world.removeRigidBody(players[i].body); players.splice(i, 1); if (s.driver === id) { s.driver = -1; swap(); } };
  s.free = () => { car.free?.(); world.free(); };
  s.land = land; s.lib = { toRV, fromRV, worldOf, rvBody, props, upright, swap, make, knock };
  if (!s.solo) swap(); else say(`${biome.name}. Your cousin drives, you cook!`, 5);
  return s;
}
