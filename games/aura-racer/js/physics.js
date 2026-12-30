// How the cars drive. Arcade rules: corners are for drifting, nitro is a weapon.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GRAVITY = 17;
export const PERFECT = [0.62, 0.46]; // second tap while the bar is between these shares of where it started
// The tail hangs on a spring: it needs a moment to swing out, and overshoots a little when it comes back.
function swing(r, to, spring, damping, dt) {
  r.yawRate += ((to - r.yaw) * spring - r.yawRate * damping) * dt;
  r.yaw = clamp(r.yaw + r.yawRate * dt, -1.3, 1.3);
}
export const NITRO = { NONE: 0, BASIC: 1, PERFECT: 2, SHOCK: 3 };
const BURN = [0, 25, 18, 38];
const EXTRA = [0, 0.2, 0.3, 0.42];
const PUSH = [0, 5.5, 9.5, 18];
const PULL = 0.58; // the engine: how hard it pulls. The strongest cars are not twice as wild as the first one

export function createBody(stats, grid) {
  return {
    stats, s: -8 - Math.floor(grid / 2) * 9, n: grid % 2 ? 4 : -4,
    speed: 0, travel: 0, yaw: 0, steer: 0, h: 0, vy: 0, air: false,
    drift: 0, driftTime: 0, spin: 0, spinWait: 0, roll: 0, flat: 0, rollRate: 0, flatRate: 0, pitch: 0,
    nitro: 35, flicks: 0, mode: 0, startedAt: 0, startedFrom: 0, wreck: 0, safe: 0, wait: 0, time: 0, kick: 0, glow: 0, on: null, carve: false, route: 0, leap: null, left: 0, yawRate: 0, flip: null, pull: 0, side: 0, rub: 0, wreckS: 0, omega: 0, path: 0, skid: 0, spinWay: 1, idle: 0, hang: 0, since: 9,
  };
}

export const SPIN = 0.92; // seconds of a 360
// Something that is thrown into the air keeps turning at the same speed. Only the very start, when the ramp still
// touches the wheels, and the very end, when the driver catches it, are softer.
const table = (speed) => { const out = [0]; for (let i = 1; i <= 64; i++) out.push(out[i - 1] + speed((i - 0.5) / 64)); return out.map((v) => v / out[64]); };
const read = (list) => (f) => { const u = clamp(f, 0, 1) * 64, i = Math.min(63, Math.floor(u)); return list[i] + (list[i + 1] - list[i]) * (u - i); };
export const turned = read(table((f) => (f < 0.1 ? 0.5 + 5 * f : f < 0.84 ? 1 : 1 - 0.72 * ((f - 0.84) / 0.16))));
// a 360 on the road: the handbrake throws the tail round, it whips through the middle and the tyres catch it at the end
export const whirl = read(table((f) => (f < 0.24 ? 0.12 + 0.88 * Math.sin((f / 0.24) * 1.57) : f < 0.6 ? 1 : 0.06 + 0.94 * Math.cos(((f - 0.6) / 0.4) * 1.57) ** 1.2)));
// starts a flip that is over after `time` seconds: the rates only say that one is running and which way round
function throwRound(r, roll, flat, time) {
  Object.assign(r, { rollRate: roll / time, flatRate: flat / time, flip: { roll, flat, roll0: r.roll, flat0: r.flat, time, age: 0 } });
}
// A push that sets the tail swinging: a touch from another car, the wall, a hard landing
export const shove = (r, kick) => { r.yawRate = clamp((r.yawRate || 0) + kick, -4, 4); r.omega = clamp((r.omega || 0) + kick * 0.8, -3, 3); };
const DOOR = 5.5; // m/s sideways: from here a drift into a rival is a takedown
const REACH = { catch: [7.5, 4.6], hit: [5.8, 3.1] }; // a spinning car grabs rivals beside it: [metres along, metres across]
const hang = (vy, h) => (vy + Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, h))) / GRAVITY;

// Nitro and drifting never work together: starting one ends the other.
export function stopNitro(r) { r.mode = 0; }
export function pressNitro(r, event) {
  if (r.wreck > 0) return;
  if (r.drift) { event('driftEnd', r, r.driftTime); r.drift = 0; r.flicker = false; }
  if (r.mode === 0) {
    if (r.nitro < 8) return;
    r.mode = NITRO.BASIC;
    r.startedAt = r.time;
    r.startedFrom = r.nitro;
    event('nitro', r);
  } else if (r.mode === NITRO.BASIC) {
    const share = r.nitro / r.startedFrom;
    if (r.startedFrom > 97 && r.time - r.startedAt < 0.4) { r.mode = NITRO.SHOCK; event('shock', r); }
    else if (share <= PERFECT[0] && share >= PERFECT[1]) { r.mode = NITRO.PERFECT; event('perfect', r); }
  }
}

export function pressSpin(r, event) {
  if (r.wreck > 0) return;
  if (r.air) {
    // in the air a double tap is a flat spin, if there is still time to finish it
    const left = r.leap ? r.left - 0.15 : hang(r.vy, r.h);
    if (r.rollRate || r.flatRate || left < 0.5) return;
    throwRound(r, 0, Math.PI * 2 * (r.steer < 0 ? -1 : 1), left);
    event('airspin', r);
    return;
  }
  if (r.spinWait > 0 || r.speed < 11) return;
  if (r.drift) { event('driftEnd', r, r.driftTime); r.drift = 0; r.flicker = false; }
  r.spin = SPIN;
  r.spinWay = r.steer < -0.1 ? -1 : r.steer > 0.1 ? 1 : r.n > 0 ? -1 : 1; // the way you steer, or towards the open side
  r.spinWait = 1.8;
  event('spin', r);
}

// wrong way for too long, or stuck: the car is set down on the road again, facing forwards
export function putBack(r, track, event) {
  const room = track.half(r.s, r.route) - 3;
  Object.assign(r, { yaw: 0, travel: 0, omega: 0, path: 0, yawRate: 0, steer: 0, drift: 0, flicker: false, mode: 0, spin: 0, h: 0, on: null, speed: r.stats.top * 0.35, safe: 2.2, n: clamp(r.n, -room, room) });
  event('back', r);
}
export const WRECK = 2.4; // seconds until a wrecked car is back, on the spot where it was wrecked
export function wreckCar(r) {
  if (r.wreck > 0 || r.safe > 0) return false;
  Object.assign(r, { wreck: WRECK, wreckS: r.s, rub: 0, vy: 7.5, air: true, mode: 0, drift: 0, spin: 0, on: null, carve: false, flip: null, rollRate: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 3), flatRate: (Math.random() - 0.5) * 6 });
  if (r.kind === 'ai') r.wreck = 2.3;
  return true;
}

