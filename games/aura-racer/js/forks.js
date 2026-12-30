// Where the road splits: you see from far away that there are two roads, what they are called, and on which side you are.
// The left road is blue and the right road is orange, everywhere: on the signs, on the asphalt, on the nose and in the display.
import * as THREE from 'three';
import { HALF, LANE } from './track.js';

export const WAYS = [{ side: -1, color: '#1559c4' }, { side: 1, color: '#d9680b' }];
const FONT = '"Arial Narrow", Arial, sans-serif', START = 170;

export function buildForks({ track, group, M, things, picture, std, night }) {
  if (!track.forks.length) return;
  const v = new THREE.Vector3(), box = new THREE.BoxGeometry(1, 1, 1), metal = things(box, M.metal, true), free = (s) => !track.gap(s) && /road|bridge/.test(track.zone(s));
  const worn = (color, map) => std({ color, map: map || null, transparent: !!map, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: !map, emissive: map ? 0xffffff : color, emissiveMap: map || null, emissiveIntensity: 0.05 + night * 0.16 });
  // paint on the road: it follows every bend and hill. left / right = where its edges are at s
  const paint = (material, from, to, left, right, route = 0, up = 0.022, long = 3) => {
    const rate = track.at((from + to) / 2, route).rate || 1, rows = Math.max(1, Math.ceil((to - from) / rate / long)), p = [], uv = [], index = [];
    for (let r = 0; r <= rows; r++) {
      const s = from + ((to - from) * r) / rows, a = left(s), b = right(s);
      for (const c of [0, 0.5, 1]) { track.place(s, a + (b - a) * c, up, v, route); p.push(v.x, v.y, v.z); uv.push(c, r / rows); }
      if (r) for (const c of [0, 1]) { const k = (r - 1) * 3 + c; index.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    group.add(mesh);
  };
  const board = (w, h, y, s, n, draw, wide = 1024) => {
    const map = picture(wide, Math.round((wide * h) / w), draw), at = track.at(s), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map, roughness: 0.45, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 + night * 0.75 }));
    track.place(s, n, y, mesh.position);
    mesh.rotation.y = -at.heading;
    mesh.position.x -= Math.sin(at.heading) * 0.25;
    mesh.position.z += Math.cos(at.heading) * 0.25;
    group.add(mesh);
  };
  const text = (g, words, x, y, size, most) => { g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(words, x, y, most); };
  // an arrow that goes up and bends to one side
  const arrow = (g, x, y, size, side) => {
    g.save(); g.translate(x, y); g.scale((side * size) / 100, size / 100);
    g.lineWidth = 17; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-22, 50); g.lineTo(-22, 14); g.lineTo(14, -22); g.stroke();
    g.beginPath(); g.moveTo(40, -48); g.lineTo(36, 8); g.lineTo(-16, -44); g.closePath(); g.fill();
    g.restore();
  };
  const colors = WAYS.map((w) => worn(w.color)), white = worn('#e9e9e4'), yellow = worn('#f0b51c');
  const chevrons = picture(512, 1024, (g, w, h) => { // hatching between the two roads
    g.clearRect(0, 0, w, h); g.strokeStyle = '#ecebe4'; g.lineWidth = 62;
    for (let y = -200; y < h + 400; y += 170) { g.beginPath(); g.moveTo(-20, y + 130); g.lineTo(w / 2, y); g.lineTo(w + 20, y + 130); g.stroke(); }
  });

  for (const fork of track.forks) {
    const S = fork.from, roads = WAYS.map((w, i) => ({ ...w, i, id: fork.routes[i], ...track.roads[fork.routes[i]] }));
    const first = Math.max(S - START, 14); // never over the start line
    for (const { side, i, id, label, color, rate } of roads) {
      // paint that thousands of tyres have driven over: name and arrow on the colour of the road
      const n = side * LANE, name = worn('#ffffff', picture(512, 1536, (g, w, h) => {
        g.fillStyle = color; g.globalAlpha = 0.82; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
        g.strokeStyle = '#f1f0e8'; g.lineWidth = 12; g.strokeRect(20, 30, w - 40, h - 60);
        g.fillStyle = '#f1f0e8';
        g.beginPath(); for (const [x, y] of [[0, 90], [120, 380], [38, 340], [38, 620], [-38, 620], [-38, 340], [-120, 380]]) g.lineTo(w / 2 + x, y); g.closePath(); g.fill();
        const words = label.split(' '), long = Math.max(...words.map((x) => x.length)), tall = 760 / words.length;
        words.forEach((x, k) => { g.save(); g.translate(w / 2, 690 + tall * (k + 0.5)); const size = Math.min(300, 1150 / long); g.scale(1, Math.min(3.4, (tall * 0.92) / (size * 0.74))); text(g, x, 0, size * 0.04, size, w * 0.86); g.restore(); });
        g.globalCompositeOperation = 'destination-out';
        for (let k = 0; k < 2600; k++) { g.globalAlpha = 0.1 + Math.random() * 0.5; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 2 + Math.random() * 22); }
        for (const x of [0.24, 0.76]) for (let k = 0; k < 70; k++) { g.globalAlpha = 0.07; g.fillRect(w * x - 45 + Math.random() * 60, Math.random() * h, 30, 120 + Math.random() * 300); }
      }));
      // the coloured lane: solid beside the names, and on into the road itself, so you know you took the right one
      paint(colors[i], first, S, () => side * HALF - side * 0.95 - 0.16, () => side * HALF - side * 0.95 + 0.16);
      for (const back of [138, 92, 46]) if (S - back > first && free(S - back)) {
        paint(name, S - back, S - back + 15, () => n - 2.2, () => n + 2.2, 0, 0.024);
      }
      for (const far of [30]) { const s = S + far * rate; paint(name, s, s + 15 * rate, () => -2, () => 2, id, 0.024); }
    }
    // the line between them: broken, then double, then a hatched wedge that grows towards the nose
    for (let s = first; s < S - 72; s += 9) paint(yellow, s, s + 5.5, () => -0.14, () => 0.14);
    const wedge = (s) => 0.16 + 1.25 * Math.max(0, Math.min(1, (s - S + 72) / 72));
    for (const side of [-1, 1]) paint(yellow, S - 72, S, (s) => side * wedge(s) - 0.09, (s) => side * wedge(s) + 0.09);
    chevrons.wrapS = chevrons.wrapT = THREE.RepeatWrapping;
    const hatch = worn('#ffffff', chevrons);
    for (let s = S - 60; s < S - 1; s += 12) paint(hatch, s, Math.min(S, s + 12), (q) => -wedge(q) + 0.12, (q) => wedge(q) - 0.12, 0, 0.024);
    // signs over the road, one half for each side
    for (const back of [168, 74]) {
      const s = S - back;
      if (s < 20 || !free(s)) continue;
      for (const n of [-HALF - 0.9, HALF + 0.9]) metal.add(s, n, 4.8, 0.4, 9.6, 0.4);
      for (const y of [6.7, 9.3]) metal.add(s, 0, y, HALF * 2 + 2.2, 0.22, 0.22);
      for (const { side, label, color } of roads) board(9.3, 2.9, 8, s, side * 4.78, (g, w, h) => {
        g.fillStyle = color; g.fillRect(0, 0, w, h);
        g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 9; g.strokeRect(14, 14, w - 28, h - 28);
        arrow(g, side < 0 ? 150 : w - 150, h / 2, 190, side);
        text(g, label, w / 2 - side * 125, h * 0.53, 168, w - 330);
      });
    }
    // the nose: cushions on the ground, and above them a big board that points both ways
    for (let k = 0; k < 4; k++) board(1.5 - k * 0.05, 1.15, 0.6, S + 1 + k * 1.1, 0, (g, w, h) => {
      g.fillStyle = '#16171a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffc61a'; g.lineWidth = w * 0.13;
      for (let x = -w; x < w * 2; x += w * 0.3) for (const d of [-1, 1]) { g.save(); g.beginPath(); g.rect(d < 0 ? 0 : w / 2, 0, w / 2, h); g.clip(); g.beginPath(); g.moveTo(w / 2 + d * x, -10); g.lineTo(w / 2 + d * (x - h * 0.6), h + 10); g.stroke(); g.restore(); }
    }, 256);
    for (const n of [-0.55, 0.55]) metal.add(S + 5.4, n, 2.6, 0.2, 5.2, 0.2);
    board(6.4, 2.6, 3.75, S + 5.2, 0, (g, w, h) => {
      for (const { side, color, label } of roads) {
        g.fillStyle = color; g.fillRect(side < 0 ? 0 : w / 2, 0, w / 2, h);
        g.strokeStyle = '#fff'; g.lineWidth = 40; g.lineCap = 'butt';
        for (const k of [0, 1, 2]) { const x = w / 2 + side * (120 + k * 120); g.beginPath(); g.moveTo(x - side * 28, h * 0.1); g.lineTo(x + side * 42, h * 0.36); g.lineTo(x - side * 28, h * 0.62); g.stroke(); }
        g.fillStyle = '#fff'; text(g, label, w / 2 + (side * w) / 4, h * 0.82, 92, w / 2 - 50);
      }
      g.fillStyle = '#fff'; g.fillRect(w / 2 - 6, 0, 12, h); g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    });
  }
}
