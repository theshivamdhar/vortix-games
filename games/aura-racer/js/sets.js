// The big moments of each map: the ship, the mall, the tower, the glass tube under the sea, bridges, helicopters, balloons...
import * as THREE from 'three';
import { HALF } from './track.js';
import { buildForks } from './forks.js';

const SEA = -3.4;

export function buildSets(c) {
  const { track, group, M, strip, wall, front, things, stand, mover, movers, next, night, runs, dots, picture, std, rampSkin } = c;
  const place = (s, n, y, route = 0) => track.place(s, n, y, new THREE.Vector3(), route);
  const box = new THREE.BoxGeometry(1, 1, 1), pole = new THREE.CylinderGeometry(1, 1, 1, 8);
  const metal = things(box, M.metal, true), white = things(box, M.white, true), concrete = things(box, M.pillar, true), glow = things(box, M.lamp), cables = things(pole, M.steel), warm = things(box, M.strip);
  const half = (s, route) => track.half(s, route);

  // Nothing of ours may stand on a road that passes below
  const freeBelow = (p, y, radius) => dots.every((d) => d.y > y - 4 || Math.hypot(d.x - p.x, d.z - p.z) > d.half + radius);

  for (const run of runs) {
    const { kind, from, to, route } = run, metres = (to - from) / track.at((from + to) / 2, route).rate;
    const every = (gap, make, pad = 0) => { const rate = track.at((from + to) / 2, route).rate, n = Math.max(1, Math.floor((metres - pad * 2) / gap)); for (let i = 0; i <= n; i++) make(from + (pad + ((metres - pad * 2) * i) / n) * rate, i, n); };

    if (kind === 'bridge' || kind === 'deck' || kind === 'roof') {
      // railing on top of the wall
      for (const side of [-1, 1]) {
        strip('steel', from, to, (s) => { const n = side * (half(s, route) + 0.3); return [[n - 0.07, 1.38], [n - 0.07, 1.5], [n + 0.07, 1.5], [n + 0.07, 1.38], [n - 0.07, 1.38]]; }, 5, 4, route);
        every(4, (s) => metal.add(s, side * (half(s, route) + 0.3), 1.15, 0.09, 0.6, 0.09, 0, route));
      }
    }

    if (kind === 'bridge') {
      strip('pillar', from, to, (s) => { const h = half(s, route) + 0.9; return [[-h, 0.02], [-h, -0.9], [-h + 2.6, -2.1], [h - 2.6, -2.1], [h, -0.9], [h, 0.02]]; }, 4, 4, route);
      every(38, (s) => {
        const p = place(s, 0, 0, route), foot = p.x < track.coast - 30 ? -26 : -1.5, tall = p.y - 1.9 - foot;
        if (tall < 2 || !freeBelow(p, p.y, 3)) return;
        concrete.add(s, 0, foot - p.y + tall / 2, 5, tall, 2.4, 0, route);
        concrete.add(s, 0, -2.6, half(s, route) * 1.7, 1.4, 2.8, 0, route);
      }, 5);
      // tall pylons with cables on the long straight ones
      let last = -1e9;
      every(20, (s) => {
        if (route || metres < 260 || s - last < 210 || s - from < 95 || to - s < 95) return;
        for (let d = -80; d <= 80; d += 20) if (Math.abs(track.at(s + d).curve) > 0.0042) return;
        last = s;
        const p = place(s, 0, 0), foot = p.x < track.coast - 30 ? -26 : -1.5;
        for (const side of [-1, 1]) {
          const n = side * (HALF + 2.4);
          white.add(s, n, (44 + foot - p.y) / 2, 1.9, 44 - foot + p.y, 2.6);
          glow.add(s, n, 44.6, 0.5, 0.5, 0.5);
          for (const way of [-1, 1]) for (let k = 1; k <= 7; k++) cables.span(place(s, n, 43.5 - k * 1.9), place(s + way * (12 + k * 11), side * (HALF + 0.7), 0.6), 0.06);
        }
        for (const y of [20, 38]) white.add(s, 0, y, HALF * 2 + 4.8, 1.6, 2);
      }, 5);
    }

    if (kind === 'deck') {
      const beam = (s) => { const t = (s - from) / (to - from); return 23 * (1 - Math.abs(t * 2 - 1) ** 7 * 0.45); };
      for (const side of [-1, 1]) {
        const order = (list) => (side < 0 ? list.reverse() : list);
        strip('shipdeck', from, to, (s) => order([[side * (HALF + 0.3), 0.01], [side * beam(s), 0.01]]), 4);
        strip('hull', from, to, (s) => { const y = track.at(s).y, w = beam(s); return order([[side * w, 1.3], [side * w, -y * 0.75], [side * w * 0.96, -y - 1]]); }, 20);
        strip('red', from, to, (s) => { const y = track.at(s).y, w = beam(s); return order([[side * (w * 0.965), -y - 1], [side * w * 0.9, -y - 6]]); }, 9);
      }
      for (const s of [from, to]) { const y = track.at(s).y, w = beam(s); front(s, 0, [[-w, 0.02], [w, 0.02], [w * 0.92, -y - 6], [-w * 0.92, -y - 6]], null, 'hull', 20, s === from ? 1 : -1); }
      // stacks of containers on both sides
      const spots = [];
      every(13.4, (s, i, n) => {
        if (i === 0 || i >= n - 1 || Math.abs(i - Math.round(n * 0.66)) < 2) return;
        for (const side of [-1, 1]) for (const n of [13.2, 17]) for (let k = 0, high = 1 + Math.floor(next() * 4); k < high; k++) { const p = place(s, side * n, k * 2.62); spots.push([p.x, p.y, p.z, 2.6, -track.at(s).heading + (next() < 0.5 ? Math.PI : 0)]); }
      });
      stand('container', spots, group, true, c.PAINTS);
      // the ship's bridge stands across the road: you drive through under it
      const s = from + (to - from) * 0.66;
      for (const side of [-1, 1]) { white.add(s, side * 16, 9, 8, 18, 12); for (let k = 0; k < 3; k++) warm.add(s, side * 16, 4 + k * 4, 8.1, 0.5, 12.1); }
      white.add(s, 0, 16, 40, 5, 11);
      metal.add(s, 0, 16.4, 40.2, 1.6, 11.2);
      for (const n of [-6, 0, 6]) glow.add(s, n, 13.4, 0.5, 0.12, 6);
      white.add(s, 0, 22, 1.2, 8, 1.2);
      metal.add(s, 0, 24, 9, 0.5, 0.6);
      sign(['AURA CARRIER'], s, 0, 16.4, 20, 1.5, '#0d1218', '#ffffff', 5.75);
    }

    if (kind === 'roof') {
      const w = (s) => half(s, route) + 9;
      wallBoth(5, from, to, (s) => w(s), (s) => -track.at(s, route).y - 2, () => 0.9, route);
      for (const side of [-1, 1]) strip('pavement', from, to, (s) => (side < 0 ? [[-w(s), 0.03], [-half(s, route) - 0.4, 0.03]] : [[half(s, route) + 0.4, 0.03], [w(s), 0.03]]), 3, 4, route);
      for (const s of [from, to]) front(s, route, [[-w(s), 0.02], [w(s), 0.02], [w(s), -track.at(s, route).y - 2], [-w(s), -track.at(s, route).y - 2]], null, 'tower2', 36, s === from ? 1 : -1);
      every(17, (s, i) => {
        const side = i % 2 ? 1 : -1, n = side * (half(s, route) + 4.6);
        white.add(s, n, 1.3, 3.2, 2.4, 4.6, 0, route);
        metal.add(s, n, 2.6, 2.4, 0.2, 3.6, 0, route);
        if (i % 3 === 0) { cables.add(s, -n, 3.4, 0.09, 6.8, 0.09, 0, route); glow.add(s, -n, 6.9, 0.3, 0.3, 0.3, 0, route); } else metal.add(s, -n, 0.8, 1.4, 1.4, 7, 0, route);
      }, 12);
    }

    if (kind === 'hall') {
      const high = 11, tower = track.at((from + to) / 2, route).y > 25, w = (s) => half(s, route) + 8.5, top = tower ? 52 : 25;
      for (const side of [-1, 1]) {
        const order = (list) => (side < 0 ? list.reverse() : list);
        strip('tiles', from, to, (s) => order([[side * (half(s, route) + 0.4), 0.03], [side * w(s), 0.03]]), 5, 4, route);
        if (tower) {
          strip('window', from, to, (s) => [[side * w(s), 0], [side * w(s), high]], 5, 6, route);
          every(5, (s) => { metal.add(s, side * w(s), high / 2, 0.25, high, 0.18, 0, route); });
          for (const y of [0.4, 5.4]) strip('steel', from, to, (s) => [[side * (w(s) - 0.1), y], [side * (w(s) - 0.1), y + 0.2]], 5, 6, route);
          every(22, (s) => concrete.add(s, side * (half(s, route) + 3.4), high / 2, 1.3, high, 1.3, 0, route), 12);
        } else {
          wall('shops', from, to, (s) => side * (w(s) - 0.05), () => 0, () => 5.2, 26, 5.2, route, -side);
          wall('shops', from, to, (s) => side * (w(s) - 0.05), () => 5.8, () => high, 26, 5.2, route, -side);
          strip('gallery', from, to, (s) => order([[side * w(s), 5.2], [side * (w(s) - 3), 5.2], [side * (w(s) - 3), 6.5], [side * (w(s) - 3.15), 6.5], [side * (w(s) - 3.15), 5.8], [side * w(s), 5.8]]), 4, 4, route);
          strip('strip', from, to, (s) => [[side * (w(s) - 3.02), 5.12], [side * (w(s) - 3.3), 5.12]], 5, 4, route);
          every(16, (s) => concrete.add(s, side * (w(s) - 3), high / 2, 0.8, high, 0.8, 0, route), 6);
        }
        for (const n of [0.35, 0.85]) every(9, (s) => warm.add(s, side * half(s, route) * n, high - 0.12, 0.5, 0.1, 5.4, 0, route), 5);
      }
      strip('ceiling', from, to, (s) => [[w(s), high], [-w(s), high]], 6, 4, route);
      strip('roofing', from, to, (s) => [[-w(s), top], [w(s), top]], 8, 6, route);
      const kind_ = tower ? 1 : 3;
      wallBoth(kind_, from, to, w, () => high, () => top, route);
      if (!tower) wallBoth(kind_, from, to, w, (s) => -track.at(s, route).y - 2, () => high, route);
      else { wallBoth(kind_, from, to, w, (s) => -track.at(s, route).y - 2, () => 0, route); }
      for (const s of [from, to]) {
        const e = w(s), base = -track.at(s, route).y - 2;
        front(s, route, [[-e, base], [e, base], [e, top], [-e, top]], [[-e + 0.3, 0], [e - 0.3, 0], [e - 0.3, high], [-e + 0.3, high]], `tower${kind_}`, tower ? 36 : 20, s === from ? 1 : -1);
        if (!tower) sign(['AURA MALL'], s, 0, high + 3.4, 17, 3.2, '#12161d', '#ffcf33', s === from ? 0.35 : -0.35, route);
      }
    }

    if (kind === 'glass') {
      const arch = (s, more = 0) => { const w = half(s, route) + 1.6 + more; return Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [Math.cos(a) * w, Math.max(0, Math.sin(a)) * (7.6 + more)]; }); };
      strip('tube', from, to, (s) => arch(s), 6, 6, route);
      strip('pillar', from, to, (s) => { const h = half(s, route) + 2; return [[-h, 0.02], [-h, -1.2], [h, -1.2], [h, 0.02]]; }, 4, 4, route);
      every(13, (s) => {
        const wide = 0.45 * track.at(s, route).rate;
        strip('ribs', s - wide, s + wide, (q) => arch(q, 0.06), 4, 9, route);
        strip('strip', s - wide * 0.3, s + wide * 0.3, (q) => arch(q, -0.02).slice(2, 11), 4, 9, route);
      });
      // the sea bed on both sides, with a reef on it
      const bed = (s, n) => Math.min(track.at(s, route).y - 2.6, -6.5) + (Math.abs(n) > 12 ? (Math.sin(s / 17 + n / 9) + Math.sin(s / 7 - n / 13)) * 1.1 + (Math.abs(n) - 12) * 0.05 : 0);
      strip('seabed', from, to, (s) => [-120, -80, -50, -30, -18, -10, 0, 10, 18, 30, 50, 80, 120].map((n) => [n, bed(s, n) - track.at(s, route).y]), 9, 6, route);
      const reef = { reef: [], staghorn: [], table: [], kelp: [] };
      every(5, (s) => {
        for (const side of [-1, 1]) {
          const n = side * (half(s, route) + 4.5 + next() ** 1.6 * 26), p = place(s, n, 0, route), pick = next();
          const [name, tall] = pick < 0.3 ? ['reef', 2.5 + next() * 4] : pick < 0.55 ? ['staghorn', 1.6 + next() * 2.4] : pick < 0.7 ? ['table', 1.6 + next() * 2] : ['kelp', 6 + next() * 7], y = bed(s, n) - 0.4;
          if (y + tall < SEA - 1.5) reef[name].push([p.x, y, p.z, tall, next() * 6]);
        }
      }, 10);
      if (c.look.sea !== 'lava') for (const [name, spots] of Object.entries(reef)) stand(name, spots, group, false);
      // big animals keep you company
      const span = to - from, swim = (name, tall, speed, n, up, shift, turn) => mover(name, tall, (o, time) => {
        const s = from + (((time * speed + shift * span) % span) + span) % span, side = n + Math.sin(time * 0.3 + shift * 9) * 2;
        track.place(s, side, up + Math.sin(time * 0.5 + shift * 7) * 0.8, o.position, route);
        o.position.y = Math.min(o.position.y, SEA - tall * 0.75);
        o.rotation.set(0, -track.at(s, route).heading + turn + Math.sin(time * 1.6 + shift * 5) * 0.09, Math.sin(time * 0.7 + shift) * 0.1);
        o.visible = o.position.y > track.at(s, route).y - 1 + (Math.abs(side) < 10 ? 9 : 0);
      });
      if (c.look.sea === 'lava') continue;
      swim('shark', 2.6, 13, 12.5, 2.6, 0.15, Math.PI);
      swim('shark', 2.2, 11, -13, 3.6, 0.45, Math.PI);
      swim('shark', 2.8, 14, 15, 1.4, 0.8, Math.PI);
      swim('whale', 8, 9, -26, 5, 0.35, Math.PI);
      swim('whale', 6, 8, 30, 6, 0.7, Math.PI);
      swim('manta', 1.7, 8, 3, 10.5, 0.5, Math.PI);
      swim('manta', 1.4, 9, -4, 11, 0.62, Math.PI);
    }
  }

  // ---------- leaps ----------
  for (const [i, l] of track.leaps.entries()) {
    strip(rampSkin('#ff8a1f'), l.from - 30, l.from - 0.3, () => [[-HALF + 0.6, 0.03], [HALF - 0.6, 0.03]], 1, 3, 0, true);
    for (const n of [-HALF - 0.3, HALF + 0.3]) { for (let k = 0; k < 5; k++) c.post(l.from - 2 - k * 7, n, 2.1, '#ff8a1f'); c.post(l.to + 2, n, 2.1, '#59ff9c'); }
    // the raw ends of the road
    for (const [s, way] of [[l.from, -1], [l.to, 1]]) if (!/deck|roof|hall/.test(track.zone(way < 0 ? s - 6 : s + 6))) front(s, 0, [[-HALF - 0.9, 0.02], [HALF + 0.9, 0.02], [HALF + 0.9, -0.9], [HALF - 1.7, -2.1], [-HALF + 1.7, -2.1], [-HALF - 0.9, -0.9]], null, 'pillar', 4, way);
    const mid = (l.from + l.to) / 2;
    if (/helicopter|tower|ship/i.test(l.name)) {
      const near = /helicopter/.test(l.name), side = i % 2 ? -1 : 1;
      mover('heli', 4.2, (o, time) => {
        track.place(mid + 4, side * (near ? 17 : 27) + Math.sin(time * 0.4) * 2, (near ? 5 : 11) + Math.sin(time * 0.9) * 0.8, o.position);
        o.rotation.set(0.05, -track.at(mid).heading + side * 0.9 + Math.sin(time * 0.3) * 0.15, Math.sin(time * 0.7) * 0.06);
        if (o.userData.disc) o.userData.disc.rotation.y = time * 31;
      }, (o) => {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: c.blades, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
        disc.position.y = 0.98;
        o.add(disc);
        o.userData.disc = disc;
      });
    }
    if (/Balloon/.test(l.name)) [[0.2, -26, 2, 0], [0.45, 24, -6, 1], [0.7, -20, 12, 1], [0.9, 32, 6, 0], [0.5, -48, 20, 0], [0.1, 44, 18, 1]].forEach(([t, n, y, k], j) => mover(k ? 'balloon1' : 'balloon2', 24, (o, time) => { track.place(l.from + (l.to - l.from) * t, n, y - 6 + Math.sin(time * 0.35 + j) * 2.2, o.position); o.rotation.y = time * 0.05 + j; }));
    if (/Broken/.test(l.name)) for (const [s, way] of [[l.from, 1], [l.to, -1]]) for (let k = 0; k < 9; k++) cables.span(place(s - way, -8 + k * 2, -0.7), place(s - way * -(1 + next() * 2.4), -8 + k * 2 + next() - 0.5, -1 - next() * 1.6), 0.05);
  }
  // panes of glass to smash
  const panes = track.panes.map((pane) => {
    const g = new THREE.Group(), w = HALF + 8, sheet = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, 11), M.pane);
    g.add(sheet.translateY(5.5));
    for (let x = -w; x <= w + 0.1; x += w / 3) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 11, 0.12), M.metal).translateX(x).translateY(5.5));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.16, 0.12), M.metal).translateY(5.5));
    const at = track.at(pane.s);
    // the glass belongs to the floor it is on, not to the line of the flight
    const zone = track.zones.find((z) => z.kind === 'hall' && !z.route && (Math.abs(z.from - pane.s) < 12 || Math.abs(z.to - pane.s) < 12));
    const y = zone ? track.at(Math.abs(zone.from - pane.s) < 12 ? zone.from : zone.to - 1).y : at.y;
    g.position.set(at.x, y, at.z);
    g.rotation.y = -at.heading;
    group.add(g);
    return { g, at: { x: at.x, y, z: at.z, heading: at.heading }, w };
  });

  // ---------- signs ----------
  function sign(lines, s, n, y, w, h, back, ink, forward, route = 0) {
    const map = picture(1024, Math.round((1024 * h) / w), (g, a, b) => {
      g.fillStyle = back; g.fillRect(0, 0, a, b);
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((text, i) => { g.font = `900 ${(b / lines.length) * 0.72}px "Arial Narrow", Arial, sans-serif`; g.fillText(text, a / 2, (b * (i + 0.54)) / lines.length, a * 0.92); });
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map, roughness: 0.45, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 + night * 0.9 }));
    const at = track.at(s, route);
    track.place(s, n, y, mesh.position, route);
    mesh.rotation.y = -at.heading + (forward < 0 ? Math.PI : 0);
    mesh.position.x += Math.sin(at.heading) * -forward;
    mesh.position.z += Math.cos(at.heading) * forward;
    group.add(mesh);
  }
  buildForks({ track, group, M, things, picture, std, night });

  // ---------- a plane comes over ----------
  if (/downtown|harbor/.test(track.id)) {
    const l = track.leaps[0], at = track.at((l.from + l.to) / 2), dir = at.heading + 1.2;
    mover('airliner', 13, (o, time) => {
      const d = ((time * 85) % 2600) - 1300;
      o.position.set(at.x + Math.sin(dir) * d, at.y + 62 + Math.abs(d) * 0.05, at.z - Math.cos(dir) * d);
      o.rotation.set(0, -dir + Math.PI, 0);
    });
  }
  function wallBoth(kind, from, to, w, low, up, route) { for (const side of [-1, 1]) wall(`tower${kind}`, from, to, (s) => side * w(s), low, up, c.facades[kind][1], c.facades[kind][2], route, side); }
  return { panes };
}
