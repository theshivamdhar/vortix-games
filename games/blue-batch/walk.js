// Your own body: walking, jumping, climbing and falling, worked out on your own computer so that it feels instant.
// Inside the RV you are measured from its floor (f = 1) and ride along; outside you are measured from the world (f = 0).
import * as THREE from 'three';
import { SOLIDS, STEPS, LADDER, SEAT, TALL } from './layout.js';
const R = 0.27, HIGH = 1.72, STEP = 0.52, G = 14;
const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3(), e = new THREE.Euler();
export const newBody = () => ({ f: 1, p: [0, 0, 2.4], v: [0, 0, 0], yaw: 0, pitch: 0, stun: 0, ground: true, bob: 0, eye: 1.55, climb: false, tele: 0, knocks: 0, land: 0, moved: 0 });

const heading = (rv) => { a.set(0, 0, -1).applyQuaternion(q.fromArray(rv.q)); return Math.atan2(-a.x, -a.z); };
export function toWorld(me, rv) { if (!me.f) return me.p; a.fromArray(me.p).applyQuaternion(q.fromArray(rv.q)); return [a.x + rv.p[0], a.y + rv.p[1], a.z + rv.p[2]]; }
const toLocal = (p, rv) => { a.set(p[0] - rv.p[0], p[1] - rv.p[1], p[2] - rv.p[2]).applyQuaternion(qi.fromArray(rv.q).invert()); return [a.x, a.y, a.z]; };
const dir = (v, rv, back) => { q.fromArray(rv.q); if (back) q.invert(); a.fromArray(v).applyQuaternion(q); return [a.x, a.y, a.z]; };
const speedAt = (p, rv) => { a.set(p[0] - rv.p[0], p[1] - rv.p[1], p[2] - rv.p[2]); b.fromArray(rv.w).cross(a); return [rv.v[0] + b.x, rv.v[1] + b.y, rv.v[2] + b.z]; };

function board(me, rv) { const p = me.p, base = speedAt(p, rv); me.v = dir([me.v[0] - base[0], me.v[1] - base[1], me.v[2] - base[2]], rv, true); me.p = toLocal(p, rv); me.f = 1; me.yaw -= heading(rv); }
function alight(me, rv) { const w = toWorld(me, rv), base = speedAt(w, rv), v = dir(me.v, rv); me.v = [v[0] + base[0], v[1] + base[1], v[2] + base[2]]; me.p = w; me.f = 0; me.yaw += heading(rv); }