// ---- a car that is really driven ----
// hand = somebody steers this car themselves. Then it is a car on four tyres: the front wheels turn the nose, the rear axle
// follows, and the tyres pull the whole weight round behind it, as far as they can hold. Nothing moves it sideways by itself.
// yaw = where the nose points, travel = where the car really goes (both seen from the road), omega = how fast the nose turns.
// Computer drivers and TouchDrive use the simpler rules further down.
export const CAR = {
  whip: 1.15,                   // the nose never turns faster than this from the wheel alone, radians per second
  tight: 0.24,                  // 1 / the smallest circle in metres: wheels on full lock
  rear: 1.25,                   // metres from the middle of the car to the rear axle
  slow: 28, fast: 20,           // how hard the wheel turns the car (m/s² sideways), at 50 km/h and at top speed
  hold: 1.8, slide: 2.6,        // what the tyres hold, as a share of the car's grip: rolling, and thrown into a drift
  bite: 6.5, nose: 6,         // how quickly the car follows its nose, and the nose the wheels
  lead: 0.42, more: 0.7,        // how much of a bend the driver's hands follow on their own, and when you steer into it
  loose: 0.8, catch: 7,      // coming out of a slide: how much less the tyres hold, how hard the wheels pull the nose back into line
  centre: 1.3,                  // let go, and the hands bring the car straight again
  wary: 2.6, soon: 0.9,        // hands that flinch from a wall: how much, and how many seconds before it
  flow: 6,                      // how fast the line follows the arrow in a drift
  early: 0.55,                  // the tail is far out before the tyres give all they have
  least: 0.2, angle: 0.88,      // drift: the tail hangs out this far when you hardly turn, and this far in a full turn (0.88 = 50 degrees)
  show: 0.5, rest: 0.5,         // the tail always hangs out this far on a full arrow; and this share of it stays when you let go
  swing: 13, tail: 46, weight: 12, arms: 8, // how eagerly the tail swings, what slows it down, how fast the hands turn the wheel
  drift: 24, rubs: 0.15,        // how hard the arrow bends the line (m/s²), and how much speed the sliding tyres eat
  calm: 9,                     // m/s sideways: from here the arrow turns the car less and less further out, at racing speed
  reverse: 13,                  // m/s backwards
};
export const WALL = { hit: 36, angle: 0.6 }; // m/s straight into the wall, and at least about 37 degrees
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// going = metres per second the way the nose points, minus = backwards
export const going = (r) => Math.cos(r.yaw - r.travel) * r.speed;

function driveCar(r, input, road, dt, { target, rate, brake, gas, room, event }) {
  const C = CAR, st = r.stats, fit = Math.sqrt(st.grip / 36), quick = Math.max(1, fit), way = Math.sign(road.curve);
  const slip = wrap(r.yaw - r.travel), forth = Math.cos(slip) * r.speed;
  const along = (Math.cos(r.travel) * r.speed) / Math.max(0.6, 1 - r.n * road.curve), turned_ = road.curve * along * dt; // the road turns away under the car
  let vx = forth, vy = -Math.sin(slip) * r.speed;

  // ---- engine and brakes ----
  let push;
  if (brake && vx < 0.8) push = clamp(-C.reverse * brake - vx, -10 * dt, 24 * dt);      // still on the brake when it stands: it backs up
  else if (vx < -0.3) push = clamp(-vx, 0, (gas > 0.04 ? 26 : 7) * dt);                 // rolling backwards: stop first
  else push = clamp(target - (r.drift ? r.speed : vx), -rate * dt, rate * dt);
  if (r.speed > 3) push -= road.slope * 7 * Math.cos(r.yaw) * dt;

  // ---- the driver's hands: they know the road a little, but only while the car points down it ----
  const v = Math.abs(vx), aid = clamp((0.85 - Math.abs(r.drift ? r.travel : r.yaw)) / 0.35, 0, 1) * clamp((vx - 12) / 15, 0, 1);
  r.idle = Math.abs(input.steer) < 0.1 && !r.drift ? r.idle + dt : 0;
  const hands = 1 - 0.85 * clamp((r.idle - 1) / 1.2, 0, 1); // nobody at the wheel: nobody follows the road either
  const bend = road.curve * along, side = Math.sign(r.travel), nearing = side * Math.sin(r.travel) * r.speed;
  const left = nearing > 1 ? Math.max(0, room - side * r.n) / nearing : 9;
  const flinch = -side * aid * hands * C.wary * clamp(1 - left / C.soon, 0, 1);

  const enough = 1 - aid * clamp((nearing - C.calm * (r.drift ? 0.8 : 0.5)) / (C.calm * (r.drift ? 1.5 : 1)), 0, 1);
  if (r.drift) {
    // ---- drift ----
    // Measured in the real thing: angle, turning and lost speed are one and the same. The harder you turn, the further the tail
    // hangs out (up to about 50 degrees), the more the tyres pull the car round, and the more speed they rub off.
    const lean = r.steer * r.drift, into = (lean + 1) / 2, hold = st.grip * C.slide;
    const follow = bend * (way === r.drift ? Math.min(1, 0.4 + 1.2 * into) : 0.25) * aid, bow = r.drift * (lean > 0 ? 0.12 + 0.88 * lean : 0.12 + 0.5 * lean); // no arrow: it holds the bend. Arrow: tighter, or wider
    const line = bow * (bow * side > 0 ? enough : 1) * (C.drift * fit) / Math.max(r.speed, 16) + follow + flinch;
    const want = clamp((line * r.drift * r.speed) / hold, -0.2, 1);                      // how much of what the tyres hold is asked for
    // the tail follows the arrow, also where the wall leaves no room to turn. Arrow let go: it comes in by itself, before the drift is over
    const ask = Math.max(C.least + (C.angle - C.least) * Math.sign(want) * Math.abs(want) ** C.early, C.show * Math.max(0, lean)) * (Math.abs(input.steer) < 0.1 ? C.rest : 1);
    r.hang += (r.drift * ask - r.hang) * Math.min(1, C.swing * dt);                      // nothing about a car changes from one moment to the next
    r.omega += ((r.hang - slip) * C.tail - (r.omega - r.path) * C.weight) * dt;          // the tail has weight: it swings out and settles
    r.since = 0;
    // the turn never stops while the tail is still on its way out: the car goes into the drift with the turn it already had
    r.path += ((want * r.drift * hold) / Math.max(r.speed, 16) - r.path) * Math.min(1, C.flow * dt);
    const f = clamp(Math.sin(Math.abs(slip)) / Math.sin(C.angle), 0, 1.15);
    r.speed = Math.max(0, r.speed + (push > 0 ? push * (1 - 0.85 * f) : push) - (f * C.rubs * r.speed * r.speed * dt) / st.top);
    r.travel += r.path * dt - turned_;
    r.yaw += r.omega * dt - turned_;
  } else {
    // ---- tyres rolling ----
    r.since += dt;
    r.hang = slip;
    const back = 0.25 + 0.75 * clamp(r.since / 0.55, 0, 1) ** 2;                            // just out of a drift the tyres find their grip little by little
    const pull = (C.slow + (C.fast - C.slow) * clamp((v - 14) / 46, 0, 1)) * fit, loose = r.spin > 0 ? 0.4 : 1 - C.loose * clamp((Math.abs(slip) - 0.14) / 0.3, 0, 1) * clamp((v - 9) / 9, 0, 1); // tyres that slide hold less, until the nose is back in line
    const hold = st.grip * C.hold * loose, most = Math.min(hold / Math.max(v, 1), v * C.tight); // a car that stands does not turn
    let turn = Math.sign(vx || 1) * r.steer * (r.steer * side > 0 ? enough : 1) * Math.min(v * C.tight, pull / Math.max(v, 1), C.whip);
    turn += aid * hands * (bend * (C.lead + C.more * Math.max(0, r.steer * way)) - (Math.abs(input.steer) < 0.1 ? r.travel * C.centre : 0)) + flinch;
    if (v < 0.3) r.omega *= 1 - Math.min(1, 20 * dt);
    const over = Math.abs(turn) / Math.max(most, 0.001) - 1;
    if (over > 0 && vx > 14) push -= 14 * Math.min(1.5, over) * dt;                       // front tyres that slip over the road cost speed
    turn = clamp(turn, -most, most);
    if (vx > 5) turn -= clamp(slip - clamp(slip, -0.1, 0.1), -0.7, 0.7) * C.catch * back;            // the wheels roll back into line after a slide
    r.omega += (turn - r.omega) * Math.min(1, C.nose * quick * dt);
    // the rear axle cannot go sideways: the tyres push until it does not, but never harder than they can
    const force = clamp(r.omega * vx - (vy - C.rear * r.omega) * C.bite, -hold, hold);
    vx += push + r.omega * vy * dt;
    vy += (force - r.omega * vx) * dt;
    const speed = Math.hypot(vx, vy);
    r.yaw += r.omega * dt - turned_;
    if (speed > 1e-5) r.travel = r.yaw + Math.atan2(vy, vx); else r.travel = r.yaw;
    r.path = force / Math.max(speed, 5);
    r.speed = speed;
  }
  r.yaw = wrap(r.yaw);
  r.travel = wrap(r.travel);
  r.skid = r.drift || r.spin > 0 || r.speed < 6 ? 0 : clamp(Math.max((Math.abs(Math.sin(r.yaw - r.travel)) - 0.16) * 3, going(r) > 6 ? (brake - 0.5) * 1.4 : 0), 0, 1);
}

