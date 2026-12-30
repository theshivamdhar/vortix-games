// The cameras of a race. All of them give back the same few numbers, and one place turns them into a picture.
import * as THREE from 'three';
import { SPIN, wrap } from './physics.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const CAMERAS = {
  chase: ['Chase', 'Right behind the car. Best for racing.'],
  close: ['Close', 'Lower and nearer. It feels faster.'],
  far: ['Far', 'High up, with a wide view of the road and the rivals.'],
  hood: ['Hood', 'From the car, over the hood.'],
  bumper: ['Bumper', 'Just above the asphalt, no car in the way.'],
  cinema: ['Cinema', 'Long, low shots from the side, like in a film.'],
  aura: ['Aura farming', 'Moves like an edit: it circles your jumps, rolls with a corkscrew and swings out in a drift.'],
};
// back = metres behind the car, up = metres above the road, fov = lens, aim = metres ahead it looks
const RIGS = { chase: [5.5, 1.75, 53, 11], close: [4.5, 1.45, 64, 10], far: [8.8, 3.1, 56, 14], cinema: [6.6, 0.95, 50, 9], aura: [5.3, 1.4, 61, 10] };
const forward = new THREE.Vector3(), side = new THREE.Vector3(), nose = new THREE.Vector3(), turnQ = new THREE.Quaternion();

