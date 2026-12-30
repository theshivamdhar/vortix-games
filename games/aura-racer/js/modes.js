// The modes that are more than a race: the police chase, the golden crown and the race against the clock.
// Also the director: it decides which rival goes for you and when, so that a race is a fight but never unfair.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (list) => list[Math.floor(Math.random() * list.length)];
export const COPS = 7, COP_CARS = ['kitsune', 'ronin', 'brute'];
// Police chase alone: a few waves. How many cars come in wave 1, 2, 3 ... (the last two cars are kept for roadblocks)
const WAVE = [2, 3, 3, 4, 5, 5], LOST = 88, AWAY = 2.2; // a unit has lost you after 2.2 s more than 88 m behind
export const crownGoal = (laps) => 10 + laps * 10;       // seconds with the crown that win
const KNOCK = (laps, hard) => 13 + laps * 4 - hard;      // seconds between two knockouts
// aura battle: what counts three times right now
const CALLS = [['DRIFT', /^drift/], ['FLIPS AND JUMPS', /spin$|barrel|corkscrew|^air$|flew over/], ['TAKEDOWNS', /takedown/], ['CLOSE PASSES', /close pass/], ['PERFECT NITRO', /perfect nitro|shockwave/]], CALL = 15;
const HEARTS = 3;
const UNITS = ['Unit 07', 'Unit 13', 'Unit 21', 'Unit 42', 'Unit 99', 'Unit 50', 'Unit 66'];
export const copName = (i) => UNITS[i % UNITS.length];
const THREATS = ['is coming for you', 'has had enough of you', 'wants your spot', 'picked a target: you'], REVENGE = ['wants revenge', 'did not forget that', 'is back, and angry'];
export const GATES = [22, 14, 8]; // gates for gold, silver and bronze against the clock

const lamp = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