// input: { steer: -1..1, drift: bool, gas: 0..1 (missing = full), brake: 0..1 or bool }    event(name, car, detail)
export function drive(r, input, dt, track, event, boost = 1) {
  const st = r.stats, road = track.at(r.s, r.route), gas = r.mode ? 1 : input.gas ?? 1, brake = clamp(+input.brake || 0, 0, 1);
  r.time += dt;
  r.safe = Math.max(0, r.safe - dt);
  r.rub = Math.max(0, r.rub - dt);
  r.spinWait = Math.max(0, r.spinWait - dt);
  r.kick = Math.max(0, r.kick - dt);
  r.glow = Math.max(0, r.glow - dt);                      // aura mode: faster and unbreakable
  if (r.glow) r.safe = Math.max(r.safe, 0.2);

  if (r.wreck > 0) {
    r.wreck -= dt;
    r.speed *= 1 - 1.1 * dt;
    r.s += r.speed * dt * road.rate;
    track.settle(r);
    r.vy -= GRAVITY * dt;
    r.h = Math.max(0, r.h + r.vy * dt);
    if (r.h === 0 && r.vy < 0) { r.vy *= -0.35; r.rollRate *= 0.6; r.flatRate *= 0.6; }
    r.roll += r.rollRate * dt;
    r.flat += r.flatRate * dt;
    if (r.wreck <= 0) {
      Object.assign(r, { h: 0, vy: 0, air: false, roll: 0, flat: 0, rollRate: 0, flatRate: 0, travel: 0, yaw: 0, yawRate: 0, omega: 0, path: 0, steer: 0, speed: st.top * 0.4, safe: 2.6, leap: null });
      if (r.kind === 'ai') r.speed = st.top * 0.6;
      r.s = Math.min(r.s, r.wreckS); // the tumble does not count: you go on from where it happened
      const gap = track.gap(r.s, r.route);
      if (gap) { r.s += track.ahead(r.s, gap.to) + 4; r.speed = st.top * 0.85; } // nobody comes back in mid-air
      const room = track.half(r.s, r.route) - 2.5;
      r.n = clamp(r.n, -room, room);
      event('back', r);
    }
    return;
  }

  // quick hands at low speed, a heavier wheel when flying along
  r.steer += (clamp(input.steer, -1, 1) - r.steer) * Math.min(1, (input.hand ? (r.drift ? CAR.arms : 7.5 - Math.min(2.5, r.speed * 0.03)) : r.drift ? 11 : 11.5 - r.speed * 0.035) * dt);
  const v = Math.max(r.speed, 8);

  // ---- nitro ----
  if (r.mode) {
    r.nitro -= BURN[r.mode] * dt;
    if (r.nitro <= 0 || r.drift || input.drift || brake > 0.3) { r.nitro = Math.max(0, r.nitro); r.mode = 0; }
  } else r.nitro = Math.min(100, r.nitro + 1.6 * dt);

  // ---- speed ----
  const top = st.top * boost * road.boost * (1 + EXTRA[r.mode] * st.nitro) * (r.drift ? 0.9 - 0.07 * Math.min(1, Math.abs(r.yaw - r.travel)) - (input.hand ? 0.09 * clamp((r.driftTime - 2) / 1.5, 0, 1) : 0) : 1 - 0.05 * Math.abs(r.steer)) * (r.rub ? 0.72 : 1) + (r.kick > 0 ? (input.hand ? 3.5 : 6) : 0) + (r.glow ? st.top * 0.14 : 0);
  // half a trigger = half the push and a lower top speed; no gas = the car rolls out
  let target = brake ? 0 : gas > 0.04 ? top * (0.4 + 0.6 * gas) : 0, rate;
  if (brake) rate = 8 + 30 * brake;
  else if (gas <= 0.04) rate = 6 + r.speed * 0.05;
  else if (r.speed < target) rate = (0.35 + 0.65 * gas) * (8.5 + st.accel * 0.5) * PULL * (1.15 - 0.75 * (r.speed / (st.top * 1.05))) + PUSH[r.mode] + (r.glow ? 14 : 0) + (r.kick > 0 ? (input.hand ? 3 : 6) : 0);
  else rate = r.rub ? 26 : r.drift ? 13 : 9;
  rate = Math.max(rate, 3);
  const byHand = !!input.hand && !r.air; // see driveCar()
  if (!byHand) r.speed += clamp(target - r.speed, -rate * dt, rate * dt);
  if (!r.air && !byHand) r.speed -= (road.slope * 7 + (input.ease && r.speed > 24 ? 40 + rate : 0)) * dt;

  const before = r.s, lane = r.n, wasTravel = r.travel;
  if (!input.hand) r.omega = r.path = r.skid = 0;
  if (!r.air) {
    // ---- cornering ----
    const bend = road.curve * v;                 // how fast the road turns under the car
    const grip = st.grip / v;                    // how fast the tyres can turn it
    const hold = input.help || 0;                // on phones the car helps to hold the road, and pays for it with speed
    const help = clamp(bend * (0.45 + 0.5 * hold), -grip * (0.55 + 0.8 * hold), grip * (0.55 + 0.8 * hold));
    if (hold && !r.drift && Math.abs(bend) > grip) r.speed -= 16 * hold * Math.min(1, (Math.abs(bend) / grip - 1) * 2) * dt;
    let turning;
    if (r.drift) {
      const lean = r.steer * r.drift;            // +1 steering into the slide, -1 against it
      turning = r.drift * grip * 1.75 * clamp(0.62 + 0.5 * lean, 0.05, 1.12);
      // a corner that is too tight for this speed rubs speed off instead of throwing you into the wall
      if (!input.hand && Math.abs(bend) - Math.abs(help) > grip * 1.9 && bend * r.drift > 0) r.speed -= 20 * dt;
      r.driftTime += dt;
      r.nitro = Math.min(100, r.nitro + (Math.abs(road.curve) > 0.004 ? 20 : 9) * (r.rub ? 0 : 1) * dt); // sliding down a straight is worth less
      r.flicker = !!input.flick;
      if (input.flick) {
        // flick to the other side: the slide swings across instead of stopping
        r.against = input.steer * r.drift < -0.4 ? (r.against || 0) + dt : 0;
        if (input.turn === undefined ? r.against > 0.24 : input.flip) { r.against = 0; r.drift = input.turn === undefined ? Math.sign(input.steer) : -r.drift; r.flicks++; r.nitro = Math.min(100, r.nitro + 4); event('flick', r, r.flicks); }
        // and it settles at a good angle, so it never spins you into the wall
        if (input.turn !== undefined) turning = clamp(input.turn, -grip * 1.9, grip * 1.9);
        const along = bend - help, inside = (turning - along) * r.drift;
        const most = clamp((track.half(r.s, r.route) - 1.9 - r.drift * r.n) / (v * 0.42), -0.02, 0.17), past = r.drift * r.travel - most; // it hugs the inside edge, it does not hit it
        if (past > 0 && !input.hand) r.travel -= r.drift * past * Math.min(1, 9 * dt);
        if (inside > 0) turning = along + r.drift * inside * clamp((most - r.drift * r.travel) / 0.1, -0.6, 1);
      }
      const angle = r.drift * clamp(0.46 + 0.18 * lean + r.driftTime * 0.05, 0.22, 0.72);
      if (!input.hand) swing(r, r.travel + angle, r.driftTime < 0.35 ? 74 : 46, r.driftTime < 0.35 ? 11.5 : 10.5, dt); // the tail is thrown out, goes a little too far and settles
      if (!input.drift || v < (input.hand ? 14 : 20) || (input.hand && Math.abs(wrap(r.yaw - r.travel)) > 1.5)) {
        if (r.driftTime > 0.8) { r.kick = Math.min(1.4, 0.4 + r.driftTime * 0.3); } // the longer the slide, the harder it shoots out
        event('driftEnd', r, r.driftTime);
        r.drift = 0;
        r.flicker = false;
      }
    } else {
      turning = r.steer * Math.min(grip, 1.3);
      if (!input.hand) swing(r, r.travel + r.steer * (0.06 + 0.09 * Math.min(1, v / 70)), 58, 10.5, dt); // coming out of a slide it swings back once, like a real tail
      if (Math.abs(input.steer) < 0.1 && !input.hand) r.travel -= r.travel * Math.min(1, 1.5 * dt);
      if (input.drift && Math.abs(r.steer) > 0.25 && v > (input.hand ? 19 : 26) && (!input.hand || (going(r) > 17 && !brake))) {
        r.drift = Math.sign(r.steer);
        r.driftTime = 0;
        r.flicks = 0;
        event('drift', r);
      }
    }
    if (input.hand) driveCar(r, input, road, dt, { target, rate, brake, gas, room: track.half(r.s, r.route) - 1.05, event });
    else r.travel = clamp(r.travel + (turning + help - bend) * dt, -0.8, 0.8);
    // close to the wall the car bites and turns along it: a late corner costs time, not the race
    if (!input.hand) {
    const wall = Math.sign(r.travel), space = track.half(r.s, r.route) - 1.05 - wall * r.n;
    if (space < 3.2) { const most = 0.05 + 0.11 * Math.max(0, space), over = Math.abs(r.travel) - most; if (over > 0) { const cut = over * Math.min(1, 7 * dt); r.travel -= wall * cut; r.speed -= cut * r.speed * 0.35; } }
    }
  } else {
    r.vy -= GRAVITY * dt;
    r.h += r.vy * dt;
    if (r.leap) { r.left -= dt; r.safe = Math.max(r.safe, 0.3); if (track.gap(r.s, r.route)) r.h = Math.max(r.h, 0.05); }
    r.travel += (r.steer * (input.hand ? 0.22 : 0.4) - (r.carve ? 0 : road.curve * v * 0.9)) * dt; // a curved ramp carries you around the corner
    if (Math.abs(r.travel) < 1) r.travel = clamp(r.travel, -0.4, 0.4);
    if (input.hand) { // it keeps turning the way it left the ground, and the air slowly brings the nose back into the wind
      r.omega += (wrap(r.travel - r.yaw) * 5 - r.omega * 2.2) * dt;
      r.yaw = wrap(r.yaw + r.omega * dt);
      r.path = 0;
    } else swing(r, r.travel, 9, 4.2, dt); // nothing holds the tail in the air
    if (r.flip) { const f = r.flip; f.age += dt; const k = turned(f.age / f.time); r.roll = f.roll0 + f.roll * k; r.flat = f.flat0 + f.flat * k; }
    // the nose follows the flight: up at first, then the engine pulls it down
    r.pitch += (clamp(Math.atan2(r.vy, Math.max(r.speed, 20)) * 0.95 - 0.02, -0.24, 0.24) - r.pitch) * Math.min(1, 3.4 * dt);
    if (r.h <= 0) {
      const leap = r.leap, stunt = r.carve && r.rollRate ? 'corkscrew' : r.rollRate ? 'barrel' : r.flatRate ? 'flat' : null, drop = -r.vy;
      if (Math.abs(r.travel) > 0.02 || stunt) shove(r, (r.travel >= 0 ? 1 : -1) * Math.min(1.1, drop * 0.05));
      Object.assign(r, { leap: null, carve: false, flip: null, h: 0, vy: 0, air: false, roll: 0, flat: 0, rollRate: 0, flatRate: 0 });
      if (stunt) r.nitro = Math.min(100, r.nitro + (stunt === 'corkscrew' ? 45 : 35));
      event('land', r, stunt, drop, leap);
    }
  }
  if (!r.air && !r.on) { r.pitch -= r.pitch * Math.min(1, 10 * dt); r.roll -= r.roll * Math.min(1, 12 * dt); }

  if (r.spin > 0) {
    r.spin = Math.max(0, r.spin - dt);
    r.speed -= 5 * dt;
    if (r.spin === 0) { r.nitro = Math.min(100, r.nitro + 8); event('spun', r); }
  }

  // what the driver feels, for the springs of the car and for the camera: metres per second squared, forwards and to the right
  if (dt > 0) {
    r.pull += (clamp((r.speed - (r.was ?? r.speed)) / dt, -60, 60) - r.pull) * Math.min(1, 10 * dt);
    r.side += ((r.air ? 0 : clamp(byHand ? r.path * r.speed : ((r.travel - wasTravel) / dt + road.curve * v) * v, -60, 60)) - r.side) * Math.min(1, 9 * dt);
    r.was = r.speed;
  }

  // ---- move along the road ----
  const height = r.leap ? road.y : 0;
  r.s += (Math.cos(r.travel) * r.speed * dt * road.rate) / Math.max(0.6, 1 - r.n * road.curve);
  r.n += Math.sin(r.travel) * r.speed * dt;
  if (r.s < before && !r.air && track.gap(r.s, r.route)) { r.s = before; r.speed = 0; } // nobody backs into a gap
  track.settle(r);
  if (r.leap) r.h += height - track.at(r.s, r.route).y;    // over a gap the car flies through the air, whatever the road below does
  // at the end of the road: jump, always far enough
  const leap = !r.leap && track.leaps.find((l) => !r.route && track.ahead(before, l.from) < r.s - before);
  if (leap) {
    r.speed = Math.max(r.speed, 62);
    const far = leap.to - leap.from + 16, time = far / (r.speed * Math.max(0.9, Math.cos(r.travel)));
    Object.assign(r, { leap, left: time, air: true, on: null, drift: 0, flicker: false, h: Math.max(r.h, 0.02), vy: (GRAVITY * time) / 2 - leap.drop / time, travel: r.travel * 0.4, rollRate: 0, flatRate: 0 });
    event('leap', r, leap);
  }
  for (const pane of track.panes) if (!r.route && track.ahead(before, pane.s) < r.s - before && !pane.broken) { pane.broken = 6; event('smash', r, pane); }

  // a car that stands across the road needs more room: its nose or its tail touches first
  let limit = track.half(r.s, r.route) - 1.05 - (input.hand && !r.air ? 1.15 * Math.abs(Math.sin(r.yaw)) : 0);
  if (r.route) limit = Math.max(limit, Math.min(Math.abs(r.n), limit + 1.2) - 9 * dt); // squeezed gently into a narrow road
  if (Math.abs(r.n) > limit) {
    const side = Math.sign(r.n), hit = Math.max(0, side * Math.sin(r.travel) * r.speed);
    r.n = side * limit;
    // scraping and bumping never wrecks a car: only driving into the wall nose first and fast does
    if ((input.hand ? hit > WALL.hit && Math.abs(Math.sin(r.travel)) > WALL.angle : hit > 34 && Math.abs(r.travel) > 0.46) && !r.air && !r.on && !r.safe && wreckCar(r)) { event('crash', r); return; }
    if (input.hand && !r.air) {
      // metal on concrete: what goes into the wall is gone, the rest scrapes along it
      const run = Math.cos(r.travel) * r.speed * (1 - clamp(hit / 120, 0, 0.32)), off = hit > 1 ? hit * 0.13 : 0;
      r.speed = Math.hypot(run, off);
      if (hit > 0.2) r.travel = Math.atan2(-side * off, run || 0.001);
      // a glancing blow turns the car along the wall, a square one just stops it: then you need reverse
      const nose_ = Math.sin(r.yaw) * side, nose = Math.sign(Math.cos(r.yaw)) * nose_;
      if (Math.abs(Math.cos(r.yaw)) > 0.55 && r.speed > 4) r.omega = clamp(r.omega, -1, 1) * 0.3 - side * Math.sign(Math.cos(r.yaw)) * clamp(nose * 5 + hit * 0.03, 0, 2.6);
      else r.omega *= 0.3;
      // on the gas with the nose in the wall: the front slides along it and the car comes round, instead of standing there
      if (gas > 0.3 && !brake && nose_ > 0.35 && r.speed < 14 && going(r) > -1) r.omega = -side * (Math.cos(r.yaw) > -0.35 ? 1.7 : -1.7);
      if (hit > 1 || r.speed > 12) r.rub = 0.25;
      if (hit > 9) { r.mode = 0; r.kick = 0; }
      if (r.drift && hit > 7) { event('driftEnd', r, 0); r.drift = 0; r.flicker = false; }
    } else { r.speed *= 1 - clamp(hit / 110, 0, 0.16); r.speed -= 16 * dt; }
    if (!input.hand || r.air) r.travel = -side * 0.03;
    if (hit > 3 && !input.hand) shove(r, -side * Math.min(1.8, hit * 0.07)); // the nose is thrown off the wall
    if (hit > 1.5 && r.h < 2) event('scrape', r, hit);
    if (r.drift === side && hit > 6) r.drift = 0;
  }

  // ---- ramps: climb them, and take off at the end ----
  if (!r.air) {
    const under = track.surface(r.s, r.n, r.route);
    if (under && under.h - r.h > 0.75 && r.s < before) { r.s = before; r.speed *= 0.2; event('scrape', r, 6); } // backwards into the high end of a ramp
    else if (under && under.h - r.h > 0.75) {         // the side of a ramp is a wall
      const away = Math.sign(lane - under.ramp.n) || 1;
      r.n = under.ramp.n + away * (under.ramp.w + 0.35);
      r.travel = away * 0.05;
      r.h = 0;
      r.on = null;
      event('scrape', r, 6);
    } else if (under) {
      r.on = under.ramp;
      r.h = under.h;
      r.pitch += (under.pitch - r.pitch) * Math.min(1, 16 * dt);
      r.roll += (under.roll - r.roll) * Math.min(1, 12 * dt);
    } else if (r.on) {
      const ramp = r.on, over = track.ahead(ramp.s, r.s) >= ramp.len && track.ahead(ramp.s, r.s) < ramp.len + 8 && r.speed > 25 && r.h > 0.25 && r.s > before;
      r.on = null;
      if (over) {
        r.air = true;
        r.vy = clamp(r.speed * 0.15, 6, 14) * ramp.power;
        r.drift = 0;
        r.flicker = false;
        r.travel *= 0.5;
        const time = hang(r.vy, r.h), turn = Math.PI * 2;
        if (ramp.kind === 'bank') {               // corkscrew: keep rolling the way the ramp tipped you
          r.carve = true;
          r.travel = -ramp.side * 0.07;
          throwRound(r, -ramp.side * (turn - Math.abs(r.roll)), 0, time);
        } else if (ramp.kind === 'barrel') throwRound(r, turn - r.roll, 0, time);
        else if (Math.abs(r.steer) > 0.35) throwRound(r, 0, turn * Math.sign(r.steer), time);
        event('jump', r, r.carve ? 'corkscrew' : r.rollRate ? 'barrel' : r.flatRate ? 'flat' : null);
      } else if (r.h > 0.3) { r.air = true; r.vy = 0; } // slid off the side
      else r.h = 0;
    }
  }
  for (const [i, bottle] of track.bottles.entries()) {
    if (bottle.route === r.route && track.ahead(before, bottle.s) < r.s - before && Math.abs(r.n - bottle.n) < (bottle.leap ? 4.5 : bottle.ramp ? 3 : 2.3) && (bottle.leap ? !!r.leap : Math.abs(r.h - bottle.h) < (bottle.h ? 3.4 : 1.2))) event('bottle', r, i);
  }
}

