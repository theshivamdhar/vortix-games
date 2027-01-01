// Your own body: walking, jumping, climbing and falling, worked out on your own computer so that it feels instant.
// Inside the RV you are measured from its floor (f = 1) and ride along; outside you are measured from the world (f = 0).
// in = true means in the room of the RV. The only way in or out is an open door: nothing else can put you through a wall.
import * as THREE from 'three';
import { YARD, SHOP } from './world.js';
import { SOLIDS, STEPS, LADDER, SEAT, SEATS, TALL, ROOF, HATCH } from './layout.js';
const FURNITURE = SOLIDS.filter((o) => ['seat', 'crates', 'table', 'spare', 'stove', 'cooler', 'rack', 'dash', 'sofa'].includes(o.tag));
const R = 0.27, HIGH = 1.72, STEP = 0.52, G = 14;
const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3(), e = new THREE.Euler(), level = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export const newBody = () => ({ sit: -1, sat: -1, rest: 0, up: false, in: true, tilt: 1, lift: 0, f: 1, p: [0, 0, 2.4], v: [0, 0, 0], yaw: 0, pitch: 0, stun: 0, ground: true, bob: 0, eye: 1.55, climb: false, tele: 0, knocks: 0, land: 0, moved: 0 });

const heading = (rv) => { a.set(0, 0, -1).applyQuaternion(q.fromArray(rv.q)); return Math.atan2(-a.x, -a.z); };
export function toWorld(me, rv) { if (!me.f) return me.p; a.fromArray(me.p).applyQuaternion(q.fromArray(rv.q)); return [a.x + rv.p[0], a.y + rv.p[1], a.z + rv.p[2]]; }
const toLocal = (p, rv) => { a.set(p[0] - rv.p[0], p[1] - rv.p[1], p[2] - rv.p[2]).applyQuaternion(qi.fromArray(rv.q).invert()); return [a.x, a.y, a.z]; };
const dir = (v, rv, back) => { q.fromArray(rv.q); if (back) q.invert(); a.fromArray(v).applyQuaternion(q); return [a.x, a.y, a.z]; };
const speedAt = (p, rv) => { a.set(p[0] - rv.p[0], p[1] - rv.p[1], p[2] - rv.p[2]); b.fromArray(rv.w).cross(a); return [rv.v[0] + b.x, rv.v[1] + b.y, rv.v[2] + b.z]; };

function board(me, rv) { const p = me.p, base = speedAt(p, rv); me.v = dir([me.v[0] - base[0], me.v[1] - base[1], me.v[2] - base[2]], rv, true); me.p = toLocal(p, rv); me.f = 1; me.yaw -= heading(rv); }
function alight(me, rv) { const w = toWorld(me, rv), base = speedAt(w, rv), v = dir(me.v, rv); me.v = [v[0] + base[0], v[1] + base[1], v[2] + base[2]]; me.p = w; me.f = 0; me.yaw += heading(rv); }

