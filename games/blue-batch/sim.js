// The whole trip as plain numbers. Only the owner of a room runs this.
// Everything on board is measured from the middle of the RV floor: x right, z back (the nose is -z), y up.
import { makeRoad, ROAD_HALF } from './road.js';
export const W = 2.6, L = 5, GROUND = -1.45, DOOR = 1.1;
export const SPOTS = { sugar: [-2, -2], syrup: [-2, -0.3], dye: [-2, 1.4], pot: [1.8, -1.2], rack: [1.8, 2.2], window: [2.3, 0.5], seat: [-1, -4.2], ext: [1.7, -3.6], water: [1.9, 4], tire: [-2, 4.3] };
export const KINDS = ['sugar', 'syrup', 'dye'];
export const WHEEL = [-W - 0.9, 3.3], HOOD = [0, -L - 2.4], LOG_Z = -L - 4.2;
const SWAP = 60, G = 14, TIME = 270;
const rand = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
const near = (a, x, z, r) => Math.hypot(a.x - x, a.z - z) < r;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const aboard = (p) => Math.abs(p.x) <= W && p.z >= -L && p.z <= L;

export function createSim(people, seed = Math.floor(Math.random() * 1e9)) {
  const road = makeRoad(seed);
  const s = {
    seed, t: 0, left: TIME, rv: { s: 0, n: 0, yaw: 0, v: 0, steer: 0 }, shake: 0, racked: 0, over: null, goal: 2 + people.length,
    msg: '', msgT: 0, swapIn: SWAP, driver: -1, events: [], pot: { has: [], cook: 0, ready: 0, fire: 0, out: 0 }, cops: 0, leak: 0, airing: 0,
    trouble: null, done: [], hit: [], items: [],
    players: people.map((p, i) => ({ id: p.id, name: p.name, color: i % 4, x: -0.8 + i * 0.6, y: 0, z: 1.5, vx: 0, vy: 0, vz: 0, dir: Math.PI, stun: 0, away: 0, hold: null, grabs: 0, acts: 0, jumps: 0 })),
  };
  let nextItem = 1, nextEvent = 22, lastEvent = '', told = 0;
  const say = (text, time = 2.5) => { s.msg = text; s.msgT = time; };
  const sound = (n) => s.events.push(n);
  const item = (kind, x, z, extra) => { const it = { id: nextItem++, kind, x, y: 0.3, z, vx: 0, vy: 0, vz: 0, held: null, ...extra }; s.items.push(it); return it; };
  const remove = (it) => { s.items.splice(s.items.indexOf(it), 1); for (const p of s.players) if (p.hold === it.id) p.hold = null; };
  const held = (p) => s.items.find((i) => i.id === p.hold);
  item('ext', ...SPOTS.ext);

  function drop(p) {
    const it = held(p);
    if (it) { it.held = null; it.vx = p.vx; it.vz = p.vz; it.vy = 1; }
    p.hold = null;
  }
  function swap() {
    if (s.players.length < 2) return;
    const before = s.players.find((p) => p.id === s.driver), next = pick(s.players.filter((p) => p !== before));
    if (before) { Object.assign(before, { x: 0, y: 0, z: -2.5 }); }
    drop(next);
    s.driver = next.id;
    say(`${next.name} IS DRIVING NOW!`); sound('horn');
  }
  function knock(p, vx, vz, time = 0.9, vy = 3) { drop(p); p.stun = time; p.vx += vx; p.vz += vz; p.vy = vy; sound('bonk'); }
  function jolt(power) {
    s.shake = 1; sound('crash');
    for (const p of s.players) if (p.id !== s.driver && aboard(p)) knock(p, rand(-power, power) * 0.6, rand(0, power), 0.9, rand(2, 5));
    for (const it of s.items) if (it.held === null) { it.vx += rand(-power, power) * 0.6; it.vz += rand(0, power); it.vy = rand(3, 7); }
    if (s.racked > 0 && Math.random() < 0.5) { s.racked--; item('box', ...SPOTS.rack, { vx: rand(-4, -1), vz: rand(-2, 2), vy: 5 }); say('A BOX FELL OFF THE SHELF!'); }
  }

  function grab(p) {
    if (p.hold !== null) return drop(p);
    let it = s.items.filter((i) => i.held === null && i.kind !== 'log' && near(i, p.x, p.z, 1.3) && Math.abs(i.y - p.y - 0.3) < 1.4).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    // at the crate for the part you need right now, you get that part, whatever else is lying around
    const need = { tire: 'tire', engine: 'water' }[s.trouble?.kind];
    if (need && aboard(p) && near(p, ...SPOTS[need], 1.4) && !s.items.some((i) => i.kind === need && (i.held !== null || aboard(i)))) it = item(need, p.x, p.z);
    if (!it && aboard(p)) {
      if (s.pot.ready > 0 && near(p, ...SPOTS.pot, 1.6)) { it = item('box', p.x, p.z); s.pot.ready = 0; s.pot.has = []; }
      if (!it) { const kind = KINDS.find((k) => near(p, ...SPOTS[k], 1.2)); if (kind) it = item(kind, p.x, p.z); }
      if (!it && near(p, ...SPOTS.rack, 1.4) && s.racked > 0) { s.racked--; it = item('box', p.x, p.z); }
    }
    if (it) { it.held = p.id; p.hold = it.id; sound('grab'); }
  }
  function act(p) {
    const it = held(p), fx = Math.sin(p.dir), fz = Math.cos(p.dir);
    if (it && it.kind !== 'ext') { p.hold = null; it.held = null; it.vx = fx * 7 + p.vx * 0.5; it.vz = fz * 7 + p.vz * 0.5; it.vy = 4.5; sound('throw'); return; }
    if (it) return; // the extinguisher sprays while the button is held
    for (const o of s.players) if (o !== p && o.id !== s.driver && o.stun <= 0 && near(o, p.x + fx, p.z + fz, 1.1)) knock(o, fx * 7, fz * 7, 0.8);
  }

  function drive(dt, input) {
    const rv = s.rv, here = road.at(rv.s), t = s.trouble;
    const d = s.players.find((p) => p.id === s.driver);
    let steer, gas, brake;
    if (d) { const i = input(d.id); steer = i.ix; gas = i.iz < 0; brake = i.iz > 0; }
    else { // alone: somebody's uncle drives, not very well
      const rock = road.rocks.find((o, k) => !s.hit.includes(k) && o.s > rv.s && o.s - rv.s < 30 && Math.abs(o.n - rv.n) < 2.6);
      const want = rock ? (rock.n > rv.n ? -0.28 : 0.28) : clamp(-rv.n * 0.05, -0.2, 0.2);
      steer = clamp((want - rv.yaw) * 3 + here.curve * 14, -1, 1); gas = rv.v < 12; brake = t && t.kind !== 'engine' && t.s - rv.s < rv.v * 2;
    }
    if (t && !d && t.kind === 'tire') brake = true;
    const off = Math.abs(rv.n) > ROAD_HALF, grip = road.biome.grip * (off ? 0.8 : 1);
    let top = off ? 9 : 19;
    if (t?.kind === 'tire') top = 4;
    if (t?.kind === 'engine') top = 0;
    const was = rv.v;
    rv.v += ((gas ? 6 : 0) - (brake ? 11 * grip : 0) - 0.04 * rv.v - here.slope * 9) * dt;
    rv.v = clamp(rv.v, 0, Math.max(top, rv.v - 9 * dt));
    if (brake && rv.v < 0.4) rv.v = 0;
    if (!gas && rv.v < 0.6) rv.v = 0;
    if (t?.kind === 'mud') rv.v = 0;
    rv.steer += (steer - rv.steer) * Math.min(1, dt * 5);
    const move = Math.min(1, rv.v / 4), yawRate = rv.steer * 0.75 * grip * move;
    rv.yaw = clamp(rv.yaw + (yawRate - here.curve * rv.v) * dt, -0.9, 0.9);
    rv.n = clamp(rv.n + Math.sin(rv.yaw) * rv.v * dt, -13, 13);
    rv.s = Math.max(0, rv.s + Math.cos(rv.yaw) * rv.v * dt);
    if (t && (t.kind === 'tree') && rv.s > t.s - 9) { if (rv.v > 5) jolt(8); rv.s = t.s - 9; rv.v = 0; }
    if (off && rv.v > 4 && Math.random() < dt * 3) { s.shake = Math.max(s.shake, 0.4); for (const it of s.items) if (it.held === null) it.vy = rand(1, 3); }
    road.rocks.forEach((o, k) => {
      if (s.hit.includes(k) || Math.abs(o.s - rv.s) > 3 || Math.abs(o.n - rv.n) > 2.4 || rv.v < 4) return;
      s.hit.push(k); say(o.kind === 'cow' ? 'MOO!!!' : 'CRASH!', 1.2); jolt(3 + rv.v * 0.3); rv.v *= 0.45;
    });
    // what the floor does to everything on it
    s.pushX = clamp(-rv.v * (yawRate) * 0.9, -9, 9);
    s.pushZ = clamp(((rv.v - was) / Math.max(dt, 1e-3)) * 0.55 + here.slope * 11 * Math.min(1, rv.v), -9, 9);
  }

  function troubles(dt, input) {
    const rv = s.rv;
    if (!s.trouble) {
      const next = road.troubles.find((t, i) => !s.done.includes(i) && rv.s > t.s - (t.kind === 'tree' ? 70 : 0));
      if (!next) return;
      s.trouble = { kind: next.kind, s: next.s, i: road.troubles.indexOf(next), work: 0 };
      told = 0;
      say({ tire: 'FLAT TYRE! Stop the RV!', tree: 'TREE ON THE ROAD!', mud: 'STUCK IN MUD!', engine: 'ENGINE OVERHEATING!' }[next.kind], 3.5); sound('crash');
      if (next.kind === 'tire') s.shake = 1;
    }
    const t = s.trouble, outside = s.players.filter((p) => p.id !== s.driver && !aboard(p));
    if (t.kind === 'tire' || t.kind === 'engine') {
      const [x, z] = t.kind === 'tire' ? WHEEL : HOOD, need = t.kind === 'tire' ? 'tire' : 'water';
      for (const p of outside) if (rv.v === 0 && p.stun <= 0 && held(p)?.kind === need && near(p, x, z, 1.6)) t.work += dt / 3;
      if (t.work >= 1) { s.items.filter((i) => i.kind === need).forEach(remove); finishTrouble(t.kind === 'tire' ? 'Tyre fixed! GO!' : 'Engine cool! GO!'); }
    }
    if (t.kind === 'tree' && rv.s > t.s - 30) for (const p of outside) if (p.stun <= 0 && Math.abs(p.z - LOG_Z) < 1.2 && Math.abs(p.x) < 4.5 && input(p.id).iz !== undefined && (input(p.id).mx || input(p.id).mz)) { t.work += dt / 6; if (t.work >= 1) return finishTrouble('Road clear! GO!'); }
    if (t.kind === 'mud') {
      const d = s.players.find((p) => p.id === s.driver), gas = !d || input(d.id).iz < 0;
      for (const p of outside) if (p.stun <= 0 && p.z > L && p.z < L + 1.6 && Math.abs(p.x) < W && input(p.id).mz < -0.3) t.work += dt / (gas ? 4 : 12);
      if (t.work >= 1) { finishTrouble('FREE! Jump back in!'); s.rv.v = 3; }
    }
    if (rv.v === 0 && !told && outside.length === 0) { told = 1; say({ tire: 'Get a spare from the back, take it to the left wheel', tree: 'Get out and push the tree away!', mud: 'Get out and PUSH from behind!', engine: 'Take the water can to the front' }[t.kind], 5); }
  }
  function finishTrouble(text) { s.done.push(s.trouble.i); s.trouble = null; say(text, 2.5); sound('ding'); }

  function disasters(dt) {
    if ((nextEvent -= dt) < 0 && !s.trouble) {
      const e = pick(['goat', 'cops', 'leak'].filter((x) => x !== lastEvent));
      lastEvent = e; nextEvent = rand(24, 34);
      if (e === 'goat' && !s.items.some((i) => i.kind === 'goat')) { item('goat', 0, 3.5, { think: 0.5, y: 3 }); say('A GOAT?! Throw it out the back!', 3.5); sound('goat'); }
      if (e === 'cops') { s.cops = 7; s.caught = false; say('POLICE! Get ready to FREEZE', 3); sound('siren'); }
      if (e === 'leak') { s.leak = 1; s.airing = 0; say('GAS LEAK! Open the window!', 3.5); }
    }
    if (s.cops > 0) {
      const before = s.cops;
      s.cops -= dt;
      if (before > 4 && s.cops <= 4) say('ACT NATURAL. DO NOT MOVE!', 4);
      if (s.cops <= 3.6 && s.cops > 0.4 && !s.caught && s.moved) { s.caught = true; say(s.racked ? `${s.moved} MOVED! Police took a box.` : `${s.moved} MOVED! Lucky, nothing to take.`, 3); s.racked = Math.max(0, s.racked - 1); sound('crash'); }
    }
    const goat = s.items.find((i) => i.kind === 'goat');
    if (goat && goat.held === null) {
      if ((goat.think -= dt) < 0) { goat.think = rand(0.8, 1.6); const t = pick(s.players), a = Math.atan2(t.x - goat.x, t.z - goat.z); goat.vx = Math.sin(a) * 6; goat.vz = Math.cos(a) * 6; goat.vy = 4; sound('goat'); }
      for (const p of s.players) if (p.id !== s.driver && p.stun <= 0 && Math.hypot(goat.vx, goat.vz) > 3 && near(p, goat.x, goat.z, 0.8) && Math.abs(goat.y - p.y) < 1.5) knock(p, goat.vx, goat.vz);
      if (!aboard(goat)) { remove(goat); say('Bye bye, goat!', 2); }
    }
    if (s.leak) {
      const fixing = s.players.some((p) => p.id !== s.driver && near(p, ...SPOTS.window, 1.2)) || (s.players.length === 1 && s.driver === s.players[0].id);
      s.airing = fixing ? s.airing + dt : 0;
      if (s.airing > 1.5) { s.leak = 0; say('Fresh air!', 1.5); }
    }
  }

  function cooking(dt, input) {
    const pot = s.pot;
    if (pot.has.length === 3 && !pot.ready && !pot.fire) {
      pot.cook += dt / 7;
      if (pot.cook >= 1) { pot.cook = 0; pot.ready = 10; say('BATCH READY! Grab it!', 2); sound('ding'); }
    } else if (pot.ready > 0 && (pot.ready -= dt) <= 0) { pot.ready = 0; pot.fire = 1; say('IT IS BURNING!!!', 2.5); sound('crash'); }
    if (!pot.fire) return;
    for (const p of s.players) {
      const it = held(p);
      if (it?.kind === 'ext' && input(p.id).act && near(p, ...SPOTS.pot, 3) && (pot.out += dt) > 1.2) { pot.fire = 0; pot.out = 0; pot.has = []; say('Fire out. Start again!', 2); sound('ding'); }
      else if (it?.kind !== 'ext' && p.stun <= 0 && near(p, ...SPOTS.pot, 1)) knock(p, -7, rand(-3, 3));
    }
  }

  // walls while aboard, the RV's own sides while outside, and the step at the back door
  function walls(p, wasAboard, r, open, step) {
    if (wasAboard) {
      const door = open && Math.abs(p.x) < DOOR && p.z > L - r;
      if (!door) p.z = Math.min(p.z, L - r);
      if (p.y < 1.3 || door) { p.x = clamp(p.x, -W + r, W - r); p.z = Math.max(p.z, -L + r); }
    } else if (Math.abs(p.x) < W + r && p.z > -L - 2 && p.z < L + r) {
      if (open && step && Math.abs(p.x) < DOOR && p.z > L - 0.6 && p.vz < 0) { p.z = L - 0.5; p.y = Math.max(p.y, 0.05); return; } // only on the way in
      const out = [[p.x + W + r, -1, 0], [W + r - p.x, 1, 0], [p.z + L + 2, 0, -1], [L + r - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
      if (out[1]) p.x = out[1] * (W + r); else p.z = out[2] > 0 ? L + r : -L - 2;
    }
  }
  function fall(p, dt, floor) {
    p.vy -= G * dt; p.y += p.vy * dt;
    if (p.y <= floor) { p.y = floor; p.vy = 0; }
  }

  function bodies(dt, input) {
    const slow = s.rv.v < 3;
    s.moved = '';
    for (const p of s.players) {
      const i = input(p.id);
      if (p.id === s.driver) { Object.assign(p, { x: SPOTS.seat[0], y: 0, z: SPOTS.seat[1], vx: 0, vy: 0, vz: 0, dir: Math.PI, grabs: i.grabs, acts: i.acts, jumps: i.jumps, stun: 0 }); continue; }
      p.stun = Math.max(0, p.stun - dt);
      const can = p.stun <= 0, inside = aboard(p), floor = inside ? 0 : GROUND, grounded = p.y <= floor + 0.02;
      if (can && (i.mx || i.mz)) s.moved = p.name;
      if (i.grabs !== p.grabs) { p.grabs = i.grabs; if (can) grab(p); }
      if (i.acts !== p.acts) { p.acts = i.acts; if (can) act(p); }
      if (i.jumps !== p.jumps) { p.jumps = i.jumps; if (can && grounded) p.vy = 5.5; }
      const speed = held(p)?.kind === 'tire' ? 3 : 4.6, hold = Math.min(1, dt * (can && grounded ? 11 : 1.5));
      p.vx += ((can ? i.mx * speed : 0) - p.vx) * hold; p.vz += ((can ? i.mz * speed : 0) - p.vz) * hold;
      const lean = inside ? (grounded ? 0.35 : 1) : 0;
      p.x += (p.vx + s.pushX * lean * 0.6) * dt; p.z += (p.vz + s.pushZ * lean * 0.6) * dt;
      if (can && (i.mx || i.mz)) p.dir = Math.atan2(i.mx, i.mz);
      walls(p, inside, 0.4, slow, s.trouble?.kind !== 'mud'); // in mud, walking into the back is pushing
      fall(p, dt, aboard(p) ? 0 : GROUND);
      p.away = !aboard(p) && s.rv.v > 3 ? p.away + dt : 0;
      if (p.away > 3) { say(`${p.name} WAS LEFT BEHIND!`, 2); Object.assign(p, { x: 0, y: 3, z: 1, away: 0 }); knock(p, 0, 0, 1.6); }
    }
    for (const a of s.players) for (const b of s.players) if (a.id < b.id) {
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < 0.8 && Math.abs(a.y - b.y) < 1.4) { const k = (0.8 - d) / d / 2; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
    }
    for (const it of [...s.items]) {
      if (it.held !== null) {
        const p = s.players.find((q) => q.id === it.held);
        if (!p) { it.held = null; continue; }
        Object.assign(it, { x: p.x + Math.sin(p.dir) * 0.65, z: p.z + Math.cos(p.dir) * 0.65, y: p.y + 1, vx: 0, vy: 0, vz: 0 });
        continue;
      }
      // whatever is lying outside when the RV drives off stays on the road
      if (s.rv.v > 3 && !aboard(it)) { remove(it); if (it.kind === 'ext') item('ext', ...SPOTS.ext); continue; }
      const inside = aboard(it), floor = inside ? 0.3 : GROUND + 0.3, air = it.y > floor + 0.03, speed = Math.hypot(it.vx, it.vz);
      const grip = air ? 0.1 : it.kind === 'tire' ? 1 : 3, lean = inside ? (air ? 1 : 0.8) : 0;
      it.vx += (s.pushX * lean - it.vx * grip) * dt; it.vz += (s.pushZ * lean - it.vz * grip) * dt;
      it.x += it.vx * dt; it.z += it.vz * dt;
      const before = it.vy;
      it.vy -= G * dt; it.y += it.vy * dt;
      if (it.y < floor) { it.y = floor; it.vy = before < -3 ? -before * 0.4 : 0; }
      if (inside && it.y < 1.5) {
        if (Math.abs(it.x) > W - 0.3) { it.x = clamp(it.x, -W + 0.3, W - 0.3); it.vx *= -0.55; }
        if (it.z < -L + 0.3) { it.z = -L + 0.3; it.vz *= -0.55; }
        if (it.z > L - 0.3 && !(Math.abs(it.x) < DOOR && speed > 2)) { it.z = L - 0.3; it.vz *= -0.55; }
      }
      if (speed > 4) for (const p of s.players) if (p.id !== s.driver && p.stun <= 0 && near(p, it.x, it.z, 0.65) && it.y - p.y > 0 && it.y - p.y < 1.8) { knock(p, it.vx * 0.6, it.vz * 0.6); it.vx *= -0.3; it.vz *= -0.3; }
      if (KINDS.includes(it.kind) && near(it, ...SPOTS.pot, 1) && !s.pot.fire && !s.pot.ready && !s.pot.has.includes(it.kind)) { s.pot.has.push(it.kind); remove(it); sound('plop'); continue; }
      if (it.kind === 'box' && near(it, ...SPOTS.rack, 1.1)) { s.racked++; remove(it); say(`Box packed! ${s.racked}/${s.goal}`, 1.5); sound('ding'); }
    }
  }

  if (s.players.length > 1) swap(); else say(`${road.biome.name}. Sugar + Syrup + Blue dye into the pot!`, 5);

  s.step = (dt, input) => {
    s.events = [];
    if (s.over) return;
    s.t += dt; s.left -= dt;
    s.msgT = Math.max(0, s.msgT - dt);
    s.shake = Math.max(0, s.shake - dt * 2.5);
    if (s.players.length > 1) {
      const before = s.swapIn;
      s.swapIn -= dt;
      if (before > 3 && s.swapIn <= 3) say('JOBS SWAPPING...', 2.5);
      if (s.swapIn <= 0) { s.swapIn = SWAP; swap(); }
    }
    drive(dt, input);
    bodies(dt, input);
    cooking(dt, input);
    troubles(dt, input);
    disasters(dt);
    if (s.rv.s >= road.length) s.over = { won: s.racked >= s.goal, boxes: s.racked, goal: s.goal };
    else if (s.left <= 0) s.over = { won: false, late: true, boxes: s.racked, goal: s.goal };
  };
  s.leave = (id) => {
    const i = s.players.findIndex((p) => p.id === id);
    if (i < 0) return;
    drop(s.players[i]);
    s.players.splice(i, 1);
    if (s.driver === id) { s.driver = -1; if (s.players.length > 1) swap(); }
  };
  return s;
}