// Contact between every pair. canHit(a, b) lets online races decide who judges a hit.
export function collide(cars, dt, onWreck) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const ds = b.s - a.s, dn = b.n - a.n;
      if (a.route !== b.route || Math.abs(a.h - b.h) > 1.3 || a.wreck > 0 || b.wreck > 0) continue;
      // A 360 beside a rival: the spinning car swings into it and throws it off the road.
      const spinner = a.spin > 0 && !(b.spin > 0) ? a : b.spin > 0 && !(a.spin > 0) ? b : null;
      if (spinner && Math.abs(ds) < REACH.catch[0] && Math.abs(dn) < REACH.catch[1]) {
        const prey = spinner === a ? b : a;
        if (!(prey.safe > 0)) {
          if (Math.abs(dn) > 2) spinner.n += Math.sign(prey.n - spinner.n) * 7 * dt;
          if (Math.abs(ds) < REACH.hit[0] && Math.abs(dn) < REACH.hit[1] && onWreck(spinner, prey)) continue;
        }
      }
      if (Math.abs(ds) > 4.5 || Math.abs(dn) > 2.05) continue;
      const back = ds > 0 ? a : b, front = back === a ? b : a;
      const closing = Math.cos(back.travel) * back.speed - Math.cos(front.travel) * front.speed;
      if (Math.min(Math.cos(a.travel), Math.cos(b.travel)) < 0 && closing > 8) { a.speed *= 0.75; b.speed *= 0.75; back.s -= 0.2; front.s += 0.2; shove(a, 0.4); shove(b, -0.4); continue; } // head-on
      const sideways = Math.sin(a.travel) * a.speed - Math.sin(b.travel) * b.speed;
      let hit = null;
      for (const [x, y] of [[a, b], [b, a]]) {
        if (hit || y.safe > 0) continue;
        // how fast the gap closes sideways, counted only for the car that is doing the pushing
        const own = (x === a ? 1 : -1) * Math.sign(dn || 1) * Math.sin(x.travel) * x.speed, closes = Math.sign(dn || 1) * sideways;
        const toward = own > closes / 2 ? closes : 0;
        if (x.glow > 0 || x.mode === NITRO.SHOCK) hit = [x, y];
        else if (x.mode && x === back && Math.abs(ds) > 2.6 && closing > (x.kind === 'me' ? 4.5 : 9)) hit = [x, y];
        else if (x.mode && toward > (x.kind === 'me' ? 3.5 : 6)) hit = [x, y];
        else if (x.flicker && x.driftTime > 0.35 && x.drift === (x === a ? 1 : -1) * Math.sign(dn || 1) && toward > DOOR) hit = [x, y]; // the player swings the car into someone; a light touch only pushes
      }
      if (hit && onWreck(hit[0], hit[1])) continue;
      // ordinary bump
      // the two cars lean on each other and slide apart, they do not jump apart
      const gap = 2.08 - Math.abs(dn), way = Math.sign(dn || 1), push = way * gap * Math.min(0.5, 16 * dt);
      if (Math.abs(ds) > 3.4) {
        const swap = clamp(closing, 0, 14) * 0.45;
        back.speed -= swap;
        front.speed += swap * 0.8;
        if (closing > 0) { back.s -= 0.06; front.s += 0.06; }
      } else {
        const blow = clamp(way * sideways, 0, 14);
        a.n -= push; b.n += push; a.travel -= way * (0.35 + blow * 0.06) * dt; b.travel += way * (0.35 + blow * 0.06) * dt;
        if (blow > 1.5) { shove(a, -way * blow * dt * 0.9); shove(b, way * blow * dt * 0.9); }
      }
    }
  }
}

