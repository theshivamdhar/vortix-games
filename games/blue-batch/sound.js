// All sounds are made by the computer itself. The six songs were made for this game.
let A, out, engine, road, hum, noise, tracks = {}, songs = [['blue-money', 'Blue Money'], ['border-dust', 'Border Dust'], ['easy-money', 'Easy Money']], volume = 0.8;
export function wake() {
  if (A) return A.resume();
  A = new AudioContext(); out = A.createGain(); out.gain.value = volume; const c = A.createDynamicsCompressor(); out.connect(c).connect(A.destination);
  noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const loop = (type, f, cut) => { const o = A.createOscillator(), l = A.createBiquadFilter(), g = A.createGain(); o.type = type; o.frequency.value = f; l.frequency.value = cut; g.gain.value = 0; o.connect(l).connect(g).connect(out); o.start(); return { o, l, g }; };
  const hiss = (cut, type = 'lowpass') => { const s = A.createBufferSource(), l = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.frequency.value = cut; g.gain.value = 0; s.connect(l).connect(g).connect(out); s.start(); return { l, g }; };
  engine = [loop('sawtooth', 40, 260), loop('square', 20, 180)]; road = hiss(400); hum = { fire: hiss(900), boil: hiss(500, 'bandpass'), saw: loop('sawtooth', 95, 1700), spray: hiss(2600, 'highpass'), wind: hiss(700, 'bandpass'), fall: hiss(620), breath: hiss(1100, 'bandpass') };
}
let music = 0.7;
export const setMusic = (v) => { music = v; };
export const songName = (n) => songs[((n || 1) - 1) % songs.length][1];
export const setVolume = (v) => { volume = v; if (out) out.gain.value = v; };
const ease = (p, v, t = 0.08) => p.setTargetAtTime(v, A.currentTime, t);
export function ambience({ speed = 0, gas = 0, inside = 1, fire = 0, boil = 0, saw = 0, spray = 0, radioOn = 0, near = 1, dead = 0, rpm = 750, mood = '', roar = 0, mask = 0, talk = 0 }) {
  if (!A) return;
  const v = Math.abs(speed), turn = rpm / 60, loud = dead ? 0 : (0.045 + Math.abs(gas) * 0.06 + rpm * 0.000009) * near; // four strokes, eight cylinders
  ease(engine[0].o.frequency, turn * 2.02, 0.04); ease(engine[1].o.frequency, turn * 1.0, 0.04); ease(engine[0].l.frequency, (inside ? 190 : 480) + Math.abs(gas) * 240 + rpm * 0.06); ease(engine[0].g.gain, loud); ease(engine[1].g.gain, loud * 0.8);
  ease(road.g.gain, Math.min(0.09, v * 0.005) * near); ease(road.l.frequency, 220 + v * 24);
  ease(hum.fire.g.gain, fire * 0.16); ease(hum.boil.g.gain, boil * 0.05); ease(hum.saw.g.gain, saw * 0.1); ease(hum.saw.o.frequency, 95 + (saw ? Math.random() * 25 : 0)); ease(hum.spray.g.gain, spray * 0.1); ease(hum.wind.g.gain, inside ? 0 : 0.012 + Math.min(0.05, v * 0.002));
  ease(hum.fall.g.gain, Math.min(0.22, roar * 0.24)); { const b = (A.currentTime * 0.42) % 1, on = b < 0.4 ? Math.sin((b / 0.4) * 3.14) : b > 0.5 ? Math.sin(((b - 0.5) / 0.5) * 3.14) * 0.7 : 0; ease(hum.breath.g.gain, mask * on * 0.075, 0.05); ease(hum.breath.l.frequency, b < 0.45 ? 1500 : 800); }
  // the radio plays through the whole trip; hiding, running and dealing have their own songs. When friends talk, the music steps back
  const want = { chase: 'blue-lights', hide: 'low-profile', deal: 'the-family' }[mood] || (radioOn ? songs[(radioOn - 1) % songs.length][0] : ''), loudM = music * volume * (mood ? 0.62 : inside ? 0.52 : 0.22 + 0.2 * near) * (talk ? 0.45 : 1);
  if (want && !tracks[want]) { const m = (tracks[want] = new Audio(`music/${want}.mp3`)); m.loop = true; m.volume = 0; }
  for (const [k, m] of Object.entries(tracks)) { const v = k === want ? loudM : 0; m.volume = Math.max(0, Math.min(1, m.volume + (v - m.volume) * 0.04)); if (v > 0.001 && m.paused) { if (mood) m.currentTime = 0; m.play().catch(() => {}); } if (!v && !m.paused && m.volume < 0.01) m.pause(); }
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
    hiss: () => { puff(5200, 1800, 0.9, 0.3, 0, 'highpass'); tone(1900, 1500, 0.5, 'sine', 0, 0.03); }, alarm: () => { for (let i = 0; i < 3; i++) tone(980, 980, 0.12, 'square', i * 0.2, 0.05); }, grind: () => { for (let i = 0; i < 7; i++) puff(1800, 700, 0.05, 0.22, i * 0.045, 'bandpass'); }, lever: () => { puff(900, 200, 0.06, 0.3); tone(190, 90, 0.07, 'triangle', 0.03, 0.16); }, strap: () => { puff(1400, 500, 0.12, 0.14); tone(300, 160, 0.09, 'triangle', 0.1, 0.12); puff(900, 2400, 0.4, 0.09, 0.2, 'bandpass'); }, clap: () => { puff(3800, 900, 0.07, 0.4); puff(1500, 300, 0.09, 0.25); }, nut: () => { tone(2100, 1500, 0.06, 'triangle', 0, 0.11); puff(3000, 1200, 0.05, 0.12, 0.02); }, pop: () => tone(420, 880, 0.09, 'sine', 0, 0.12), splash: () => { puff(3000, 300, 0.9, 0.5); puff(900, 200, 0.6, 0.3, 0.1); }, tick: () => tone(1200, 1200, 0.03, 'sine', 0, 0.08), good: () => { tone(988, 988, 0.08, 'triangle', 0, 0.1); tone(1480, 1480, 0.14, 'triangle', 0.06, 0.1); }, miss: () => tone(200, 140, 0.16, 'sawtooth', 0, 0.08),
    shot: () => { puff(6500, 220, 0.22, 0.75); tone(310 * p, 42, 0.16, 'square', 0, 0.16); puff(900, 120, 0.5, 0.12, 0.05); }, boom: () => { puff(4200, 90, 0.42, 0.95); tone(170 * p, 28, 0.3, 'square', 0, 0.22); puff(700, 90, 0.8, 0.18, 0.06); tone(900, 500, 0.05, 'square', 0.42, 0.05); tone(600, 900, 0.05, 'square', 0.54, 0.05); }, ting: () => { tone(2600 * p, 1500, 0.16, 'triangle', 0, 0.13); puff(5200, 2400, 0.05, 0.2); }, thud: () => { puff(900, 130, 0.12, 0.4); tone(150 * p, 60, 0.12, 'sine', 0, 0.22); }, blast: () => { puff(2600, 40, 1.7, 1); tone(95, 20, 1, 'sawtooth', 0, 0.28); for (let i = 0; i < 6; i++) puff(3200, 600, 0.12, 0.16, 0.3 + Math.random()); },
    coin: () => { tone(1320, 1320, 0.07, 'triangle', 0, 0.08); tone(1980, 1980, 0.16, 'triangle', 0.06, 0.08); }, slip: () => puff(2400, 700, 0.5, 0.12, 0, 'bandpass'), phone: () => { for (let i = 0; i < 8; i++) tone(i % 2 ? 960 : 1220, i % 2 ? 960 : 1220, 0.07, 'square', i * 0.08 + (i > 3 ? 0.35 : 0), 0.05); }, rocks: () => { for (let i = 0; i < 6; i++) puff(300 + Math.random() * 300, 50, 0.4, 0.35, i * 0.22); }
  })[name]?.();
}
