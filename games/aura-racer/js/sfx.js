// Engine, tyres, nitro and crash sounds, all generated live.
let ac, engine, tyres, roar, wind, out, volume = 1, booth, loud = 1; // booth = the DJ has a volume of his own

export function setSound(v) {
  volume = v;
  if (ac) out.gain.setTargetAtTime(0.3 * v, ac.currentTime, 0.03);
}

export function setDj(v) { loud = v; if (booth) booth.gain.value = v; }

function noise(type, frequency, q) {
  const source = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
  source.buffer = noise.buffer;
  source.loop = true;
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(out);
  source.start();
  return { filter, gain };
}

export function startSound() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  out = ac.createGain();
  out.gain.value = 0.3 * volume;
  out.connect(ac.destination);
  booth = ac.createGain();
  booth.gain.value = loud;
  booth.connect(out);
  noise.buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  const gain = ac.createGain(), filter = ac.createBiquadFilter(), shape = ac.createWaveShaper();
  shape.curve = Float32Array.from({ length: 256 }, (_, i) => Math.tanh((i / 128 - 1) * 3));
  filter.type = 'lowpass';
  gain.gain.value = 0;
  const voices = [[1, 'sawtooth', 0.5], [0.5, 'square', 0.4], [1.503, 'sawtooth', 0.22]].map(([ratio, type, level]) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    g.gain.value = level;
    o.connect(g).connect(shape);
    o.start();
    return { o, ratio };
  });
  shape.connect(filter).connect(gain).connect(out);
  engine = { gain, filter, voices };
  tyres = noise('bandpass', 1500, 5);
  roar = noise('lowpass', 900, 0.8);
  wind = noise('bandpass', 700, 0.5);
}

// ratio = speed / top speed
export function updateSound({ on, ratio = 0, drift, nitro = 0, air }) {
  if (!ac) return;
  const t = ac.currentTime, set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k);
  const gears = 6, x = Math.min(0.999, ratio * 0.95) * gears, gear = Math.floor(x), rev = 0.45 + 0.55 * (x - gear) + (air ? 0.15 : 0);
  const pitch = 62 + rev * 108 + gear * 5 + nitro * 14;
  for (const { o, ratio: r } of engine.voices) set(o.frequency, pitch * r, 0.04);
  set(engine.filter.frequency, 420 + rev * 1500 + nitro * 500);
  set(engine.gain.gain, on ? 0.2 : 0);
  set(tyres.gain.gain, on && drift && !air ? 0.32 : 0);
  set(tyres.filter.frequency, 1250 + ratio * 500);
  set(roar.gain.gain, on && nitro ? 0.45 + nitro * 0.2 : 0, 0.05);
  set(roar.filter.frequency, 600 + nitro * 500);
  set(wind.gain.gain, on ? ratio * ratio * 0.14 : 0);
}

export function hitSound(power = 1) {
  if (!ac) return;
  const t = ac.currentTime, source = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
  source.buffer = noise.buffer;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(3200, t);
  filter.frequency.exponentialRampToValueAtTime(140, t + 0.5);
  gain.gain.setValueAtTime(1.3 * power, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  source.connect(filter).connect(gain).connect(out);
  source.start(t, Math.random());
  source.stop(t + 0.6);
}

export function chime(from = 700, to = 1400) {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + 0.12);
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.25);
}

// thunder, the later and duller the further away (metres)
export function thunder(far = 500) {
  if (!ac) return;
  const near = Math.max(0.2, 1 - far / 1100);
  for (const [wait, low, long, power] of [[0, 2200 * near, 0.5, near * 0.9], [0.12, 420, 2.6, 0.9], [0.8, 190, 3.2, 0.7]]) {
    const t = ac.currentTime + wait, source = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
    source.buffer = noise.buffer;
    source.loop = true;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(low, t);
    filter.frequency.exponentialRampToValueAtTime(60, t + long);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(power, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, t + long);
    source.connect(filter).connect(gain).connect(out);
    source.start(t, Math.random());
    source.stop(t + long);
  }
}

// ---------- the DJ's own sounds, laid over whatever song is playing ----------
function tone(type, from, to, start, long, level, home = booth) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, start);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + long);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(level, start + Math.min(0.03, long / 4));
  g.gain.setValueAtTime(level, start + long * 0.6);
  g.gain.exponentialRampToValueAtTime(0.001, start + long);
  o.connect(g).connect(home);
  o.start(start);
  o.stop(start + long + 0.02);
}
function sweep(from, to, start, long, low, high, q = 1.2) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise.buffer; s.loop = true;
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, start);
  f.frequency.exponentialRampToValueAtTime(to, start + long);
  g.gain.setValueAtTime(Math.max(0.0001, low), start);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, high), start + long);
  s.connect(f).connect(g).connect(booth);
  s.start(start); s.stop(start + long);
}
// a police siren far away or right behind you: level 0-1, 0 = off
let wail = null;
export function siren(level) {
  if (!ac || (!wail && !level)) return;
  if (!wail) {
    const o = ac.createOscillator(), sway = ac.createOscillator(), deep = ac.createGain(), filter = ac.createBiquadFilter(), gain = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = 900; sway.frequency.value = 0.42; deep.gain.value = 330; filter.type = 'bandpass'; filter.frequency.value = 1300; filter.Q.value = 1.2; gain.gain.value = 0;
    sway.connect(deep).connect(o.frequency);
    o.connect(filter).connect(gain).connect(out);
    o.start(); sway.start();
    wail = { gain };
  }
  wail.gain.gain.setTargetAtTime(level * 0.34, ac.currentTime, 0.12);
}