// ---------- TouchDrive: the car keeps to the lane you picked, you decide about drifts, nitro and the way ----------

export function steerFor(r, goal, drifting, track) {
  const v = Math.max(r.speed, 15), grip = r.stats.grip / v;
  let near = 0, coming = 0;
  for (let d = 0; d <= 60; d += 10) { const c = track.at(r.s + d, r.route).curve; if (d <= 30) near += c / 4; if (d >= 10) coming += c / 6; }
  const edge = track.half(r.s, r.route) - 1.9, want = clamp((clamp(goal, -edge, edge) - r.n) / (v * 0.55), -0.3, 0.3);
  const bend = near * v, need = (want - r.travel) * 3.6 + bend - clamp(bend * 0.95, -grip * 1.35, grip * 1.35);
  const side = Math.abs(coming) > 0.0012 ? Math.sign(coming) : Math.abs(goal - r.n) > 1 ? Math.sign(goal - r.n) : 1;
  const input = { steer: clamp(need / grip, -1, 1), drift: drifting, flick: true, brake: false, help: 1, coming };
  // too fast for a corner ahead? Ease off in time; a drift may take it much faster
  for (let d = 0; d <= 150; d += 10) { const c = Math.abs(track.at(r.s + d * track.at(r.s, r.route).rate, r.route).curve); if (r.speed * r.speed > (r.stats.grip * (r.drift ? 2.6 : 1.9)) / Math.max(c, 0.001) + 2 * 34 * d) { input.ease = true; break; } }
  if (r.drift) return { ...input, steer: r.drift * 0.4, turn: need, flip: coming * r.drift < -0.0025 };
  return drifting ? { ...input, steer: side } : input;
}

