// The car behind you, as a real car on the road: it follows, comes up beside you, and rams. You can push it off the road,
// throw things out of the back door at it, lead it into the traffic, hide from it, or simply be faster.
import { ROAD } from './world.js';
const rand = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LONG = 8.6, WIDE = 2.95; // how close the middles can come: half the RV plus half the car
const SAY = { plum: ['STOP THE VEHICLE!', 'I can see your stripes!', 'Pull over! PLEASE!'], swat: ['LAST WARNING!', 'Stop the RV! NOW!'] };

export function makeChase(x) {
  const { s, rv, land, DT, MASS, rvBody, sound, say, bubble, mate, MATE, wear, phone, done, cars, rocks, turn, V } = x;
  const at = (gap, n) => { const p = land.beside(rv.s - gap, n); return [p.x, land.ground(p.x, p.z), p.z]; };
  const phase = (q, k, t) => { q.phase = k; q.t = t; };
  // it loses life by crashes, thrown things and bullets; at zero it is over
  function hurt(n, why, p) { const q = s.chase; if (!q || q.out) return; q.hp -= n; q.hitT = 0.4; if (q.hp <= 0) done(why, p, at(q.gap, q.n)); }
  function push(side, k, up = 0.12) { const d = turn(rv.q, [side * k, up * Math.abs(k), 0]), w = rvBody.angvel(); rvBody.applyImpulse(V(d.map((v) => v * MASS)), true); rvBody.setAngvel({ x: w.x, y: w.y + clamp(-side * k * 0.06, -0.2, 0.2), z: w.z + side * k * 0.03 }, true); }
  return {
    at, hurt,
    start(q) { Object.assign(q, { n: rv.n * 0.6, vn: 0, vg: 0, phase: 'come', t: 0, side: 1, hitT: 0, bumps: 0, daze: 0, talk: 4, dodge: 0 }); return q; },
    // something flew out of the RV: does it hit the car?
    hit(it, v, p) {
      const q = s.chase; if (!q || q.out || q.daze > 1) return false; const c = at(q.gap, q.n); if (Math.hypot(it.wp[0] - c[0], it.wp[2] - c[2]) > 2.3 || it.wp[1] - c[1] > 2.2 || it.wp[1] < c[1] - 0.3) return false;
      const m = x.weight(it.kind), funny = it.kind === 'chicken'; q.daze = funny ? 4.5 : 2.4 + m * 0.12; q.splat = it.kind; phase(q, 'daze', q.daze); sound('glass', [c[0], c[1] + 1.1, c[2]]); sound('skid', c);
      q.safe += funny ? 6 : 3.5; say(funny ? 'CHICKEN ON THE WINDSCREEN! They see nothing' : pick(['RIGHT ON THE WINDSCREEN!', 'DIRECT HIT!', 'They did not see that coming!']), 2.4); if (p) { x.earn(p, 40); p.stats.fixes++; } hurt(22 + m * 5, 'throw', p); void v; return true;
    },
    step() {
      const q = s.chase, dirt = land.dirt(rv.s) || land.dirt(rv.s - 20), v = Math.max(0, rv.speed), room = (dirt ? 3.4 : ROAD + 1.4); q.t -= DT; q.hitT = Math.max(0, q.hitT - DT); q.daze = Math.max(0, q.daze - DT); if (!q.daze) q.splat = '';
      const lead = q.safe / q.need, mad = q.who === 'dent' || q.who === 'swat'; let want = 12, n = rv.n * 0.55 + Math.sin(s.t * 1.1) * 0.8, quick = 5, slip = 2.6;
      if (lead > 0.6) want = 12 + (lead - 0.6) * 70;
      if ((q.talk -= DT) <= 0 && SAY[q.who] && q.gap < 30) { q.talk = rand(7, 11); q.shout = { text: pick(SAY[q.who]), n: (q.shout?.n || 0) + 1 }; sound('siren', at(q.gap, q.n)); }
      if (q.phase === 'come' && q.gap < 15) phase(q, 'tail', rand(2, 3));
      if (q.phase === 'tail' && q.t <= 0 && v > 3 && lead < 0.75) { // what next: beside you, or into your back
        const wide = !dirt && Math.abs(rv.s - land.length) > 160 && !cars.some((c) => c.on && !c.hit && c.dir < 0 && c.s > rv.s - 15 && c.s - rv.s < 42); if (wide && Math.random() < 0.82) { q.side = rv.n > 0.4 ? -1 : rv.n < -0.4 ? 1 : pick([-1, 1]); phase(q, 'side', rand(4.5, 6)); q.told = 0; } else phase(q, 'bump', 3);
      }
      if (q.phase === 'side') {
        n = clamp(rv.n + q.side * 4.5, -room, room); want = Math.abs(q.n - rv.n) > WIDE + 0.4 || q.gap < LONG ? -0.5 : LONG + 1.5; quick = 7; slip = 4; if (!q.told && q.gap < 9) { q.told = 1; const w = q.side > 0 ? 'RIGHT' : 'LEFT'; say(`BESIDE YOU, ON THE ${w}! Steer into them`, 3); if (s.driver !== MATE && mate) bubble(mate, `On the ${w.toLowerCase()}! Hit them!`, 2.5); }
        if (q.t <= 0) phase(q, q.gap < 4 ? 'ram' : 'tail', q.gap < 4 ? 1.1 : 3);
      } else if (q.phase === 'ram') { n = rv.n; want = -0.5; slip = mad ? 7.5 : 5.5; quick = 6; if (q.t <= 0) phase(q, 'back', 2.2); }
      else if (q.phase === 'bump') { n = rv.n; want = LONG - 1; quick = 8; if (q.t <= 0) phase(q, 'back', 2); }
      else if (q.phase === 'back') { want = 15; quick = 6; if (q.t <= 0) phase(q, 'tail', rand(4, 6)); }
      else if (q.phase === 'daze') { want = 26; n = q.n + Math.sin(s.t * 7) * 2.2; quick = 9; if (q.t <= 0) phase(q, 'tail', rand(2, 4)); }
      // it must not drive through what stands on the road, but it does not always see it in time
      for (const c of cars) if (c.on && !c.hit) { const d = (c.s - (rv.s - q.gap)); if (Math.abs(d) < 4.4 && Math.abs(c.n - q.n) < 1.9) { c.hit = true; c.hitT = 0; c.body.setGravityScale(1, true); c.body.applyImpulse(V([rand(-900, 900), 2600, rand(-900, 900)]), true); hurt(c.dir < 0 ? 999 : 90, 'traffic'); if (!s.chase) return; phase(q, 'daze', 2); q.daze = 2; sound('crash', at(q.gap, q.n)); } else if (d > 0 && d < 26 && Math.abs(c.n - n) < 2.4 && q.phase !== 'daze') { n = c.n > 0 ? c.n - 3.1 : c.n + 3.1; if (c.dir > 0) want = Math.max(want, q.gap + 1); } }
      for (const o of rocks()) if (o.body) { const r = land.nearest(o.p[0], o.p[2]), d = r.s - (rv.s - q.gap); if (Math.abs(d) < 2.6 && Math.abs(r.n - q.n) < 1.7) { hurt(999, 'rocks'); return; } }
      q.n += clamp((n - q.n) * 2.2, -slip, slip) * DT + q.vn * DT; q.vn *= Math.exp(-DT * 1.9);
      const far = q.gap > 26 ? 14 : quick; q.vg += (clamp((want - q.gap) * 1.1, -far, 7) - q.vg) * Math.min(1, DT * 2.6); q.gap += q.vg * DT; if (v < 2.5 && q.gap < LONG + 1.5 && Math.abs(q.n - rv.n) < WIDE) q.gap += (LONG + 1.5 - q.gap) * Math.min(1, DT * 3);
      // two cars, one place: both feel it
      const dn = q.n - rv.n, side = Math.sign(dn) || 1, lap = WIDE - Math.abs(dn); q.rub = Math.max(0, (q.rub || 0) - DT);
      if (Math.abs(q.gap) < LONG - 0.6 && lap > 0) {
        if (q.gap > LONG - 2.2) { q.gap = LONG - 0.6; if (!q.rub) { q.rub = 0.7; const f = turn(rv.q, [0, 0, -1]); rvBody.applyImpulse(V([f[0] * MASS * 2.4, MASS * 0.25, f[2] * MASS * 2.4]), true); sound('crash', at(LONG - 2, q.n)); wear(mad ? 2 : 1.2); phase(q, 'back', 2.4); hurt(8, 'ram'); if (s.chase) say('THEY HIT US FROM BEHIND!', 1.8); } }
        else {
          const r = turn(rv.q, [1, 0, 0]), mine = (rv.v[0] * r[0] + rv.v[2] * r[2]) * side, his = -((q.n - (q.nWas ?? q.n)) / DT) * side, hard = Math.max(0, mine) + Math.max(0, his); q.n = rv.n + side * WIDE;
          if (!q.rub) { q.rub = 0.55; q.bumps++; const won = mine > 0.55 && mine > his * 0.35; sound(hard > 1.5 ? 'crash' : 'bang', x.mid(at(q.gap, q.n))); q.vn = side * (won ? 5.5 + mine * 2.6 : 3); push(-side, won ? 0.5 : Math.min(2.3, 0.9 + his * 0.25)); wear(won ? 0.6 : mad ? 2.2 : 1.6); hurt(won ? 48 + mine * 26 : 10, 'ram', x.driver()); if (!s.chase) return; if (won) { say(pick(['BAM! Right into them!', 'PUSH THEM OFF!', 'That left a mark!']), 1.8); phase(q, 'back', 1.8); } else if (q.phase !== 'side') phase(q, 'back', 2.2); }
        }
      }
      q.nWas = q.n;
      if (Math.abs(q.n) > (dirt ? 5.2 : ROAD + 3.2) && (q.vn * Math.sign(q.n) > 1.5)) return hurt(999, 'off', x.driver()); q.n = clamp(q.n, -ROAD - 3.4, ROAD + 3.4);
      void phone;
    },
  };
}