export function walk(me, S, land, dt, want) { // want: x right, z forward, jump, run
  const rv = S.rv, sound = [];
  if (me.rise && (me.stun > 0 || S.driver === S.me || !me.f)) me.rise = null;
  me.stun = Math.max(0, me.stun - dt); me.land = Math.max(0, me.land - dt * 3);
  if (S.driver === S.me) { // hands on the wheel
    if (!me.seat) { if (!me.f) me.f = 1; me.yaw = 0; me.pitch = -0.1; me.seat = true; }
    me.p = [...SEAT]; me.v = [0, 0, 0]; me.f = 1; me.in = true; me.eye = 1.27; me.lift = 0; me.tilt += (0.6 - me.tilt) * Math.min(1, dt * 5); me.moved = 0; me.ground = true; me.climb = false;
    return sound;
  }
  if (me.seat) { me.seat = false; me.p = [0, 0, -3.1]; me.in = true; }
  if (me.sit >= 0) { // on a chair: look around, and stand up as soon as you want to walk
    const o = SEATS[me.sit]; if (me.sat !== me.sit) { me.sat = me.sit; me.yaw = o.yaw; me.pitch = -0.08; me.rest = 0; }
    me.rest += dt; if (me.rest > 0.5 && (want.jump || Math.abs(want.x) + Math.abs(want.z) > 0.5)) me.up = true;
    me.p = [...o.p]; me.v = [0, 0, 0]; me.f = 1; me.in = !o.roof; me.near = o.roof ? [...o.p] : null; me.eye += (1.2 - me.eye) * Math.min(1, dt * 7); me.lift = 0; me.tilt += (0.7 - me.tilt) * Math.min(1, dt * 5); me.moved = 0; me.ground = true; me.climb = false;
    return sound;
  }
  me.sat = -1; me.up = false;
  if (me.rise) { // up or down the ladder in the roof hatch: it goes by itself, hand over hand
    const r = me.rise, was = r.t, { x, z, out } = HATCH, k = (a, b2) => { const t = Math.max(0, Math.min(1, (r.t - a) / (b2 - a))); return t * t * (3 - 2 * t); }; r.t += dt / 1.9; r.from ||= [...me.p];
    const up = r.up ? [r.from, [x, 0.05, z - 0.02], [x, ROOF + 0.02, z - 0.02], out] : [r.from, [x, ROOF + 0.02, z - 0.02], [x, 0.02, z - 0.02], [x - 0.25, 0, z + 0.25]], i = r.t < 0.18 ? 0 : r.t < 0.82 ? 1 : 2, q = i === 0 ? k(0, 0.18) : i === 1 ? Math.max(0, Math.min(1, (r.t - 0.18) / 0.64)) : k(0.82, 1);
    me.p = up[i].map((v, j) => v + (up[i + 1][j] - v) * q); me.v = [0, 0, 0]; me.in = me.p[1] < 1.9; me.climb = true; me.ground = false; me.moved = 2; me.lift = 0; me.eye += (1.5 - me.eye) * Math.min(1, dt * 7); me.near = [...out]; const old = me.bob; me.bob += dt * 4.6; if (Math.floor(old / Math.PI) !== Math.floor(me.bob / Math.PI)) sound.push('rung');
    { const want = 0, d = Math.atan2(Math.sin(want - me.yaw), Math.cos(want - me.yaw)); if (was < 0.5) me.yaw += d * Math.min(1, dt * 5); if (r.up && was < 0.7) me.pitch += ((was < 0.2 ? 0.7 : 0.25) - me.pitch) * Math.min(1, dt * 4); }
    if (r.t >= 1) { me.p = [...up[3]]; me.in = !r.up; me.rise = null; me.climb = false; me.ground = true; }
    return sound;
  }
  me.lift *= Math.exp(-dt * 11); me.tilt += ((me.f ? 0.82 : 0) - me.tilt) * Math.min(1, dt * 7);
  const up = a.set(0, 1, 0).applyQuaternion(q.fromArray(rv.q)).y, can = me.stun <= 0;
  if (me.f && up < 0.4 && !me.in) alight(me, rv);
  const s = Math.sin(me.yaw), c = Math.cos(me.yaw), fast = (want.run ? 5.2 : 3.6) * (want.fast || 1) * (want.slow || 1), wx = can ? (want.x * c - want.z * s) * fast : 0, wz = can ? (-want.x * s - want.z * c) * fast : 0;
  const grip = me.stun > 0 ? (me.ground ? 2.5 : 0.1) : me.ground ? 11 : 1.8;
  me.v[0] += (wx - me.v[0]) * Math.min(1, grip * dt); me.v[2] += (wz - me.v[2]) * Math.min(1, grip * dt);
  // braking, turning and hills push you around on board
  if (me.f) { const k = me.in ? (me.ground ? 0.34 : 0.2) : me.ground ? 0.45 : 1; me.v[0] -= rv.a[0] * k * dt; me.v[2] -= rv.a[2] * k * dt; }
  let l = me.f ? me.p : toLocal(me.p, rv);
  const lv = me.f ? me.v : dir(me.v, rv, true), ahead = me.f ? -Math.cos(me.yaw) * want.z : -Math.cos(me.yaw - heading(rv)) * want.z;
  me.climb = can && !me.in && up > 0.7 && l[0] > LADDER.x0 && l[0] < LADDER.x1 && l[2] > LADDER.z0 && l[2] < LADDER.z1 && l[1] < 2.6 && l[1] > -1.5 && Math.abs(ahead) > 0.3;
  if (me.climb) { if (!me.f) { board(me, rv); l = me.p; } me.v[1] = -ahead * 2.6; me.v[0] *= 0.6; if (ahead > 0) { me.p[2] += dt; me.v[1] = -2.4; } }
  else me.v[1] -= G * dt;
  // a jump pressed a moment too early, or just after the edge, still counts
  me.wish = want.jump ? 0.13 : Math.max(0, (me.wish || 0) - dt); me.stood = me.ground ? 0.1 : Math.max(0, (me.stood || 0) - dt);
  if (me.wish > 0 && can && me.stood > 0) { me.wish = me.stood = 0; me.v[1] = 5.3; me.ground = false; sound.push('jump'); }
  const fall = me.v[1], was = me.ground;
  me.ground = false;
  const steps = Math.max(1, Math.ceil((Math.hypot(...(me.f ? me.v : [lv[0], me.v[1], lv[2]])) * dt) / 0.12));
  for (let n = 0; n < Math.min(steps, 4); n++) {
    const pw = me.p, before = me.f ? [...me.p] : me.near || null;
    for (let i = 0; i < 3; i++) pw[i] += (me.v[i] * dt) / Math.min(steps, 4);
    if (me.in) { room(me, S.doors, before); if (me.in) continue; }
    // the RV and everything built into it
    if (up > 0.4) {
      l = me.f ? me.p : toLocal(me.p, rv);
      // coming in: through an open door, with your feet about as high as the floor
      const deep = l[1] > -0.35 && l[1] < 2.2 && l[2] > -5.7 && l[2] < 5 && Math.abs(l[0]) < 1.9;
      if (deep) {
        const by = (S.doors.back && Math.abs(l[0]) < 0.62 && l[2] > 4.2) || (S.doors.side && l[2] > -3.5 && l[2] < -2.5 && l[0] > 1.2);
        if (by) { if (!me.f) { board(me, rv); l = me.p; } me.in = true; room(me, S.doors, [Math.min(l[0], 1.6), 0, Math.min(l[2], 4.7)]); continue; }
        const o = me.near || [l[0] > 0 ? 2.4 : -2.4, l[1], l[2]]; l[0] = o[0]; l[2] = o[2]; // no door here: stay outside
        if (!me.f) { a.fromArray(l).applyQuaternion(q.fromArray(rv.q)); me.p = [a.x + rv.p[0], a.y + rv.p[1], a.z + rv.p[2]]; }
      } else me.near = [...l];
      if (Math.abs(l[0]) < 4 && l[1] > -3 && l[1] < 6 && Math.abs(l[2]) < 9) {
        const x0 = l[0], y0 = l[1], z0 = l[2]; let floor = false, wall = 0;
        for (let pass = 0; pass < 2; pass++) for (const list of [SOLIDS, STEPS]) for (const o of list) {
          if ((o.tag === 'back' || o.tag === 'side') && S.doors[o.tag]) continue;
          if (l[0] < o.x0 - R || l[0] > o.x1 + R || l[2] < o.z0 - R || l[2] > o.z1 + R || l[1] >= o.y1 || l[1] + HIGH <= o.y0) continue;
          const rise = o.y1 - l[1], vy = me.f ? me.v[1] : me.v[1] - rv.v[1];
          if (rise <= (o.tag === 'step' ? 1.75 : STEP) && vy < 1.5 && !me.climb) { if (rise > 0.06) me.lift -= rise; l[1] = o.y1; floor = true; continue; }
          if (l[1] + HIGH - o.y0 < 0.3 && vy > 0 && !me.climb) { l[1] = o.y0 - HIGH; me.v[1] = 0; continue; }
          if (rise <= STEP && me.climb) { me.lift -= rise; l[1] = o.y1 + 0.01; floor = true; continue; }
          const d = [l[0] - (o.x0 - R), o.x1 + R - l[0], l[2] - (o.z0 - R), o.z1 + R - l[2]], k = d.indexOf(Math.min(...d));
          l[k < 2 ? 0 : 2] += (k % 2 ? 1 : -1) * d[k]; wall |= k < 2 ? 1 : 2;
        }
        if (me.f) { if (floor) { me.v[1] = Math.max(0, me.v[1]); me.ground = true; } if (wall & 1) me.v[0] *= 0.2; if (wall & 2) me.v[2] *= 0.2; }
        else if (floor || Math.abs(l[0] - x0) + Math.abs(l[1] - y0) + Math.abs(l[2] - z0) > 1e-6) {
          a.fromArray(l).applyQuaternion(q.fromArray(rv.q)); me.p = [a.x + rv.p[0], a.y + rv.p[1], a.z + rv.p[2]];
          if (floor) { board(me, rv); me.v[1] = Math.max(0, me.v[1]); me.ground = true; }
          else { const push = Math.hypot(rv.v[0], rv.v[2]); if (push > 5 && me.stun <= 0) { me.v = [rv.v[0] * 0.9 + (Math.random() - 0.5) * 4, 5, rv.v[2] * 0.9]; me.stun = 1.4; sound.push('bonk'); } }
        }
      }
    }
    // the land
    const w = toWorld(me, rv), g = land.ground(w[0], w[2]);
    if (w[1] <= g + 0.02) {
      if (me.f) { if (Math.abs(me.p[0]) > 2.02 || me.p[2] > 5.05 || me.p[2] < -5.8) alight(me, rv); else continue; }
      me.p[1] = Math.max(me.p[1], g); if (me.v[1] < 0) me.v[1] = 0; me.ground = true;
    } else if (!me.f && was && me.v[1] <= 0 && w[1] - g < 0.3) { me.p[1] = g; me.ground = true; }
    else if (me.f && !me.ground && !me.climb && (Math.abs(me.p[0]) > 2.35 || me.p[2] > 5.45 || me.p[2] < -7.4)) alight(me, rv);
    if (!me.f) {
      yard(me, land);
      for (const o of land.around(me.p[0], me.p[2])) push(me, o.x, o.z, o.r + (o.top ? 0 : R), o.y, o.top || o.y + 6);
    }
  }
  if (me.ground && !was && fall < -4) { me.land = Math.min(1, -fall / 10); sound.push('land'); }
  const speed = Math.hypot(me.v[0], me.v[2]); me.moved = me.climb ? 2 : me.ground ? Math.min(speed, Math.hypot(wx, wz) + 0.2) : speed * 0.5;
  const old = me.bob; me.bob += me.moved * dt * 1.9;
  if (me.moved > 0.8 && Math.floor(old / Math.PI) !== Math.floor(me.bob / Math.PI)) sound.push(me.climb ? 'rung' : me.f ? 'step' : 'dirt');
  me.eye += ((me.stun > 0.25 ? 0.45 : 1.55) - me.eye) * Math.min(1, dt * (me.stun > 0.25 ? 9 : 6));
  return sound;
}
// moving about in the room: furniture pushes you to its free side, walls and ceiling simply stop you, only an open door lets you out
const HEAD = TALL - HIGH, WIDE = 0.42, X = 1.9 - WIDE, Z0 = -5.1 + R, Z1 = 5 - WIDE; // shoulders are wider than feet: nothing may poke through the wall
function room(me, doors, before) {
  const p = me.p, back = doors.back && Math.abs(p[0]) < 0.46, side = doors.side && p[2] > -3.4 && p[2] < -2.6;
  if (back && p[2] > 5.12 + R) { me.in = false; me.near = [...p]; return; }
  if (side && p[0] > 2.05 + R) { me.in = false; me.near = [...p]; return; }
  if (p[2] > Z1 && doors.back) p[0] = Math.max(-0.38, Math.min(0.38, p[0])); // between the door posts
  if (p[0] > X && doors.side && p[2] > -3.55 && p[2] < -2.45) p[2] = Math.max(-3.28, Math.min(-2.72, p[2]));
  const wall = () => {
    if (p[0] < -X) { p[0] = -X; me.v[0] = Math.max(0, me.v[0]); }
    if (p[0] > X && !(doors.side && p[2] >= -3.28 && p[2] <= -2.72)) { p[0] = X; me.v[0] = Math.min(0, me.v[0]); }
    if (p[2] < Z0) { p[2] = Z0; me.v[2] = Math.max(0, me.v[2]); }
    if (p[2] > Z1 && !(doors.back && Math.abs(p[0]) <= 0.39)) { p[2] = Z1; me.v[2] = Math.min(0, me.v[2]); }
  };
  wall();
  me.ground = false; let floor = 0;
  const hit = (o) => p[0] > o.x0 - R && p[0] < o.x1 + R && p[2] > o.z0 - R && p[2] < o.z1 + R && p[1] < o.y1 - 1e-6 && p[1] + HIGH > o.y0;
  for (let pass = 0; pass < 3; pass++) for (const o of FURNITURE) {
    if (!hit(o)) continue;
    const rise = o.y1 - p[1];
    if (rise <= STEP && o.y1 <= HEAD && me.v[1] < 1.5) { if (rise > 0.06) me.lift -= rise; p[1] = floor = o.y1; continue; }
    const d = [p[0] - (o.x0 - R) , o.x1 + R - p[0], p[2] - (o.z0 - R), o.z1 + R - p[2]];
    if (o.x0 - R < -X) d[0] = 9; if (o.x1 + R > X) d[1] = 9; if (o.z0 - R < Z0) d[2] = 9; if (o.z1 + R > Z1) d[3] = 9; // never into a wall
    const k = d.indexOf(Math.min(...d)), i = k < 2 ? 0 : 2, way = k % 2 ? 1 : -1;
    p[i] += way * d[k]; if (me.v[i] * way < 0) me.v[i] = 0;
  }
  if (before && FURNITURE.some((o) => hit(o) && o.y1 - p[1] > 0.02)) { p[0] = before[0]; p[2] = before[2]; } // wedged between two things: stay where it was fine
  wall();
  if (p[1] <= floor) { p[1] = floor; if (me.v[1] < 0) me.v[1] = 0; me.ground = true; }
  if (p[1] > HEAD) { p[1] = HEAD; if (me.v[1] > 0) me.v[1] = 0; }
}
// walls, shelves and pumps of a fuel stop
function yard(me, land) {
  const o = land.yardOf(me.p[0], me.p[2]); if (!o) return; const l = o.into(me.p[0], me.p[2]); let y = me.p[1] - o.y, moved = false;
  for (let pass = 0; pass < 2; pass++) for (const b of YARD) {
    if (l[0] <= b.x0 - R || l[0] >= b.x1 + R || l[1] <= b.z0 - R || l[1] >= b.z1 + R || y >= b.y1 || y + HIGH <= b.y0) continue;
    if (b.y0 > 1) { if (me.v[1] > 0) me.v[1] = 0; continue; }
    if (b.y1 < 2.5 && y > b.y1 - 0.4 && me.v[1] <= 0) { me.p[1] = o.y + b.y1; y = b.y1; me.v[1] = 0; me.ground = true; continue; } // on top of it
    const d = [l[0] - (b.x0 - R), b.x1 + R - l[0], l[1] - (b.z0 - R), b.z1 + R - l[1]], to = (k) => { const p = [...l]; p[k < 2 ? 0 : 1] += (k % 2 ? 1 : -1) * (d[k] + 1e-4); return p; }, taken = (p) => YARD.some((c) => c !== b && c.y0 < 1 && y < c.y1 - 0.02 && p[0] > c.x0 - R && p[0] < c.x1 + R && p[1] > c.z0 - R && p[1] < c.z1 + R);
    const ways = [0, 1, 2, 3].sort((i, j) => d[i] - d[j]), p = to(ways.find((k) => d[k] < 0.9 && !taken(to(k))) ?? ways[0]); l[0] = p[0]; l[1] = p[1]; moved = true; // never out of one wall into the next
  }
  // whatever happened above: the only way in or out of the shop is its door
  const room = l[0] > SHOP.x0 + 0.1 && l[0] < SHOP.x1 - 0.1 && Math.abs(l[1]) < SHOP.z - 0.1 && y < SHOP.tall, was = me.shop; me.shop = { room, l: [...l] };
  if (was && was.room !== room && !(l[0] < SHOP.x0 + 0.6 && Math.abs(l[1]) < SHOP.door) && Math.hypot(l[0] - was.l[0], l[1] - was.l[1]) < 1) { l[0] = was.l[0]; l[1] = was.l[1]; me.shop = was; moved = true; }
  if (moved) { const w = o.out(l[0], 0, l[1]); me.p[0] = w[0]; me.p[2] = w[2]; }
}
function push(me, x, z, r, y0, y1) {
  const dx = me.p[0] - x, dz = me.p[2] - z, d = Math.hypot(dx, dz);
  if (d >= r || me.p[1] + HIGH < y0) return;
  if (me.p[1] > y1 - 0.45) { if (me.v[1] <= 0 && me.p[1] <= y1) { me.p[1] = y1; me.v[1] = 0; me.ground = true; } return; }
  me.p[0] = x + (dx / (d || 1)) * r; me.p[2] = z + (dz / (d || 1)) * r;
}
// where the eyes are and where they look
export function eyes(me, rv, camera, time) {
  const bob = me.ground || me.climb ? Math.min(1, me.moved / 3) : 0, y = me.eye + Math.abs(Math.sin(me.bob)) * 0.045 * bob - me.land * 0.22 + me.lift;
  const p = [me.p[0], me.p[1] + y, me.p[2]];
  e.set(me.pitch, me.yaw, Math.sin(me.bob) * 0.006 * bob + (me.stun > 0.25 ? 0.45 : 0) * Math.min(1, me.stun * 2), 'YXZ');
  camera.quaternion.setFromEuler(e);
  // the head tilts along with the RV, and turns level again softly when you step out
  const flat = camera.quaternion.clone(), turnBy = heading(rv);
  // your head is pressed back, forward and sideways when the RV pulls, brakes and turns
  if (me.f) { const k = 1; me.lean = me.lean || [0, 0]; me.lean[0] += (Math.max(-6, Math.min(6, rv.a[0])) - me.lean[0]) * 0.08; me.lean[1] += (Math.max(-6, Math.min(6, rv.a[2])) - me.lean[1]) * 0.08; e.set(me.lean[1] * 0.006 * k, 0, me.lean[0] * 0.011 * k); camera.quaternion.premultiply(level.setFromEuler(e)); }
  if (me.f) { flat.premultiply(level.setFromAxisAngle(UP, turnBy)); camera.quaternion.premultiply(q.fromArray(rv.q)); a.fromArray(p).applyQuaternion(q); camera.position.set(a.x + rv.p[0], a.y + rv.p[1], a.z + rv.p[2]); }
  else { camera.position.set(...p); if (me.tilt > 0.01) camera.quaternion.premultiply(level.setFromAxisAngle(UP, -turnBy)).premultiply(q.fromArray(rv.q)); }
  if (me.tilt < 0.99) camera.quaternion.copy(flat.slerp(camera.quaternion, me.tilt));
}