// ---------- computer drivers ----------

// How hard a rival pushes. gap = metres it is behind you (minus = in front). Close to you everybody drives his own race;
// somebody you wrecked fights his way back, and when you lie far behind the leaders do not run away for good.
export const chasePace = (gap, hard) => 1 + clamp(gap / 1200, [-0.1, -0.07, -0.06, -0.05][hard], 0.07) + clamp((gap - 70) / 700, 0, 0.17) - clamp((-gap - 220) / 2600, 0, 0.07);

// brave = how fast it dares to take a corner; every map has its own value (rivals in track.js)
// Every driver has a character: fight = goes for you, block = defends the line, slip = how often a corner goes wrong,
// boost = burns nitro early, hands = how quick and restless the steering is
export const CHARACTER = {
  Viper: { fight: 0.95, block: 0.45, slip: 0.25, boost: 0.5, hands: 11 }, // the hunter
  Nova: { fight: 0.2, block: 0.8, slip: 0.08, boost: 0.4, hands: 8 },     // clean, and hard to pass
  Blaze: { fight: 0.5, block: 0.3, slip: 0.45, boost: 1, hands: 12 },     // full nitro, brakes too late
  Kairo: { fight: 0.4, block: 0.55, slip: 0.2, boost: 0.5, hands: 9 },
  Zed: { fight: 0.75, block: 0.2, slip: 0.6, boost: 0.7, hands: 14 },     // nobody knows what he does next
};
const PLAIN = { fight: 0.4, block: 0.4, slip: 0.2, boost: 0.5, hands: 10 };
export function createDriver(skill, brave = 2.3, name = '') {
  return { p: CHARACTER[name] || PLAIN, hand: 0, slipIn: 14 + Math.random() * 25, slip: 0, guard: 0, hunt: null, skill, brave, lane: (Math.random() - 0.5) * 9, change: 0, saveUp: 35 + Math.random() * 50, second: null, wantsDrift: false, angry: Math.random(), spinIn: 12 + Math.random() * 14 };
}