// g = what the game lends to this file, always up to date: see main.js
export function createModes(g) {
  let s = {}, hunt = { next: 20, on: null }, heli = null, crown = null, gate = null, bomb = null, arrow = null;
  const { scene, soft } = g, own = new Set(), tmp = new THREE.Vector3();
  const drop = (o) => { o.removeFromParent(); o.traverse((x) => { if (x.isMesh || x.isSprite) { x.material.dispose?.(); if (!x.userData.shared) x.geometry?.dispose?.(); } }); };
  const keep = (o, home = scene) => { home.add(o); own.add(o); return o; };

  // ---------- police cars ----------
  const barShape = new THREE.BoxGeometry(0.52, 0.11, 0.24), baseShape = new THREE.BoxGeometry(1.16, 0.06, 0.3), poolShape = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
  function siren(r) {
    const all = new THREE.Group(), base = new THREE.Mesh(baseShape, new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.4 }));
    const lights = [[-1, 0xff1e14], [1, 0x1e5bff]].map(([side, color]) => {
      const box = new THREE.Mesh(barShape, new THREE.MeshBasicMaterial({ color })), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), pool = new THREE.Mesh(poolShape, Object.assign(lamp(color), { map: soft }));
      box.position.set(side * 0.29, 0.08, 0);
      glow.position.set(side * 0.29, 0.14, 0);
      glow.scale.setScalar(2.1);
      pool.position.set(side * 1.6, 0.06, 0);
      pool.renderOrder = 3;
      box.userData.shared = pool.userData.shared = true;
      all.add(box, glow);
      r.holder.add(pool);
      own.add(pool);
      return { box, glow, pool, color: new THREE.Color(color) };
    });
    base.userData.shared = true;
    all.add(base);
    r.body.add(all);
    own.add(all);
    r.siren = { all, lights, beat: Math.random() * 3 };
  }
  function blink(r) {
    const { all, lights, beat } = r.siren, tall = r.model.userData.height || 1.3, t = g.played * 2.3 + beat;
    all.position.set(0, tall - 0.62 + 0.05, 0.05);
    lights.forEach((l, i) => {
      const k = (t + i * 0.5) % 1, on = k < 0.5 && (k * 8) % 1 < 0.62 ? 1 : 0.08;
      l.box.material.color.copy(l.color).multiplyScalar(0.25 + on * 2.4);
      l.glow.material.opacity = on * 0.9;
      l.pool.material.opacity = on * (r.air ? 0 : 0.42);
    });
  }

  const free = (at, route = 0) => !g.track.gap(at, route) && !g.track.gap(at + 60, route) && !g.track.leaps.some((l) => g.track.ahead(at, l.from) < 130 || g.track.ahead(l.from, at) < l.to - l.from + 60);
  const cops = () => g.racers.filter((r) => r.cop && r.kind === 'ai');
  function send(r, metres, speed) {
    const { me, track } = g, at = me.s + metres * track.at(me.s, me.route).rate;
    if (!free(at)) return false;
    Object.assign(r, { off: false, block: false, s: at, n: clamp(me.n + (Math.random() - 0.5) * 7, -6, 6), route: 0, h: 0, vy: 0, air: false, leap: null, on: null, wreck: 0, roll: 0, flat: 0, rollRate: 0, flatRate: 0, pitch: 0, travel: 0, yaw: 0, yawRate: 0, drift: 0, spin: 0, mode: 0, safe: 0.6, speed, sinceWreck: 0 });
    track.settle(r);
    r.mind.hunt = { to: me, patience: 0.9 };
    r.holder.visible = true;
    return true;
  }
  const park = (r, wait = 3) => { r.off = true; r.block = false; r.back = g.time + wait; r.route = -1; r.holder.visible = false; r.trail.mesh.visible = false; r.mind.hunt = null; };

  // Two cars across the road, with room on one side. With nitro, in Aura Mode or in a 360 you go straight through them.
  function roadblock() {
    const { me, track } = g, two = cops().slice(-2).filter((r) => r.off), at = me.s + 330;
    if (two.length < 2 || track.forkAt(at) || track.forkAt(me.s) || !free(at) || track.zone(at) === 'glass' || track.ramps.some((r) => Math.min(track.ahead(r.s, at), track.ahead(at, r.s)) < 70)) return false;
    const open = Math.random() < 0.5 ? -1 : 1;
    two.forEach((r, i) => { send(r, 330, 0); Object.assign(r, { block: true, s: at + i * 1.5, n: -open * (6.4 - i * 4.9), yaw: open * (1.25 - i * 0.15), speed: 0, safe: 0 }); r.mind.hunt = null; });
    s.block = { at, open, told: false };
    g.moment(`ROADBLOCK  ${open < 0 ? '← GO LEFT' : 'GO RIGHT →'}`, 2300, 'bad');
    g.Dj.horn();
    return true;
  }

  // A chase alone comes in waves. Every unit follows you, lines up, warns, and then strikes: from behind, from the side, or by
  // braking in front of you. A hit fills the BUSTED bar. Wreck them or leave them behind; when all are gone the wave is won.
  const waves = () => g.live.laps + 1;
  function nextWave() {
    const { me } = g, units = cops().slice(0, -2), many = Math.min(units.length, WAVE[s.wave] + (g.live.hard > 2 ? 1 : 0));
    s.wave++;
    s.units = units.slice(0, many);
    s.waveAt = g.time;
    s.strike = 3.2;
    s.units.forEach((r, i) => { r.gone = ''; r.away = 0; r.op = { kind: 'tail', t: 0 }; r.slot = i; r.wing = 0; if (!send(r, -(34 + i * 13), me.speed + 9)) { r.due = g.time + 0.4; } });
    g.moment(`WAVE ${s.wave} OF ${waves()}: ${many} UNITS`, 1900, 'bad');
    g.Dj.horn();
  }
  function over(r, how) {
    r.gone = how;
    if (how === 'LOST') park(r, 1e9);
    g.gain(how === 'LOST' ? 220 : 150, how === 'LOST' ? `lost ${r.name}` : `${r.name} is out`);
    if (how === 'LOST') g.moment(`${r.name.toUpperCase()} LOST YOU`, 1000, 'gold');
  }
  function struck(r) {
    const { me, live } = g;
    s.bust = clamp(s.bust + [0.12, 0.16, 0.2, 0.24][live.hard], 0, 1);
    me.speed *= 0.86;
    me.travel += Math.sign(me.n - r.n || 1) * 0.07;
    g.crunch(r);
    g.moment('HIT!', 700, 'bad');
    r.op = { kind: 'spent', t: 0 };
    s.strike = Math.max(s.strike, 1.8);
  }
  function police(dt) {
    const { me, time, track, live } = g;
    if (me.finished || s.over) return;
    if (!s.units) { // between two waves: breathe, fill up
      s.rest -= dt;
      s.bust = Math.max(0, s.bust - dt * 0.05);
      if (s.wave) me.nitro = Math.min(100, me.nitro + dt * 9);
      if (s.rest <= 0) nextWave();
      if (s.units) return;
    }
    let near = 0, close = 999, beside = 0;
    s.units?.filter((r) => !r.gone && !r.off).sort((a, b) => b.s - a.s).forEach((r, i) => { r.post = i; }); // the first two drive next to you, where you see them
    const calm = me.wreck > 0 || me.crash || me.safe > 0.3 || me.air;
    for (const r of cops()) {
      const ds = r.s - me.s;
      if (r.block) {
        if (Math.abs(ds) < 4.2 && Math.abs(r.n - me.n) < 2.9 && me.h < 1.3 && !(me.wreck > 0)) {
          if (me.mode || me.glow || me.spin > 0) { r.block = false; g.hit(me, r); g.gain(300, 'through the roadblock'); }
          else if (!(me.safe > 0)) g.wreckMe(r);
        }
        if (ds < -45) { park(r, 1e9); s.block = null; }
        continue;
      }
      if (!s.units?.includes(r)) { if (!r.off && !(r.wreck > 0)) park(r, 1e9); continue; }
      if (r.gone) { if (!r.off && !r.crash && !(r.wreck > 0)) park(r, 1e9); continue; }
      if (r.off) { if (time > (r.due || 0)) { if (send(r, -(40 + r.slot * 13), me.speed + 9)) r.op = { kind: 'tail', t: 0 }; else r.due = time + 0.4; } continue; }
      if (r.wreck > 0 || r.crash) { over(r, 'WRECKED'); continue; }
      const fresh = time - s.waveAt < 8; // they do not give up in the first seconds
      r.away = !fresh && (ds < -LOST || ds > 260) ? (r.away || 0) + dt : Math.max(0, (r.away || 0) - dt * 2);
      if (r.away > AWAY) { over(r, 'LOST'); continue; }
      const op = r.op, dn = r.n - me.n, gap = Math.hypot(ds, dn * 1.4), same = r.route === me.route;
      op.t += dt;
      close = Math.min(close, gap);
      if (gap < 15) near++;
      // where it wants to be: metres behind (-) or ahead, how far to the side, and how fast it may go for that
      const side = (op.side ||= Math.sign(dn) || (r.slot % 2 ? 1 : -1));
      const wing = r.post < 2;
      if (wing && gap < 9) beside++;
      let to = wing ? 1.5 - r.post * 1.5 : -(8 + r.post * 4), n = me.n + (wing ? (r.wing ||= r.post ? -(s.units.find((x) => x !== r && !x.gone && x.post < 2)?.wing || 1) : Math.sign(dn) || 1) * 4.9 : [2.6, -2.6, 0][r.post % 3]), most = (fresh || ds < -40 && time - s.waveAt < 16 ? 1.3 : 1.0) + live.hard * 0.022 + (time - s.waveAt > 45 ? -0.05 : 0), rush = 0;
      if (op.kind === 'ram') {
        if (op.t < 0.95) { to = -11; n = me.n; op.aim = me.n; }
        else { op.aim += clamp(me.n - op.aim, -1.7 * dt, 1.7 * dt); n = op.aim; to = 12; most = 1.5; rush = 15; if (ds > 5.5 || op.t > 3.4) missed(r); else if (same && Math.abs(ds) < 4.9 && Math.abs(dn) < 2 && me.h < 1.2 && !calm) struck(r); }
      } else if (op.kind === 'side') {
        most = 1.4;
        if (!op.there) { to = 0; n = me.n + side * 4.1; if (Math.abs(ds) < 3.5) { op.there = op.t; g.Dj.tick(); } else if (op.t > 4.5) op.kind = 'spent'; }
        else if (op.t - op.there < 0.75) { to = 0; n = me.n + side * 4.1; }
        else { to = 0; n = me.n - side; if (same && Math.abs(ds) < 4.6 && Math.abs(dn) < 2.2 && me.h < 1.2 && !calm) struck(r); else if (op.t - op.there > 1.7) missed(r); }
      } else if (op.kind === 'cut') {
        most = 1.45;
        if (!op.there) { to = 17; n = ds > 4 ? me.n : me.n + side * 4; if (ds > 13) { op.there = op.t; g.Dj.tick(); } else if (op.t > 6) op.kind = 'spent'; }
        else { n = r.n; to = -30; most = 0.62; if (same && ds < 5 && ds > -3 && Math.abs(dn) < 2 && me.h < 1.2 && !calm) struck(r); else if (ds < -5) missed(r); }
      } else if (op.kind === 'spent') { to = -4; most = 0.93; if (op.t > 2.4) { op.kind = 'tail'; op.t = 0; op.side = 0; } }
      r.want = clamp(me.speed + (to - ds) * 0.55 + rush, 8, me.stats.top * most);
      r.speed += clamp(r.want - r.speed, -34 * dt, 26 * dt);
      const edge = track.half(r.s, r.route) - 1.6;
      r.mind.goal = same ? clamp(n, -edge, edge) : undefined;
    }
    s.close = close;
    if (!s.units) return;
    // one strike at a time (two in late waves on Hard), and never while you are down
    const left = s.units.filter((r) => !r.gone), busy = left.filter((r) => ['ram', 'side', 'cut'].includes(r.op?.kind)).length;
    if ((s.strike -= dt) < 0 && !calm && busy < (live.hard > 1 && s.wave > 2 ? 2 : 1)) {
      const r = left.filter((x) => !x.off && x.op.kind === 'tail' && x.route === me.route && x.s - me.s < 6 && x.s - me.s > -48).sort((a, b) => b.s - a.s)[0];
      if (r) {
        const dice = Math.random(), kind = r.post < 2 ? (dice < 0.5 ? 'side' : dice < 0.75 ? 'cut' : 'ram') : 'ram';
        r.op = { kind, t: 0, side: 0 };
        s.strike = [4.6, 3.6, 2.9, 2.3][live.hard];
        if (kind === 'ram') g.Dj.dun(0);
      } else s.strike = 0.4;
    }
    if (s.wave > 1 && time > s.nextBlock && !s.block) s.nextBlock = roadblock() ? time + 26 + Math.random() * 12 : time + 1.5;
    if (s.block && s.block.at < me.s - 60) s.block = null;
    // standing still next to a police car is the end; far from all of them you cool down
    const slow = me.speed < 20 && time > 6 && !(me.safe > 1.5);
    s.bust = clamp(s.bust + dt * (slow && near ? 0.2 + near * 0.1 : beside > 1 && !calm ? 0.012 : close > 45 ? -0.035 : 0), 0, 1);
    if (s.bust >= 1) { s.busted = s.over = true; g.moment('BUSTED', 1800, 'bad'); g.finish(); return; }
    if (!left.length) {
      s.units = null;
      s.bust = Math.max(0, s.bust - 0.3);
      if (s.wave >= waves()) { s.over = true; g.moment('YOU ESCAPED', 1800, 'gold'); g.finish(); return; }
      s.rest = 6;
      g.gain(400, 'wave cleared');
      g.moment('WAVE CLEARED', 1600, 'gold');
      g.Dj.horn();
    }
    chopper(dt, s.wave >= waves() ? 3 : 1);
  }
  function missed(r) { r.op = { kind: 'spent', t: 0 }; if (!(g.me.wreck > 0)) { g.gain(120, `dodged ${r.name}`); g.moment('DODGED', 700, 'gold'); } }

  // From level 3 on a helicopter holds its light on you.
  function chopper(dt, level) {
    const { me, track } = g;
    if (level < 3) return;
    if (!heli) {
      const all = keep(new THREE.Group()), cone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 5.2, 1, 26, 1, true).translate(0, -0.5, 0), Object.assign(lamp(0xcfe2ff), { opacity: 0.075, side: THREE.DoubleSide })), pool = keep(new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), Object.assign(lamp(0xdceaff), { map: soft, opacity: 0.5 })));
      pool.renderOrder = 3;
      keep(cone);
      heli = { all, cone, pool, s: me.s - 60, n: 0 };
      new GLTFLoader().loadAsync('assets/props/heli.glb').then(({ scene: model }) => { const box = new THREE.Box3().setFromObject(model); model.scale.setScalar(4 / (box.max.y - box.min.y)); if (heli) heli.all.add(model); }).catch(() => {});
    }
    heli.s += (me.s - 9 - heli.s) * Math.min(1, dt * 2.2);
    heli.n += (me.n + Math.sin(g.played * 0.9) * 3.5 - heli.n) * Math.min(1, dt * 1.8);
    const under = ['tunnel', 'hall', 'glass'].includes(track.zone(me.s, me.route));
    for (const o of [heli.all, heli.cone, heli.pool]) o.visible = !under;
    track.place(heli.s, heli.n - 8, 27 + Math.sin(g.played * 1.3), heli.all.position, me.route);
    heli.all.rotation.set(0.12, -track.at(heli.s, me.route).heading + Math.PI, 0.1, 'YXZ');
    track.place(me.s + 2, heli.n, 0.07, heli.pool.position, me.route);
    tmp.subVectors(heli.pool.position, heli.all.position);
    heli.cone.position.copy(heli.all.position);
    heli.cone.scale.set(1, tmp.length(), 1);
    heli.cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tmp.normalize());
  }

  // ---------- the golden crown ----------
  function makeCrown() {
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: 0.18, emissive: 0xb07010, emissiveIntensity: 0.9 }), all = keep(new THREE.Group());
    all.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 0.34, 20, 1, true), Object.assign(gold, { side: THREE.DoubleSide })));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, spike = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.5, 4), gold), ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), gold); spike.position.set(Math.cos(a) * 0.6, 0.38, Math.sin(a) * 0.6); ball.position.set(Math.cos(a) * 0.6, 0.66, Math.sin(a) * 0.6); all.add(spike, ball); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.3, 46, 20, 1, true).translate(0, 22, 0), Object.assign(lamp(0xffc24a), { opacity: 0.13, side: THREE.DoubleSide, fog: false }));
    all.add(beam);
    return { all, beam };
  }
  // a red arrow over the car that matters now
  function point(r, color = 0xff4a2a) {
    if (!arrow && r) {
      const c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = c.height = 128;
      x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 9; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(16, 22); x.lineTo(64, 48); x.lineTo(112, 22); x.lineTo(64, 112); x.closePath(); x.stroke(); x.fill();
      arrow = keep(new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false })));
      arrow.renderOrder = 9;
    }
    if (!arrow) return;
    arrow.visible = !!r && r.holder.visible && !(r.wreck > 0);
    if (!arrow.visible) return;
    arrow.material.color.setHex(color);
    arrow.position.copy(r.holder.position);
    arrow.position.y += (r.model.userData.height || 1.3) + 1.5 + Math.sin(g.played * 7) * 0.16;
    arrow.scale.setScalar(clamp(arrow.position.distanceTo(g.eye) * 0.055, 0.8, 3.4));
  }
  const alive = () => g.racers.filter((r) => !r.out && !r.doomed && !r.cop);
  // out of the race with a bang: first you see it, then it counts
  function doom(r) {
    if (r.doomed || r.out) return;
    r.doomed = g.time + 1.25;
    g.blast(r);
  }
  function reap() {
    for (const r of g.racers) {
      if (r.doomed && !r.out && g.time > r.doomed) { g.out(r); if (r.kind === 'ai') setTimeout(() => g.racers.includes(r) && park(r, 1e9), 900); }
    }
    const left = alive();
    if (!s.over && left.length < 2 && left[0] === g.me && !g.racers.some((r) => r.doomed && !r.out)) { s.over = true; g.finish(); }
  }
  const touching = (a, b) => a.route === b.route && Math.abs(a.s - b.s) < 5.4 && Math.abs(a.n - b.n) < 2.7 && Math.abs(a.h - b.h) < 1.6;
  function giveCrown(r, tell = true) {
    if (!r || s.holder === r) return;
    const was = s.holder, { me } = g;
    s.holder = r;
    s.safe = g.time + 3;
    if (tell) g.send({ type: 'crown', to: r.id });
    g.ring(r, 0xffc24a, 20);
    g.Dj.impact(0.7);
    if (r === me) { g.gain(was ? 400 : 200, was ? 'stole the crown' : 'took the crown'); g.moment(was ? `CROWN STOLEN FROM ${was.name.toUpperCase()}` : 'THE CROWN IS YOURS', 1600, 'gold'); g.Dj.horn(); }
    else { if (was === me) { g.moment(`${r.name.toUpperCase()} TOOK YOUR CROWN`, 1500, 'bad'); g.Dj.fail(); } g.feed(`${r.name} has the crown`); }
  }
  function king(dt) {
    const { me, racers, track, time, room } = g;
    crown ||= makeCrown();
    if (!s.holder || !racers.includes(s.holder)) {
      s.holder = null;
      if (s.spot < me.s - 150) s.spot = me.s + 350;
      track.place(s.spot, 0, 1.5, crown.all.position);
      crown.all.scale.setScalar(1);
      for (const r of racers) if ((r === me || (r.kind === 'ai')) && !(r.wreck > 0) && r.s >= s.spot && r.s < s.spot + 40) { giveCrown(r); break; }
    } else {
      const h = s.holder, goal = crownGoal(g.live.laps);
      if (!me.finished) h.hold = (h.hold || 0) + dt;
      if (h.kind !== 'remote') h.nitro = Math.min(h.nitro, 25); // a crown is heavy: only a little nitro for whoever wears it
      if (h.hold > goal - 8 && !h.told) { h.told = true; if (h === me) g.moment('8 MORE SECONDS', 1300, 'gold'); else g.warn(`${h.name} wins in 8 seconds`); }
      if (h.wreck > 0 && h.kind !== 'remote') { s.holder = null; s.spot = Math.max(h.s, me.s) + 160; g.feed('The crown rolls down the road'); }
      crown.all.position.copy(h.holder.position);
      crown.all.scale.setScalar(h === me ? 0.42 : 1);
      crown.all.position.y += (h.model.userData.height || 1.3) + (h === me ? 0.4 : 1.05) + h.h * 0.02;
      if (h === me && !me.finished && (s.pay += dt) > 5) { s.pay = 0; g.gain(120, 'king of the road'); }
      if (time > s.safe && !(h.glow > 0)) for (const r of racers) if (r !== h && (r === me || (r.kind === 'ai' && !room)) && !(r.wreck > 0) && touching(r, h)) { giveCrown(r); break; }
    }
    if (!s.over && racers.some((r) => (r.hold || 0) >= crownGoal(g.live.laps))) { s.over = true; g.finish(); return; }
    crown.all.rotation.y = g.played * 1.7;
    crown.beam.visible = s.holder !== me;
    for (const r of racers) if (r.kind === 'ai') { const to = s.holder && s.holder !== r ? s.holder : null; if (r.mind.hunt?.to !== to) r.mind.hunt = to ? { to, patience: 0.2, nitro: true, crown: true } : null; }
  }

  // ---------- the bomb: get rid of it by touching somebody before it goes off ----------
  function makeBomb() {
    const all = keep(new THREE.Group()), ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.25, metalness: 0.6 })), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 1, roughness: 0.3 })), spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xff7a1e, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    cap.position.y = 0.55; spark.position.y = 0.78;
    all.add(ball, cap, spark);
    return { all, ball, spark };
  }
  function giveBomb(r, left = 18, tell = true) {
    const { me } = g, was = s.holder;
    s.holder = r;
    s.left = left;
    s.safe = g.time + 1.8;
    if (tell) g.send({ type: 'bomb', to: r.id, left });
    g.ring(r, 0xff5a1e, 16);
    if (r === me) { g.moment('YOU HAVE THE BOMB: RAM SOMEBODY', 1700, 'bad'); g.Dj.fail(); }
    else if (was === me) { g.gain(350, 'passed the bomb'); g.moment(`${r.name.toUpperCase()} HAS IT NOW`, 1300, 'gold'); g.Dj.horn(); }
    else g.feed(`${r.name} has the bomb`);
  }
  // it went off. Alone that is the end for this car; with friends everybody has three lives
  const lives = () => (g.room ? 3 : 1);
  function boom(r, tell = true) {
    r.booms = (r.booms || 0) + 1;
    s.holder = null;
    s.spot = g.time + 3;
    s.round++;
    if (tell) g.send({ type: 'boom', count: r.booms });
    const last = r.booms >= lives();
    if (last && (r === g.me || !g.room)) doom(r); else g.blast(r);
    // stand too close and it takes you along
    if (!g.room) for (const o of g.racers) if (o !== r && !o.out && o.route === r.route && Math.abs(o.s - r.s) < 9 && Math.abs(o.n - r.n) < 5 && !(o.wreck > 0) && o.kind === 'ai') g.blast(o);
    if (r === g.me) g.moment(last ? 'BOOM. YOU ARE OUT' : 'BOOM', 1500, 'bad'); else { g.gain(250, 'still in one piece'); g.moment(`${r.name.toUpperCase()} BLEW UP`, 1500, 'gold'); }
  }
  const fuse = () => Math.max(9, 17 - s.round * 1.6);
  function hot(dt) {
    const { me, racers, time, room } = g;
    bomb ||= makeBomb();
    if (s.holder && (!racers.includes(s.holder) || s.holder.out)) { s.holder = null; s.spot = time + 1; }
    const h = s.holder;
    bomb.all.visible = !!h;
    if (me.finished) return point(null);
    reap();
    if (!h) {
      point(null);
      const left = alive();
      if (time > Math.max(4, s.spot) && left.length > 1 && (!room || Math.min(...left.map((r) => r.id)) === me.id)) giveBomb(pick(s.round || room ? left : left.filter((r) => r !== me)), fuse()); // the first one is never yours
      return;
    }
    s.left -= dt;
    const fast = clamp(1.3 - s.left / 18, 0.15, 1.2), beat = Math.sin(g.played * (6 + fast * 26)) > 0;
    bomb.all.position.copy(h.holder.position);
    bomb.all.position.y += (h.model.userData.height || 1.3) + 0.95;
    bomb.ball.material.emissive.setHex(beat ? 0xb01505 : 0x120000);
    bomb.spark.scale.setScalar(0.7 + Math.random() * 0.8);
    const tick = Math.ceil(s.left * (s.left < 5 ? 2 : 1));
    if (tick !== s.tick && (h === me || Math.abs(h.s - me.s) < 80)) { s.tick = tick; g.Dj.tick(); }
    // the closest car you can give it to
    s.prey = h === me ? alive().filter((o) => o !== me && !(o.wreck > 0) && time > (o.immune || 0)).sort((a, b) => Math.abs(a.s - me.s) - Math.abs(b.s - me.s))[0] || null : null;
    point(s.prey, 0xffcf33);
    if (s.left <= 0) { if (h === me || !room) boom(h); else if (s.left < -4) s.holder = null; return; } // each browser decides about its own car
    if (time > s.safe && !(h.wreck > 0) && (h === me || !room)) for (const r of alive()) if (r !== h && !(r.wreck > 0) && time > (r.immune || 0) && touching(r, h)) { h.immune = time + 2.5; giveBomb(r, Math.max(4, s.left)); break; } // it cannot come straight back
    for (const r of racers) if (r.kind === 'ai') {
      const mine = s.holder === r, you = mine && !me.finished && !(me.wreck > 0) && time > (me.immune || 0) && Math.abs(me.s - r.s) < 55 && (s.round + r.id) % 2 === 0, to = you ? me : mine ? alive().filter((o) => o !== r && !(o.wreck > 0) && time > (o.immune || 0)).sort((a, b) => Math.abs(a.s - r.s) - Math.abs(b.s - r.s))[0] : null;
      if (r.mind.hunt?.to !== to) r.mind.hunt = to ? { to, patience: 0.15, nitro: true } : null;
      // everybody else gets out of the way
      const ds = s.holder.s - r.s;
      r.mind.goal = !mine && s.holder.route === r.route && Math.abs(ds) < 26 ? (s.holder.n > 0 ? -1 : 1) * 5.2 : undefined;
    }
  }

  // ---------- knockout: whoever is last when the time is up is blown away ----------
  function knock(dt) {
    const { me, time, room } = g;
    if (me.finished) return point(null);
    reap();
    if (s.over) return;
    const left = alive().sort((a, b) => b.s - a.s), last = left.at(-1);
    s.last = last;
    s.before = left.at(-2);
    point(last === me ? s.before : last, last === me ? 0xffcf33 : 0xff4a2a);
    s.left -= dt;
    const tick = Math.ceil(s.left);
    if (tick <= 5 && tick > 0 && tick !== s.tick) { s.tick = tick; g.Dj.tick(); }
    if (s.left > 0 || left.length < 2) return;
    s.left = KNOCK(g.live.laps, g.live.hard);
    if (!room || last === me) doom(last); // with friends everybody answers for their own car
    if (last !== me && left.length === 3) g.moment('FINAL TWO', 1500, 'gold');
  }

  // ---------- aura battle: something else counts three times every fifteen seconds ----------
  function show(dt) {
    const { me } = g;
    if (me.finished) return;
    if ((s.callLeft -= dt) > 0) return;
    let i = s.call;
    while (i === s.call) i = Math.floor(Math.random() * CALLS.length);
    s.call = i;
    s.callLeft = CALL;
    g.moment(`${CALLS[i][0]} ×3`, 1500, 'gold');
    g.Dj.impact(0.6);
  }

  // ---------- the boss: three hearts, and a shockwave that you can throw back with a 360 ----------
  function boss(dt) {
    const { me, racers, live } = g, b = racers.find((r) => r.boss);
    if (!b || me.finished || s.over) return point(null);
    const ds = b.s - me.s, close = Math.abs(ds) < 48 && b.route === me.route && !(b.wreck > 0) && !b.crash;
    if (s.charge > 0) {
      s.charge -= dt;
      point(b, Math.sin(g.played * 30) > 0 ? 0xffffff : 0xb060ff);
      if (s.charge > 0) return;
      s.charge = 0;
      s.wave_ = [13, 11, 9.5, 8.5][live.hard];
      if (b.wreck > 0) return;
      g.ring(b, 0xb060ff, 46);
      g.Dj.impact(0.9);
      if (!close || me.wreck > 0 || me.safe > 0) return;
      if (me.spin > 0) { g.moment('PARRIED', 1300, 'gold'); g.gain(500, 'parried the boss'); g.ring(me, 0xffcf33, 26); b.speed *= 0.6; heart(b); }
      else if (me.air || me.drift || me.glow > 0) { g.moment('DODGED', 900, 'gold'); g.gain(200, `dodged ${b.name}`); }
      else { me.nitro = Math.max(0, me.nitro - 45); me.mode = 0; me.speed *= 0.8; g.crunch(b); g.moment('SHOCKED: NITRO GONE', 1200, 'bad'); }
      return;
    }
    point(null);
    if ((s.wave_ -= dt) > 0 || !close || me.wreck > 0 || hunt.on) return;
    s.charge = [1.5, 1.35, 1.2, 1.1][live.hard];
    g.ring(b, 0xb060ff, 12);
    g.warn(`${b.name} is charging: 360 now`);
  }
  function heart(b) {
    if (s.over || s.hearts < 1 || g.time < s.heartAt) return;
    s.heartAt = g.time + 2.5;
    s.hearts--;
    if (s.hearts) { g.moment(`${b.name.toUpperCase()} ${'♥'.repeat(s.hearts)}`, 1300, 'gold'); return; }
    s.over = true;
    s.won = true;
    g.moment(`${b.name.toUpperCase()} IS BEATEN`, 1800, 'gold');
    if (!(b.wreck > 0) && !b.crash) g.blast(b);
    g.finish();
  }

  // ---------- against the clock ----------
  function makeGate() {
    const all = keep(new THREE.Group()), light = lamp(0x4fd8a0), sheet = Object.assign(lamp(0x4fd8a0), { opacity: 0.12, side: THREE.DoubleSide });
    for (const side of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 6.4, 0.34), light), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 40, 8, 1, true).translate(0, 20, 0), Object.assign(lamp(0x4fd8a0), { opacity: 0.35, fog: false })); post.position.set(side * 8.9, 3.2, 0); beam.position.x = side * 8.9; all.add(post, beam); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(18, 0.28, 0.28), light), plane = new THREE.Mesh(new THREE.PlaneGeometry(17.6, 6.2), sheet);
    top.position.y = 6.4; plane.position.y = 3.2;
    all.add(top, plane);
    return all;
  }
  function clock(dt) {
    const { me, track } = g;
    gate ||= makeGate();
    if (me.finished) { gate.visible = false; return; }
    s.left -= dt;
    if (me.s >= s.gate) {
      const hit = Math.abs(me.n - s.gateN) < gateWide() + 0.7 || me.route !== 0;
      if (hit) {
        s.chain = Math.min(5, s.chain + 1);
        const more = Math.max(3.4, [11.8, 10.4, 9.6, 8.9][g.live.hard] - s.gates * [0.24, 0.28, 0.3, 0.31][g.live.hard]) * Math.min(1.05, 76 / me.stats.top) + (s.chain - 1) * 0.25; // a little less every time, more for a chain
        s.gates++;
        s.left = Math.min(30, s.left + more);
        g.ring(me, 0x4fd8a0, 16);
        g.gain(80 + s.gates * 6, `gate ${s.gates}`);
        g.moment(`+${more.toFixed(1)} s${s.chain > 1 ? `   CHAIN ×${s.chain}` : ''}`, 800, 'gold');
        if ([GATES[2], GATES[1], GATES[0]].includes(s.gates)) { g.moment(['BRONZE', 'SILVER', 'GOLD'][[GATES[2], GATES[1], GATES[0]].indexOf(s.gates)], 1500, 'gold'); g.Dj.horn(); }
      } else { s.chain = 0; g.moment('GATE MISSED', 900, 'bad'); g.Dj.fail(); }
      s.gate = nextGate(s.gate);
      placeGate();
    }
    const route = track.forkAt(s.gate) ? me.route : 0, road = track.at(s.gate, route);
    track.place(s.gate, s.gateN, 0, gate.position, route);
    gate.rotation.y = -road.heading;
    gate.scale.x = gateWide() / 8.9;
    if (s.left <= 5 && Math.ceil(s.left) !== s.tick && s.left > 0) { s.tick = Math.ceil(s.left); g.Dj.tick(); }
    if (s.left <= 0) { s.left = 0; s.over = true; g.finish(); }
  }
  // a gate is half a road wide and stands on the left, in the middle or on the right, so you have to aim for it
  const gateWide = () => (g.easy() ? 3.9 : 3.3);
  function placeGate() {
    const edge = g.track.half(s.gate, 0) - gateWide() - 0.4, at = [-1, 0, 1].filter((x) => x !== s.side);
    s.side = pick(at);
    s.gateN = clamp(s.side * 4.7, -Math.max(0, edge), Math.max(0, edge));
  }
  const nextGate = (at) => { let to = at + 400; while (g.track.forks.some((f) => { const lap = g.track.lap(to); return lap > f.from - 40 && lap < f.from + 90 || lap > f.to - 90 && lap < f.to + 40; }) || g.track.gap(to) || g.track.gap(to + 20)) to += 20; return to; };
  // a stunt or a takedown buys time
  const extra = (seconds) => { if (g.live.mode === 'rush' && s.left > 0) s.left = Math.min(30, s.left + seconds); };

  // ---------- the pack ----------
  // Tagging, stealing and passing are only fun close together. Whoever falls far behind joins again behind you, out of sight.
  const PACK = { bomb: [62, 26], crown: [62, 26], duel: [48, 18], knockout: [95, 50], aura: [75, 26] };
  function gather() {
    const { me, racers, time, live, room } = g, far = PACK[live.mode];
    if (!far || room || me.finished || me.wreck > 0 || time < 7) return;
    for (const r of racers) {
      if (r.kind !== 'ai' || r.out || r.doomed || r.wreck > 0 || r.crash || time < (r.joined || 0) || me.s - r.s < far[0]) continue;
      const hunting = r.mind.hunt;
      if (send(r, -(far[1] + Math.random() * 28), Math.max(me.speed, 30) + 7)) { r.joined = time + 5; r.nitro = Math.max(r.nitro, 40); }
      r.mind.hunt = hunting || null;
    }
  }

  // ---------- the director ----------
  // One rival at a time goes for you, you hear about it first, and after a wreck you are left alone for a while.
  function direct(dt) {
    const { me, racers, time, live } = g, a = hunt.on;
    if (['chase', 'crown', 'bomb'].includes(live.mode) || s.charge > 0) return;
    if (a) {
      a.left -= dt;
      const gone = a.r.wreck > 0 || a.r.finished || me.finished, hitMe = me.wreck > 0;
      if (a.left > 0 && !gone && !hitMe && Math.abs(a.r.s - me.s) < 90 && !a.r.mind.hunt?.swung) return;
      const close = a.near; // it really tried
      a.r.mind.hunt = null;
      hunt.on = null;
      hunt.next = time + (live.mode === 'duel' ? 9 : [34, 24, 19, 16][live.hard]) + Math.random() * 10;
      if (!hitMe && !gone && close && !me.finished) { g.gain(120, `dodged ${a.r.name}`); g.moment('DODGED', 800, 'gold'); }
      return;
    }
    if (time < hunt.next || me.finished || me.wreck > 0 || me.air || me.safe > 0 || time - g.wreckedAt() < 26 || g.track.leaps.some((l) => g.track.ahead(me.s, l.from) < 260)) return;
    const list = racers.filter((r) => r.kind === 'ai' && !r.finished && !(r.wreck > 0) && r.route === me.route && r.s - me.s > -55 && r.s - me.s < 25);
    if (!list.length) return;
    const r = list.find((x) => x.grudge) || list.find((x) => Math.random() < x.mind.p.fight) || (live.mode === 'duel' ? list[0] : null);
    if (!r) { hunt.next = time + 4; return; }
    r.mind.hunt = { to: me, patience: [1.3, 0.95, 0.75, 0.6][live.hard], nitro: true };
    r.nitro = Math.max(r.nitro, 55);
    hunt.on = { r, left: 7.5, near: false };
    g.warn(`${r.name} ${pick(r.grudge ? REVENGE : THREATS)}`);
    r.grudge = false;
    g.say(r);
  }

  return {
    get peek() { return s; }, // for tests
    get over() { return !!s.over; }, get bust() { return s.bust || 0; }, get busted() { return !!s.busted; }, get left() { return s.left; }, get gates() { return s.gates || 0; }, get holder() { return s.holder; }, get hunter() { return hunt.on?.r || null; }, get copNear() { return s.close ?? 999; },
    giveCrown, extra, park,
    get gateN() { return s.gateN; }, get gateAt() { return g.live.mode === 'rush' ? s.gate : null; }, get spotAt() { return g.live.mode === 'crown' && !s.holder ? s.spot : null; },
    wrecked() { if (g.live.mode === 'chase') s.bust = Math.min(0.97, (s.bust || 0) + 0.22); },
    down(r) { if (g.live.mode === 'duel' && r.boss) heart(r); if (g.live.mode === 'crown' && s.holder === r) giveCrown(g.me); },
    // aura battle: three times the points for what is called, and a takedown takes a sixth of what the other has
    call(why) { return g.live.mode === 'aura' && s.call >= 0 && CALLS[s.call][1].test(why) ? 3 : 1; },
    get loot() { return g.live.mode === 'aura' ? 0.16 : 0; },
    // what the screen says: big number, what it counts, one line, and what to do about it
    hud() {
      const { me, racers, live, room } = g, far = (r) => `${Math.abs(Math.round(r.s - me.s))} m ${r.s > me.s ? 'ahead' : 'behind'}`, left = Math.max(0, s.left || 0);
      if (live.mode === 'chase' && !room) {
        const now = s.units?.filter((r) => !r.gone).length || 0, on = s.units?.find((r) => ['ram', 'side', 'cut'].includes(r.op?.kind) && !r.gone);
        return { pos: `${Math.max(1, s.wave)}`, of: `/${waves()}`, lap: 'WAVE', fill: s.bust, cls: on || s.bust > 0.6 ? 'danger' : '', note: s.units ? `POLICE: ${now} LEFT` : `NEXT WAVE IN ${Math.max(0, Math.ceil(s.rest))}`, sub: !s.units ? 'Catch your breath. Your nitro fills up' : on ? { ram: `${on.name} rams from behind: change lane`, side: `${on.name} swings from the side: brake or 360`, cut: `${on.name} brakes in front: go round` }[on.op.kind] : s.bust > 0.6 ? 'Almost busted! Get away from them' : 'Wreck them, or lose them with nitro', bar: 'BUSTED' };
      }
      if (live.mode === 'bomb') {
        const h = s.holder, mine = h === me, n = alive().length;
        return { pos: `${n}`, of: ' left', lap: room ? '♥'.repeat(Math.max(0, lives() - (me.booms || 0))) : 'LAST ONE WINS', cls: h ? (mine ? 'big danger' : 'big') : '', note: h ? left.toFixed(1) : 'NEW BOMB COMING', sub: !h ? 'Keep your distance from the others' : mine ? (s.prey ? `Ram ${s.prey.name}: ${far(s.prey)}` : 'Ram somebody') : `${h.name} has the bomb, ${far(h)}. ${Math.abs(h.s - me.s) < 30 ? 'GET AWAY' : 'Stay away'}` };
      }
      if (live.mode === 'crown') {
        const h = s.holder, goal = crownGoal(live.laps), top = [...racers].sort((a, b) => (b.hold || 0) - (a.hold || 0))[0];
        return { lap: `FIRST TO ${goal} s`, fill: (h ? h.hold || 0 : 0) / goal, gold: true, cls: h === me ? 'good' : h && h.hold > goal - 8 ? 'danger' : '', note: h ? `${h === me ? 'YOU' : h.name.toUpperCase()}  ${Math.floor(h.hold || 0)} / ${goal} s` : 'THE CROWN IS FREE', sub: !h ? 'Drive into the golden light' : h === me ? 'Do not let anybody touch you' : `Touch ${h.name} to steal it: ${far(h)}` };
      }
      if (live.mode === 'knockout') {
        const l = s.last, bad = l === me;
        return { of: `/${alive().length}`, lap: 'LAST ONE EXPLODES', cls: `big ${bad ? 'danger' : ''}`, note: left.toFixed(left < 5 ? 1 : 0), sub: !l ? '' : bad ? `YOU ARE LAST. Pass ${s.before?.name || 'somebody'}: ${s.before ? far(s.before) : ''}` : `${l.name} is last, ${far(l)}` };
      }
      if (live.mode === 'aura') return { lap: 'MOST AURA WINS', cls: 'good', note: s.call >= 0 ? `${CALLS[s.call][0]} ×3` : 'GET READY', sub: `${Math.max(0, Math.ceil(s.callLeft))} s for this one  ·  takedowns steal aura` };
      if (live.mode === 'rush') return { pos: `${s.gates}`, of: ' gates', cls: `big ${left < 6 ? 'danger' : ''}`, note: `${left.toFixed(1)} s`, sub: s.chain > 1 ? `Chain ×${s.chain}` : 'Aim for the green gate' };
      if (live.mode === 'duel') { const b = racers.find((r) => r.boss); return b ? { cls: s.charge > 0 ? 'danger' : '', note: `${b.name.toUpperCase()}  ${'♥'.repeat(s.hearts)}${'♡'.repeat(HEARTS - s.hearts)}`, sub: s.charge > 0 ? '360 NOW to throw it back. Drift or jump to dodge' : `${far(b)}  ·  takedowns and parries cost hearts` } : null; }
      return null;
    },
    // the cars you must know about although they are behind you
    threats() {
      const { me, live, racers } = g;
      if (live.mode === 'chase') return racers.filter((r) => r.cop && !r.off && !r.gone && !r.block && r !== me).map((r) => ({ r, now: ['ram', 'side', 'cut'].includes(r.op?.kind) }));
      if (live.mode === 'bomb' && s.holder && s.holder !== me) return [{ r: s.holder, now: true }];
      if (live.mode === 'crown' && s.holder === me) return racers.filter((r) => r !== me && Math.abs(r.s - me.s) < 40).slice(0, 3).map((r) => ({ r, now: Math.abs(r.s - me.s) < 12 }));
      return [];
    },
    rows() { return g.live.mode === 'chase' && !g.room ? (s.units || []).map((r) => [r.name, r.gone || (r.away > 0.2 ? `losing you ${Math.max(0, AWAY - r.away).toFixed(1)}` : `${Math.abs(Math.round(r.s - g.me.s))} m`), r.gone]) : null; },
    // if nothing changes the game ends in so many seconds, and like this: the song of the ending is started early
    ending() {
      const { me, live, racers } = g;
      if (live.mode === 'crown' && s.holder) return { left: crownGoal(live.laps) - (s.holder.hold || 0), win: s.holder === me };
      if (live.mode === 'rush') return { left: s.left, win: s.gates >= GATES[0] };
      if (g.room) return null;
      if (live.mode === 'bomb' && s.holder && (s.holder === me || alive().length === 2)) return { left: s.left + 1.25, win: s.holder !== me };
      if (live.mode === 'knockout' && s.last && (s.last === me || alive().length === 2)) return { left: s.left + 1.25, win: s.last !== me };
      return null;
    },
    // what friends tell us
    hear(m, r) {
      const to = g.racers.find((x) => x.id === m.to);
      if (m.type === 'crown' && g.live.mode === 'crown' && to) giveCrown(to, false);
      if (m.type === 'bomb' && g.live.mode === 'bomb' && to && Number.isFinite(m.left)) giveBomb(to, clamp(m.left, 1, 18), false);
      if (m.type === 'boom' && g.live.mode === 'bomb' && r) boom(r, false);
    },
    // every friend counts for their own car, so all screens show the same
    mine() { const { me, live } = g; return live.mode === 'crown' ? [Math.round((me.hold || 0) * 10) / 10, s.holder === me ? 1 : 0] : live.mode === 'bomb' ? [me.booms || 0, 0] : undefined; },
    theirs(r, x) {
      if (!Array.isArray(x) || !Number.isFinite(x[0])) return;
      if (g.live.mode === 'bomb') { r.booms = clamp(Math.round(x[0]), 0, 99); return; }
      if (g.live.mode !== 'crown') return;
      r.hold = clamp(x[0], 0, 999);
      if (s.holder === r && !x[1] && g.time > s.safe) { s.holder = null; s.spot = g.me.s + 250; } // both reached for it at once: put it back
    },
    clear() { for (const o of own) drop(o); own.clear(); heli = crown = gate = bomb = arrow = null; s = {}; hunt = { next: 20, on: null }; },
    start() {
      const { live, racers, me } = g;
      hunt = { next: (live.mode === 'duel' ? 9 : 16) + Math.random() * 8, on: null };
      s = { wave: 0, units: null, rest: 3.5, strike: 3, bust: 0, pay: 0, nextBlock: 34, spot: live.mode === 'bomb' ? 4 : 420, holder: null, safe: 0, round: 0, chain: 0, side: 9, gateN: 0, left: live.mode === 'knockout' ? KNOCK(live.laps, live.hard) + 9 : [30, 25, 22, 20][live.hard], gates: 0, gate: 0, close: 999, call: -1, callLeft: 5, hearts: HEARTS, charge: 0, wave_: 7, heartAt: 0 };
      if (live.mode === 'rush') { s.gate = nextGate(-20); placeGate(); }
      for (const r of racers) { r.hold = r.booms = 0; r.told = false; r.flee = undefined; r.doomed = r.immune = r.joined = 0; r.gone = ''; if (r.cop) { siren(r); if (r.kind === 'ai') park(r, 1e9); } }
      if (live.mode === 'chase' && me.cop) g.moment('YOU ARE THE POLICE', 2200, 'gold');
    },
    step(dt) {
      if (!g.me) return;
      if (g.live.mode === 'chase' && !g.room) police(dt);
      if (g.live.mode === 'crown') king(dt);
      if (g.live.mode === 'bomb') hot(dt);
      if (g.live.mode === 'rush') clock(dt);
      if (g.live.mode === 'knockout') knock(dt);
      if (g.live.mode === 'aura') show(dt);
      if (g.live.mode === 'duel') boss(dt);
      direct(dt);
      gather();
      const a = hunt.on?.r, me = g.me;
      if (!a || Math.abs(a.s - me.s) > 5 || Math.abs(a.n - me.n) > 5) return;
      hunt.on.near = true;
      const plan = a.mind.hunt;
      // the swing lands if you are still there: move over, brake, drift or do a 360 and it misses
      if (!plan || hunt.on.hit || !(plan.beside > plan.patience) || Math.abs(a.s - me.s) > 4.2 || Math.abs(a.n - me.n) > 2.3 || Math.abs(a.h - me.h) > 1 || me.glow > 0 || me.spin > 0 || me.safe > 0 || me.wreck > 0) return;
      hunt.on.hit = true;
      if (g.live.hard) g.hit(a, me); else { me.travel += Math.sign(me.n - a.n) * 0.16; me.speed *= 0.9; g.moment(`${a.name.toUpperCase()} HIT YOU`, 1000, 'bad'); }
    },
    draw() { for (const r of g.racers) if (r.siren) blink(r); },
    // may this rival really wreck you now? Only the one that was announced
    allowed(r) { return hunt.on?.r === r && g.time - g.wreckedAt() > 26; },
    // whoever you have to catch drives in front of you: it passes when it is behind, and then lets itself be caught
    ahead(r, gap, calm) {
      const d = r.s - g.me.s;
      if (g.me.wreck > 0) r.flee = false;
      if (d > gap || r.flee === undefined) r.flee = d < gap * 0.5; else if (d < -5) r.flee = true;
      r.mind.push = r.flee ? 1 : 0; // on the way past it corners harder than it normally can
      return r.flee ? 1.14 + clamp((gap - d) / 90, 0, 0.36) : d > 20 && g.me.wreck > 0 ? 0.4 : d > 80 ? 0.6 : d > gap + 22 ? calm - 0.16 : calm;
    },
    // how much faster or slower a car is than it should be, or nothing for the normal rules
    pace(r) {
      const { me, live, room } = g;
      if (r.mind) r.mind.push = 0;
      if (r.cop && r.kind === 'ai') {
        return clamp((r.want || me.speed) / r.stats.top, 0.2, 1.7);
      }
      const near = r.kind === 'ai' ? 1.02 + clamp((me.s - r.s + 3) / 100, r.s - me.s > 45 ? -0.3 : -0.08, 0.5) : room && r === me ? 1 + clamp((Math.max(...g.racers.map((o) => o.s)) - r.s - 15) / 400, 0, 0.2) : 1; // these two are only fun close together
      if (live.mode === 'aura' && r.kind === 'ai' && !room) return this.ahead(r, 16 + (r.id % 5) * 11, 0.93 + live.hard * 0.01); // the points are made on them, so they stay around you
      if (live.mode === 'bomb' && s.holder === me && r.kind === 'ai') return this.ahead(r, 24 + (r.id % 4) * 9, 0.94 + live.hard * 0.012);
      if (live.mode === 'crown' && s.holder === r && r.kind === 'ai' && !room) return this.ahead(r, 34, 0.92 + live.hard * 0.015);
      if (live.mode === 'bomb') return near * (s.holder === r ? 1.09 : 1);
      if (live.mode === 'crown' && s.holder) return near * (r === s.holder ? (r === me ? 0.92 : 0.95) : 1.01);
      if (live.mode === 'knockout' && r.kind === 'ai') return 0.985 + live.hard * 0.018 + clamp((me.s - r.s - 6) / 190, r.s - me.s > 60 ? -0.16 : -0.05, 0.36);
      if (r.boss && live.laps * g.track.length - me.s > 500) return this.ahead(r, 24, 0.95 + live.hard * 0.016);
      if (r.boss) return 1 + clamp((me.s - r.s) / 260, (r.s - me.s > 70 ? -0.16 : -0.07) + live.hard * 0.015, 0.22 + live.hard * 0.02); // a boss does not get lost
      if (r === me && room && r.cop) return 1.07;
      return 0;
    },
    // higher = better placed; undefined = by the usual order
    value(r) {
      const { live, room, racers } = g;
      if (live.mode === 'crown') return r.hold || 0;
      if (live.mode === 'bomb') return -(r.booms || 0) - (r.doomed ? 50 : 0) + clamp(r.aura / 1e7, -0.4, 0.4);
      if (live.mode === 'duel' && s.won) return r === g.me ? 1 : 0;
      if (live.mode !== 'chase') return undefined;
      if (!room) return r === g.me ? (s.over && !s.busted ? 1 : -1) : 0;
      if (r.out) return r.out / 1e4 - 1;
      if (r.cop) return racers.some((x) => !x.cop && !x.out) ? 1 : 1e6;
      return r.finished ? 5e5 - r.finished : 10 + r.s / 1e5;
    },
    grudge(r) { r.grudge = true; hunt.next = Math.min(hunt.next, g.time + 9); },
  };
}
