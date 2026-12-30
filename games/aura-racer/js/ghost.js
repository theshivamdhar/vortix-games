// A run packed into a link. The whole ghost travels in the part of the address after the #, so no server is needed.
import { CARS } from './carmodels.js';
import { STEPS, cleanName } from './garage.js';
import { CIRCUITS } from './track.js';

const EVERY = 1 / 3, MOST = 1800; // samples: three a second
// [name, size of one step]. Only the change from one sample to the next is stored.
const LINES = [['s', 0.5], ['n', 0.1], ['h', 0.1], ['yaw', 0.05], ['roll', 0.1], ['flat', 0.1], ['route', 1]];

export function createRecorder() {
  const rows = [];
  return {
    rows,
    add(time, r) { if (rows.length < MOST && time >= rows.length * EVERY) rows.push(LINES.map(([k]) => r[k])); },
  };
}

const flow = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const toText = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function pack(rows, info) {
  const head = new TextEncoder().encode(JSON.stringify([3, info.map, info.car, info.paint, info.tune, Math.round(info.time * 100), Math.round(info.aura), cleanName(info.name), info.laps, info.hard]));
  const body = new Uint8Array(rows.length * LINES.length * 2), view = new DataView(body.buffer);
  LINES.forEach(([, step], c) => { let last = 0; rows.forEach((row, i) => { const v = Math.round(row[c] / step), d = Math.max(-32768, Math.min(32767, v - last)); last += d; const at = c * rows.length + i; view.setUint8(at, d & 255); view.setUint8(rows.length * LINES.length + at, (d >> 8) & 255); }); });
  const all = new Uint8Array(2 + head.length + body.length);
  all[0] = head.length & 255; all[1] = head.length >> 8;
  all.set(head, 2);
  all.set(body, 2 + head.length);
  return toText(await flow(all, new CompressionStream('deflate-raw')));
}
// Links can be written by anyone, so everything in them is checked. Gives back null if it is not a run.
export async function unpack(text) {
  try {
    if (!/^[\w-]{40,12000}$/.test(text)) return null;
    const reader = new Blob([toBytes(text)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [];
    for (let size = 0; ;) { const { done, value } = await reader.read(); if (done) break; if ((size += value.length) > 40000) { reader.cancel(); return null; } parts.push(value); }
    const all = new Uint8Array(await new Blob(parts).arrayBuffer()), long = all[0] | (all[1] << 8), [version, map, car, paint, tune, time, aura, name, laps = 2, hard = 1] = JSON.parse(new TextDecoder().decode(all.subarray(2, 2 + long)));
    const body = all.subarray(2 + long), n = body.length / LINES.length / 2;
    if (![2, 3].includes(version) || ![1, 2, 3, 4, 5].includes(laps) || ![0, 1, 2, 3].includes(hard) || !CIRCUITS.some((c) => c.id === map) || !CARS.some((c) => c.id === car) || !Number.isInteger(paint) || !Number.isInteger(n) || n < 30 || n > MOST) return null;
    if (!Array.isArray(tune) || tune.length !== 4 || !tune.every((v) => Number.isInteger(v) && v >= 0 && v <= STEPS) || !(time > 1000 && time < 60000) || !Number.isFinite(aura)) return null;
    const rows = Array.from({ length: n }, () => []);
    LINES.forEach(([, step], c) => { let last = 0; for (let i = 0; i < n; i++) { const at = c * n + i; last += ((body[at] | (body[n * LINES.length + at] << 8)) << 16) >> 16; rows[i].push(last * step); } });
    return { map, laps, hard, car, paint: paint & 0xffffff, tune, time: time / 100, aura: Math.max(-1e6, Math.min(1e7, aura)), name: cleanName(name) || 'A friend', rows };
  } catch { return null; }
}

// where the ghost is at a moment; r = the racer to fill
export function follow(ghost, time, r) {
  const { rows } = ghost, at = Math.max(0, Math.min(rows.length - 1.001, time / EVERY)), i = Math.floor(at), k = at - i, a = rows[i], b = rows[i + 1];
  LINES.forEach(([key], c) => { r[key] = key === 'route' ? a[c] : a[6] !== b[6] && key === 'n' ? a[c] : a[c] + (b[c] - a[c]) * k; });
  r.speed = Math.max(0, (b[0] - a[0]) / EVERY);
  r.travel = r.yaw * 0.6;
  r.drift = Math.abs(r.yaw) > 0.12 ? Math.sign(r.yaw) * Math.min(1, Math.abs(r.yaw) * 2) : 0;
  r.air = r.h > 0.4;
  r.on = !r.air;
}
// when it passed this place, in seconds; null if it never did
export function passed(ghost, s) {
  const { rows } = ghost;
  let low = 0, high = rows.length - 1;
  if (s >= rows[high][0]) return null;
  while (high - low > 1) { const m = (low + high) >> 1; if (rows[m][0] <= s) low = m; else high = m; }
  return (low + (s - rows[low][0]) / Math.max(0.01, rows[high][0] - rows[low][0])) * EVERY;
}