export function think(r, mind, cars, track, dt, event) {
  const v = Math.max(r.speed, 15), grip = r.stats.grip / v;
  let near = 0, coming = 0, sharp = 0;
  for (let d = 0; d <= 110; d += 10) {
    const c = track.at(r.s + d, r.route).curve;
    if (d <= 30) near += c / 4;
    if (d >= 20 && d <= 90) coming += c / 8;
    sharp = Math.max(sharp, Math.abs(c));
  }
  mind.change -= dt;
  if (mind.change <= 0) { mind.change = 2 + Math.random() * 4; mind.lane = (Math.random() - 0.5) * 10; mind.saveUp = (35 + Math.random() * 60) * (1.3 - mind.p.boost * 0.6); }

  let goal = mind.lane;
  if (Math.abs(coming) > 0.0025) goal = Math.sign(coming) * (3 + 3 * mind.skill); // cut the inside of the corner
  if (r.nitro < 70) {
    const bottle = track.bottles.find((b) => b.route === r.route && !b.h && track.ahead(r.s, b.s) < 100 && !b.taken);
    if (bottle && mind.skill > 0.35) goal = bottle.n;
  }
  // use a ramp that is on your side, or keep well clear of it
  if (!r.route) for (const x of track.ramps) {
    if (track.ahead(r.s, x.s) > 120) continue;
    if (mind.skill > 0.3 && Math.abs(mind.lane - x.n) < 4.5) { goal = x.n; break; }
    if (Math.abs(goal - x.n) < x.w + 1.6) goal = x.n + (goal >= x.n && x.n < 5 ? 1 : -1) * (x.w + 2);
  }
  for (const other of cars) {
    if (other === r || other.wreck > 0 || other.route !== r.route) continue;
    const ds = other.s - r.s, dn = other.n - r.n;
    if (r.mode && !other.safe && mind.angry > 0.45 && ds > 1 && ds < 28 && Math.abs(dn) < 5) goal = other.n; // go for the takedown
    else if (!r.mode && ds > 0 && ds < 15 && Math.abs(dn) < 2.4) goal = other.n + (other.n > 0 ? -3.4 : 3.4);
  }
  // Angry rivals use the 360 too, but not all the time.
  mind.spinIn -= dt;
  if (mind.spinIn < 0 && !mind.calm && mind.angry > 0.5 && !r.air && cars.some((o) => o !== r && o.route === r.route && !(o.wreck > 0) && !(o.safe > 0) && Math.abs(o.s - r.s) < 3.5 && Math.abs(o.n - r.n) < 3.4)) { mind.spinIn = 16 + Math.random() * 14; pressSpin(r, event); }
  // a fork ahead: choose a road early and get over to that side
  const fork = !r.route && track.forks.find((f) => track.ahead(r.s, f.from) < 130);
  if (fork) { if (mind.fork !== fork) { mind.fork = fork; mind.side = Math.random() < 0.5 ? -1 : 1; } goal = mind.side * 4.8; } else mind.fork = null;
  // somebody beside you in a corner: hold your line and leave room
  if (Math.abs(coming) > 0.0025 || Math.abs(near) > 0.004) for (const other of cars) {
    if (other === r || other.wreck > 0 || other.route !== r.route || Math.abs(other.s - r.s) > 7) continue;
    const dn = other.n - r.n;
    if (Math.abs(dn) < 4.5 && (goal - r.n) * dn > 0) goal = other.n - Math.sign(dn || 1) * 3.4;
  }
  if (!mind.calm) {
    // somebody faster comes up from behind: cover the line, once, and then leave it open
    mind.guard -= dt;
    if (mind.p.block > 0.25 && mind.guard < 0) for (const other of cars) {
      const gap = r.s - other.s;
      if (other === r || other.wreck > 0 || other.route !== r.route || gap < 5 || gap > 24 || other.speed < r.speed + 1.5) continue;
      if (mind.guard < -1.3) mind.guard = 3.5 + (1 - mind.p.block) * 7;
      else goal = clamp(other.n, r.n - 4, r.n + 4);
      break;
    }
    // now and then a corner goes wrong: too late on the brakes, and the car runs wide
    mind.slipIn -= dt;
    mind.slip = Math.max(0, mind.slip - dt);
    if (mind.slipIn < 0 && sharp > 0.011 && !r.route) { mind.slip = 1.3; mind.slipIn = (16 + Math.random() * 26) / (0.35 + mind.p.slip); }
    if (mind.slip) goal = -Math.sign(coming || 1) * 5;
  }
  // going for one car: get beside it, move away for a moment, then swing into it. The other can see it coming
  const hunt = mind.hunt, prey = hunt?.to;
  if (prey && prey.route === r.route && !(prey.wreck > 0)) {
    const ds = prey.s - r.s;
    if (Math.abs(ds) < 70) {
      hunt.side ||= Math.sign(r.n - prey.n) || 1;
      if (Math.abs(prey.n + hunt.side * 3.6) > track.half(r.s, r.route) - 1.4) hunt.side = -hunt.side;
      const beside = Math.abs(ds) < 4.2;
      hunt.beside = beside ? (hunt.beside || 0) + dt : Math.max(0, (hunt.beside || 0) - dt * 2);
      goal = prey.n + hunt.side * (beside ? (hunt.beside < (hunt.patience ?? 0.75) ? 4.3 : -1) : 3.4);
      if (hunt.beside > (hunt.patience ?? 0.75) + 0.7) { hunt.beside = 0; hunt.swung = true; }
      if (!r.mode && !r.drift && hunt.nitro && r.nitro > 12 && (ds > 7 || hunt.beside > 0.5)) pressNitro(r, event);
    }
  }
  if (mind.goal !== undefined && !fork) goal = mind.goal; // the mode has a plan for this car
  const edge = track.half(r.s, r.route) - 2.2;
  goal = clamp(goal, -edge, edge);

  const want = clamp((goal - r.n) / (v * 0.6), -0.3, 0.3);
  const bend = near * v, help = clamp(bend * 0.45, -grip * 0.55, grip * 0.55);
  const need = (want - r.travel) * 3.6 + bend - help;
  const late = 1 + (1 - mind.skill) * 0.12;
  if (!mind.wantsDrift && Math.abs(need) > grip * 1.05 * late && Math.abs(bend) > grip * 0.7) mind.wantsDrift = true;
  if (mind.wantsDrift && (need * (r.drift || need) < 0 || Math.abs(need) < grip * 0.5)) mind.wantsDrift = false;
  let steer = clamp(need / grip, -1, 1);
  // hands need a moment as well, and are never quite still
  mind.hand += (steer - mind.hand) * Math.min(1, mind.p.hands * dt);
  if (!mind.calm) steer = clamp(mind.hand * 0.85 + steer * 0.15, -1, 1);
  if (r.drift) steer = r.drift * clamp((Math.abs(need) / (grip * 1.75) - 0.62) / 0.5, -1, 1);

  if (!mind.calm && !r.mode && !r.drift && !mind.wantsDrift && r.nitro > mind.saveUp && sharp < 0.0075 && r.speed > 30) {
    pressNitro(r, event);
    mind.second = Math.random() < mind.skill ? (r.nitro > 97 && Math.random() < 0.6 ? 0.9 : 0.54) : null;
    if (mind.second === 0.9) pressNitro(r, event);
  }
  if (r.mode === NITRO.BASIC && mind.second && r.nitro / r.startedFrom < mind.second) { pressNitro(r, event); mind.second = null; }
  // too fast for what is coming? lift in time
  let ease = false;
  for (let d = 0; d <= 130 && !ease; d += 10) { const c = Math.abs(track.at(r.s + d, r.route).curve); ease = r.speed * r.speed > (r.stats.grip * mind.brave * (mind.slip ? 1.35 : 1) * (mind.push ? 1.7 : 1)) / Math.max(c, 0.001) + 2 * 34 * d; }
  if (ease && r.mode) stopNitro(r);
  return { steer, drift: mind.wantsDrift, brake: false, ease, help: mind.push ? 0.8 : 0 };
}