export function walk(me, S, land, dt, want) { // want: x right, z forward, jump, run
  const rv = S.rv, sound = [];
  me.stun = Math.max(0, me.stun - dt); me.land = Math.max(0, me.land - dt * 3);
  if (S.driver === S.me) { // hands on the wheel
    if (!me.seat) { if (!me.f) me.f = 1; me.yaw = 0; me.pitch = -0.08; me.seat = true; }
    me.p = [...SEAT]; me.v = [0, 0, 0]; me.f = 1; me.eye = 1.13; me.moved = 0; me.ground = true; me.climb = false;
    return sound;
  }
  me.seat = false;
  const up = a.set(0, 1, 0).applyQuaternion(q.fromArray(rv.q)).y, can = me.stun <= 0;
  if (me.f && up < 0.4) alight(me, rv);
  const s = Math.sin(me.yaw), c = Math.cos(me.yaw), fast = (want.run ? 5.2 : 3.6) * (want.slow || 1), wx = can ? (want.x * c - want.z * s) * fast : 0, wz = can ? (-want.x * s - want.z * c) * fast : 0;
  const grip = me.stun > 0 ? (me.ground ? 2.5 : 0.1) : me.ground ? 11 : 1.8;
  me.v[0] += (wx - me.v[0]) * Math.min(1, grip * dt); me.v[2] += (wz - me.v[2]) * Math.min(1, grip * dt);
  // braking, turning and hills push you around on board
  if (me.f) { const k = me.ground ? 0.55 : 1; me.v[0] -= rv.a[0] * k * dt; me.v[2] -= rv.a[2] * k * dt; }
  let l = me.f ? me.p : toLocal(me.p, rv);
  const lv = me.f ? me.v : dir(me.v, rv, true), ahead = me.f ? -Math.cos(me.yaw) * want.z : -Math.cos(me.yaw - heading(rv)) * want.z;
  me.climb = can && up > 0.7 && l[0] > LADDER.x0 && l[0] < LADDER.x1 && l[2] > LADDER.z0 && l[2] < LADDER.z1 && l[1] < 2.6 && l[1] > -1.5 && Math.abs(ahead) > 0.3;
  if (me.climb) { if (!me.f) { board(me, rv); l = me.p; } me.v[1] = -ahead * 2.6; me.v[0] *= 0.6; if (ahead > 0) { me.p[2] += dt; me.v[1] = -2.4; } }
  else me.v[1] -= G * dt;
  if (want.jump && can && me.ground) { me.v[1] = 5.3; me.ground = false; sound.push('jump'); }
  const fall = me.v[1], was = me.ground;
  me.ground = false;
  const steps = Math.max(1, Math.ceil((Math.hypot(...(me.f ? me.v : [lv[0], me.v[1], lv[2]])) * dt) / 0.12));
  for (let n = 0; n < Math.min(steps, 4); n++) {
    for (let i = 0; i < 3; i++) me.p[i] += (me.v[i] * dt) / Math.min(steps, 4);
    // the RV and everything built into it
    if (up > 0.4) {
      l = me.f ? me.p : toLocal(me.p, rv);
      if (Math.abs(l[0]) < 4 && l[1] > -3 && l[1] < 6 && Math.abs(l[2]) < 9) {
        const x0 = l[0], y0 = l[1], z0 = l[2]; let floor = false, wall = 0;
        for (let pass = 0; pass < 2; pass++) for (const list of [SOLIDS, STEPS]) for (const o of list) {
          if ((o.tag === 'back' || o.tag === 'side') && S.doors[o.tag]) continue;
          if (l[0] < o.x0 - R || l[0] > o.x1 + R || l[2] < o.z0 - R || l[2] > o.z1 + R || l[1] >= o.y1 || l[1] + HIGH <= o.y0) continue;
          const rise = o.y1 - l[1], vy = me.f ? me.v[1] : me.v[1] - rv.v[1];
          if (rise <= STEP && vy < 1.5 && !me.climb) { l[1] = o.y1; floor = true; continue; }
          if (l[1] + HIGH - o.y0 < 0.3 && vy > 0 && !me.climb) { l[1] = o.y0 - HIGH; me.v[1] = 0; continue; }
          if (rise <= STEP && me.climb) { l[1] = o.y1 + 0.01; floor = true; continue; }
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
      for (const o of land.around(me.p[0], me.p[2])) push(me, o.x, o.z, o.r + R, o.y, o.y + 6);
      for (const o of S.props) if (o.kind === 'boulder' || o.kind === 'cow' || o.kind === 'stump') push(me, o.p[0], o.p[2], (o.kind === 'cow' ? 0.8 : 0.75) + R, o.p[1] - 1, o.p[1] + 0.75);
        else if (o.kind === 'log') { a.set(1, 0, 0).applyQuaternion(q.fromArray(o.q)); const t = Math.max(-4.6, Math.min(4.6, (me.p[0] - o.p[0]) * a.x + (me.p[2] - o.p[2]) * a.z)); push(me, o.p[0] + a.x * t, o.p[2] + a.z * t, 0.5 + R, o.p[1] - 1, o.p[1] + 0.5); }
    }
  }
  if (me.ground && !was && fall < -4) { me.land = Math.min(1, -fall / 10); sound.push('land'); }
  const speed = Math.hypot(me.v[0], me.v[2]); me.moved = me.climb ? 2 : me.ground ? Math.min(speed, Math.hypot(wx, wz) + 0.2) : speed * 0.5;
  const old = me.bob; me.bob += me.moved * dt * 1.9;
  if (me.moved > 0.8 && Math.floor(old / Math.PI) !== Math.floor(me.bob / Math.PI)) sound.push(me.climb ? 'rung' : me.f ? 'step' : 'dirt');
  me.eye += ((me.stun > 0.25 ? 0.45 : 1.55) - me.eye) * Math.min(1, dt * (me.stun > 0.25 ? 9 : 6));
  return sound;
}
function push(me, x, z, r, y0, y1) {
  const dx = me.p[0] - x, dz = me.p[2] - z, d = Math.hypot(dx, dz);
  if (d >= r || me.p[1] + HIGH < y0) return;
  if (me.p[1] > y1 - 0.45) { if (me.v[1] <= 0 && me.p[1] <= y1) { me.p[1] = y1; me.v[1] = 0; me.ground = true; } return; }
  me.p[0] = x + (dx / (d || 1)) * r; me.p[2] = z + (dz / (d || 1)) * r;
}
// where the eyes are and where they look
export function eyes(me, rv, camera, time) {
  const bob = me.ground || me.climb ? Math.min(1, me.moved / 3) : 0, y = me.eye + Math.abs(Math.sin(me.bob)) * 0.045 * bob - me.land * 0.22;
  const p = [me.p[0], me.p[1] + y, me.p[2]];
  e.set(me.pitch, me.yaw, Math.sin(me.bob) * 0.006 * bob + (me.stun > 0.25 ? 1.1 : 0) * Math.min(1, me.stun * 2), 'YXZ');
  camera.quaternion.setFromEuler(e);
  if (me.f) { a.fromArray(p).applyQuaternion(q.fromArray(rv.q)); camera.position.set(a.x + rv.p[0], a.y + rv.p[1], a.z + rv.p[2]); camera.quaternion.premultiply(q); }
  else camera.position.set(...p);
}