export const Dj = {
  // tension: a rising sweep and a faster and faster snare
  riser(seconds = 2.6) {
    if (!ac) return;
    const t = ac.currentTime;
    sweep(300, 6500, t, seconds, 0.02, 0.8, 1.5);
    tone('sawtooth', 110, 440, t, seconds, 0.07);
    for (let at = 0, step = 0.32; at < seconds - 0.05; at += step, step = Math.max(0.06, step * 0.86)) sweep(1900, 1400, t + at, 0.05, 0.5, 0.01, 0.7);
  },
  // the drop: a deep hit and a crash cymbal
  impact(power = 1) {
    if (!ac) return;
    const t = ac.currentTime;
    tone('sine', 130, 32, t, 0.9, 1.5 * power);
    tone('square', 70, 28, t, 0.25, 0.3 * power);
    sweep(7000, 3500, t, 1.3, 0.55 * power, 0.001, 0.5);
  },
  // a cut in the edit: air rushing by, then a hit
  cut(power = 0.5) {
    if (!ac) return;
    const t = ac.currentTime;
    sweep(900, 5200, t, 0.09, 0.05, 0.5 * power, 0.9);
    tone('sine', 150, 40, t + 0.02, 0.32, 1.1 * power);
    sweep(6500, 2600, t + 0.03, 0.22, 0.42 * power, 0.001, 0.6);
  },
  // paper torn from top to bottom
  rip() { if (ac) { const t = ac.currentTime; for (let i = 0; i < 16; i++) sweep(2400 + Math.random() * 3400, 1800 + Math.random() * 3000, t + i * 0.026, 0.03, 0.9, 0.25, 0.8); sweep(5200, 900, t + 0.42, 0.4, 0.5, 0.001, 0.7); } },
  // an old television goes off, or a bad signal
  off() { if (ac) { const t = ac.currentTime; tone('sine', 2600, 60, t, 0.38, 0.3); sweep(4200, 300, t, 0.4, 0.5, 0.01, 0.7); } },
  static(long = 0.18) { if (ac) sweep(3800, 3000, ac.currentTime, long, 0.4, 0.2, 0.4); },
  dun(n = 0) { if (ac) { const t = ac.currentTime, f = [98, 92, 73][n] || 73; for (const k of [1, 1.5, 2]) tone('sawtooth', f * k, f * k * 0.96, t, n === 2 ? 0.9 : 0.26, 0.24); tone('sine', f, 34, t, 0.5, 0.9); } },
  scratch() {
    if (!ac) return;
    const t = ac.currentTime;
    [[600, 2600, 0.09], [2600, 500, 0.12], [500, 3000, 0.08], [3000, 350, 0.17]].reduce((at, [a, b, long]) => { sweep(a, b, at, long, 0.9, 0.5, 5); tone('sawtooth', a / 5, b / 5, at, long, 0.16); return at + long + 0.01; }, t);
  },
  horn() {
    if (!ac) return;
    const t = ac.currentTime;
    for (const [at, long] of [[0, 0.13], [0.17, 0.13], [0.34, 0.13], [0.51, 0.65]]) for (const f of [466, 470, 587, 698]) tone('sawtooth', f, f * 0.985, t + at, long, 0.13);
  },
  // wah wah wah waaah
  sad(power = 1) {
    if (!ac) return;
    const t = ac.currentTime;
    [[311, 0.36], [294, 0.36], [277, 0.36], [262, 1.2]].reduce((at, [f, long]) => { tone('sawtooth', f, f * (long > 1 ? 0.84 : 0.97), at, long, 0.2 * power); tone('square', f / 2, (f / 2) * (long > 1 ? 0.84 : 0.97), at, long, 0.1 * power); return at + long + 0.04; }, t);
  },
  // two short falling notes for a small mistake
  fail() { if (ac) { const t = ac.currentTime; tone('square', 220, 200, t, 0.14, 0.14); tone('square', 165, 110, t + 0.17, 0.3, 0.14); } },
  tick() { if (ac) tone('sine', 900, 1300, ac.currentTime, 0.04, 0.16); },
  // paid: a till and a hit
  buy() { if (ac) { const t = ac.currentTime; for (const [i, f] of [1047, 1319, 1568, 2093].entries()) tone('triangle', f, f, t + i * 0.07, 0.3, 0.3); } },
  pop() { if (ac) { tone('sine', 320, 980, ac.currentTime, 0.09, 0.5); } },
};
