// All sounds are made by the computer itself, apart from the radio (HoliznaCC0, CC0).
let A, out, engine, road, hum, noise, radio, songs = ['only-human-1', 'pantheon-1', 'phonk-ish-1'], song = 0, volume = 0.8;
export function wake() {
  if (A) return A.resume();
  A = new AudioContext(); out = A.createGain(); out.gain.value = volume; const c = A.createDynamicsCompressor(); out.connect(c).connect(A.destination);
  noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const loop = (type, f, cut) => { const o = A.createOscillator(), l = A.createBiquadFilter(), g = A.createGain(); o.type = type; o.frequency.value = f; l.frequency.value = cut; g.gain.value = 0; o.connect(l).connect(g).connect(out); o.start(); return { o, l, g }; };
  const hiss = (cut, type = 'lowpass') => { const s = A.createBufferSource(), l = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.frequency.value = cut; g.gain.value = 0; s.connect(l).connect(g).connect(out); s.start(); return { l, g }; };
  engine = [loop('sawtooth', 40, 260), loop('square', 20, 180)]; road = hiss(400); hum = { fire: hiss(900), boil: hiss(500, 'bandpass'), saw: loop('sawtooth', 95, 1700), spray: hiss(2600, 'highpass'), wind: hiss(700, 'bandpass') };
  radio = new Audio(); radio.volume = 0; radio.addEventListener('ended', () => { song = (song + 1) % songs.length; radio.src = `music/${songs[song]}.mp3`; radio.play().catch(() => {}); });
}
export const setVolume = (v) => { volume = v; if (out) out.gain.value = v; };
const ease = (p, v, t = 0.08) => p.setTargetAtTime(v, A.currentTime, t);
export function ambience({ speed = 0, gas = 0, inside = 1, fire = 0, boil = 0, saw = 0, spray = 0, radioOn = 0, near = 1, dead = 0 }) {
  if (!A) return;
  const v = Math.abs(speed), gear = v % 7.5, rpm = 34 + gear * 5 + v * 1.4 + Math.abs(gas) * 9, loud = dead ? 0 : (0.05 + Math.abs(gas) * 0.05 + v * 0.0012) * near;
  ease(engine[0].o.frequency, rpm * 1.5); ease(engine[1].o.frequency, rpm * 0.75); ease(engine[0].l.frequency, (inside ? 200 : 520) + Math.abs(gas) * 260); ease(engine[0].g.gain, loud); ease(engine[1].g.gain, loud * 0.8);
  ease(road.g.gain, Math.min(0.09, v * 0.005) * near); ease(road.l.frequency, 220 + v * 24);
  ease(hum.fire.g.gain, fire * 0.16); ease(hum.boil.g.gain, boil * 0.05); ease(hum.saw.g.gain, saw * 0.1); ease(hum.saw.o.frequency, 95 + (saw ? Math.random() * 25 : 0)); ease(hum.spray.g.gain, spray * 0.1); ease(hum.wind.g.gain, inside ? 0 : 0.012 + Math.min(0.05, v * 0.002));
  const want = radioOn ? 0.28 * (inside ? 1 : 0.35) * near * volume : 0; radio.volume += (want - radio.volume) * 0.08;
  if (radioOn && radio.paused) { if (!radio.src) radio.src = `music/${songs[song]}.mp3`; radio.play().catch(() => {}); } if (!radioOn && !radio.paused && radio.volume < 0.01) radio.pause();
}
export function play(name, loud = 1) {
  if (!A || loud < 0.03) return;
  const t0 = A.currentTime;
  const tone = (f, to, time, type = 'square', delay = 0, vol = 0.07) => { const o = A.createOscillator(), g = A.createGain(), t = t0 + delay; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + time); g.gain.setValueAtTime(vol * loud, t); g.gain.exponentialRampToValueAtTime(0.0008, t + time); o.connect(g).connect(out); o.start(t); o.stop(t + time); };
  const puff = (cut, to, time, vol = 0.15, delay = 0, type = 'lowpass') => { const s = A.createBufferSource(), l = A.createBiquadFilter(), g = A.createGain(), t = t0 + delay; s.buffer = noise; l.type = type; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(vol * loud, t); g.gain.exponentialRampToValueAtTime(0.0008, t + time); s.connect(l).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + time); };
  const p = 0.9 + Math.random() * 0.2;
  ({
    step: () => { puff(700 * p, 120, 0.08, 0.1); tone(110 * p, 60, 0.05, 'sine', 0, 0.05); }, dirt: () => puff(1500 * p, 300, 0.1, 0.07), rung: () => { tone(620 * p, 500, 0.08, 'triangle', 0, 0.06); }, jump: () => puff(900, 300, 0.09, 0.05), land: () => { puff(420, 60, 0.16, 0.22); },
    grab: () => { puff(2200, 800, 0.05, 0.07); tone(420, 620, 0.07, 'triangle'); }, drop: () => { puff(700, 90, 0.12, 0.2); }, throw: () => puff(700, 2600, 0.18, 0.1, 0, 'bandpass'), swing: () => puff(900, 2200, 0.13, 0.07, 0, 'bandpass'), click: () => { tone(1500, 900, 0.03, 'square', 0, 0.04); }, door: () => { puff(500, 90, 0.22, 0.2); tone(180, 90, 0.18, 'triangle', 0, 0.1); },
    plop: () => { tone(480, 130, 0.18, 'sine', 0, 0.2); tone(700, 260, 0.1, 'sine', 0.1, 0.1); }, pour: () => { for (let i = 0; i < 4; i++) tone(300 + Math.random() * 400, 200, 0.09, 'sine', i * 0.06, 0.07); puff(1600, 700, 0.25, 0.04); },
    bonk: () => { tone(260, 75, 0.2, 'triangle', 0, 0.28); puff(1200, 200, 0.12, 0.15); }, crash: () => { puff(2600, 70, 0.7, 0.5); tone(120, 28, 0.5, 'sawtooth', 0, 0.22); for (let i = 0; i < 4; i++) tone(900 + Math.random() * 1500, 500, 0.12, 'triangle', 0.05 + i * 0.07, 0.05); }, bang: () => { puff(5000, 120, 0.4, 0.7); tone(200, 30, 0.35, 'square', 0, 0.2); },
    smash: () => { puff(5000, 900, 0.12, 0.25); tone(180, 60, 0.12, 'triangle', 0, 0.2); for (let i = 0; i < 5; i++) tone(1800 + Math.random() * 2600, 1500, 0.12, 'sine', i * 0.025, 0.05); }, ratchet: () => { for (let i = 0; i < 4; i++) tone(1300, 900, 0.025, 'square', i * 0.05, 0.06); }, saw: () => puff(3000, 900, 0.12, 0.06),
    ding: () => { tone(880, 880, 0.18, 'sine', 0, 0.12); tone(1320, 1320, 0.4, 'sine', 0.1, 0.12); }, cash: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, f, 0.16, 'triangle', i * 0.06, 0.09)); }, fail: () => { tone(330, 311, 0.2, 'sawtooth', 0, 0.09); tone(247, 220, 0.4, 'sawtooth', 0.2, 0.09); },
    horn: () => { for (const f of [349, 440]) tone(f, f, 0.55, 'sawtooth', 0, 0.08); }, siren: () => { for (let i = 0; i < 9; i++) tone(650, 1150, 0.45, 'sine', i * 0.9, 0.09), tone(1150, 650, 0.45, 'sine', i * 0.9 + 0.45, 0.09); }, fire: () => puff(300, 1600, 0.7, 0.4),
    coin: () => { tone(1320, 1320, 0.07, 'triangle', 0, 0.08); tone(1980, 1980, 0.16, 'triangle', 0.06, 0.08); }, slip: () => puff(2400, 700, 0.5, 0.12, 0, 'bandpass'), phone: () => { for (let i = 0; i < 8; i++) tone(i % 2 ? 960 : 1220, i % 2 ? 960 : 1220, 0.07, 'square', i * 0.08 + (i > 3 ? 0.35 : 0), 0.05); }, rocks: () => { for (let i = 0; i < 6; i++) puff(300 + Math.random() * 300, 50, 0.4, 0.35, i * 0.22); }, moo: () => { tone(150 * p, 210 * p, 0.35, 'sawtooth', 0, 0.12); tone(210 * p, 120 * p, 0.7, 'sawtooth', 0.35, 0.12); },
  })[name]?.();
}
