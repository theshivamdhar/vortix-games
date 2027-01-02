// The whole trip: physics (Rapier) and rules. Only the owner of a room runs this, 60 steps a second.
// Players walk on their own computer (walk.js) and tell this file where they are.
import { makeWorld, ROAD, STOPS, YARD, LOT, LANE, GOODS, PUMPS, LOAD, FORK, JOIN } from './world.js';
import { chapter, goalOf, featuresOf, buyerOf, PEOPLE, CAST } from './story.js';
import { SUP, EACH, SOLIDS, HX, HOME, SPOT, FOOD, TOOLS, NAMES, WHEELS, WHEEL_R, FLAT, SEAT, SEATS, GUNS, GLASS, HATCH, wheelAt, SIDES, TALL, inside, upon, targets } from './layout.js';
import { makeVisit } from './visit.js';
import { makeChase } from './chase.js';
import { makeDeal } from './deal.js';

export const TIME = 600, OVERTIME = 90, SWAP = 110, SWAP2 = 120, GAP = 24, DT = 1 / 60, MATE = 99; // MATE: your cousin, who does the other job when you play alone
export { goalOf };
// the gearbox: how many times the engine turns for one turn of the wheel, times the pull of the back axle
export const RATIO = [0, 34, 20.5, 14, 10.6, 8.3], BACKWARD = 32, LEVER = ['P', 'R', 'N', 'D', 'M'], IDLE = 750, REDLINE = 4300;
const torque = (rpm) => 285 * clamp(1 - ((rpm - 2500) / 3300) ** 2, 0.25, 1) * (rpm > REDLINE ? 0 : 1); // Nm
const SOFT = [14, 2.2, 3.2, -0.4]; // the springs, and how low the weight is
const LAND = 1, RV = 2, ITEM = 4, BODY = 8, HEAVY = 16;
const groups = (me, others) => ((me << 16) | others) >>> 0;
const rand = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SHAPE = { sugar: [0.17, 0.2, 0.12, 2], syrup: [0.12, 0.2, 0.12, 2], dye: [0.15, 0.15, 0.15, 1.5], tray: [0.3, 0.05, 0.2, 2], slab: [0.28, 0.05, 0.18, 2.5], box: [0.2, 0.16, 0.2, 2.5], wrench: [0.06, 0.04, 0.24, 2], ext: [0.13, 0.28, 0.13, 5], chicken: [0.1, 0.17, 0.1, 0.8], sup0: [0.25, 0.18, 0.19, 6], sup1: [0.25, 0.18, 0.19, 6], sup2: [0.25, 0.18, 0.19, 6], duffel: [0.34, 0.17, 0.18, 8], money: [0.28, 0.1, 0.2, 5], tire: [0.5, 0.5, 0.16, 14], water: [0.15, 0.22, 0.2, 6], gas: [0.15, 0.22, 0.2, 6], flat: [0.5, 0.5, 0.16, 14], pistol: [0.04, 0.09, 0.14, 1.5], revolver: [0.04, 0.09, 0.15, 1.6], shotgun: [0.04, 0.08, 0.42, 3] };
const LOOSE = { hay: [0.62, 0.45, 0.62, 45], mailbox: [0.16, 0.6, 0.24, 7], bin: [0.3, 0.45, 0.3, 9], car0: [0.95, 0.74, 2.15, 650], car1: [1, 0.75, 2.4, 850], car2: [0.9, 0.74, 1.9, 550], rock0: [0.55, 0.55, 0.55, 200], rock1: [0.85, 0.85, 0.85, 340], rock2: [1.2, 1.2, 1.2, 560] };
const isRock = (o) => o.kind.startsWith('rock');
const isCar = (o) => o.kind.startsWith('car');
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

