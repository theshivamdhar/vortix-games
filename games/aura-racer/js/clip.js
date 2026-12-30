// The best moment of a race as a short upright video. While you race, the place and the pose of every car are written
// down; afterwards that piece is driven again for a film camera and recorded, together with a title.
import * as THREE from 'three';

const RATE = 1 / 30, MOST = 5400, FIELDS = 21;
export const VIDEO = globalThis.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) : '';

export function createTape() {
  let frames = [], marks = [], cast = [];
  return {
    start(racers) { frames = []; marks = []; cast = racers; },
    add(time, racers) {
      const last = frames[frames.length - 1];
      if (frames.length >= MOST || (last && time - last.time < RATE)) return;
      const v = new Float32Array(cast.length * FIELDS);
      cast.forEach((r, i) => {
        const h = r.holder, b = r.body;
        v.set([h.position.x, h.position.y, h.position.z, h.quaternion.x, h.quaternion.y, h.quaternion.z, h.quaternion.w, b.position.y, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w, r.speed, r.mode, r.drift, r.glow > 0 ? 1 : 0, r.s, r.route, r.steer, racers.includes(r) ? 1 : 0, r.crash ? 1 : 0], i * FIELDS);
      });
      frames.push({ time, v });
    },
    mark(points, text, ago = 0) { const last = frames[frames.length - 1]; if (last) marks.push({ time: last.time - ago, points, text }); },
    best() {
      const first = frames[0]?.time ?? 0, end = frames[frames.length - 1]?.time ?? 0;
      return marks.filter((m) => m.points > 0 && m.time > first + 2.5 && m.time < end - 1).sort((a, b) => b.points - a.points)[0] || null;
    },
    // the strongest moments (sign 1) or the worst (sign -1), not two at the same time
    list(sign) {
      const first = frames[0]?.time ?? 0, end = frames[frames.length - 1]?.time ?? 0, out = [];
      for (const m of marks.filter((x) => x.points * sign > 0 && x.time > first + 2.5 && x.time < end - 1).sort((a, b) => (b.points - a.points) * sign)) if (out.every((o) => Math.abs(o.time - m.time) > 3 && o.text !== m.text)) out.push(m);
      return out;
    },
    // two looks a second at one car: what it was doing, and when
    samples(r) {
      const o = cast.indexOf(r) * FIELDS, out = [];
      if (o >= 0) for (let i = 30; i < frames.length; i += 14) { const { time, v } = frames[i]; if (v[o + 19]) out.push({ time, y: v[o + 1], speed: v[o + 12], mode: v[o + 13], drift: v[o + 14], s: v[o + 16], route: v[o + 17], crash: v[o + 20] > 0 }); }
      return out;
    },
    end: () => frames[frames.length - 1]?.time ?? 0,
    // puts everybody where they were
    show(time) {
      let low = 0, high = frames.length - 1;
      while (high - low > 1) { const m = (low + high) >> 1; if (frames[m].time <= time) low = m; else high = m; }
      const a = frames[low], b = frames[high], k = Math.max(0, Math.min(1, (time - a.time) / Math.max(1e-4, b.time - a.time)));
      cast.forEach((r, i) => {
        const o = i * FIELDS, at = (j) => a.v[o + j] + (b.v[o + j] - a.v[o + j]) * k, q = r.holder.quaternion, w = r.body.quaternion;
        r.holder.position.set(at(0), at(1), at(2));
        q.set(a.v[o + 3], a.v[o + 4], a.v[o + 5], a.v[o + 6]).slerp(turn.set(b.v[o + 3], b.v[o + 4], b.v[o + 5], b.v[o + 6]), k);
        r.body.position.y = at(7);
        w.set(a.v[o + 8], a.v[o + 9], a.v[o + 10], a.v[o + 11]).slerp(turn.set(b.v[o + 8], b.v[o + 9], b.v[o + 10], b.v[o + 11]), k);
        [r.speed, r.mode, r.drift, r.glow, r.s, r.route, r.steer] = [at(12), a.v[o + 13], at(14), a.v[o + 15], at(16), a.v[o + 17], at(18)];
        r.holder.visible = a.v[o + 19] > 0;
      });
    },
  };
}
const turn = new THREE.Quaternion();

export const W = 720, H = 1280;
// t = seconds in the film, after = seconds since the moment (negative: before)
export function drawTitle(x, picture, { text, points, name, car, map, site }, after, total) {
  x.drawImage(picture, 0, 0, W, H);
  for (const [y0, y1, power] of [[230, 0, 'c0'], [900, H, 'e6']]) { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#06080d00'); g.addColorStop(1, `#06080d${power}`); x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }
  const write = (line, px, y, size, color, weight = 800, wide = W - 90) => { x.font = `italic ${weight} ${size}px Bahnschrift, "Segoe UI", Roboto, sans-serif`; x.fillStyle = color; x.textBaseline = 'alphabetic'; x.fillText(line, px, y, wide); };
  write('AURA RACER', 45, 92, 46, '#ffcf33');
  if (after > 0) {
    const k = Math.min(1, after / 0.22), size = 1 + (1 - k) * 0.7;
    x.save();
    x.translate(45, 1060);
    x.scale(size, size);
    x.globalAlpha = k;
    x.shadowColor = '#000b';
    x.shadowBlur = 18;
    write(text, 0, 0, 84, '#ffffff');
    if (points) write(`+${Math.round(points * Math.min(1, after / 0.9) / 10) * 10} AURA`.replace(/\B(?=(\d{3})+(?!\d))/g, ','), 0, 78, 62, '#ffdf8a');
    x.restore();
  }
  write([name, car, map].filter(Boolean).join('  ·  '), 45, 1204, 27, '#ffffffd0', 500);
  if (site) write(site, 45, 1240, 24, '#ffffff90', 500);
  if (after < 0.12 && after >= 0) { x.fillStyle = `rgba(255,255,255,${0.75 * (1 - after / 0.12)})`; x.fillRect(0, 0, W, H); }
  if (total < 0.25) { x.fillStyle = `rgba(6,8,13,${1 - total / 0.25})`; x.fillRect(0, 0, W, H); }
}

export function record(canvas) {
  const parts = [], recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: VIDEO, videoBitsPerSecond: 7e6 });
  recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
  const done = new Promise((ok, no) => { recorder.onstop = () => ok(new File(parts, `aura-racer.${VIDEO.includes('mp4') ? 'mp4' : 'webm'}`, { type: VIDEO.split(';')[0] })); recorder.onerror = no; });
  recorder.start(500);
  return { stop() { if (recorder.state !== 'inactive') recorder.stop(); return done; } };
}