export function createRig() {
  // turn = degrees around the car, hold = looks at the road ahead (0) or at the car (1), lean = the horizon tips over
  const now = { turn: 0, hold: 0, near: 0, drop: 0, lean: 0, zoom: 0 }, want = { ...now };
  // behind = how far the camera's view is still behind the turn of the car: you see the car turn first, then the world follows
  let into = 0, behind = 0, headed = null, yaw = 0, up = 0, lift = 0, flight = null, hit = null, way = 1, t = 0;
  // the camera has weight as well: it falls back when the car shoots off, drifts wide in a bend and sinks in when it lands
  let dolly = 0, sway = 0, dip = 0, sink = 0, flew = false, fall = 0;
  return {
    // something worth a camera move: a takedown, a perfect nitro, a shockwave
    punch(kind, sideOf = 0) { hit = { kind, age: 0, side: sideOf || way }; way = -way; },
    reset() { behind = 0; headed = null; lift = dolly = sway = dip = sink = 0; flew = false; flight = hit = null; Object.assign(now, { turn: 0, hold: 0, near: 0, drop: 0, lean: 0, zoom: 0 }); },
    // o: { me, track, mode, dt, eye, look, snap, back, around, portrait, calm, zoom }. Gives back { fov, lean }
    frame(o) {
      const { me, track, dt, eye, look, snap } = o, p = me.holder.position, road = track.at(me.s, me.route);
      let mode = me.crash || me.wreck > 0 || me.finished ? 'chase' : o.mode;
      t += dt;
      // forwards the camera looks where the car goes, and a little where it points; slowly or in reverse it stays behind the car
      const slip = wrap(me.yaw - me.travel), rolling = smooth((Math.cos(slip) * me.speed - 1) / 9), view = wrap(me.yaw - slip * 0.72 * rolling);
      const heading = road.heading + view;
      if (snap || headed === null) behind = 0; else { const turned_ = Math.atan2(Math.sin(heading - headed), Math.cos(heading - headed)); if (Math.abs(turned_) < 0.3) behind = clamp(behind - turned_, -0.3, 0.3); }
      headed = heading;
      behind *= Math.exp(-dt * (o.calm ? 12 : 8));
      yaw = wrap(yaw + wrap(view - yaw) * (snap ? 1 : Math.min(1, dt * (Math.abs(view) > 0.6 ? 3.4 : 5))));
      const down = Math.cos(yaw); // 1 = looking along the road, -1 = looking back
      up += (me.h * 0.92 - up) * (snap ? 1 : Math.min(1, dt * (me.air && me.vy > 0 ? 4.6 : 12)));
      const heavy = o.calm ? 0.35 : 1;
      dolly += (clamp((me.pull || 0) * 0.02, -0.55, 0.95) - dolly) * Math.min(1, dt * 3.2);
      sway += (clamp((me.side || 0) * 0.02, -0.85, 0.85) - sway) * Math.min(1, dt * 3);
      if (flew && !me.air) sink -= clamp(-fall, 2, 14) * 0.11;
      flew = me.air;
      fall = me.vy;
      for (let left = Math.min(dt, 0.05); left > 0; left -= 0.012) { const h = Math.min(left, 0.012); sink += (-dip * 120 - sink * 13) * h; dip += sink * h; }
      const boost = [0, 0.6, 0.85, 1.2][me.mode], u = me.model.userData, tall = Math.max(0, u.height - 1.5);

      if ((mode === 'hood' || mode === 'bumper') && !o.back) {
        turnQ.copy(me.holder.quaternion);
        nose.set(0, 0, -1).applyQuaternion(turnQ);
        if (me.spin > 0) nose.set(Math.sin(road.heading + me.travel), nose.y, -Math.cos(road.heading + me.travel)); // the picture does not go round with a 360
        eye.copy(p).addScaledVector(nose, mode === 'hood' ? u.length * 0.06 : u.length / 2 + 0.12);
        eye.y += mode === 'hood' ? u.height * 0.93 + 0.12 : 0.62;
        look.copy(eye).addScaledVector(nose, 12);
        look.y -= mode === 'hood' ? 1 : 0.25;
        look.addScaledVector(side.set(Math.cos(road.heading), 0, Math.sin(road.heading)), road.curve * 130 * Math.cos(me.yaw) + o.around * 9);
        return { fov: (o.portrait ? 84 : mode === 'hood' ? 66 : 70) + clamp((me.speed - 40) * 0.2, 0, 11) * o.zoom + boost * 6 * o.zoom, lean: o.calm ? 0 : clamp(Math.atan2(Math.sin(me.roll), Math.cos(me.roll)) * 0.5, -1.2, 1.2) };
      }

      const [back_, high, lens, aim] = RIGS[mode] || RIGS.chase;
      Object.assign(want, { turn: 0, hold: 0, near: 0, drop: 0, lean: 0, zoom: 0 });
      let quick = 4; // how fast the camera follows its plan
      if (mode === 'cinema') {
        want.turn = 0.62 * Math.sin(t * 0.33) + (me.drift ? -me.drift * 0.35 : 0);
        want.hold = 0.35;
        quick = 1.6;
      } else if (mode === 'aura') {
        const k = o.calm ? 0.4 : 1;
        // ---- in the air: once around the car, and back behind it before it lands ----
        if (me.air && !flight) {
          const long = me.leap ? me.left : (me.vy + Math.sqrt(me.vy * me.vy + 34 * Math.max(0, me.h))) / 17, roll = Math.sign(me.rollRate);
          // eye goes to the side of the road that is free
          flight = { age: 0, long: Math.max(0.3, long), roll, way: Math.abs(me.n) > 1.5 && !me.leap ? Math.sign(me.n) : way, leap: !!me.leap };
          way = -way;
        }
        if (flight) {
          flight.age += dt;
          const f = flight.age / flight.long;
          if (!me.air || f > 1.4) flight = null;
          else if (flight.long > 0.65) {
            const go = smooth(f / 0.86), arc = Math.sin(Math.PI * clamp(f / 0.9, 0, 1));
            // over a gap all the way round; on the road, where walls are near, out to the open side and back
            now.turn = flight.way * (o.calm ? arc * 0.7 : flight.leap ? go * Math.PI * 2 : arc * 1.9);
            now.hold = Math.min(1, arc * 2.2);
            now.near = (flight.leap ? 1.6 : 1.1) * arc;
            now.drop = 0.5 * arc;
            now.lean = flight.roll ? -flight.roll * Math.sin(clamp(f, 0, 1) * Math.PI * 2) * 0.5 * k : 0.1 * arc * flight.way * k; // a corkscrew takes the horizon with it
            now.zoom = -7 * arc;
            quick = 0;
          }
        }
        if (quick && me.spin > 0) { const f = Math.sin(Math.PI * (1 - me.spin / SPIN)); Object.assign(want, { turn: way * f * 1.15 * k, hold: 0.75 * f, near: -1 * f, drop: 0.55 * f, zoom: -5 * f }); quick = 14; }
        else if (quick && me.drift) { Object.assign(want, { turn: -me.drift * Math.min(0.78, 0.34 + me.driftTime * 0.2) * k, hold: 0.42, near: -0.5, drop: 0.4, lean: -me.drift * 0.085 * k }); quick = 3.2; }
        else if (quick) { want.turn = Math.sin(t * 0.55) * 0.13 * k; want.drop = 0.12 + 0.18 * Math.sin(t * 0.31); }
        if (hit) {
          hit.age += dt;
          const long = hit.kind === 'takedown' ? 1.25 : 0.7, f = hit.age / long, arc = Math.sin(Math.PI * clamp(f, 0, 1)) * k;
          if (f >= 1) hit = null;
          else if (quick) {
            if (hit.kind === 'takedown') { want.turn = -hit.side * 1.05 * arc; want.hold = 0.6 * arc; want.near = 1.3 * arc; want.drop = 0.5 * arc; quick = 9; }
            else { want.near = 1.5 * arc; want.zoom = -9 * arc; want.lean += hit.side * 0.05 * arc; quick = 10; }
          }
        }
      }
      if (mode !== 'aura') flight = hit = null;
      if (quick) { const f = snap ? 1 : 1 - Math.exp(-dt * quick); now.turn = Math.atan2(Math.sin(now.turn), Math.cos(now.turn)); for (const key of Object.keys(now)) now[key] += (want[key] - now[key]) * f; }

      const turn = o.back ? Math.PI : now.turn + o.around * 1.5, hold = o.back ? 0 : Math.max(now.hold, Math.abs(o.around) * 0.8);
      const angle = road.heading + yaw + behind + road.curve * 5 * down, far = (o.portrait ? back_ * 1.4 : back_) + boost * 1.3 * o.zoom + tall * 2.2 + now.near + dolly * heavy;
      forward.set(Math.sin(angle + turn), 0, -Math.cos(angle + turn));
      eye.copy(p).addScaledVector(forward, -far);
      if (!o.back) eye.addScaledVector(side.set(Math.cos(road.heading), 0, Math.sin(road.heading)), -sway * heavy * Math.cos(turn));
      const under = me.s - far * Math.cos(turn + yaw);
      eye.y = track.at(under, me.route).y * 0.5 + road.y * 0.5 + up + (o.portrait ? high * 1.45 : high) + tall * 1.7 - now.drop + dip * heavy;
      // in a drift the camera looks into the bend, so the car moves to the outside of the picture and the road opens up
      into += (clamp(slip * rolling * (me.drift ? 0.3 : 0.12), -0.27, 0.27) - into) * (snap ? 1 : Math.min(1, dt * 4.5));
      forward.set(Math.sin(angle + turn + into), 0, -Math.cos(angle + turn + into));
      look.copy(p).addScaledVector(forward, aim);
      look.y = track.at(me.s + (o.back ? -aim : aim) * down, me.route).y + 0.85 + up * 0.9;
      if (hold) { look.x += (p.x - look.x) * hold; look.z += (p.z - look.z) * hold; look.y += (p.y + 0.75 - look.y) * hold; }
      // stay between the walls and above the road
      side.set(Math.cos(road.heading), 0, Math.sin(road.heading));
      if (Math.abs(Math.sin(turn + yaw)) > 0.2 && me.h < 4) { const off = (eye.x - road.x) * side.x + (eye.z - road.z) * side.z, most = Math.max(track.half(me.s, me.route) - 0.7, 1); if (Math.abs(off) > most) eye.addScaledVector(side, Math.sign(off) * most - off); }
      // never inside a ramp, and never inside the car
      const lane = (eye.x - road.x) * side.x + (eye.z - road.z) * side.z, ramp = track.surface(under, lane, me.route) || track.surface(under + 1.5, lane, me.route);
      if (ramp && me.h < 6) lift = Math.max(lift, ramp.h + 0.9); else lift -= lift * Math.min(1, dt * 4);
      eye.y = Math.max(eye.y, track.at(under, me.route).y + 0.45 + lift);
      const flat = Math.hypot(eye.x - p.x, eye.z - p.z);
      if (flat < 3.6) eye.y += (3.6 - flat) * 0.9;
      return { fov: (o.portrait ? lens + 16 : lens) + (clamp((me.speed - 40) * 0.16, 0, 9) + boost * 8) * o.zoom + now.zoom, lean: now.lean };
    },
  };
}