export function createSim(R, people, seed = Math.floor(Math.random() * 1e9), wanted, { trip = 1, up = {}, own = [], war = 0 } = {}) { // up: what the owner of the room bought in the garage
  const world = new R.World({ x: 0, y: -12, z: 0 }), land = makeWorld(seed, wanted), biome = land.biome;
  world.timestep = DT;
  const fixed = world.createRigidBody(R.RigidBodyDesc.fixed());
  const net = (c) => world.createCollider(R.ColliderDesc.trimesh(new Float32Array(c.pos), new Uint32Array(c.idx)).setFriction(1).setCollisionGroups(groups(LAND, 0xffff)), fixed);
  net(land.cells); net(land.trails); net(land.strip(-ROAD, ROAD)); net(land.strip(-ROAD - 3.5, -ROAD, 0.4, 0)); net(land.strip(ROAD, ROAD + 3.5, 0, 0.4));
  for (const o of land.trees) if (land.nearest(o.x, o.z).d < 45) world.createCollider(R.ColliderDesc.cylinder(3, o.r).setTranslation(o.x, o.y + 2.5, o.z).setCollisionGroups(groups(LAND, 0xffff)), fixed);
  for (const o of land.decor) if (o.r && land.nearest(o.x, o.z).d < 45) world.createCollider(R.ColliderDesc.cylinder(2, o.r).setTranslation(o.x, o.y + 1.9, o.z).setCollisionGroups(groups(LAND, 0xffff)), fixed);
  for (const o of land.stops) for (const b of [{ x0: LOT.x0 - 0.5, x1: LOT.x1, z0: -LOT.z, z1: LOT.z, y0: -0.6, y1: 0 }, ...YARD]) { const c = o.out((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); world.createCollider(R.ColliderDesc.cuboid((b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2).setTranslation(...c).setRotation(Q(yawQ(o.yaw))).setFriction(b.y1 ? 0.2 : 1).setCollisionGroups(groups(LAND, 0xffff)), fixed); }
  for (const o of land.houses) if (!o.float) world.createCollider(R.ColliderDesc.cylinder(4, o.r).setTranslation(o.x, o.y + 3, o.z).setCollisionGroups(groups(LAND, 0xffff)), fixed);

  // ---------- the RV: a heavy box on four springs ----------
  const p0 = land.at(0), rvBody = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p0.x, p0.y + 1.3, p0.z).setRotation(Q(yawQ(-p0.h))).setCanSleep(false).setAdditionalMassProperties(MASS, { x: 0, y: SOFT[3], z: -0.4 }, { x: 11000, y: 12500, z: 4200 }, { x: 0, y: 0, z: 0, w: 1 }));
  for (const o of land.rails) world.createCollider(R.ColliderDesc.cuboid(0.08, 0.75, o.long / 2).setTranslation(o.x, o.y, o.z).setRotation(Q(mul(yawQ(o.yaw), [Math.sin(o.tilt / 2), 0, 0, Math.cos(o.tilt / 2)]))).setFriction(0.05).setCollisionGroups(groups(LAND, 0xffff)), fixed);
  for (const l of [...land.around.all()]) if (l.pillar) world.createCollider(R.ColliderDesc.cylinder(4, 0.4).setTranslation(l.x, l.y + 4, l.z).setCollisionGroups(groups(LAND, 0xffff)), fixed);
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
    car.addWheel({ x, y: -0.3, z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.48, WHEEL_R);
    car.setWheelSuspensionStiffness(i, SOFT[0]); car.setWheelSuspensionCompression(i, SOFT[1]); car.setWheelSuspensionRelaxation(i, SOFT[2]); car.setWheelMaxSuspensionTravel(i, 0.4); car.setWheelMaxSuspensionForce(i, 60000); car.setWheelSideFrictionStiffness(i, 0.9);
  });
  const rv = { p: arr(rvBody.translation()), q: qarr(rvBody.rotation()), v: [0, 0, 0], w: [0, 0, 0], a: [0, 0, 0], speed: 0, steer: 0, s: 0, n: 0, susp: [0.4, 0.4, 0.4, 0.4], spin: 0, gas: 0, brake: 0, lever: 'P', gear: 1, rpm: IDLE, hand: 0, shift: 0 };
  let rvWas = { p: rv.p, q: rv.q };
  const toRV = (p) => back(rv.q, sub(p, rv.p)), fromRV = (l) => add(rv.p, turn(rv.q, l)), velAt = (p) => { const r = sub(p, rv.p), w = rv.w; return [rv.v[0] + w[1] * r[2] - w[2] * r[1], rv.v[1] + w[2] * r[0] - w[0] * r[2], rv.v[2] + w[0] * r[1] - w[1] * r[0]]; };

  // ---------- the state everybody sees ----------
  const plot = chapter(trip), buyer = buyerOf(trip), feat = featuresOf(trip), has = (f) => feat.includes(f), recipe = [...FOOD].sort(() => Math.random() - 0.5);
  const s = {
    seed, feat, go: people[0].name ? 0 : 1, alarm: null, route: 0, way: 0, hid: 0, camp: null, slide: 0, buyer: buyer.title, dmg: 0, glass: [], hatch: 0, war: 0, sold: [], biome: land.id, t: 0, left: TIME, solo: people.length === 1, goal: goalOf(trip, people.length), trip, rush: null, chase: null, fuse: 0, driveCash: 0, chapter: plot.name, pure: plot.pure, recipe, stock: { sugar: plot.stock, syrup: plot.stock, dye: plot.stock }, panel: 0, fumes: 0, heat: plot.heat, raid: null, call: null, cops: [], bust: null, fork: null, want: null, killed: 0,
    deal: { step: 'come', at: null, offer: 0, pushed: 0, t: 0, note: '' }, crates: land.stops.flatMap((o) => LOAD.map((c) => o.out(...c))), rope: null, jobs: {}, scanT: 8, wild: false, msg: '', msgT: 0, driver: people.length === 1 ? MATE : -1, swapIn: SWAP, over: null, events: [],
    pot: { has: [], temp: 20, heat: 0, cook: 0, done: 0, fire: 0, q: 1, psi: 0, stir: 0, stirs: 0 }, cool: [null, null], table: null, rack: [], doors: { back: 0, side: 0 }, radio: 1, vent: 0, smoke: 0, trouble: null, bonus: 0, fuel: 0.62, can: 1, hose: null, stop: null, own: own.filter((k) => k === 'disco' || k === 'bobble'), land,
    items: [], props: [], rv, progress: 0,
  };
  const players = people.map((p, i) => ({ id: p.id, name: p.name, look: p.look || {}, money: clamp(Number(p.money ?? 150) || 0, 0, 1e7), bank: clamp(Number(p.bank) || 0, 0, 1e9), start: clamp(Number(p.money ?? 150) || 0, 0, 1e7), fast: 0, f: 1, p: [i * 0.5 - 0.6, 0, 2.2 + (i % 2) * 0.8], v: [0, 0, 0], yaw: 0, pitch: 0, move: 0, air: 0, hold: null, inp: { ix: 0, iz: 0 }, drove: 0, on: '', knock: { n: 0, v: [0, 0, 0] }, stun: 0, act: 0, mask: 0, sit: -1, rise: 0, away: 0, dizzy: 0, busy: 0, hp: 100, hurt: 0, gest: '', gestT: 0, up: 0, stats: { bonk: 0, boxes: 0, fixes: 0, fell: 0, smash: 0 } }));
  s.players = players;
  // the cousin: a real cook with hands, only not a person
  const mate = s.solo ? { ...players[0], id: MATE, name: 'Jonesy', look: CAST.ray, p: [...SEAT], inp: { ix: 0, iz: 0 }, hold: null, stats: { bonk: 0, boxes: 0, fixes: 0, fell: 0, smash: 0 }, wait: 1 } : null;
  const everyone = () => (mate ? [...players, mate] : players), who = (id) => everyone().find((p) => p.id === id);
  let nextId = 1, told = {}, eventIn = 50, lastEvent = '', panelT = 0, jobTurn = 0, crashT = 0, flipT = 0, stuckT = 0, waitT = 0, driftT = 0, trouble0 = 0, wallT = 0, bestS = -99, warned = 0, raidIn = 25, throttle = 0, park = null, shiftWait = 0, seen = 0, calm = -14, alarmT = 0, alarmN = 0;
  // money: into the pocket of one player, or to the team. A fine that is too big for the pocket is paid by the team.
  const earn = (p, n) => { if (!p || p.id === MATE) { s.bonus += n; return; } const rest = p.money + n; p.money = Math.max(0, rest); if (rest < 0) s.bonus += rest; };
  const atWheel = () => players.find((p) => p.id === s.driver);
  const phone = (who, text) => { s.call = { who, text, t: 8.5, n: (s.call?.n || 0) + 1 }; sound('phone'); };
  const bubble = (p, text, t = 3) => { if (p) p.say = { text, t }; }, gesture = (p, g, t = 1.2) => { p.gest = g; p.gestT = t; };
  const done = new Set(), say = (m, t = 3) => { s.msg = m; s.msgT = t; }, sound = (n, p) => s.events.push(p ? [n, ...p.map((v) => +v.toFixed(1))] : [n]);
  // one crisis at a time: the next one waits until everybody had a moment to breathe. An alarm says what happened and what to do
  const crisis = () => !!(s.raid || s.chase || s.bust || s.cops.length || s.trouble || s.vent || s.fuse || s.slide === 1 || s.pot.fire || s.fork || s.backup || s.deal.step !== 'come');
  const places = () => [...STOPS.filter(() => s.fuel < 0.56), FORK - 118, ...(land.route ? [] : [...(has('slide') ? [land.slide.s - 62] : []), ...(has('mud') ? [land.mud.s] : [])]), ...(plot.rivals ? [JOIN + 280] : [])], clear = (m) => !places().some((q) => q > rv.s - (q === FORK - 118 ? 150 : 40) && q - rv.s < m); // nothing big waits just down the road
  const quietNow = () => calm > GAP, alarm = (title, sub, t = 5) => { s.alarm = { n: ++alarmN, title, sub }; alarmT = t; s.msgT = 0; };
  const worldOf = (p) => (p.f ? fromRV(p.p) : p.p), eye = (p) => { const w = worldOf(p); return p.f ? add(w, turn(rv.q, [0, 1.55, 0])) : add(w, [0, 1.55, 0]); };
  const dirOf = (p) => { const d = [-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch)]; return p.f ? turn(rv.q, d) : d; };

  // ---------- things you can carry ----------
  function body(it, p, q, v) {
    const [x, y, z, m] = SHAPE[it.kind];
    it.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...p).setRotation(Q(q)).setLinvel(...v).setCcdEnabled(true).setAngularDamping(0.6).setLinearDamping(0.05));
    const shape = it.kind === 'tire' || it.kind === 'flat' ? R.ColliderDesc.cylinder(z, x).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }) : it.kind === 'dye' ? R.ColliderDesc.ball(x) : ['syrup', 'ext'].includes(it.kind) ? R.ColliderDesc.cylinder(y, x) : R.ColliderDesc.cuboid(x, y, z);
    world.createCollider(shape.setMass(m).setFriction(0.7).setRestitution(0.25).setCollisionGroups(groups(ITEM, LAND | RV | ITEM | BODY | HEAVY)), it.body);
    it.p0 = it.wp = p; it.q0 = it.wq = q; it.home = false;
  }
  const make = (kind, p, more) => { const it = { id: nextId++, kind, by: null, f: 1, p: [0, 0, 0], q: [0, 0, 0, 1], home: false, body: null, q1: 1, ...more }; s.items.push(it); if (p) body(it, p, rv.q, velAt(p)); return it; };
  const unbody = (it) => { if (it.body) world.removeRigidBody(it.body); it.body = null; };
  const remove = (it) => { unbody(it); s.items.splice(s.items.indexOf(it), 1); for (const p of everyone()) if (p.hold === it.id) p.hold = null; };
  const goHome = (it) => { unbody(it); for (const p of everyone()) if (p.hold === it.id) p.hold = null; Object.assign(it, { by: null, home: true, f: 1, p: HOME[it.kind], q: it.kind === 'tire' ? [Math.SQRT1_2, 0, 0, Math.SQRT1_2] : [0, 0, 0, 1] }); };
  const held = (p) => s.items.find((i) => i.id === p.hold);
  const take = (p, it) => { unbody(it); it.home = false; it.by = p.id; p.hold = it.id; sound('grab', worldOf(p)); };
  function release(p, power = 0, dir) {
    if (s.hose?.by === p.id) { s.hose = null; sound('click', worldOf(p)); return; }
    if (s.rope?.by === p.id) { s.rope = null; sound('click', worldOf(p)); return; }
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
    o.body = world.createRigidBody((m ? R.RigidBodyDesc.dynamic() : R.RigidBodyDesc.fixed()).setTranslation(...p).setRotation(Q(q)).setLinvel(...v).setAngularDamping(0.7).setLinearDamping(0.1));
    const shape = kind.startsWith('rock') ? R.ColliderDesc.ball(x) : kind === 'bin' ? R.ColliderDesc.cylinder(y, x) : R.ColliderDesc.cuboid(x, y, z);
    world.createCollider(shape.setMass(m || 1).setFriction(0.9).setRestitution(0.1).setCollisionGroups(groups(HEAVY, LAND | RV | ITEM | HEAVY | (m < 100 && m ? BODY : 0))), o.body);
    if (m && !kind.startsWith('rock')) o.body.sleep();
    o.p = o.p0 = p; o.q = o.q0 = q; props.push(o);
    return o;
  }
  for (const l of land.loose) prop(l.kind, [l.x, l.y + LOOSE[l.kind][1] + 0.01, l.z], yawQ(l.yaw));

  // ---------- people get knocked over ----------
  for (const p of everyone()) { p.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...add(fromRV(p.p), [0, 0.85, 0]))); world.createCollider(R.ColliderDesc.capsule(0.5, 0.3).setCollisionGroups(groups(BODY, ITEM | HEAVY)), p.body); }
  function knock(p, v, time = 1.3) {
    if (p.stun > 0.2 || p.id === s.driver || p.sit >= 0 || p.id === MATE || s.t < (p.safe || 0)) return;
    p.safe = s.t + time + 1.5; // never knocked over twice in a row
    release(p, 1.5);
    p.stun = time; p.stats.bonk++;
    p.knock = { n: p.knock.n + 1, v, t: time };
    sound('bonk', worldOf(p));
  }
  // ---------- what breaks on the RV ----------
  const wear = (n) => { // dents add up. The engine gets weaker, and at 100 it stops
    if (!(n > 0) || !people[0].name) return; s.dmg = Math.min(trip < 3 ? 85 : 100, s.dmg + n);
    if (s.dmg > 55 && !warned && !crisis()) { warned = 1; say('THE RV FALLS APART! Stop and repair it in front, with the wrench', 4.5); sound('fail', rv.p); } if (s.dmg < 20) warned = 0;
  };
  const breakGlass = (i, quiet) => { if (s.glass.includes(i)) return; s.glass.push(i); const o = GLASS[i], u = (o.u[0] + o.u[1]) / 2, y = (o.y[0] + o.y[1]) / 2, l = o.ax ? [u, y, o.at] : [o.at, y, u]; s.events.push(['glass', ...fromRV(l).map((v) => +v.toFixed(1)), i]); if (!quiet && has('police')) s.heat = Math.min(100, s.heat + 6); };
  // a bullet on its way from a to b (in the world): windows break, tin gets holes
  function shell(a, b) {
    const A = toRV(a), d = sub(toRV(b), A);
    for (const [i, at] of [[0, -2], [0, 2], [2, -5.75], [2, 5.07], [1, 2.6]]) {
      if (Math.abs(d[i]) < 1e-5) continue; const k = (at - A[i]) / d[i]; if (k <= 0 || k >= 1) continue; const p = add(A, times(d, k)); p[i] = at; if (Math.abs(p[0]) > 2.05 || p[1] < -0.7 || p[1] > 2.65 || p[2] < -5.8 || p[2] > 5.12) continue;
      const u = i === 0 ? p[2] : p[0], door = i === 0 && at > 0 && u > -3.55 && u < -2.45 && p[1] > 0 && p[1] < 2.1 ? 'side' : i === 2 && at > 0 && Math.abs(u) < 0.65 && p[1] > 0 && p[1] < 2.1 ? 'back' : ''; if (door && s.doors[door]) continue;
      const g = i === 1 ? -1 : GLASS.findIndex((o) => o.ax === i && Math.sign(o.at) === Math.sign(at) && u > o.u[0] && u < o.u[1] && p[1] > o.y[0] && p[1] < o.y[1]); if (g >= 0) { breakGlass(g); continue; }
      if (i === 2 && at < 0 && p[1] < 1) continue; if (!door) s.events.push(['hole', i, ...p.map((v) => +v.toFixed(2))]);
    }
  }
  const wheelPos = (i) => fromRV([WHEELS[i][0], -0.3 - rv.susp[i], WHEELS[i][1]]);
  function burst(i, mine) { // a bullet in the tyre
    sound('bang', wheelPos(i)); if (s.trouble || s.deal.step !== 'come') return; s.trouble = { kind: 'tire', wheel: i, shot: 1, s: rv.s, i: -1, step: 0, work: 0, spin: 0, lift: 0 }; trouble0 = s.t; rvBody.applyImpulse(V(turn(rv.q, [WHEELS[i][0] > 0 ? 900 : -900, MASS * 0.9, 0])), true);
    alarm(mine ? 'YOU SHOT YOUR OWN TYRE' : 'THEY SHOT A TYRE', s.chase && !mine ? 'The RV stops. Take a gun and fight, then change the wheel' : `Stop. Then change the wheel outside, ${SIDES[i]}`);
  }
  function crash(dv) {
    if (crashT > 0) return;
    crashT = 0.8; sound('crash', rv.p);
    const l = back(rv.q, dv), hard = len(dv); wear((hard - 1.7) * 5 * (trip < 3 ? 0.6 : 1) * (players.some((p) => p.id === s.driver) ? 1 : 0.3)); /* Jonesy's own bumps hardly count: he must not cost you a repair */ if (hard > 3.2) { const k = Math.abs(l[2]) > Math.abs(l[0]) ? [0] : GLASS.map((o, i) => i).filter((i) => GLASS[i].ax === 0 && !GLASS[i].door && Math.sign(GLASS[i].at) === Math.sign(-l[0])), i = pick(k.filter((n) => !s.glass.includes(n))); if (i !== undefined) breakGlass(i); }
    for (const p of players) if (p.f && p.id !== s.driver && hard > 4.2) knock(p, [clamp(-l[0], -4, 4), 2, clamp(-l[2], -5, 5)], 0.9);
    if (s.rack.length && s.panel && hard > 4 && Math.random() < 0.6) { const b = s.rack.pop(); const it = make('box', fromRV([1.1, 1.3, 2]), { q1: b * 0.9 }); it.body.applyImpulse(V(turn(rv.q, [-5, 6, 0])), true); say('A BAG FELL OUT OF THE HIDING PLACE!'); }
  }

  // ---------- the wheel changes hands ----------
  // it only happens at a good moment: nobody outside, nothing on fire
  const busyNow = () => !!(s.fork || s.bust || s.cops.length || s.camp || s.slide === 1 || (s.solo && calm < 3) || (s.solo && players[0]?.hold != null) || (s.solo && rv.s > FORK - 260 && rv.s < FORK + 50) || s.trouble || s.vent || s.pot.fire || s.raid || s.chase || s.fuse || s.stop || s.hose || s.deal.step !== 'come') || players.some((p) => p.busy || !p.f || !inside(...p.p.map((v, i) => (i === 1 ? v + 0.1 : v))) || p.stun > 0);
  const seatOf = (p, on) => { p.sit = -1; p.f = 1; p.p = on ? [...SEAT] : [0, 0, -3.1]; p.tele = (p.tele || 0) + 1; };
  const hand = (from, to) => { if (s.hose?.by === from.id) s.hose = null; if (s.rope?.by === from.id) s.rope = null; const it = held(from); if (!it) return; from.hold = null; it.by = to.id; to.hold = it.id; };
  function trade(toYou) { // you and your cousin change places, and whatever was carried stays in the kitchen
    const p = players[0]; if (!p) return;
    if (toYou) { hand(p, mate); s.driver = p.id; seatOf(p, true); mate.p = [0, 0, -2.6]; mate.f = 1; mate.wait = 0.8; s.helpT = s.t + 1.6; say('YOU DRIVE! Jonesy cooks', 3); }
    else { const yard = land.onYard(rv.p[0], rv.p[2]); if (yard && s.fuel < 0.95 && yard.s - rv.s < 9) { s.stop = { i: yard.i, t: 0 }; stopped.add(yard.i); } hand(mate, p); s.driver = MATE; seatOf(p, false); mate.p = [...SEAT]; mate.on = ''; say('YOU COOK! Jonesy drives', 3); }
    s.swapIn = SWAP; sound('horn');
  }
  function swap() {
    if (s.solo) return trade(s.driver === MATE);
    if (!players.length) return;
    const old = players.find((p) => p.id === s.driver), next = players.filter((p) => p !== old).sort((a, b) => a.drove - b.drove || Math.random() - 0.5)[0]; // whoever drove least
    if (!next) return jobs();
    if (old) { old.f = 1; old.p = [0, 0, -3.1]; old.tele = (old.tele || 0) + 1; }
    release(next); s.driver = next.id; s.swapIn = SWAP2; jobs(); next.sit = -1; next.f = 1; next.p = [...SEAT]; s.helpT = s.t + 1.6;
    say(`${next.name.toUpperCase()} IS DRIVING NOW!`); sound('horn');
  }

  // by hand: one player gives the wheel to another, or two players change jobs. The automatic swap goes on, its clock starts again
  function giveWheel(next) {
    const old = players.find((p) => p.id === s.driver); if (!next || next === old || next.stun > 0) return; if (old) seatOf(old, false); release(next); if (next.mask) next.mask = 0; s.want = null;
    s.driver = next.id; seatOf(next, true); s.swapIn = SWAP2; s.helpT = s.t + 1.6; jobs(); say(`${next.name.toUpperCase()} TAKES THE WHEEL`, 2.5); sound('horn');
  }
  s.trade = (pid, other) => {
    const p = players.find((q) => q.id === pid), o = players.find((q) => q.id === other); if (!p || p.stun > 0 || s.over) return;
    if (s.solo) { if (p.f && !s.raid && !s.bust && s.deal.step === 'come' && (p.id === s.driver || inside(p.p[0], p.p[1] + 0.1, p.p[2]))) { s.fork = null; trade(s.driver === MATE); } return; }
    if (!o || o === p) return; if (pid === s.driver) { if (o.f) giveWheel(o); return; } if (other === s.driver) { s.want = { id: pid, t: 14 }; bubble(p, 'Can I drive?', 3); sound('pop', worldOf(p)); return; }
    [s.jobs[pid], s.jobs[other]] = [s.jobs[other], s.jobs[pid]]; s.jobs = { ...s.jobs }; say(`${p.name} and ${o.name} swapped jobs`, 2.2); sound('clap', worldOf(p));
  };
  // everybody has a job, and it changes with the wheel. Nobody is forced: it only decides what you are told to do
  function jobs() {
    s.jobs = {}; if (s.solo) return; const crew = players.filter((p) => p.id !== s.driver), n = crew.length, sets = n > 2 ? [['cook'], ['pack'], ['guard']] : n === 2 ? [['cook'], ['pack', 'guard']] : [['cook', 'pack', 'guard']];
    jobTurn++; crew.forEach((p, i) => (s.jobs[p.id] = sets[(i + jobTurn) % n % sets.length])); const d = players.find((p) => p.id === s.driver); if (d) s.jobs[d.id] = ['drive'];
  }
  const unpack = (it, p) => { const k = SUP.indexOf(it.kind), thrown = it.fly > 0 || (it.body && it.from !== undefined); s.stock[FOOD[k]] += EACH; remove(it); sound('ding', fromRV(SPOT[FOOD[k]])); say(`+${EACH} ${NAMES[FOOD[k]].toUpperCase()}${thrown ? ' · NICE THROW! +$20' : ' is on the shelf!'}`, 2.2); if (thrown) earn(who(it.from) || p, 20); };

  // ---------- what a button press does ----------
  const find = (p, id) => targets(view(), viewOf(p)).find((t) => t.id === id && !t.info);
  const near = (p, t) => { const a = t.f ? toRV(eye(p)) : eye(p); return len(sub(a, t.c)) < 3.6 + t.r; };
  const stand = (p) => { if (p.sit < 0) return; const o = SEATS[p.sit]; p.sit = -1; p.f = 1; p.p = [...o.off]; p.tele = (p.tele || 0) + 1; };
  s.use = (pid, id) => {
    const p = who(pid); if (!p || p.stun > 0 || s.over) return;
    const t = find(p, id); if (!t || t.hold || t.mini || !near(p, t)) return;
    const it = held(p), pot = s.pot, w = worldOf(p);
    p.act++;
    if (FOOD.includes(id)) {
      if (SUP.includes(it?.kind)) unpack(it, p);
      else if (it) { s.stock[id]++; remove(it); sound('drop', w); }
      else if (!s.stock[id]) { s.bonus -= 150; for (const f of FOOD) s.stock[f] += 2; sound('cash', w); say('A friend threw supplies in. -$150', 3); }
      else { s.stock[id]--; take(p, make(id)); }
    }
    else if (id === 'pot') { if (pot.done) { const tray = make('tray', null, { q1: pot.q }); Object.assign(pot, { has: [], cook: 0, done: 0, q: 1, stir: 0, stirs: 0 }); take(p, tray); sound('pour', w); } else cookIn(it); }
    else if (id === 'valve') { s.fumes = Math.min(1, s.fumes + pot.psi * 0.3); pot.psi = 0; p.stats.fixes++; sound('hiss', fromRV(SPOT.valve)); }
    else if (id === 'mask') { p.mask = 1 - p.mask; sound(p.mask ? 'strap' : 'grab', w); if (p.id !== MATE) say(p.mask ? `${p.name}: GAS MASK ON` : `${p.name}: MASK OFF`, 1.6); }
    else if (id === 'panel') { s.panel = 0; sound('door', w); }
    else if (id === 'hook') { s.rope = { by: p.id }; sound('grab', w); say('Pull the rope to the yellow post up the road', 3.5); }
    else if (id === 'anchor') { s.rope = { at: [land.mud.post[0], land.mud.post[1] + 0.9, land.mud.post[2]] }; s.trouble.step = 1; sound('ratchet', w); say(s.solo ? 'Hooked! Now run the winch at the front' : 'Hooked! One runs the winch, the others PUSH', 4); }
    else if (id === 'bones') { say(pick(['"No names. No receipts. No small talk."', '"Take what you need. Throw it in, I will look the other way."', '"I was never here. You were never here."', '"My granddaughter thinks I sell garden chairs."']), 3); sound('pop', w); }
    else if (id === 'hatch' || id === 'hatchR') { p.rise++; s.hatch = 3.2; sound('ratchet', fromRV([HATCH.x, 2.5, HATCH.z])); }
    else if (['buyer', 'accept', 'count', 'bagback', 'grab', 'giveup', 'case'].includes(id)) deals.use(p, id, it, w);
    else if (id === 'cop' || id === 'bribe') visit.use(p, id, it);
    else if (id.startsWith('sit')) { release(p); p.sit = +id.slice(3); p.f = 1; p.p = [...SEATS[p.sit].p]; p.tele = (p.tele || 0) + 1; sound('drop', w); }
    else if (id.startsWith('crate')) { s.crates[+id.slice(5)] = null; take(p, make(SUP[+id.slice(5) % 3])); if (!told.crate) { told.crate = true; say('Bring it into the RV, or throw it in through the door', 4); } }
    else if (id.startsWith('mate')) { const o = who(+id.slice(4)), far = o && len(sub(worldOf(o), w)); if (!o || far > 3.4) return;
      if (o.stun > 0.2) { o.stun = 0; o.up++; bubble(p, 'Up you get!'); bubble(o, 'Thanks!'); p.stats.fixes++; sound('grab', w); }
      else if (it && !held(o)) { p.hold = null; it.by = o.id; o.hold = it.id; gesture(p, 'give'); gesture(o, 'give'); sound('grab', w); }
      else { gesture(p, 'five'); gesture(o, 'five'); sound('clap', add(w, [0, 1.4, 0])); if (o === mate) { mate.wait = Math.max(mate.wait, 1.3); mate.yaw = Math.atan2(-(p.p[0] - mate.p[0]), -(p.p[2] - mate.p[2])); bubble(o, pick(['Yo!', 'Team science!', 'Partners, yo!', 'We are so good at this.'])); } } }
    else if (id === 'knob') { pot.heat = pot.heat ? 0 : 2; sound('click', w); }
    else if (id === 'cooler') { if (it) { s.cool[s.cool.findIndex((c) => !c)] = { t: 0, q: it.q1 }; remove(it); sound('drop', w); } else { const k = s.cool.findIndex((c) => c?.t >= 1), slab = make('slab', null, { q1: s.cool[k].q }); s.cool[k] = null; take(p, slab); } }
    else if (id === 'table') {
      if (it) { s.table = { q: it.q1, hits: 0 }; remove(it); sound('drop', w); }
      else if (++s.table.hits >= 4) { const more = s.own.includes('sprinkles'); s.table.left = more ? 3 : 2; if (more) s.own.splice(s.own.indexOf('sprinkles'), 1); p.stats.smash++; sound('smash', w); say(more ? 'CRYSTAL BOOSTER! Weigh three bags' : 'Now weigh it into bags', 2.5); }
      else sound('smash', w);
    } else if (id === 'rack') { if (!s.panel) sound('door', w); s.panel = 1; panelT = 4.5; if (it) pack(it, p); else { s.deal.step = 'hand'; s.sold.push(...s.rack.splice(0)); take(p, make('duffel')); say(`${s.sold.length} BAGS IN THE DUFFEL. Bring it to ${buyer.title}`, 3); } }
    else if (TOOLS.includes(id)) { goHome(it); sound('click', w); }
    else if (id === 'seat') { if (mate) trade(s.driver !== p.id); else if (s.driver === p.id) { const q = s.want && who(s.want.id); if (q && q.f && q.stun <= 0) return giveWheel(q); s.driver = -1; seatOf(p, false); jobs(); if (s.swapIn > 20) s.swapIn = 20; say(`${p.name} LEFT THE WHEEL! Who drives?`, 3); sound('door', w); }
      else if (s.driver >= 0) { s.want = { id: p.id, t: 14 }; bubble(p, 'Can I drive?', 3); sound('pop', w); } else { release(p); s.driver = p.id; seatOf(p, true); s.swapIn = SWAP2; jobs(); } }
    else if (id === 'back' || id === 'side') { s.doors[id] = 1 - s.doors[id]; doors[id].setEnabled(!s.doors[id]); sound('door', w); }
    else if (id === 'fuse') { sound('click', w); if (!--s.fuse) { p.stats.fixes++; earn(p, 50); say(`LIGHTS ON! +$50 for ${p.name}`, 2); sound('ding', w); } }
    else if (id === 'radio') { s.radio++; sound('click', w); }
    else if (id.startsWith('nozzle')) { if (s.hose) s.hose = null; else { const o = land.yardOf(...[0, 2].map((i) => p.p[i])), [x, z] = PUMPS[+id.slice(6)]; s.hose = { by: p.id, at: o.out(x, 1.35, z) }; } sound('click', w); }
    else if (id.startsWith('buy_')) buy(p, id.slice(4), w);
    else if (id === 'atm_out') { const n = Math.min(100, Math.floor(p.bank)); p.bank -= n; p.money += n; sound('cash', w); }
    else if (id === 'atm_in') { const n = Math.min(100, Math.floor(p.money)); p.bank += n; p.money -= n; sound('cash', w); }
    else if (id === 'clerk') { say(pick(['"Nice RV. Does it always smoke?"', '"No refunds on the chicken."', '"Red pickup? I see no red pickup."', '"The police buy donuts here. Just saying."', '"Careful, the road gets worse."']), 3); sound('click', w); }
    else if (id === 'cap') { s.bonus -= 150; s.fuel = Math.min(1, s.fuel + 0.45); sound('cash', w); if (s.trouble?.kind === 'fuel') { s.trouble = null; say('A friend brought fuel. -$150', 3); } }
    else if (id === 'wheel') { const t = s.trouble; t.work = 0; if (t.step === 2) { if (it) release(p, 0); take(p, make('flat')); t.step = 3; say('Flat wheel off! Now the spare', 2.5); } else { remove(it); t.step = 4; say('Now tighten the nuts', 2.5); } sound('drop', w); }
    else if (id[0] === 'i') { const o = s.items.find((i) => `i${i.id}` === id); if (o) take(p, o); }
  };
  function buy(p, k, w) {
    const g = GOODS[k]; if (!g || p.money < g.price || s.own.includes(k)) return; p.money -= g.price; sound('cash', w);
    if (k === 'energy') p.fast = 60; else if (k === 'chicken') take(p, make('chicken')); else s.own.push(k);
    say(`${p.name}: ${g.name.toUpperCase()}! ${g.does[0].toUpperCase()}${g.does.slice(1)}`, 3);
  }
  // ---------- guns ----------
  const ray = (from, d, at, r) => { const to = sub(at, from), along = to[0] * d[0] + to[1] * d[1] + to[2] * d[2]; return along > 0.2 && Math.sqrt(Math.max(0, len(to) ** 2 - along * along)) < r + along * 0.022 ? along : 0; };
  const copAt = (c) => (c.f ? fromRV(c.p) : c.p), chaser = () => { if (!s.chase || s.chase.out) return null; return add(hunt.at(s.chase.gap, s.chase.n), [0, 0.95, 0]); };
  const trace = (a, b) => s.events.push(['trace', ...a.map((v) => +v.toFixed(1)), ...b.map((v) => +v.toFixed(1))]);
  s.shoot = (pid, dir) => {
    const p = players.find((q) => q.id === pid), it = p && held(p), g = it && GUNS[it.kind]; if (!g || p.stun > 0 || s.over || p.id === s.driver) return;
    it.ammo ??= g.mag; if (s.t < (it.next || 0)) return; if (it.ammo <= 0) { it.ammo = g.mag; it.next = s.t + g.load; it.rl = g.load; sound('lever', worldOf(p)); return; }
    it.ammo--; it.next = s.t + (it.ammo ? g.wait : g.load); it.rl = it.ammo ? 0 : g.load; p.act++; if (!it.ammo) it.ammo = g.mag;
    const from = eye(p), d0 = dir && len(dir) > 0.5 ? times(dir, 1 / len(dir)) : dirOf(p), start = add(from, add(times(d0, 0.5), [0, -0.14, 0])); sound(it.kind === 'shotgun' ? 'boom' : 'shot', start); if (!s.hid) s.heat = Math.min(100, s.heat + 1.5);
    if (s.raid?.look) openFire(); const indoors = p.f && inside(...toRV(from)); let tyre = -1, body = null;
    if (warAt(from, d0, 60)) startWar();
    for (let i = 0; i < g.n; i++) {
      const w = g.n > 1 ? 0.07 : 0.006, d = add(d0, [rand(-w, w), rand(-w, w), rand(-w, w)]); let far = g.far, hit = null;
      for (const c of s.cops) if (!c.dead) { const k = ray(from, d, add(copAt(c), [0, 0.95, 0]), g.n > 1 ? 0.5 : 0.42); if (k && k < far) { far = k; hit = c; } }
      const car = chaser(), k = car && (!p.f || s.doors.back || p.p[1] > 2) && ray(from, d, car, 1.25); if (k && k < far) { far = k; hit = 'car'; }
      if (car && !hit) for (const n of [-0.8, 0.8]) { const q = land.beside(rv.s - s.chase.gap + 1.6, s.chase.n + n), a = [q.x, land.ground(q.x, q.z) + 0.38, q.z], r = (!p.f || s.doors.back || p.p[1] > 2) && ray(from, d, a, 0.34); if (r && r < g.far) { far = r; hit = 'tyre'; } }
      if (hit === 'car' && g.n === 1) { const q = land.beside(rv.s - s.chase.gap + 1.6, s.chase.n), a = [q.x, land.ground(q.x, q.z) + 0.38, q.z], to = sub(a, from), n = len(to); if (d[1] < (to[1] / n) + 0.012) hit = 'tyre'; }
      if (!hit) { const r = world.castRay(new R.Ray(V(add(from, times(d, 0.3))), V(d)), g.far, true, undefined, groups(0xffff, LAND | HEAVY), undefined, rvBody); if (r) { far = Math.min(far, r.timeOfImpact + 0.3); body = r.collider.parent(); } if (!indoors) for (let w = 0; w < 4; w++) { const k = ray(from, d, wheelPos(w), 0.5); if (k && k < far) { far = k; tyre = w; } } }
      const end = add(from, times(d, hit ? far : Math.min(far, 60))); trace(start, end); shell(from, end); if (tyre >= 0) { burst(tyre, true); tyre = -1; }
      if (!hit && body) { const o = props.find((x) => x.body === body); if (o && body.isDynamic()) { const a = arr(body.linvel()); body.applyImpulseAtPoint(V(times(d, Math.min(90, body.mass() * 2))), V(end), true); void a; if (isCar(o)) { sound('ting', end); o.aside = s.t + 6; o.v0 = Math.max(o.v0, 14); if (!o.scared) { o.scared = 1; sound('horn', end); s.heat = Math.min(100, s.heat + 8); } } } body = null; }
      if (hit === 'tyre') { sound('bang', end); s.chase.angry = 1; hunt.hurt(70, 'tyre', p); if (s.chase) { s.chase.daze = 1.6; s.chase.phase = 'daze'; s.chase.t = 1.6; say('Tyre hit! It wobbles', 1.5); } break; }
      if (hit === 'car') { s.chase.angry = 1; sound('ting', end); hunt.hurt(g.dmg * 0.6, 'shot', p); if (!s.chase) break; }
      else if (hit) hurtCop(hit, g.dmg, p, end);
    }
  };
  // ---------- a deal that goes wrong ----------
  const CREW = [[2.6, 0], [0, 0], [4.9, -1.6], [-2.2, -1.4]], crewAt = ([x, z]) => { const q = land.beside(land.length + 11 - z, x); return [q.x, land.ground(q.x, q.z), q.z]; };
  const warAt = (from, d, far) => s.deal.at && !s.war && !s.over && ['load', 'hand', 'test', 'offer'].includes(s.deal.step) && CREW.some((c) => { const k = ray(from, d, add(crewAt(c), [0, 1, 0]), 0.9); return k && k < far; });
  function startWar(trap) { // trap: they planned it. First they only aim at you
    const d = s.deal; d.ask = null; d.took = 0; if (s.sprung) return; s.sprung = 1; s.war = 1; s.sold.push(...s.rack.splice(0)); for (const it of [...s.items]) if (it.kind === 'duffel') remove(it); const n = s.sold.length, q = n ? s.sold.reduce((a, b) => a + b, 0) / n : 0; d.q = q; d.full ||= Math.round((n * 600 * q ** 1.4) / 10) * 10; d.step = 'war';
    const many = Math.min(5, 2 + (players.length > 2 ? 1 : 0) + (trip > 6 ? 1 : 0) + (war ? 1 : 0)); [[4.9, -1.6], [-2.2, -1.4], [0, -0.6], [6.4, -4], [-4.6, -4.4]].slice(0, many).forEach((c, i) => { const o = officer('guard', 0, crewAt(c)); o.n = i; o.post = o.p; o.hp = i === 2 ? 90 : 120; o.cool = 0.9 + i * 0.5; s.cops.push(o); });
    s.bust = { left: 99, fight: trap ? 0 : 99, aim: trap ? 7 : 0, why: 'war', who: 'guard' }; s.raid = s.chase = null; s.backup = 0; phone(plot.buyer, trap ? 'I thought about it. I take the bag AND the money.' : buyer.war); alarm(trap ? 'AN AMBUSH' : 'GANG WAR', trap ? 'Give up, fight, or grab the money and run to the RV' : 'Fight, or grab the money and run to the RV', 5); sound('alarm', d.at[0]); if (mate) bubble(mate, 'Yo! YO! What did you DO?!', 4);
  }
  function endWar(won) {
    const d = s.deal, m = s.items.find((i) => i.kind === 'money'); s.bust = null; if (won) { if (m) { remove(m); s.warWon = 1; d.step = 'done'; d.offer = Math.round((d.full * 1.25) / 10) * 10; sound('cash'); finish(); return; } d.step = 'case'; d.offer = Math.round((d.full * 1.25) / 10) * 10; d.at[1] = add(crewAt([1.3, -1.6]), [0, 0.95, 0]); say(`THEY ARE DONE! TAKE THE MONEY: $${d.offer.toLocaleString('en')}`, 6); sound('cash'); return; }
    s.cops = []; s.lost = 1; d.offer = Math.round((d.full * 0.25) / 10) * 10; d.step = 'done'; sound('fail'); finish();
  }
  function hurtCop(c, n, p, at) {
    c.hp -= n; c.flinch = 0.25; if (s.bust) s.bust.fight = 7; sound('thud', at || copAt(c)); if (c.hp > 0) return;
    c.dead = 1; c.t = 0; c.hard = n; s.killed++; if (p) { p.stats.fixes++; earn(p, c.who === 'guard' ? 60 : 100); bubble(p, pick(['I liked him.', 'Do not look.', 'He started it!', 'No more questions.']), 3); } say(`${c.name.toUpperCase()} IS DOWN! +$${c.who === 'guard' ? 60 : 100}`, 3); sound('bonk', copAt(c));
  }
  s.throw = (pid, power, dir) => { const p = players.find((q) => q.id === pid); if (!p || p.stun > 0 || s.over || p.id === s.driver) return; p.act++;
    if (p.hold !== null || s.hose?.by === p.id) return release(p, power ? clamp(power, 2, 11) : 0, dir);
    const e = eye(p), d = dir || dirOf(p);
    sound('swing', e);
    if (warAt(e, d, 2.3)) startWar(); if (!p.f || inside(...toRV(e))) { const l = toRV(e), b = toRV(add(e, times(d, 1.1))); for (const [i, o] of GLASS.entries()) if (!s.glass.includes(i) && !(o.door && s.doors[o.door])) { const k = (o.at - l[o.ax]) / ((b[o.ax] - l[o.ax]) || 1e-6); if (k > 0 && k < 1) { const u = o.ax ? 0 : 2, x = l[u] + (b[u] - l[u]) * k, y = l[1] + (b[1] - l[1]) * k; if (x > o.u[0] && x < o.u[1] && y > o.y[0] && y < o.y[1]) { breakGlass(i); bubble(p, pick(['Fresh air!', 'It was dirty anyway.', 'Oops.']), 2.5); } } } }
    for (const c of s.cops) if (!c.dead) { const k = ray(e, d, add(copAt(c), [0, 1, 0]), 0.5); if (k && k < 2.1) hurtCop(c, 26, p); } if (visit.on && len(sub(fromRV(add(visit.cop.p, [0, 1, 0])), e)) < 2.1) visit.fall(5, 1);
    for (const o of players) if (o !== p) { const to = sub(add(worldOf(o), [0, 1, 0]), e), far = len(to); if (far < 2.1 && (to[0] * d[0] + to[1] * d[1] + to[2] * d[2]) / far > 0.6) { const push = add(times(d, 6), [0, 3, 0]); knock(o, o.f ? back(rv.q, push) : push, 1); } }
    for (const b of [...s.items.filter((i) => i.body), ...props.filter((o) => LOOSE[o.kind][3] && LOOSE[o.kind][3] < 100)]) { const to = sub(arr(b.body.translation()), e), far = len(to); if (far < 2 && (to[0] * d[0] + to[1] * d[1] + to[2] * d[2]) / far > 0.7) b.body.applyImpulse(V(times(add(d, [0, 0.4, 0]), b.body.mass() * 5)), true); }
  };
  const EMOTES = [['wave', 'Hey!'], ['thumb', 'Nice!'], ['point', 'Look there!'], ['help', 'HELP!']];
  s.emote = (pid, k) => { const p = who(pid), e = EMOTES[k]; if (!p || !e || p.stun > 0) return; gesture(p, e[0], 1.8); bubble(p, e[1], 2.2); sound('pop', worldOf(p)); if (mate && s.driver !== MATE && k < 2) { gesture(mate, e[0], 1.4); } if (visit.on && p.f) visit.emote(p, e[0]); if (!p.f) deals.emote(p, e[0]); };
  s.rescue = (pid) => { if (pid === s.driver && !s.trouble && Math.abs(rv.speed) < 2 && s.t > (told.rescue || 0)) { told.rescue = s.t + 8; upright('Back on the road!'); } };
  s.horn = (pid) => { if (pid === s.driver) { for (const o of cars) if (o.on && !o.hit && o.dir > 0 && o.s > rv.s && o.s - rv.s < 45) o.aside = s.t + 6; sound('horn', rv.p); } };
  // the lever: to = where to put it, by = one step to the left or right. In M a step is a gear.
  s.shift = (pid, { to, by }) => {
    if (pid !== s.driver) return; const v = Math.abs(rv.speed), at = LEVER.indexOf(rv.lever);
    if (rv.lever === 'M' && (/^[1-5]$/.test(String(to)) || by)) { const g = to ? +to : rv.gear + Math.sign(by); if (g >= 1 && g <= 5) { gearTo(g); return; } if (g > 5) return; }
    const next = LEVER.includes(to) ? to : LEVER[clamp(at + Math.sign(Number(by) || 0), 0, 4)]; if (next === rv.lever) return;
    if ((next === 'P' && v > 1.5) || (next === 'R' && rv.speed > 1.5) || (['D', 'M'].includes(next) && rv.speed < -1.5)) { if (by && next === 'R' && rv.speed > 1.5) say('Stop first, then reverse', 1.6); sound('grind', rv.p); return; }
    rv.lever = next; if (next !== 'M' || at < 3) rv.gear = 1; if (next === 'M' && at === 3) say('MANUAL: X up, Z down', 1.8); sound('lever', rv.p);
  };
  const gearTo = (g) => { if (g === rv.gear) return; rv.gear = g; rv.shift = 0.34; sound('lever', rv.p); };
  // the small games of skill: stirring and weighing. score 0..1
  s.mini = (pid, id, score) => {
    const p = who(pid); if (!p || s.over) return; const t = find(p, id); if (!t?.mini || !near(p, t)) return; score = clamp(Number(score) || 0, 0, 1); const w = worldOf(p); p.act++;
    if (t.mini === 'scan') { const good = score > 0.5; s.scanT = good ? 20 : 8; if (good) { s.heat = Math.max(0, s.heat - 8 - score * 8); raidIn += 10; earn(p, 15); } say(good ? `${p.name} heard the police plans! Heat falls, +$15` : 'Only static…', 2.2); sound(good ? 'ding' : 'fail'); }
    if (t.mini === 'stir') { const pot = s.pot; pot.stir = 0; pot.stirs++; pot.q = Math.max(0.2, pot.q - (1 - score) * 0.13); sound('pour', w); say(score > 0.85 ? 'PERFECT STIR!' : score > 0.5 ? 'Good stir' : 'Lumpy…', 1.6); }
    if (t.mini === 'weigh') { const b = s.table, q = b.q * (0.88 + 0.12 * score); take(p, make('box', null, { q1: q })); if (!--b.left) s.table = null; sound('ding', w); say(score > 0.85 ? 'EXACT! Hide the bag' : score > 0.5 ? 'Close enough. Hide the bag' : 'Sloppy bag…', 1.8); }
  };
  function cookIn(it) { if (!it || s.pot.has.includes(it.kind) || s.pot.fire || s.pot.done) return false; const right = s.recipe[s.pot.has.length] === it.kind; if (!right) { s.pot.q = Math.max(0.2, s.pot.q - 0.14); s.fumes = Math.min(1, s.fumes + 0.3); say('WRONG ORDER! It smells bad. Look at the recipe', 3); sound('fire', fromRV(SPOT.pot)); } s.pot.has.push(it.kind); remove(it); sound('plop', fromRV(SPOT.pot)); if (s.pot.has.length === 3) { s.pot.stir = 1; if (right) say('All in! Now STIR it', 3); } return true; }
  function pack(it, p) { if (s.deal.step === 'hand') { s.sold.push(it.q1); if (p) p.stats.boxes++; remove(it); sound('drop', fromRV(SPOT.rack)); say('One more for the duffel bag', 2); return; } s.rack.push(it.q1); if (p) p.stats.boxes++; remove(it); sound('ding', fromRV(SPOT.rack)); if (s.rush && s.rack.length >= s.rush.need) { s.bonus += s.rush.pay; say(`RUSH ORDER DONE! +$${s.rush.pay}`, 3); sound('cash'); s.rush = null; } else say(s.rack.length === s.goal ? 'ORDER COMPLETE! Extra bags = extra money' : s.rack.length > s.goal ? `Extra bag! ${s.rack.length} hidden` : `Bag ${s.rack.length} of ${s.goal} hidden!`, 2); }
  // ---------- driving ----------
  function drive() {
    const d = players.find((p) => p.id === s.driver), t = s.trouble, f = turn(rv.q, [0, 0, -1]), speed = rv.v[0] * f[0] + rv.v[1] * f[1] + rv.v[2] * f[2], v = Math.abs(speed);
    let steer = 0, gas = 0, brake = 0, auto = !d;
    if (d) { steer = clamp(d.inp.ix, -1, 1); gas = clamp(-d.inp.iz, 0, 1); brake = clamp(d.inp.iz, 0, 1); rv.hand = d.inp.hand ? 1 : 0; if (!d.inp.ix && !d.inp.iz && !rv.hand && s.t < (s.helpT || 0) && rv.lever === 'D') { [steer, gas, brake] = autopilot(speed); gas = Math.max(0, gas); } } // a soft hand-over in the middle of a bend
    else if (s.solo) { [steer, gas, brake] = autopilot(speed); rv.hand = 0; const want = gas < 0 ? 'R' : 'D'; if (rv.lever !== want) { if (v > 1.2) { gas = 0; brake = 1; } else { rv.lever = want; rv.gear = 1; } } gas = Math.abs(gas); }
    else { rv.hand = 0; brake = v > 0.5 ? 0.75 : 1; } // nobody at the wheel: it rolls out and stops
    const stuck = t?.kind === 'mud'; if (stuck) { t.gas = gas > 0.15 || (auto && s.solo && t.step === 1); t.spin = gas > 0.15 && t.step === 0 ? 1 : 0; gas = brake = 0; rv.hand = 0; }
    if (d && rv.s > land.length - 5 && speed > 0.4 && rv.lever !== 'R' && s.deal.step === 'come') { gas = 0; brake = 1; } // never past the buyer
    const flat = t?.kind === 'tire', dead = !!t && ['engine', 'fuel', 'wreck'].includes(t.kind), lot = land.onYard(rv.p[0], rv.p[2]), trail = land.dirt(rv.s) && Math.abs(rv.n) < 9, off = !trail && Math.abs(rv.n) > ROAD + 0.8 && !lot, chains = s.own.includes('chains'), slick = !trail && land.patches.find((o) => Math.abs(rv.s - o.s) < o.long && Math.abs(rv.n - o.n) < o.wide + 1.2), hold = { ice: 0.4, oil: 0.42, puddle: 0.6, sand: 0.8 }[biome.patch];
    const grip = Math.min(1.15, (chains ? Math.max(0.95, biome.grip) : biome.grip) * (1 + 0.07 * (up.tyres || 0))) * (off ? 0.8 : trail ? 0.88 : slick && v > 5 ? (chains ? Math.max(0.85, hold) : hold) : 1);
    rv.on = slick; rv.wet = !!slick; rv.trail = trail;
    if (dead || (flat && (t.step || t.work || v > 4))) gas = 0; if (flat && (t.step || t.work)) brake = 1;
    if (dead && (v < 1.4 || speed < 0)) brake = 1; // broken down on a hill: it must not roll away from the crew
    if (d && !stuck && (rv.lever === 'D' || rv.lever === 'M') && gas < 0.05 && speed < 0.25) brake = Math.max(brake, 0.8); // it holds itself on a hill, also without a foot on the brake
    // the foot on the pedal is never on or off at once
    throttle += clamp(gas - throttle, -3.5 * DT, 1.9 * DT); rv.gas = throttle; rv.brake = brake;
    const L = rv.lever, on = L === 'D' || L === 'M' || L === 'R', ratio = L === 'R' ? BACKWARD : RATIO[rv.gear], along = L === 'R' ? -speed : speed, wheelRpm = Math.max(0, (along / WHEEL_R) * ratio * 9.549);
    rv.shift = Math.max(0, rv.shift - DT); shiftWait = Math.max(0, shiftWait - DT);
    const aimRpm = dead ? 0 : !on || rv.shift > 0 ? IDLE + throttle * 2600 : Math.max(IDLE + throttle * 1300 * Math.max(0, 1 - wheelRpm / 2000), wheelRpm); rv.rpm += (aimRpm - rv.rpm) * (on && rv.shift <= 0 ? 0.25 : 0.07);
    // D changes gear by itself: later with more gas, and down on a hill
    if (L === 'D' && !shiftWait && rv.shift <= 0) { const upAt = 1900 + throttle * 1750, downAt = 1050 + throttle * 1000, after = (wheelRpm * RATIO[rv.gear + 1]) / ratio; if (rv.gear < 5 && wheelRpm > upAt && after > downAt + 120) { gearTo(rv.gear + 1); shiftWait = 0.9; } else if (rv.gear > 1 && wheelRpm < downAt) { gearTo(rv.gear - 1); shiftWait = 0.7; } }
    let force = 0;
    if (on && rv.shift <= 0 && !dead) { force = (torque(rv.rpm) * throttle * ratio * 0.86 * (1 + 0.08 * (up.engine || 0)) * (1 - 0.35 * clamp((s.dmg - 50) / 50, 0, 1))) / WHEEL_R; if (wheelRpm > REDLINE) force = 0; if (throttle < 0.05) { if (along < 1.1 && brake < 0.1 && !rv.hand && L !== 'M' && d) force = 1500; else if (wheelRpm > 900) force = -(wheelRpm / 3000) * ratio * 55; } if (L === 'R') force = -force; }
    if (L === 'R' && v > 5 && speed < 0 && throttle) force = 0;
    const stopHere = L === 'P' || rv.hand || (brake > 0.6 && v < 0.6), angle = -rv.steer * (0.6 / (1 + (v / 9.5) ** 1.5));
    // parked means parked: it holds its place and its heading, until something really hits it
    if (stopHere && v < 0.6 && !stuck && len(rv.v) < 1.2) {
      const yaw = Math.atan2(-f[0], -f[2]), bend = (a) => Math.atan2(Math.sin(a), Math.cos(a)), u = rvBody.linvel(), w = rvBody.angvel(); if (!park || Math.hypot(park.x - rv.p[0], park.z - rv.p[2]) > 0.4 || Math.abs(bend(park.yaw - yaw)) > 0.15) park = { x: rv.p[0], z: rv.p[2], yaw };
      const k = Math.min(1, (park.t = (park.t || 0) + DT) * 4) * 0.5; if (k < 0.5) { park.x = rv.p[0]; park.z = rv.p[2]; park.yaw = yaw; } rvBody.setLinvel({ x: u.x * (1 - k), y: u.y, z: u.z * (1 - k) }, true); rvBody.setAngvel({ x: w.x, y: w.y * (1 - k), z: w.z }, true);
    } else park = null;
    // both hands turn the wheel: fast when you park, calm when you are quick, and it comes back by itself
    const quick = Math.sign(steer) !== Math.sign(rv.steer) || Math.abs(steer) < Math.abs(rv.steer) ? 3.6 : 2.5 / (1 + v * 0.055); rv.steer += clamp(steer - rv.steer, -quick * DT, quick * DT);
    WHEELS.forEach((_, i) => {
      const bad = flat && i === (t.wheel ?? FLAT);
      if (i < 2) car.setWheelSteering(i, angle);
      car.setWheelEngineForce(i, i > 1 && brake < 0.05 && !rv.hand && L !== 'P' ? (DRIVE * force) / 2 : 0); // a wheel that is driven ignores its brake
      car.setWheelBrake(i, brake * 62 * (0.4 + 0.6 * grip) + (L === 'P' || (rv.hand && i > 1) ? 70 : 0) + (bad ? 14 : 0.5));
      car.setWheelFrictionSlip(i, (bad ? 0.7 : 1.7) * grip * (rv.hand && i > 1 && v > 3 ? 0.55 : 1));
      car.setWheelRadius(i, bad && t.step < 4 ? 0.48 : WHEEL_R); car.setWheelSuspensionRestLength(i, stuck ? 0.3 + 0.18 * t.work : 0.48 + (bad ? 0.3 * (t.lift || 0) : 0));
    });
    car.updateVehicle(DT, undefined, groups(RV, LAND | HEAVY));
    if (stuck) { const p = land.beside(rv.s + 5, 0), to = [p.x - rv.p[0], p.z - rv.p[2]], n = Math.hypot(...to) || 1, go = t.pull ? (land.mud.gone / 9) * t.pull : 0, u = rvBody.linvel(), w = rvBody.angvel(); rvBody.setLinvel({ x: u.x + ((to[0] / n) * go - u.x) * 0.12, y: u.y, z: u.z + ((to[1] / n) * go - u.z) * 0.12 }, true); rvBody.setAngvel({ x: w.x, y: w.y * 0.9, z: w.z }, true); }
    // nose against a rail or a rock: keep the gas on and it scrapes free, back towards the road
    const push = d && gas > 0 && (L === 'D' || L === 'M') && !t;
    if (push && speed < 1.2) { if ((wallT += DT) > 6) { wallT = 0; upright('Back on the road!'); } } else if (speed > 3.5 || !push) wallT = Math.max(0, wallT - DT * 3);
    if (wallT > 1.3 && push) {
      const p = land.at(rv.s + 5), err = Math.atan2(Math.sin(p.h - Math.atan2(f[0], -f[2])), Math.cos(p.h - Math.atan2(f[0], -f[2])));
      if (Math.abs(err) < 2) { const q = land.beside(rv.s + 6, 0), to = [q.x - rv.p[0], 0, q.z - rv.p[2]], n = Math.hypot(to[0], to[2]) || 1, u = rvBody.linvel(), w = rvBody.angvel(); rvBody.setAngvel({ x: w.x, y: clamp(-err * 2, -1, 1), z: w.z }, true); rvBody.setLinvel({ x: u.x + ((to[0] / n) * 3.2 - u.x) * 0.12, y: u.y, z: u.z + ((to[2] / n) * 3.2 - u.z) * 0.12 }, true); }
    }
    // the wind, and soft ground beside the road
    rvBody.applyImpulse(V(times(rv.v, -(0.0032 * len(rv.v) + (off ? 0.16 : trail ? 0.012 : 0.004)) * MASS * DT)), true);
  }
  const stopped = new Set(people[0].name ? [] : [0, 1]); let nudge = 0, stopGo = 0;
  const DRIVE = -1; // the nose points to -z
  function autopilot(speed) {
    const t = s.trouble, crew = players[0], out = crew && s.driver === MATE && !crew.f;
    const look = 6 + Math.abs(speed) * 0.62, here = land.nearest(rv.p[0], rv.p[2], 1);
    const trail = land.dirt(here.s + 8); let n = trail ? 0 : Math.abs(land.at(here.s + 14).curve) > 0.02 ? 1.4 : 2.4; if (s.raid && !trail) n = 4;
    const ahead = props.filter((o) => !o.off && o.body && LOOSE[o.kind][3] > 100 && (!isCar(o) || o.hit || o.v < 1)).map((o) => { const q = land.nearest(o.p[0], o.p[2]); return { ds: q.s - here.s, n: q.n }; }).filter((o) => o.ds > 2 && o.ds < 34 && Math.abs(o.n) < 8).sort((a, b) => a.ds - b.ds)[0];
    if (!trail && cars.some((c) => c.on && !c.hit && c.dir < 0 && !apart(c) && c.s > here.s - 6 && c.s - here.s < 52)) n = 3.5; // room for whoever comes the other way
    if (ahead) n = ahead.n > 0 ? Math.max(-3.9, ahead.n - 4.2) : Math.min(3.9, ahead.n + 4.2);
    const aim = land.beside(here.s + look, n), l = toRV([aim.x, rv.p[1], aim.z]);
    let steer = clamp(Math.atan2(l[0], -l[2]) * 2.4, -1, 1), want = trail ? (s.chase ? 11 : 9) : 15; for (let k = 0; k < 40; k += 8) if (land.dirt(here.s + k)) want = Math.min(want, 9.5 + k * 0.12);
    for (let k = 0; k < 60; k += 5) { const c = Math.abs(land.at(here.s + k).curve), safe = Math.sqrt((3.4 * biome.grip) / Math.max(0.004, c)); want = Math.min(want, Math.sqrt(safe * safe + 2 * 2 * Math.max(0, k - 6))); }
    if (s.slide === 1) want = Math.min(want, 7); const near1 = (c) => c.on && !c.hit && !apart(c);
    for (const c of cars) if (near1(c) && c.v >= 1 && c.s > here.s && c.s - here.s < 24 && Math.abs(c.n - rv.n) < 2.6 && !(c.dir > 0 && s.t < c.aside && Math.abs(c.n) > 4.6)) { if (c.dir > 0 && c.s - here.s < 18 && s.t > c.aside + 4) { c.aside = s.t + 6; sound('horn', rv.p); } if (c.dir > 0 && s.t < c.aside) n = -0.6; want = Math.min(want, c.dir > 0 ? Math.max(0, c.v + (c.s - here.s - 11) * 0.5) : 6); }
    if (Math.abs(n) < 1) for (const c of cars) if (near1(c) && c.dir < 0 && c.s > here.s && c.s - here.s < 60) n = 2.2; // not into the other lane now
    { const gap = land.length - 6 - here.s; if (gap < 60) { want = Math.min(want, 1.4 + Math.max(0, gap) * 0.24); if (gap < 0.8 && s.driver === MATE) { stuckT = 0; return [steer * 0.3, 0, 1]; } } }
    // the trip starts calmly: your cousin waits until the first batch is on the stove
    if (!s.go && s.driver === MATE && people[0].name && s.t < (trip === 1 ? 170 : 80) && !(s.pot.has.length === 3 && s.pot.heat && !s.pot.stir)) { stuckT = 0; return [0, 0, 1]; }
    if (!s.go && !told.go && s.driver === MATE && people[0].name) { told.go = true; bubble(mate, 'It cooks. Here we go!', 4); sound('horn', rv.p); }
    if (s.bust && !s.chase && s.driver === MATE) { stuckT = 0; return [steer * 0.3, 0, 1]; }
    if (s.fork) { stuckT = 0; const gap = FORK - 62 - here.s; want = Math.min(want, Math.max(0, gap * 0.3)); return [steer, gap > 1 && speed < want ? 0.6 : 0, gap <= 1 || speed > want + 0.5 ? 1 : 0]; }
    if (s.raid && s.driver === MATE) { stuckT = 0; return [steer, speed > 5 ? 0 : rv.n < 2 ? 0.3 : 0, speed > 5 || rv.n > 2.4 || s.raid.look ? 0.7 : 0]; }
    if (s.chase?.phase === 'side' && s.chase.gap < 3.5 && s.chase.t < 3.4 && !trail && s.driver === MATE) { const c = s.chase, b = land.beside(here.s + 13, clamp(c.n, -4.6, 4.6)), q = toRV([b.x, rv.p[1], b.z]); steer = clamp(Math.atan2(q[0], -q[2]) * 3, -0.75, 0.75); }
    // the hideout: your cousin parks under the net while there is something to cook
    if (people[0].name && s.driver === MATE && !t && !s.chase && !land.route && !told.camped && s.rack.length < s.goal && !(s.fuel < 0.12)) {
      const gap = land.hide.s - here.s; if (gap < 60 && gap > -12) {
        const m = land.hide.side * (gap > 34 ? 1 : 10), a = land.beside(here.s + (gap > 34 ? 12 : 8), m), b = toRV([a.x, rv.p[1], a.z]); steer = clamp(Math.atan2(b[0], -b[2]) * 2.2, -1, 1);
        if (gap < 1 || s.camp) { stuckT = 0; if (!s.camp) { s.camp = { t: 0 }; say('THE HIDEOUT. Nobody finds us here. Cook in peace, or take the wheel', 5); bubble(mate, 'Cook. I watch the trees.', 4); sound('horn', rv.p); } return [steer * 0.3, 0, 1]; }
        want = Math.min(want, gap > 34 ? 6 + (gap - 34) * 0.2 : Math.max(1.6, gap * 0.35)); return [steer, speed < want ? 0.7 : 0, speed > want + 0.6 ? 0.7 : 0];
      }
    }
    // a fuel stop: your cousin pulls in next to the pumps
    if (s.driver === MATE && !t) {
      const o = s.stop ? land.stops[s.stop.i] : land.stops.find((x) => !stopped.has(x.i) && x.s - here.s < 95 && x.s - here.s > 0 && (s.fuel < 0.56 || Math.min(...FOOD.map((f) => s.stock[f])) < 2));
      if (o) {
        const gap = o.s + 1 - here.s, m = o.side * (gap > 44 ? 2.4 : LANE), a = land.beside(here.s + (gap > 44 ? 14 : 9), m), b = toRV([a.x, rv.p[1], a.z]); steer = clamp(Math.atan2(b[0], -b[2]) * 2.2, -1, 1);
        if (gap < 1.2 || s.stop) { stuckT = 0; if (!s.stop) { s.stop = { i: o.i, t: 0 }; stopped.add(o.i); say(has('supplies') ? 'FUEL STOP! Fill up, and get crates from the red pickup' : 'FUEL STOP! Somebody fills the tank', 5); sound('horn', rv.p); } return [steer * 0.3, 0, 1]; }
        want = Math.min(want, gap > 44 ? 8 + (gap - 44) * 0.2 : Math.max(1.6, Math.min(7, gap * 0.42)));
        // the nose is against something: back off with the wheel the other way, then try again
        nudge = nudge > 0 ? nudge - DT : Math.abs(speed) < 0.25 && gap < 40 ? (nudge -= DT) < -1.2 ? 2.6 : nudge : 0; if (nudge > 0) { stopGo += DT; return [speed < -2 ? 0 : -steer || 0.5, speed > -2.2 ? -0.8 : 0, 0]; }
        if ((stopGo += DT) > 40) stopped.add(o.i); return [steer, speed < want ? 0.7 : 0, speed > want + 0.6 ? 0.7 : 0];
      }
      stopGo = 0;
    }
    if (s.driver !== MATE) return [steer, speed < want ? 0.8 : 0, speed > want + 2 ? 0.5 : 0];
    if (['tire', 'engine', 'fuel', 'mud', 'wreck'].includes(t?.kind)) return [steer, 0, 1];
    if (s.vent) want = Math.min(want, 5);
    if (t) stuckT = 0;
    if (out && !t) { stuckT = 0; if ((waitT += DT) > 6) { waitT = 0; sound('horn', rv.p); } return [steer, 0, 1]; }
    if (!out) waitT = 4;
    if (here.s > bestS + 4) { bestS = here.s; stuckT = 0; } else stuckT += DT;
    if (stuckT > 11) { stuckT = 0; upright('Shaken loose!'); }
    if (stuckT % 7 > 4) return [-steer, -1, 0];
    return [steer, speed < want ? 0.8 : 0, speed > want + 2 ? 0.5 : 0];
  }
  function upright(why) {
    const p = land.beside(clamp(rv.s + 3, 0, land.length - 5), 0); if (s.trouble) s.trouble.lift = 0;
    // whatever the RV was hanging on is cleared away
    for (const o of props) if (o.body && !o.off && Math.hypot(o.p[0] - p.x, o.p[2] - p.z) < 15) { if (isCar(o)) carOff(o); else { world.removeRigidBody(o.body); o.body = null; o.kind = 'gone'; } }
    rvBody.setTranslation({ x: p.x, y: p.y + 1.5, z: p.z }, true); rvBody.setRotation(Q(yawQ(-p.h)), true); rvBody.setLinvel({ x: 0, y: 0, z: 0 }, true); rvBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    for (const it of s.items) if (it.body && it.f) it.body.setTranslation(V(add([p.x, p.y + 1.5, p.z], turn(yawQ(-p.h), [0, 1, 1]))), true);
    rv.p = arr(rvBody.translation()); rv.q = qarr(rvBody.rotation()); rv.v = [0, 0, 0]; rvWas = { p: rv.p, q: rv.q };
    rv.steer = 0; throttle = 0; flipT = 0; say(why); sound('horn');
  }

  // ---------- fuel ----------
  function fuel() {
    for (const o of land.stops) { if (rv.s > o.s + 30) stopped.add(o.i); if (!told[`b${o.i}`] && Math.abs(rv.s - o.s) < 45 && has('supplies') && !crisis() && !(s.call?.t > 1)) { told[`b${o.i}`] = true; phone('bones', 'Red pickup, next to the pumps. Your crates are on it. Quick.'); } }
    if (Math.abs(rv.speed) > 0.5) s.fuel = Math.max(0, s.fuel - (Math.abs(rv.speed) * DT * (0.75 + 0.35 * Math.abs(rv.gas))) / 2100);
    if (s.fuel < 0.2 && !told.low) { told.low = true; say('FUEL IS LOW! Stop at the next pump', 3.5); sound('fail'); } if (s.fuel > 0.3) told.low = false;
    if (s.fuel <= 0 && !s.trouble) { s.trouble = { kind: 'fuel', s: rv.s, i: -1, step: 0, work: 0, spin: 0 }; trouble0 = s.t; alarm('OUT OF FUEL', 'Use the fuel can, outside on the left'); sound('fail', rv.p); }
    for (const p of players) p.fast = Math.max(0, p.fast - DT);
    const h = s.hose, p = h && who(h.by); if (h && !p) s.hose = null;
    if (p) {
      if (p.id === s.driver || (p.f && inside(...p.p)) || len(sub(worldOf(p), h.at)) > 17) { s.hose = null; say('The hose snapped back', 2); sound('swing', h.at); }
      else if (p.on === 'cap' && s.fuel < 1 && Math.abs(rv.speed) < 1.2 && near(p, { f: 1, c: SPOT.cap, r: 0.45 })) {
        const n = Math.min(1 - s.fuel, DT * 0.13); s.fuel += n; earn(p, -n * 100); if (Math.random() < 0.1) sound('pour', fromRV(SPOT.cap));
        if (s.trouble?.kind === 'fuel' && s.fuel > 0.12) { s.trouble = null; say('It runs again!', 2.5); }
        if (s.fuel >= 0.999) { s.fuel = 1; s.can = 1; p.stats.fixes++; say('TANK FULL! Fuel can filled too', 3); sound('ding'); }
      }
    }
    if (s.stop) { // your cousin waits, but not forever
      const c = s.stop, crew = players[0], home = !crew || (crew.f && !s.hose); c.t += DT; if (!home) c.out = true;
      if (c.t > 26 && !c.warn && s.fuel < 0.9 && !s.hose) { c.warn = true; s.fuel = 1; s.can = 1; s.bonus -= 80; say('Jonesy filled the tank. Team paid $80', 3); sound('ding'); }
      if (home && s.fuel > 0.9 && c.t > (c.out ? 4 : 30)) c.go = (c.go || 0) + DT; else c.go = 0;
      if (c.go > 2.5 || (home && c.t > 45)) { s.stop = null; say('Back on the road!', 2.5); sound('horn', rv.p); }
      else if (!home && c.t > 60 && c.t % 9 < DT) sound('horn', rv.p);
    }
  }

  // ---------- breakdowns ----------
  let pour = 0, mending = false;
  function troubles() {
    if (s.dmg >= 100 && !told.wreck && !s.trouble && s.deal.step === 'come' && !s.chase && !s.bust) { told.wreck = true; /* once per trip is enough */ s.trouble = { kind: 'wreck', s: rv.s, i: -1, step: 0, work: 0, spin: 0, lift: 0 }; trouble0 = s.t; alarm('THE ENGINE GIVES UP', 'Too many crashes. Repair it in front, with the wrench'); sound('bang', rv.p); }
    if (s.dmg > 0 && Math.abs(rv.speed) < 1.2 && s.trouble?.kind !== 'engine') { const n = players.filter((p) => p.on === 'hood' && held(p)?.kind === 'wrench' && p.stun <= 0 && near(p, { f: 1, c: SPOT.hood, r: 0.8 })); if (n.length && (s.dmg >= 30 || mending)) { mending = true; const was = s.dmg; s.dmg = Math.max(0, s.dmg - DT * 15 * n.length); if (Math.floor(was / 5) !== Math.floor(s.dmg / 5)) sound('nut', fromRV(SPOT.hood)); if (!s.dmg) { mending = false; for (const p of n) { p.stats.fixes++; earn(p, 40); } say('GOOD AS OLD! +$40', 2.5); sound('ding'); } } else if (!n.length) mending = false; }
    if (!s.trouble && s.can && players.some((p) => p.on === 'cap' && held(p)?.kind === 'gas' && near(p, { f: 1, c: SPOT.cap, r: 0.45 }))) { if ((pour += DT / 3) >= 1) { pour = 0; s.can = 0; s.fuel = Math.min(1, s.fuel + 0.35); say('+35% fuel. The can is empty now', 2.5); sound('ding'); } }
    if (!s.trouble) {
      const i = land.troubles.findIndex((t, k) => !done.has(k) && rv.s > t.s);
      if (i < 0) return;
      const t = land.troubles[i];
      if (!has('trouble') || rv.s > t.s + 260) return void done.add(i); if (!quietNow() || s.stop || s.hose || land.onYard(rv.p[0], rv.p[2])) return;
      s.trouble = { kind: t.kind, s: t.s, i, step: 0, work: 0, spin: 0, lift: 0 }; trouble0 = s.t;
      if (t.kind === 'tire') { rvBody.applyImpulse(V(turn(rv.q, [0, MASS * 1.6, 0])), true); sound('bang', rv.p); } else sound('fail', rv.p);
      alarm(...({ tire: ['FLAT TYRE', 'Stop. Then change the wheel outside, back left'], engine: ['ENGINE TOO HOT', 'Stop. Then pour water in at the front'], fuel: ['OUT OF FUEL', 'Use the fuel can, outside on the left'] }[t.kind]));
    }
    if (s.trouble?.kind === 'mud') return mudNow();
    const t = s.trouble, busy = (id) => players.filter((p) => p.on === id && p.stun <= 0 && ((x) => x && x.hold && near(p, x))(targets(view(), viewOf(p)).find((x) => x.id === id && !x.info)));
    const fixed = (text) => { done.add(t.i); for (const p of players) if (p.on) p.stats.fixes++; s.trouble = null; say(text, 3); sound('ding'); if (s.t - trouble0 < 45) s.bonus += 50; };
    // a wheel is changed properly: jack, nuts, wheel off, wheel on, nuts, jack
    if (t.kind === 'tire' && ![2, 3].includes(t.step)) {
      const n = busy('wheel').length, W = wheelAt(t), old = Math.floor(t.work * 5); if (n) t.work += (DT * n) / [2.2, 2.8, 1, 1, 2.8, 1.5][t.step];
      if (t.step === 0) t.lift = Math.min(1, t.work); if (t.step === 5) t.lift = Math.max(0, 1 - t.work);
      if (n && Math.floor(t.work * 5) !== old) sound(t.step % 5 ? 'nut' : 'ratchet', fromRV(W));
      if (t.work >= 1) { t.work = 0; if (t.step === 5) { fixed('WHEEL CHANGED! GO GO GO!'); if (!s.items.some((i) => i.kind === 'tire')) goHome(make('tire')); } else { t.step++; say({ 1: 'It is up! Unscrew the nuts with the wrench', 2: 'All 5 nuts are off. Pull the wheel off', 5: 'Tight! Let the jack down' }[t.step], 3); sound('ding', rv.p); } }
    }
    if (t.kind === 'wreck' && s.dmg < 45) fixed('IT RUNS AGAIN! More or less');
    if (t.kind === 'engine') { if (busy('hood').length) { t.work += DT / 3; if (Math.random() < 0.12) sound('pour', fromRV(SPOT.hood)); } if (t.work >= 1) fixed('ENGINE COOLED! GO!'); }
    if (t.kind === 'fuel') { if (busy('cap').length) { t.work += DT / 3; if (Math.random() < 0.12) sound('pour', fromRV(SPOT.cap)); } if (t.work >= 1) { s.can = 0; s.fuel = Math.min(1, s.fuel + 0.35); fixed('FUEL IS IN! Fill up at the next pump'); } }
  }

  // the mud on the mountain trail: hook the winch to the post and pull. Pushing and gas make it faster
  function mudNow() {
    const t = s.trouble, r = s.rope, p = r?.by !== undefined && who(r.by), at = (id) => players.filter((q) => q.on === id && q.stun <= 0 && near(q, { f: 1, c: SPOT[id], r: 0.8 })).length;
    if (p && ((p.f && inside(...p.p)) || p.stun > 0 || len(sub(worldOf(p), fromRV(SPOT.hook))) > 24)) { s.rope = null; say('The rope snapped back to the winch', 2); }
    if (t.step === 0) return; const w = at('hook'), n = at('push'); t.pull = w || t.gas ? 1 + (w && t.gas ? 0.35 : 0) + n * 0.4 : n * 0.3; if (t.pull && Math.random() < 0.09) sound(n && Math.random() < 0.4 ? 'dirt' : 'ratchet', fromRV(SPOT.hook));
    if ((t.work += (DT / 9) * t.pull) >= 1) { for (const q of players) if (q.on) q.stats.fixes++; s.trouble = null; s.rope = null; s.bonus += 100; say('OUT OF THE MUD! +$100', 3); sound('cash'); sound('horn', rv.p); }
  }

  // ---------- other cars: they keep to their lane, brake for you, and fly when you hit them ----------
  const cars = Array.from({ length: s.solo && !people[0].name ? 0 : biome.cars }, (_, i) => { const o = prop(`car${i % 3}`, [0, -500 - i * 9, 0], [0, 0, 0, 1]); o.body.setGravityScale(0, true); o.body.setEnabled(false); return Object.assign(o, { off: true, on: false, hit: false, back: 6 + i * 5 }); });
  // on the mountain trail the cars of the highway are somewhere else. They always take the highway (way 1)
  const apart = (o) => !land.route && rv.s > FORK + 20 && rv.s < JOIN && o.s < JOIN;
  const carOff = (o) => { o.on = false; o.off = true; o.hit = false; o.back = rand(2, 9); o.body.setEnabled(false); };
  function traffic() {
    for (const o of cars) {
      if (!o.on) {
        if (o.body.isEnabled() || s.trouble || s.stop || (o.back -= DT) > 0) continue;
        o.dir = Math.random() < 0.62 ? -1 : 1; o.s = rv.s + rand(135, 175); o.v0 = o.dir < 0 ? rand(8, 12) : rand(6.5, 9); o.v = o.v0; o.lane = o.dir < 0 ? -2.9 : 2.9; o.n = o.lane; o.near = 99; o.aside = 0;
        if (o.s > land.length - 70 || [-1, 0, 1].some((k) => land.dirt(o.s + k * 40, 1)) || apart(o) || (o.dir > 0 && land.dirt(o.s + 300, 1)) || cars.some((c) => c !== o && c.on && Math.abs(c.s - o.s) < 22) || land.troubles.some((t, k) => !done.has(k) && Math.abs(t.s - o.s) < 90)) { o.back = 2; continue; }
        const p = land.beside(o.s, o.n, 1); o.on = true; o.off = false; o.h = p.h; o.body.setEnabled(true); o.body.setGravityScale(0, true); o.p = o.p0 = [p.x, p.y + 0.75, p.z]; o.q = o.q0 = yawQ(-p.h + (o.dir < 0 ? Math.PI : 0)); o.body.setTranslation(V(o.p), true); o.body.setRotation(Q(o.q), true); o.want = null; o.fresh = true;
      }
      const d = o.s - rv.s;
      if (o.hit) { if ((o.hitT += DT) > 12 || Math.abs(d) > 70) carOff(o); continue; }
      const now = arr(o.body.translation());
      if (o.want && len(sub(now, o.want)) > (len(sub(now, rv.p)) < 11 || cars.some((c) => c !== o && c.on && len(sub(c.p, now)) < 6) ? 0.1 : 0.7)) { // somebody hit it
        o.hit = true; o.hitT = 0; o.body.setGravityScale(1, true); sound('bang', now);
        if (len(sub(now, rv.p)) < 11) { earn(atWheel(), -50); s.heat = Math.min(100, s.heat + 12); say('YOU HIT A CAR! -$50, and people talk', 2.2); const a = sub(now, rv.p), n = Math.hypot(a[0], a[2]) || 1; o.body.applyImpulse(V([(a[0] / n) * 1800, 2600, (a[2] / n) * 1800]), true); o.body.applyTorqueImpulse(V([rand(-700, 700), rand(-900, 900), rand(-700, 700)]), true); sound('horn', now); }
        continue;
      }
      if (d < -60 || d > 260 || o.s > land.length - 45 || o.s < 5 || land.dirt(o.s, 1) || (apart(o) && len(sub(now, rv.p)) > 90)) { carOff(o); continue; }
      // look ahead: things on the road, other cars, people, and the RV itself
      let go = o.v0, n = s.t < o.aside ? 5.2 : o.lane; const ahead = (x) => (x - o.s) * o.dir;
      for (const b of props) if (b !== o && b.body && !b.off && LOOSE[b.kind][3] > 100) { if (Math.abs(b.p[0] - now[0]) + Math.abs(b.p[2] - now[2]) > 40) continue; const q = isCar(b) && !b.hit ? b : land.nearest(b.p[0], b.p[2]), a = ahead(q.s); if (a < 1 || a > 24) continue; if (isCar(b)) { if (Math.abs(q.n - o.n) < 2.4 && b.dir === o.dir && !(o.stall > 4)) go = Math.min(go, Math.max(0, (a - 8) * 0.7)); } else if (Math.abs(q.n - n) < 2.3) { n = q.n > 0 ? q.n - 2.7 : q.n + 2.7; go = Math.min(go, 6); } }
      const mine = apart(o) ? -1 : ahead(rv.s); if (mine > 0 && mine < 26 && Math.abs(rv.n - o.n) < 3.1 && (Math.abs(rv.speed) < 3 || o.dir > 0)) go = Math.min(go, Math.max(0, (mine - 9.5) * 0.7));
      for (const p of players) if (!p.f && Math.hypot(p.p[0] - now[0], p.p[2] - now[2]) < 12) go = 0;
      if (o.dir < 0 && mine > 0 && mine < 55 && Math.abs(rv.n - o.n) < 5.2) { n = -4.9; go = Math.min(go, 6); if (!o.beep) { o.beep = true; sound('horn', now); } } else if (mine < 0) o.beep = false; // oncoming, and you are on their side: they swerve
      if (s.t < o.aside) go *= 0.7;
      o.stall = o.v < 0.6 && !s.trouble ? (o.stall || 0) + DT : o.stall > 4 && o.stall < 7 ? o.stall + DT : 0;
      if (o.stall > 4) { go = Math.max(go, 3); if (o.stall > 9 && Math.abs(d) > 25) { carOff(o); continue; } }
      o.v += clamp(go - o.v, -9 * DT, 4 * DT); o.s += o.v * o.dir * DT; o.n += clamp(n - o.n, -2.4 * DT, 2.4 * DT);
      const p = land.beside(o.s, o.n, 1), at = land.at(o.s, 1), goalP = [p.x, at.y + 0.75, p.z], pitch = Math.atan(at.slope) * o.dir;
      o.body.setLinvel(V(times(sub(goalP, now), 1 / DT)), true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); o.body.setRotation(Q(mul(yawQ(-p.h + (o.dir < 0 ? Math.PI : 0)), [Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2)])), true); o.want = goalP;
      // so close, and still not touched
      if (o.dir < 0 && !apart(o) && Math.abs(d) < 5) o.near = Math.min(o.near, Math.abs(o.n - rv.n)); else if (d < -6 && o.near < 3.7 && !o.paid) { o.paid = true; if (rv.speed > 8 && players.some((q) => q.id === s.driver)) { earn(atWheel(), 25); s.driveCash += 25; say('CLOSE ONE! +$25', 1.3); sound('coin', rv.p); } }
      if (d > 20) o.paid = false;
    }
  }
  // ---------- the police, the rivals and the phone ----------
  const smells = () => s.pot.has.length === 3 && !s.pot.done && s.pot.temp > 90;
  s.checks = () => [['Stove off', !s.pot.heat && !s.pot.fire], ['Bookshelf closed', !s.panel], ['Gas masks off', everyone().every((p) => !p.mask)], ['Guns on the wall', s.items.every((i) => !GUNS[i.kind] || i.home)], ['No blue stuff around', !s.items.some((i) => ['box', 'slab', 'tray'].includes(i.kind) && i.f)], ['RV stands still', Math.abs(rv.speed) < 1]];
  const boss = (n, who) => { s.chase = hunt.start({ who, gap: 62, hp: who === 'swat' ? 300 : 190, angry: who !== 'plum' ? 1 : 0, cool: 3, slow: 0, out: 0, shots: 0, speed: land.dirt(rv.s) ? 6 : 11, safe: 0, need: who === 'dent' ? 26 : 20, left: 75 }); };
  // three inspectors, one after the other. What they must never see is a working lab
  const INSPECTOR = ['plum', 'prune', 'quince'], cop = () => INSPECTOR[Math.min(2, fallen)]; let fallen = 0;
  const LAB = { 'Stove off': 'That pot is GLOWING!', 'Bookshelf closed': 'Bags of Blue! Behind the books!', 'Gas masks off': 'Gas masks? This is a LAB!', 'Guns on the wall': 'GUN! Drop it!' };
  const CHASED = 'Push them off the road, throw things at them out of the back, or be faster';
  const officer = (who, f, p) => ({ id: nextId++, who, name: PEOPLE[who][0], f, p, yaw: 0, hp: who === 'swat' ? 130 : 180, cool: 1.5, flinch: 0, dead: 0, t: 0, move: 0, shots: 0 });
  function bust(why) { // the inspector found the lab: his gun comes out
    const q = s.raid, c = officer(cop(), 1, visit.cop?.p || [0.1, 0, q.look ? -1 : -2.7]); c.p = [clamp(c.p[0], -0.4, 1.2), 0, clamp(c.p[2], -3, 2.2)]; visit.end(); s.raid = null; s.cops.push(c); s.bust = { left: 11, fight: 0, why, who: c.who };
    phone(c.who, LAB[why] || 'Hands up! All of you!'); say(why === 'fight' ? 'HE HAS HAD ENOUGH! Hands up, or fight' : 'HE FOUND THE LAB! Hands up, or fight', 4); sound('alarm', fromRV(c.p)); sound('siren');
  }
  function openFire() { bust('fight'); s.bust.fight = 7; }
  // arrested: they take what they find, and let you go on bail. Gangs simply rob you
  function busted(who) {
    const gang = who === 'dent', lost = gang ? Math.min(2, s.rack.length) : Math.ceil(s.rack.length / 2); for (let i = 0; i < lost; i++) s.rack.pop(); s.bonus -= gang ? 150 : 300; if (!gang) { Object.assign(s.pot, { has: [], cook: 0, done: 0, heat: 0, temp: 40, q: 1, psi: 0, stir: 0, stirs: 0, fire: 0 }); s.table = null; }
    s.cops = s.cops.filter((c) => c.dead); s.bust = s.chase = null; s.backup = 0; raidIn = 110; s.heat = 25; for (const p of players) { if (!p.stun) gesture(p, 'up', 3); p.hp = 100; } shutSide();
    say(gang ? `ROBBED! -$150${lost ? ` and ${lost} bags` : ''}` : `BUSTED! Bail costs $300${lost ? `, ${lost} bag${lost > 1 ? 's' : ''} gone` : ''}, and the pot is empty`, 5); s.jail = (s.jail || 0) + 1; sound('fail');
  }
  const shutSide = () => { s.doors.side = 0; doors.side.setEnabled(true); sound('door', fromRV(SPOT.side)); };
  function hurt(p, n) {
    if (p.stun > 0 || p.id === MATE) return; p.hp -= n; p.hurt = 5; sound('thud', add(worldOf(p), [0, 1, 0])); if (p.hp > 0) return;
    p.hp = 100; if (p.id === s.driver) return; release(p, 1); stand(p); p.safe = 0; p.stun = 6; p.stats.bonk++; p.knock = { n: p.knock.n + 1, v: [0, 1, 0], t: 6 }; say(`${p.name.toUpperCase()} IS DOWN!${s.solo ? '' : ' Help them up (E)'}`, 3); sound('bonk', worldOf(p));
  }
  function shootout() {
    for (const p of players) { p.hurt = Math.max(0, p.hurt - DT); if (!p.hurt) p.hp = Math.min(100, p.hp + DT * 14); }
    if (s.backup > 0 && !s.trouble && !s.stop && !s.hose && !s.raid && !s.chase && s.deal.step === 'come' && (s.backup -= DT) <= 0) { s.backup = 0; if (s.backWho) { boss(1, 'plum'); phone(s.backWho, 'You threw me out?! NOBODY throws me out!'); alarm('HE IS BACK', CHASED); s.backWho = ''; } else { boss(1, 'swat'); phone('swat', 'Officer down! Stop that RV!'); alarm('ARMED POLICE', CHASED); } sound('siren'); }
    const alive = s.cops.filter((c) => !c.dead), side = fromRV([3.2, 0, -3]);
    for (const c of [...s.cops]) {
      c.t += DT; c.move = 0; c.flinch = Math.max(0, c.flinch - DT); if (c.dead) { if (c.t > 9) s.cops.splice(s.cops.indexOf(c), 1); continue; }
      const here = copAt(c), up = players.filter((p) => p.stun <= 0), crew = up.filter((p) => p.id !== s.driver), aim = (crew.length ? crew : up).sort((a, b) => (GUNS[held(b)?.kind] ? 1 : 0) - (GUNS[held(a)?.kind] ? 1 : 0) || len(sub(worldOf(a), here)) - len(sub(worldOf(b), here)))[0];
      if (c.arrest) { // he wants to catch somebody, and he runs
        const out = up.filter((p) => !p.f), q = out.sort((a, b) => len(sub(worldOf(a), c.p)) - len(sub(worldOf(b), c.p)))[0], goal = q ? q.p : side, d = [goal[0] - c.p[0], goal[2] - c.p[2]], far = Math.hypot(...d); if (far > 0.9 && !c.flinch) { c.p = [c.p[0] + (d[0] / far) * 3.5 * DT, 0, c.p[2] + (d[1] / far) * 3.5 * DT]; c.move = 3.5; } c.p[1] = land.ground(c.p[0], c.p[2]); c.yaw = Math.atan2(-d[0], -d[1]);
        if (q && far < 1.3 && (c.grab = (c.grab || 0) + DT) > 0.25) { c.grab = -3; const it = held(q); release(q, 2); knock(q, [d[0], 3, d[1]], 2.2); say(`${q.name.toUpperCase()} IS CAUGHT!${it?.kind === 'money' ? ' The money!' : ''}`, 2.5); } continue;
      }
      if (c.who === 'guard') { // he moves from one side to the other and keeps his distance
        c.near = true; c.mag ??= 4; if (c.load > 0) { c.load -= DT; if (c.load <= 0) c.mag = 4 + Math.floor(Math.random() * 3); } const q = aim ? worldOf(aim) : c.p, to = sub(q, c.p), n = Math.hypot(to[0], to[2]) || 1, side = Math.sin(s.t * 0.9 + c.n * 2.1), pull = n > 11 ? 1 : n < 4.5 ? -1 : 0, home = sub(c.post, c.p), go = [(-to[2] / n) * side * 1.5 + (to[0] / n) * pull * 1.9 + home[0] * 0.12, 0, (to[0] / n) * side * 1.5 + (to[2] / n) * pull * 1.9 + home[2] * 0.12], v = s.bust?.aim > 0 || c.load > 0 ? 0 : Math.min(2.6, len(go)); if (v > 0.5 && !c.flinch) { const k = (v / len(go)) * DT, p2 = add(c.p, times(go, k)), l = toRV(p2); if (!(Math.abs(l[0]) < 2.6 && l[2] > -7.9 && l[2] < 6)) { c.p = p2; c.move = v; } } c.p[1] = land.ground(c.p[0], c.p[2]);
      } else if (!c.f) { // on foot, along the RV to the side door
        const i = alive.indexOf(c), goal = add(side, times(turn(rv.q, [0, 0, 1]), i * 1.5)), d = sub(goal, c.p), far = Math.hypot(d[0], d[2]); if (far > 0.5) { c.p = [c.p[0] + (d[0] / far) * 3.1 * DT, 0, c.p[2] + (d[2] / far) * 3.1 * DT]; c.move = 3.1; } c.p[1] = land.ground(c.p[0], c.p[2]); c.near = far < 2;
      } else { // he keeps his distance inside the RV
        c.near = true; for (const p of players) if (p.f && p.stun <= 0 && inside(p.p[0], p.p[1] + 0.1, p.p[2])) { const z = c.p[2] - p.p[2], far = Math.hypot(c.p[0] - p.p[0], z); if (far < 1.5) { const s1 = z > 0.05 || (Math.abs(z) <= 0.05 && p.p[2] < 0) ? 1 : -1; c.p = [clamp(c.p[0] + (0.05 - c.p[0]) * DT * 3, -0.5, 0.5), 0, clamp(c.p[2] + s1 * 1.7 * DT, -3.1, 3.6)]; c.move = 1.7; } }
      }
      const look = c.move && !c.f && c.who !== 'guard' ? sub(side, c.p) : aim ? (c.f && aim.f ? sub(aim.p, c.p) : sub(worldOf(aim), here)) : [0, 0, -1], lk = c.f && aim && !aim.f ? back(rv.q, look) : look, want = Math.atan2(-lk[0], -lk[2]); c.yaw += Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw)) * Math.min(1, DT * 7);
      const armed = aim && GUNS[held(aim)?.kind]; if (armed && s.bust) s.bust.fight = Math.max(s.bust.fight, 2);
      if (s.bust?.fight > 0 && aim && !(c.load > 0) && (c.cool -= DT) <= 0) {
        c.cool = rand(0.9, 1.5); c.shots++; if (c.who === 'guard' && --c.mag <= 0) { c.load = 1.9; } const at = add(worldOf(aim), [0, 1, 0]), gun = add(here, [0, 1.25, 0]), far = len(sub(at, gun)), luck = 0.5 * (aim.move > 1.2 ? 0.55 : 1) * (c.f === aim.f ? 1 : 0.5) * clamp(1.4 - far / 22, 0.3, 1) * (c.flinch ? 0.4 : 1) * (c.who === 'guard' ? (aim.f && inside(...aim.p) ? 0.5 : 0.8) : 1), ok = Math.random() < luck;
        sound('shot', gun); trace(gun, ok ? at : add(at, [rand(-1, 1), rand(-0.3, 0.9), rand(-1, 1)])); if (!c.f) shell(gun, add(at, ok ? [0, 0, 0] : times(sub(at, gun), 0.3))); if (ok) hurt(aim, c.who === 'guard' ? 13 : c.who === 'dent' ? 18 : 24);
      }
    }
    if (!s.bust) return; if (s.bust.aim > 0 && ((s.bust.aim -= DT) <= 0 || alive.length < s.cops.length)) { s.bust.aim = 0; s.alarm = null; s.bust.fight = 99; say('THEY SHOOT! Take cover', 2.5); } if (s.bust.who === 'guard') { if (!alive.length) endWar(true); else if (players.length && players.every((p) => p.stun > 0)) endWar(false); else if (!(s.bust.aim > 0) && !s.items.some((i) => i.kind === 'money') && (s.bust.long = (s.bust.long || 0) + DT) > 100) { say('THEY TAKE THE MONEY AND LEAVE', 4); endWar(false); } return; } const b = s.bust; b.fight = Math.max(0, b.fight - DT);
    if (!alive.length) { const gang = b.who === 'dent'; s.bust = null; if (s.chase?.out) s.chase = null; shutSide(); raidIn = 100; if (gang) { s.heat = Math.max(0, s.heat - 10); say('THE TWINS ARE DONE FOR!', 3); } else { if (INSPECTOR.includes(b.who)) { fallen++; s.backup = 12; } s.heat = b.who === 'swat' ? 40 : 90; say(b.who === 'swat' ? 'ALL CLEAR. Drive!' : 'GO! MORE POLICE WILL COME', 4); } return; }
    if (players.length && players.every((p) => p.stun > 0 || (players.length > 1 && p.id === s.driver))) return busted(b.who);
    if (!b.fight && alive.some((c) => c.near) && (b.left -= DT) <= 0) busted(b.who);
  }
  // the car behind you: it comes close, its crew shoots when the fight is on, and they get out when you stop
  function pursuit() {
    const q = s.chase, v = Math.abs(rv.speed);
    if (q.out) { if (Math.hypot(rv.p[0] - q.at[0], rv.p[2] - q.at[2]) > 22) { s.cops = s.cops.filter((c) => c.dead); s.bust = null; q.gap = 30; q.out = 0; q.slow = 0; say('THEY ARE BACK IN THE CAR! DRIVE!', 3); } return; }
    hunt.step(); if (s.chase !== q) return;
    if (q.angry && !q.daze && q.gap < 24 && (q.cool -= DT) <= 0) { q.cool = rand(1.5, 2.6); const from = add(chaser(), [0, 0.4, 0]), l = players.filter((p) => p.id !== s.driver && p.stun <= 0 && (!p.f || (s.doors.back && p.p[2] > 0.5) || p.p[1] > 2)), p = Math.random() < 0.32 && pick(l); sound('shot', from); trace(from, p ? add(worldOf(p), [0, 1, 0]) : fromRV([rand(-1.6, 1.6), rand(0.4, 2.4), 5.1])); { const at = p ? add(worldOf(p), [0, 1, 0]) : fromRV([rand(-1.6, 1.6), rand(0.4, 2.4), 2]); shell(from, at); } if (p) hurt(p, 17); else { sound('ting', fromRV([0, 1, 5])); wear(1.2); if (Math.random() < 0.3) breakGlass(Math.floor(rand(1, GLASS.length))); if (has('trouble') && !told.burst && q.shots > 3 && Math.random() < (q.who === 'dent' ? 0.22 : 0.1)) { told.burst = true; burst(pick([2, 3])); } } q.shots = (q.shots || 0) + 1; }
    q.slow = v < 2 && q.gap < 15 ? q.slow + DT : 0;
    if (q.slow > 2.5) { q.out = 1; q.at = [...rv.p]; const n = q.who === 'plum' ? 1 : 2; for (let i = 0; i < n; i++) { const p = fromRV([3.3, 0, 8 + i * 1.6]); p[1] = land.ground(p[0], p[2]); s.cops.push(officer(q.who === 'plum' ? cop() : q.who, 0, p)); } s.bust = { left: 11, fight: q.angry ? 5 : 0, why: 'stopped', who: q.who === 'plum' ? cop() : q.who }; say(q.who === 'dent' ? 'THE TWINS GET OUT! Fight or drive away' : 'POLICE OUTSIDE! Hands up, fight, or drive away', 4.5); sound('door', rv.p); }
  }
  function onTheRoad() {
    if (s.chase) pursuit(); shootout();
    if (s.call && !s.alarm && (s.call.t -= DT) <= 0) s.call = { n: s.call.n, t: 0 };
    if (war && !told.war && rv.s > 120 && !crisis() && !(s.call?.t > 1)) { told.war = true; phone(plot.buyer, pick(['Last time you shot my men. Today I brought more of them. Be polite.', 'I did not forget last time. Smile, and we stay friends.'])); }
    const c = plot.calls.findIndex((q, i) => !told[`c${i}`] && rv.s >= q[0] - 15); if (c >= 0 && !(s.call?.t > 1) && (!crisis() || s.deal.step !== 'come')) { told[`c${c}`] = true; phone(plot.calls[c][1], plot.calls[c][2]); }
    if (rv.s > FORK - 118 && rv.s < FORK && !s.stop && !told.fork) { told.fork = true; const side = land.forkDir > 0 ? 'RIGHT' : 'LEFT', other = land.forkDir > 0 ? 'LEFT' : 'RIGHT'; if (s.solo && s.driver === MATE) { s.fork = { t: 0 }; if (trip === 1) { s.fork = null; say('UP THE MOUNTAIN! Look out of the window', 4); } else { bubble(mate, 'You pick the road. Take the wheel!', 6); alarm('THE ROAD SPLITS', 'Take the wheel and choose: mountain or highway', 6); } } else if (trip === 1) say(`Keep ${side}: up the mountain`, 6); else alarm('THE ROAD SPLITS', `${side}: mountain, slow, no police. ${other}: highway, fast, police`, 6); sound('ding'); }
    if (rv.s > FORK + 30 && rv.s < JOIN - 100 && !told.trail) { told.trail = true; say(land.route ? 'HIGHWAY. Fast, but Franko works here' : 'MOUNTAIN TRAIL. No police up here', 4); if (land.route) raidIn = Math.min(raidIn, 14); }
    if (!land.route && rv.s > land.river.s - 75 && rv.s < land.river.s && !told.bridge) { told.bridge = true; say('THE OLD BRIDGE! Slowly, and look at that waterfall', 4); bubble(who(MATE), 'Do not look down.', 3); }
    if (s.fork && (s.driver !== MATE || (s.fork.t += DT) > 32)) { if (s.driver === MATE) { s.way = Math.random() < 0.5 ? 1 : 0; bubble(mate, 'Fine. I choose!', 3); } s.fork = null; }
    if (s.want && ((s.want.t -= DT) <= 0 || s.want.id === s.driver || !who(s.want.id))) s.want = null;
    slideNow(); hideNow(); s.wild = land.dirt(rv.s); s.scanT = Math.max(0, s.scanT - DT);
    if (has('mud') && !land.route && !told.mud && !s.trouble && !s.camp && rv.s > land.mud.s && rv.s < land.mud.s + 20) { told.mud = true; s.trouble = { kind: 'mud', s: rv.s, i: -1, step: 0, work: 0, spin: 0, lift: 0 }; trouble0 = s.t; alarm('STUCK IN THE MUD', 'Hook the winch rope to the yellow post, then pull'); sound('splash', rv.p); bubble(mate, 'Of course. Mud.', 3); }
    // heat: smoke, open doors, speeding and crashes make people talk; time and lonely places let them forget
    const wild = land.dirt(rv.s), open = s.doors.back || s.doors.side;
    s.heat = !has('police') ? 0 : clamp(s.heat + DT * ((smells() ? (wild ? 0.15 : 0.6) : 0) + (!wild && open && s.fumes > 0.2 ? 0.5 : 0) + (!wild && rv.speed > 19 ? 0.5 : 0) + (land.route && !wild && rv.s > FORK && rv.s < JOIN ? 0.25 : 0) - (s.hid ? 2.2 : wild ? 0.3 : 0.12)), 0, 100);
    const quiet = !s.raid && !s.chase && !s.bust && !s.cops.length && !s.backup && !s.fork && !s.trouble && !s.stop && !s.hose && s.deal.step === 'come' && players.every((p) => p.f) && rv.s > 60;
    if (quiet) raidIn -= DT;
    if (has('police') && quietNow() && clear(120) && quiet && !wild && !land.dirt(rv.s + 170) && !(rv.s > FORK - 260 && rv.s < FORK + 40) && rv.s > 300 && (raidIn < 0 && s.heat > 26 || !told.raid && rv.s > 300) && !STOPS.some((q) => q - rv.s > -40 && q - rv.s < 130)) {
      raidIn = 85; told.raid = true; if (!donuts()) { if (s.heat > 80 && has('chase')) { boss(1, 'plum'); phone(cop(), 'I know that RV! Stop!'); alarm('POLICE BEHIND YOU', CHASED); } else { s.raid = { left: 30, look: 0, bad: [] }; phone(cop(), fallen ? 'You knew my colleague. Pull over. Now.' : 'Good evening. A small check. Pull over, please.'); alarm('POLICE CHECK', 'Driver: pull over. Crew: hide everything, then act natural', 6); } sound('siren'); }
    }
    if (quiet && !s.hid && plot.rivals && quietNow() && !told.rivals && rv.s > JOIN + 280) { told.rivals = true; boss(1, 'dent'); phone('dent', '…'); alarm('THE TWINS', CHASED); sound('horn'); }
    if (s.raid) {
      const q = s.raid, bad = s.checks().filter((x) => !x[1]).map((x) => x[0]);
      if (!q.look) { q.left -= DT; if (!bad.length) q.ready = (q.ready || 0) + DT; else q.ready = 0; if (q.left <= 0 || q.ready > 2) { if (Math.abs(rv.speed) > 3) { s.raid = null; s.heat = Math.min(100, s.heat + 20); boss(1, 'plum'); phone(cop(), 'Running away? Really? Fine!'); alarm('YOU DID NOT STOP', CHASED); sound('siren'); } else { q.left = 0; s.doors.side = 1; doors.side.setEnabled(false); sound('door', fromRV(SPOT.side)); visit.begin(cop()); say(`${PEOPLE[cop()][0].toUpperCase()} COMES IN. Keep him busy`, 3); } } }
      else visit.step();
    }
    if (s.chase) {
      const q = s.chase; if (!q.out) q.left -= DT; q.speed = land.dirt(rv.s) ? 5.5 : 11 * Math.min(1, 0.4 + biome.grip * 0.65); if (rv.speed > q.speed) q.safe += DT;
      if (s.hid && q.gap > 14 && !q.out) { s.chase = null; raidIn = 90; s.heat = Math.max(0, s.heat - 30); earn(atWheel(), 150); say('THEY DROVE PAST! You are hidden. +$150', 3.5); sound('cash'); } else if ((s.trouble && !s.trouble.shot && !q.out) || s.deal.step !== 'come') s.chase = null;
      else if (q.safe >= q.need && !q.out) { s.chase = null; earn(atWheel(), 200); s.driveCash += 200; s.heat = Math.max(0, s.heat - 40); raidIn = 90; say('YOU LOST THEM! +$200', 3); sound('cash'); }
      else if (q.left <= 0 && !q.out) busted(q.who);
    }
    if (s.rush && (s.rush.left -= DT) <= 0) { s.rush = null; say('Rush order missed', 2.5); sound('fail'); }
  }
  // ---------- the mountain: falling rocks, and a place to hide ----------
  let falling = 0, rocks = [];
  function slideNow() {
    const L = land.slide, d = L.s - rv.s; if (land.route) { if (rocks.length) clearRocks(); s.slide = 0; return; }
    if (has('slide') && !s.slide && d < 62 && d > 0 && rv.s > FORK + 100) { s.slide = 1; falling = 0; alarm('FALLING ROCKS', 'Steer around them and do not stop', 4); sound('rocks', rv.p); bubble(mate, 'ROCKS! ROCKS!', 3); }
    if (s.slide === 1) {
      falling += DT; if (rocks.length < 20 && falling > rocks.length * 0.42) { const at = L.s + rand(-24, 24), q = land.beside(at, L.side * rand(19, 27), 0), k = pick(['rock0', 'rock0', 'rock1', 'rock1', 'rock2']), a = land.beside(at, 0, 0), dx = a.x - q.x, dz = a.z - q.z, n = Math.hypot(dx, dz), v = rand(3, 7); const o = prop(k, [q.x, land.ground(q.x, q.z) + 1.4, q.z], yawQ(rand(0, 6)), [(dx / n) * v, 0, (dz / n) * v]); o.awake = 5; rocks.push(o); if (rocks.length % 4 === 1) sound('rocks', [q.x, q.y, q.z]); }
      if (d < -45 || falling > 60) { s.slide = 2; if (d < -45) { say('THROUGH THE ROCKS! +$100', 3); s.bonus += 100; sound('cash'); } }
    }
    for (const o of rocks) if (o.body) { const v = arr(o.body.linvel()), fast = len(v); if (!o.bang && len(sub(o.p, rv.p)) < 5 && fast > 4) { o.bang = true; sound('bang', o.p); } if (fast > 3) for (const p of players) if (!p.f && len(sub(add(p.p, [0, 0.8, 0]), o.p)) < 1 + LOOSE[o.kind][0]) knock(p, [v[0] * 0.7, 4, v[2] * 0.7], 1.6); }
    if (s.slide === 2 && rocks.length && Math.abs(d) > 110) clearRocks();
  }
  const clearRocks = () => { for (const o of rocks) if (o.body) { world.removeRigidBody(o.body); o.body = null; o.kind = 'gone'; } rocks = []; };
  function hideNow() {
    const q = land.hide; s.hid = !land.route && Math.abs(rv.s - q.s) < 24 && Math.abs(rv.speed) < 1.5 && rv.n * q.side > 4 ? 1 : 0;
    if (s.hid && !told.hid) { told.hid = true; say('HIDDEN! Heat falls, and the clock runs half as fast', 4.5); }
    if (!s.solo && !told.hide && !land.route && rv.s > q.s - 110 && rv.s < q.s) { told.hide = true; say(`HIDEOUT ON THE ${q.side > 0 ? 'RIGHT' : 'LEFT'}! Park under the net and cook in peace`, 5); }
    const c = s.camp; if (!c) { if (rv.s > q.s + 15) told.camped = true; return; } c.t += DT; if (s.driver !== MATE) { s.camp = null; told.camped = true; return; }
    const cooking = s.pot.has.length || s.pot.done || s.table || s.cool.some(Boolean) || s.items.some((i) => ['box', 'slab', 'tray'].includes(i.kind));
    if (s.rack.length >= s.goal || c.t > 80 || (c.t > 25 && !cooking && Math.min(...FOOD.map((f) => s.stock[f])) < 1)) { s.camp = null; told.camped = true; say('Time to go. Jonesy drives on', 2.5); sound('horn', rv.p); }
  }
  // ---------- the deal ----------
  function arrive() {
    const d = s.deal;
    if (rv.s > land.length - 130 && !told.near) { told.near = true; say('THE BUYERS! Stop at the lights', 4); }
    if (rv.s > land.length - 22 && Math.abs(rv.speed) < 0.6) { const b = [2.6, 0].map((n) => land.beside(land.length + 11, n)); d.at = b.map((p) => [p.x, land.ground(p.x, p.z) + 1.3, p.z]); d.at.push(...[[[0.78, -1.55], 0.9], [[1.3, -1.6], 0.95], [[2.35, -2.9], 1.1]].map(([c, h]) => add(crewAt(c), [0, h, 0]))); d.step = 'load'; const few = s.rack.length < s.goal; say(few ? 'PARKED. Finish cooking here, or sell what you have' : 'Load the duffel bag and take it outside', 4.5); phone(plot.buyer, few ? buyer.wait(s.rack.length, s.goal) : buyer.hello); }
  }
  // the cousin at work: the same steps as you, a little slower
  function mateWork() {
    if (!mate) return;
    mate.gestT = Math.max(0, mate.gestT - DT); if (s.driver === MATE) { mate.p = [...SEAT]; mate.yaw = mate.pitch = mate.move = 0; mate.on = ''; return; }
    if (visit.on && (mate.wait -= DT) <= 0 && visit.mate()) { mate.wait = 1.6; return; }
    if (s.bust) { gesture(mate, 'up', 0.4); mate.on = ''; mate.move = 0; return; }
    const m = mate, hold = held(m)?.kind, P = s.pot; let id = '', fire = false; m.on = ''; m.move = 0; m.wait -= DT;
    const loose = !hold && s.items.find((i) => i.kind === 'box' && i.by === null && i.body && inside(...i.p));
    const next = s.recipe[P.has.length], food = FOOD.includes(hold);
    if (P.fire) { id = 'pot'; fire = true; }
    else if (P.psi > 0.6) id = 'valve';
    else if (s.raid) { if (m.mask) id = 'mask'; else if (hold === 'box') id = 'rack'; else if (P.heat) id = 'knob'; else if (s.panel) id = 'panel'; }
    else if (!hold && !m.mask && s.fumes > 0.42) id = 'mask'; else if (!hold && m.mask && s.fumes < 0.12) id = 'mask';
    else if (s.fuse && !hold) id = 'fuse';
    else if (hold === 'box') id = 'rack'; else if (hold === 'slab') id = s.table ? '' : 'table'; else if (hold === 'tray') id = 'cooler'; else if (food) id = hold === next && !P.done ? 'pot' : hold; else if (TOOLS.includes(hold)) id = hold; else if (hold) id = 'DROP';
    else if (loose) id = `i${loose.id}`; else if (P.stir) id = 'pot'; else if (P.has.length === 3 && !P.done && P.heat !== 2) id = 'knob'; else if (s.table) id = 'table'; else if (s.cool.some((c) => c?.t >= 1)) id = 'cooler';
    else if (P.done && s.cool.some((c) => !c)) id = 'pot'; else if (P.has.length < 3 && !P.done && s.stock[next]) id = next;
    const c = loose && id[0] === 'i' ? loose.p : SPOT[id] || HOME[id], x = c ? clamp(c[0], -0.45, 0.45) : 0.1, z = c ? clamp(c[2], -3, 4.2) : 0.2, dx = x - m.p[0], dz = z - m.p[2], far = Math.hypot(dx, dz), face = c ? Math.atan2(-(c[0] - m.p[0]), -(c[2] - m.p[2])) : 0;
    const turnTo = (a) => { m.yaw += Math.atan2(Math.sin(a - m.yaw), Math.cos(a - m.yaw)) * Math.min(1, DT * 9); };
    if (far > 0.12) { const v = Math.min(2.1, far / DT); m.p = [m.p[0] + (dx / far) * v * DT, 0, m.p[2] + (dz / far) * v * DT]; m.move = 2.1; turnTo(Math.atan2(-dx, -dz)); m.wait = Math.max(m.wait, 0.35); return; }
    turnTo(face); m.pitch = c ? -0.35 : 0;
    if (fire) { m.on = 'pot'; if ((P.fire -= DT * 0.3) <= 0.02) P.fire = 0.0001; return; }
    if (!id || m.wait > 0) return; m.wait = id === 'table' && !hold && !s.table?.left ? 0.6 : id === 'knob' ? 0.4 : 1.1;
    if (id === 'DROP') release(m, 0); else if ((id === 'pot' && P.stir) || (id === 'table' && s.table?.left)) { m.wait = 2.4; s.mini(MATE, id, 0.72 + Math.random() * 0.2); } else s.use(MATE, id);
  }

  // the police visit, the chase and the deal live in files of their own
  const leaveRaid = () => { s.raid = null; raidIn = 95; shutSide(); };
  const tools = { s, rv, land, DT, MASS, rvBody, toRV, fromRV, worldOf, players, everyone, held, who, phone, bubble, gesture, sound, say, mate, MATE, trip, earn, plot, buyer, has, OVERTIME, make, remove, startWar, officer, knock, finish, wear, turn, V, alarm, arrive, bust,
    leave: leaveRaid, trouble: () => s.heat, later: (w) => { s.backup = 9; s.backWho = w; }, cars, rocks: () => rocks, driver: () => atWheel(), weight: (kind) => SHAPE[kind][3], mid: (a) => lerp3(a, rv.p, 0.5),
    done: (why, p, pos) => { const q = s.chase, dent = q.who === 'dent', bang = why === 'shot' || why === 'traffic' || why === 'rocks', pay = dent ? 300 : 250; s.chase = null; s.heat = Math.max(0, s.heat - 35); raidIn = 90; earn(p || atWheel(), pay); if (p) p.stats.fixes++; s.events.push(['ditch', ...pos.map((v) => +v.toFixed(1)), bang ? 1 : 0, q.vn > 0 || q.n > 0 ? 1 : -1]); sound(bang ? 'blast' : 'skid', pos); sound(bang ? 'bang' : 'crash', pos);
      say(`${{ ram: 'YOU PUSHED THEM OFF THE ROAD!', off: 'OFF THE ROAD THEY GO!', throw: 'THEY CANNOT SEE! OFF THE ROAD!', tyre: 'TYRE GONE! THEY SPIN OFF THE ROAD!', traffic: 'THEY HIT THE TRAFFIC!', rocks: 'THE ROCKS GOT THEM!', shot: 'THEIR ENGINE IS GONE!' }[why] || 'THEY ARE DONE!'} +$${pay}`, 3.5); } };
  const visit = makeVisit(tools), hunt = makeChase(tools), deals = makeDeal(tools);

  // ---------- surprises ----------
  const donuts = () => { const i = s.own.indexOf('donuts'); if (i < 0) return false; s.own.splice(i, 1); say('POLICE! ...they took the donuts and left', 3.5); sound('siren'); return true; };
  function surprises() {
    if (s.stop || s.hose || s.raid || s.chase || s.deal.step !== 'come' || s.bust || s.cops.length || s.slide === 1 || players.some((p) => !p.f)) eventIn = Math.max(eventIn, 14);
    if ((eventIn -= DT) < 0 && quietNow() && clear(230) && !s.rush && rv.s < land.length - 120) {
      const cook = !s.solo || s.driver === MATE, list = ['rush', ...(cook ? ['vent', 'fuse'] : [])].filter((x) => has(x) && x !== lastEvent && !(x === 'rush' && (s.rush || rv.s > land.length - 600)));
      const e = pick(list) || ''; lastEvent = e; eventIn = rand(60, 90);
      if (e === 'rush' && !s.rush) { s.rush = { need: s.rack.length + 2, left: 110, pay: 400 }; phone(plot.buyer, 'I need 2 more bags, quickly. I pay $400 on top.'); }
      if (e === 'fuse') { s.fuse = 4; alarm('POWER CUT', 'Reset the fuses, inside at the back right'); sound('fail'); }
      if (e === 'vent') { s.vent = 0.001; alarm('THE ROOF FILTER IS BLOCKED', 'Out the back door, up the ladder, pull it out'); sound('fail'); }
    }
    if (s.vent) {
      s.smoke = Math.min(1, s.smoke + DT / 14);
      for (const p of players) if (p.on === 'vent' && p.f && p.p[1] > TALL - 0.1 && len(sub(toRV(eye(p)), SPOT.vent)) < 3.4 && (s.vent += DT / 1.6) >= 1) { s.vent = 0; p.stats.fixes++; earn(p, 50); say(`${p.name} cleaned the filter! +$50`, 2.5); sound('ding'); }
    } else s.smoke = Math.max(0, s.smoke - DT / 4);
  }

  function kitchen() {
    if (s.panel && (panelT -= DT) <= 0) { s.panel = 0; sound('door', fromRV(SPOT.rack)); } // the bookshelf closes by itself
    const pot = s.pot, full = pot.has.length === 3;
    driftT += DT; s.hatch = Math.max(0, s.hatch - DT);
    const goal = s.fuse ? 40 : [20, 78, 116 + Math.sin(driftT * 0.35) * 14, 185][pot.heat]; // no power, no heat
    pot.temp += (goal - pot.temp) * DT * (goal > pot.temp ? 0.22 : 0.2);
    const hot = full && !pot.done && !pot.fire && pot.temp > 95;
    if (hot && !pot.stir) {
      pot.cook += DT * (clamp((pot.temp - 90) / 30, 0, 1.3) / 13) * (1 + 0.15 * (up.burner || 0)) * (players.length > 2 ? 1.3 : 1) * (s.own.includes('disco') ? 1.15 : 1);
      if (has('pressure') && pot.cook >= 0.5 && pot.stirs < 2) { pot.stir = 1; say('It gets thick. STIR again!', 2.5); sound('ding', fromRV(SPOT.pot)); }
      if (pot.cook >= 1) { pot.done = 1; say('BATCH READY! Pour it into a tray', 3); sound('ding', fromRV(SPOT.pot)); }
    }
    if (full && pot.temp > 135) pot.q = Math.max(0.2, pot.q - DT * 0.03);
    // the lid is on: pressure builds until somebody opens the valve
    pot.psi = !has('pressure') || !['come', 'load'].includes(s.deal.step) ? 0 : clamp(pot.psi + DT * (hot ? clamp((pot.temp - 85) / 35, 0.2, 1.8) / 21 : -0.05), 0, 1);
    if (pot.psi > 0.72 && !told.psi) { told.psi = true; say('PRESSURE! Open the valve!', 2.5); sound('alarm', fromRV(SPOT.valve)); } if (pot.psi < 0.3) told.psi = false;
    if (pot.psi >= 1 && !pot.fire) { pot.psi = 0; pot.fire = 1; pot.q = Math.max(0.2, pot.q - 0.3); s.heat = Math.min(100, s.heat + 15); s.fumes = 1; sound('bang', fromRV(SPOT.pot)); alarm('THE POT BLEW UP', 'Fire! Get the extinguisher from the tool wall'); for (const p of players) if (p.f && Math.hypot(p.p[0] - 1.55, p.p[2] + 1.6) < 3) knock(p, [-5, 4, rand(-2, 2)], 1.3); }
    if (!pot.fire && pot.has.length && pot.temp > 162) { pot.fire = 1; alarm('FIRE', 'Get the extinguisher from the tool wall'); sound('fire', fromRV(SPOT.pot)); }
    // fumes: the filter takes some, open doors take more (and people outside smell it)
    s.fumes = clamp(s.fumes + DT * ((hot && has('fumes') ? 0.022 : 0) + (s.vent ? 0.03 : -0.012) - (s.doors.back || s.doors.side ? 0.07 : 0) - Math.min(4, s.glass.length) * 0.004), 0, 1);
    if (people[0].name) for (const p of players) { const bad = p.f && inside(p.p[0], p.p[1] + 0.1, p.p[2]) && !p.mask && s.fumes > 0.45; p.dizzy = clamp(p.dizzy + DT * (bad ? (s.fumes - 0.35) * 0.16 : -0.2), 0, 1); if (p.dizzy >= 1) { p.dizzy = 0.35; knock(p, [0, 1, 1], 1.4); say(`${p.name} breathed the fumes! Gas masks are on the wall`, 3); } }
    if (pot.fire) {
      for (const p of players) {
        const l = p.f ? p.p : [9, 9, 9], it = held(p), close = Math.hypot(l[0] - 1.55, l[2] + 1.6);
        if (p.on === 'pot' && it?.kind === 'ext' && close < 3.4) pot.fire -= DT / 1.8; else if (close < 0.95 && l[1] < 1 && it?.kind !== 'ext') knock(p, [-6, 3, rand(-2, 2)], 1.2);
      }
      if (pot.fire <= 0) { Object.assign(pot, { has: [], fire: 0, cook: 0, done: 0, heat: 0, temp: 60, q: 1, psi: 0, stir: 0, stirs: 0 }); say('Fire is out. The batch is gone...', 3); sound('ding'); }
      else pot.fire = Math.min(1, pot.fire + DT * 0.05);
    }
    for (const c of s.cool) if (c && c.t < 1 && (c.t += s.fuse ? 0 : (DT / 11) * (1 + 0.2 * (up.freezer || 0)) * (players.length > 2 ? 1.3 : 1)) >= 1) { say('A slab is frozen!', 2); sound('ding', fromRV(SPOT.cooler)); }
  }

  // ---------- one step ----------
  function bodies() {
    for (const p of everyone()) {
      p.stun = Math.max(0, p.stun - DT); if (p !== mate) p.gestT = Math.max(0, p.gestT - DT); if (p.say && (p.say.t -= DT) <= 0) p.say = null;
      const w = p.id === s.driver ? fromRV(SEAT) : worldOf(p);
      p.body.setNextKinematicTranslation(V(add(w, [0, 0.85, 0])));
      if (!p.f && len(sub(w, rv.p)) > 60) { release(p); p.f = 1; p.p = [0, 0, 2.4]; p.tele = (p.tele || 0) + 1; p.stats.fell++; p.sit = -1; say(`${p.name} got a lift back to the RV`, 2.5); sound('door', rv.p); }
    }
    for (const it of [...s.items]) {
      if (SUP.includes(it.kind)) { const p = it.by !== null && who(it.by); if (p ? p.f && inside(p.p[0], p.p[1] + 0.1, p.p[2]) && p.p[2] < 4.7 && p.p[0] < 1.75 : it.body && it.f && inside(...it.p) && toRV(it.wp)[1] > -0.1) { unpack(it, p); continue; } }
      if (!it.body) continue;
      it.p0 = it.wp; it.q0 = it.wq; it.wp = arr(it.body.translation()); it.wq = qarr(it.body.rotation());
      const l = toRV(it.wp), on = inside(...l) || upon(...l), v = arr(it.body.linvel());
      it.fly = Math.max(0, (it.fly || 0) - DT);
      if (it.wp[1] < land.ground(it.wp[0], it.wp[2]) - 3 || (!on && len(sub(it.wp, rv.p)) > 70)) { if (it.kind === 'money') { const a = s.deal.at[1]; it.body.setTranslation(V(add(a, [0, 0.4, 0])), true); it.body.setLinvel(V([0, 0, 0]), true); it.wp = arr(it.body.translation()); continue; } if (it.kind === 'duffel' && deals.bagOut) { deals.lost(); remove(it); continue; } if (it.kind === 'duffel') { s.deal.step = 'load'; s.rack.push(...s.sold.splice(0)); say('The duffel bag is back in the RV', 2.5); } TOOLS.includes(it.kind) ? goHome(it) : remove(it); continue; }
      if (it.fly > 0 && s.chase && hunt.hit(it, v, players.find((p) => p.id === it.from))) { if (TOOLS.includes(it.kind)) it.fly = 0; else { remove(it); continue; } }
      if (it.fly > 0 && visit.on && visit.hit(toRV(it.wp))) { it.fly = 0; visit.fall(4.5, 1); }
      // a flying thing hits heads
      if (it.fly > 0) for (const c of s.cops) if (!c.dead) { const q = add(copAt(c), [0, 0.95, 0]); if (len(sub(v, c.f ? velAt(q) : [0, 0, 0])) > 4 && Math.abs(q[1] - it.wp[1]) < 1 && Math.hypot(q[0] - it.wp[0], q[2] - it.wp[2]) < 0.65) { hurtCop(c, 18 + SHAPE[it.kind][3] * 5, players.find((p) => p.id === it.from)); it.fly = 0; } }
      if (it.fly > 0) for (const p of players) if (p.id !== it.from && p.id !== s.driver && p.stun <= 0) { const c = add(worldOf(p), [0, 0.9, 0]), rel = sub(v, p.f ? velAt(c) : [0, 0, 0]); if (len(rel) > 5 && Math.abs(c[1] - it.wp[1]) < 1 && Math.hypot(c[0] - it.wp[0], c[2] - it.wp[2]) < 0.6) { const push = add(times(rel, 0.7), [0, 2.5, 0]); knock(p, p.f ? back(rv.q, push) : push, 1.1); it.fly = 0; } }
      if (FOOD.includes(it.kind) && Math.hypot(l[0] - 1.55, l[2] + 1.6) < 0.42 && l[1] > 0.8 && l[1] < 1.6 && cookIn(it)) continue; // thrown right into the pot
      if (it.kind === 'box' && s.panel && l[0] > 1.1 && l[2] > 1.1 && l[2] < 3.1 && l[1] > 0.4 && l[1] < 2 && it.fly > 0) pack(it, players.find((p) => p.id === it.from));
    }
    for (const o of props) {
      if (!o.body || o.off) continue;
      if (o.fresh) { o.fresh = false; o.awake = 3; continue; }
      if (o.body.isSleeping()) { if (o.awake > 0) o.awake--; o.p0 = o.p; o.q0 = o.q; continue; }
      const p = arr(o.body.translation());
      o.awake = Math.max(o.awake, 3); o.p0 = o.p; o.q0 = o.q; o.p = p; o.q = qarr(o.body.rotation());
    }
  }

  const strip = (p) => ({ money: Math.floor(p.money), bank: Math.floor(p.bank), fast: p.fast, id: p.id, name: p.name, look: p.look, f: p.f, p: p.p, yaw: p.yaw, pitch: p.pitch, move: p.move, air: p.air, stun: p.stun, act: p.act, on: p.on, hold: p.hold, knock: p.knock, tele: p.tele || 0, mask: p.mask, up: p.up || 0, say: p.say?.text || '', gest: p.gestT > 0 ? p.gest : '', sit: p.sit ?? -1, rise: p.rise || 0, away: p.away || 0, dizzy: p.dizzy || 0, hp: Math.round(p.hp ?? 100) });
  const viewOf = (p) => p;
  const view = () => ({ ...s, props: props.filter((o) => o.body && !o.off && !isCar(o) && len(sub(o.p, rv.p)) < 45).map(outProp) });
  const outProp = (o) => ({ i: o.i, kind: o.kind, p: o.p, q: o.q});

  s.step = () => {
    if (s.over) return;
    s.t += DT; calm = crisis() ? 0 : calm + DT; if (s.alarm && (alarmT -= DT) <= 0) s.alarm = null;
    if (!s.go && (rv.s > 16 || s.t > (trip === 1 ? 180 : 90))) { s.go = 1; say('THE CLOCK RUNS NOW: 10 MINUTES', 3.5); sound('ding'); }
    if (s.go && ['come', 'load'].includes(s.deal.step)) s.left -= DT * (s.hid ? 0.5 : 1); // the clock stops when the bag changes hands
    s.msgT = Math.max(0, s.msgT - DT); { const d = players.find((p) => p.id === s.driver); if (d) d.drove += DT; } crashT = Math.max(0, crashT - DT);
    if (s.go && !(s.solo && trip === 1 && s.driver === MATE && s.rack.length < 2) && (s.swapIn -= DT) <= 5.1 && s.swapIn > 0 && busyNow()) s.swapIn = 5.1; // the countdown waits for a good moment
    if (s.swapIn <= 0 && people[0].name) swap();
    if (Math.abs(s.swapIn - 5) < DT * 0.6 && people[0].name) say(s.solo ? (s.driver === MATE ? 'YOU DRIVE IN 5...' : 'YOU COOK IN 5...') : 'ROLES SWAP IN 5...', 2.5);
    if (Math.abs(s.left) < DT * 0.6) { say('LATE! The buyer waits 90 seconds, but pays less', 5); sound('fail'); }
    drive(); traffic(); mateWork(); if (people[0].name) { onTheRoad(); deals.step(); }
    const before = rv.v;
    world.step();
    if (park?.t > 0.25) { // the brakes of the wheels would turn it slowly on the spot: put it back, as long as nobody rammed it
      const u = rvBody.linvel(), w = rvBody.angvel(), p = rvBody.translation(); if (Math.hypot(u.x, u.z) < 1.2 && Math.abs(w.y) < 0.9) { const q = qarr(rvBody.rotation()), f = turn(q, [0, 0, -1]); rvBody.setTranslation({ x: park.x, y: p.y, z: park.z }, true); rvBody.setRotation(Q(mul(yawQ(park.yaw - Math.atan2(-f[0], -f[2])), q)), true); rvBody.setLinvel({ x: 0, y: u.y, z: 0 }, true); rvBody.setAngvel({ x: w.x, y: 0, z: w.z }, true); } else park = null;
    }
    rvWas = { p: rv.p, q: rv.q };
    rv.p = arr(rvBody.translation()); rv.q = qarr(rvBody.rotation()); rv.v = arr(rvBody.linvel()); rv.w = arr(rvBody.angvel());
    const dv = sub(rv.v, before), f = turn(rv.q, [0, 0, -1]);
    if (Math.hypot(dv[0], dv[2]) > 1.7 && s.t > 2) crash(dv);
    const acc = back(rv.q, times(dv, 1 / DT)); rv.a = lerp3(rv.a, acc.map((x) => clamp(x, -14, 14)), 0.18);
    rv.speed = rv.v[0] * f[0] + rv.v[1] * f[1] + rv.v[2] * f[2]; rv.spin += (rv.speed * DT) / WHEEL_R;
    rv.susp = WHEELS.map((_, i) => car.wheelSuspensionLength(i) ?? 0.45); rv.slip = WHEELS.some((_, i) => i > 1 && Math.abs(car.wheelSideImpulse(i) || 0) > MASS * 0.045);
    let q = land.nearest(rv.p[0], rv.p[2], 1); if (q.s > FORK && q.s < JOIN) land.route = q.s < FORK + 45 && s.solo && s.driver === MATE ? s.way : q.r; else if (q.s < FORK) land.route = s.solo && s.driver === MATE ? s.way : land.route; s.route = land.route; rv.s = q.s; rv.n = q.n; s.progress = clamp(q.s / land.length, 0, 1);
    if (turn(rv.q, [0, 1, 0])[1] < 0.35) { if ((flipT += DT) > 2.5) upright('Back on its wheels!'); } else flipT = 0;
    if (q.d > 95 || rv.p[1] < land.ground(rv.p[0], rv.p[2]) - 4) upright('Back to the road!');
    { const [t, w] = land.stream(rv.p[0], rv.p[2]); if (w < 14 && t > land.river.fall && t < land.river.end + 20 && rv.p[1] < land.river.y + 3) { s.bonus -= 100; sound('splash', rv.p); upright('PULLED OUT OF THE RIVER! -$100'); } }
    bodies(); kitchen(); if (people[0].name) fuel(); troubles(); surprises();
    if (!people[0].name && rv.s >= land.length - 8) s.over = {}; else if (s.left <= -OVERTIME) finish();
  };
  function finish() {
    // the handshake decides the price. If the buyer left, whatever is packed is sold cheaply on the way home.
    const d = s.deal, gone = ['come', 'load', 'hand'].includes(d.step), all = gone ? [...s.rack, ...s.sold] : s.sold, n = all.length, q = n ? all.reduce((a, b) => a + b, 0) / n : 0, pc = Math.round(q * 100), late = s.left < 0, won = !gone && n >= s.goal && pc >= s.pure, fix = Math.round((s.dmg * 2 + s.glass.length * 25) / 5) * 5;
    const price = gone ? Math.round((n * 200 * q) / 10) * 10 : d.offer, extra = won ? 300 + (s.trip - 1) * 60 : 0, fast = won ? Math.max(0, Math.round((s.left * 2) / 10) * 10) : 0, cheated = won && d.short && !d.counted && !s.warWon && !s.ran ? d.short : 0, money = Math.max(0, price - cheated + extra + fast + Math.round(s.bonus) - fix);
    const best = (k) => players.reduce((a, b) => (b.stats[k] > a.stats[k] ? b : a), players[0]), awards = [];
    if (players.length) { for (const [k, text] of [['boxes', 'Best cook'], ['fixes', 'Top mechanic'], ['bonk', 'Most knocked over'], ['fell', 'Left behind most']]) { const b = best(k); if (b?.stats[k] > 0) awards.push(`${text}: ${b.name}`); } }
    const share = players.length ? Math.floor(money / players.length) : 0, split = players.map((p) => ({ id: p.id, name: p.name, share, pocket: Math.floor(p.money), made: Math.floor(p.money - p.start), bank: Math.floor(p.bank + share), bags: Math.round(p.stats.boxes) }));
    const why = won ? '' : gone ? 'The buyer waited too long and left.' : n < s.goal ? `${buyer.title} wanted ${s.goal} bags. You brought ${n}.` : `${buyer.title} wanted ${s.pure}% purity. Yours was ${pc}%.`;
    s.over = { split, share, won, why, late, gone, boxes: n, goal: s.goal, trip: s.trip, chapter: s.chapter, purity: pc, need: s.pure, money, bill: [[`${n} bags, ${pc}% pure`, price], ['Order complete', extra], ['The case was short! Count it next time', -cheated], ['Time left', fast], ['Team tips and costs', Math.round(s.bonus)], ['Garage: dents and glass', -fix]].filter((l) => l[1]), war: s.warWon ? 1 : s.lost || s.robbed ? 2 : s.ran ? 3 : 0, stars: !n ? 0 : !won || s.lost || s.robbed ? 1 : late ? 2 : pc >= Math.max(90, s.pure + 3) ? 3 : 2, awards };
  }

  // k: how far we are between the last two steps (0..1), so that pictures move smoothly
  s.out = (k = 1, all = false) => {
    const pose = { p: lerp3(rvWas.p, rv.p, k), q: blendQ(rvWas.q, rv.q, k) }, local = (p, q) => [back(pose.q, sub(p, pose.p)), mul(inv(pose.q), q)];
    const items = s.items.map((it) => {
      const o = { id: it.id, kind: it.kind, by: it.by, ammo: it.ammo, load: it.rl && it.next > s.t ? +((it.next - s.t) / it.rl).toFixed(2) : 0, home: it.home, f: 1, p: it.p, q: it.q };
      if (it.body) { const p = lerp3(it.p0, it.wp, k), q = blendQ(it.q0, it.wq, k), [lp, lq] = local(p, q); if (inside(...lp) || upon(...lp)) { o.p = lp; o.q = lq; } else { o.f = 0; o.p = p; o.q = q; } it.f = o.f; it.p = o.p; }
      return o;
    });
    return { type: 'state', buyer: s.buyer, dmg: s.dmg, glass: s.glass, hatch: s.hatch, war: s.war, feat: s.feat, go: s.go, alarm: s.alarm, calm, t: s.t - DT * (1 - k), seed, biome: s.biome, left: s.left, solo: s.solo, goal: s.goal, msg: s.msgT > 0 ? s.msg : '', driver: s.driver, swapIn: s.swapIn, over: s.over, pot: s.pot, cool: s.cool, table: s.table, rack: s.rack, sold: s.sold, route: s.route, way: s.way, cops: s.cops, bust: s.bust, fork: s.fork, want: s.want, killed: s.killed, hid: s.hid, camp: !!s.camp, slide: s.slide, doors: s.doors, radio: s.radio, vent: s.vent, smoke: s.smoke, trouble: s.trouble, rope: s.rope, jobs: s.jobs, scanT: s.scanT, wild: s.wild, chapter: s.chapter, pure: s.pure, recipe: s.recipe, stock: s.stock, panel: s.panel, fumes: s.fumes, heat: s.heat, insp: cop(), run: s.run, raid: s.raid && { ...s.raid, checks: s.raid.look ? [] : s.checks() }, call: s.call, deal: s.deal, crates: s.crates, hose: s.hose, fuel: s.fuel, can: s.can, own: s.own, stop: s.stop, bonus: s.bonus, trip: s.trip, rush: s.rush, chase: s.chase, fuse: s.fuse, progress: s.progress,
      rv: { ...rv, ...pose }, items, players: everyone().map(strip), props: props.filter((o) => o.body && !o.off && (all || o.awake > 0)).map((o) => ({ i: o.i, kind: o.kind, p: lerp3(o.p0, o.p, k), q: blendQ(o.q0, o.q, k)})), gone: props.filter((o) => !o.body || o.off).map((o) => o.i) };
  };
  // what a player says about themselves
  s.tell = (id, m) => {
    const p = players.find((q) => q.id === id); if (!p) return;
    const n = (v, a = 1) => clamp(Number(v) || 0, -a, a);
    p.inp = { ix: n(m.ix), iz: n(m.iz), hand: !!m.hand }; p.busy = m.busy ? 1 : 0; if (p.sit >= 0) { if (m.up) stand(p); else { p.f = 1; p.p = [...SEATS[p.sit].p]; p.yaw = n(m.yaw, 1e4); p.pitch = n(m.pitch, 1.6); p.air = 0; p.move = 0; return; } } p.on = String(m.on || ''); p.move = n(m.move, 9);
    if (id === s.driver) { p.f = 1; p.p = [...SEAT]; p.yaw = n(m.yaw, 1e4); p.pitch = n(m.pitch, 1.6); return; }
    if ((m.tele | 0) !== (p.tele || 0)) return; // still where they were before being put somewhere else
    p.f = m.f ? 1 : 0; p.p = [0, 1, 2].map((i) => n(m.p[i], 1e5)); p.yaw = n(m.yaw, 1e4); p.pitch = n(m.pitch, 1.6); p.air = m.air ? 1 : 0;
  };
  // somebody looks at another window: the wheel goes to a friend, and everybody sees it
  s.away = (id, on) => { const p = players.find((q) => q.id === id); if (!p) return; p.away = on ? 1 : 0; p.inp = { ix: 0, iz: 0 }; p.on = ''; if (on) { bubble(p, 'Back in a minute', 6); if (id === s.driver && players.length > 1) swap(); } };
  s.leave = (id) => { const i = players.findIndex((p) => p.id === id); if (i < 0) return; if (s.hose?.by === id) s.hose = null; if (s.rope?.by === id) s.rope = null; release(players[i]); world.removeRigidBody(players[i].body); players.splice(i, 1); if (s.driver === id) { s.driver = -1; swap(); } else jobs(); };
  s.free = () => { car.free?.(); world.free(); };
  s.land = land; s.lib = { shell, burst, breakGlass, startWar, wear, alarm, bust: (x) => { s.raid ||= { left: 0, look: 1, bad: [] }; bust(x || 'Stove off'); }, boss, visit, hunt, deals, visitNow: () => { s.raid = { left: 0, look: 0, bad: [] }; s.doors.side = 1; doors.side.setEnabled(false); visit.begin(cop()); }, toRV, fromRV, worldOf, rvBody, props, upright, swap, make, knock, cars, mate };
  if (!s.solo) swap(); else say(trip === 1 ? 'Jonesy waits. Cook the first batch in peace' : 'Jonesy drives off when the first batch is cooking', 5); s.swapIn = s.solo ? SWAP + 15 : SWAP2 + 10;
  return s;
}
