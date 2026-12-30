// What makes tomorrow different from today: fresh aura, three missions, a day streak, the run of the day and the crowns.
import { CARS } from './carmodels.js';
import { save, store } from './garage.js';
import { CIRCUITS, random } from './track.js';

// The first races of a day pay in full. After that a race pays less, so a long day is fun but not a shortcut to every car.
export const FRESH = 12, WARM = 18;
export const freshness = (races = day().races) => (races < FRESH ? 1 : races < WARM ? 0.5 : 0.2);
export const CROWN = 10000, MISSION = 8000, ALL_THREE = 6000, RUN = 6000;
export const streakPay = (n) => 2000 * Math.min(7, n);

const keyOf = (ago = 0) => { const d = new Date(); d.setDate(d.getDate() - ago); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const seedOf = (text) => { let n = 7; for (const c of text) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n % 1e6 + 1; };

export function day() {
  const k = keyOf();
  if (save.day?.k !== k) save.day = { k, races: 0, done: [0, 0, 0], paid: [false, false, false], run: 0 };
  return save.day;
}
// a streak counts days on which you finished a race; it is still alive until the end of the day after
export const streak = () => ([keyOf(), keyOf(1)].includes(save.lastDay) ? save.streak || 0 : 0);

// [what is counted, how much, text, best = the best single race counts instead of the sum]
const POOL = [
  ['takedown', 5, 'Wreck 5 rivals'], ['flip', 6, 'Land 6 flips'], ['drift', 45, 'Drift for 45 seconds'], ['+perfect nitro', 6, 'Hit 6 perfect nitros'], ['+shockwave', 3, 'Set off 3 shockwaves'],
  ['+close pass', 12, 'Make 12 close passes'], ['leap', 4, 'Fly over 4 big jumps'], ['win', 2, 'Win 2 races'], ['maps', 2, 'Finish on 2 different maps'], ['mode', 3, 'Use Aura Mode 3 times'],
  ['clean', 2, 'Finish 2 races without a wreck'], ['aura', 9000, 'Farm 9,000 aura in one race', true], ['combo', 5, 'Reach a ×2 combo 5 times'], ['takedown', 3, 'Wreck 3 rivals in one race', true], ['+corkscrew', 2, 'Land 2 corkscrews'],
];
const dealt = new Map();
export function missions() {
  const { k } = day();
  if (!dealt.has(k)) {
    const next = random(seedOf(`missions${k}`)), left = [...POOL], hand = [];
    while (hand.length < 3) { const [m] = left.splice(Math.floor(next() * left.length), 1); if (!hand.some((h) => h[0] === m[0])) hand.push(m); }
    dealt.set(k, hand);
  }
  return dealt.get(k).map(([what, goal, text, best], i) => ({ what, goal, text, best, done: Math.min(goal, day().done[i]), paid: day().paid[i] }));
}
// the same map and the same borrowed car for everybody, all day
export function runOfDay() {
  const next = random(seedOf(`run${day().k}`)), strong = CARS.filter((c) => c.rank !== 'D');
  next();
  const map = CIRCUITS[Math.floor(next() * CIRCUITS.length)], fits = strong.filter((c) => !!c.formula === !!map.formula);
  return { map, car: fits[Math.floor(next() * fits.length)] };
}

// ---------- maps open one after another: finish in the top 3 and the next one is yours ----------
if (!save.passed) save.passed = Object.fromEntries(Object.keys(save.crowns || {}).map((id) => [id, 1])); // saves from before
export const mapOpen = (id) => { const i = CIRCUITS.findIndex((c) => c.id === id); return i === 0 || !!save.passed[id] || (i > 0 && !!save.passed[CIRCUITS[i - 1].id]); };
// gives back the map that has just opened, if there is one
export function passMap(id, place, cars) {
  if (place > 3 || place >= cars || !mapOpen(id)) return null;
  const next = CIRCUITS[CIRCUITS.findIndex((c) => c.id === id) + 1], fresh = next && !mapOpen(next.id);
  save.passed[id] = Math.min(place, save.passed[id] || 9);
  return fresh ? next : null;
}

// After a race: counts everything and gives back the extra lines for the result, [text, aura].
export function finishDay({ earned, place, aura, map, special, clean, time }) {
  const d = day(), lines = [], first = save.lastDay !== d.k;
  if (first) {
    save.streak = save.lastDay === keyOf(1) ? (save.streak || 0) + 1 : 1;
    save.bestStreak = Math.max(save.bestStreak || 0, save.streak);
    save.lastDay = d.k;
    lines.push([`Day ${save.streak} in a row`, streakPay(save.streak)]);
  }
  d.maps = [...new Set([...(d.maps || []), map])];
  const count = { ...earned, win: place === 1 ? 1 : 0, clean: clean ? 1 : 0, aura };
  missions().forEach((m, i) => {
    if (m.paid) return;
    d.done[i] = m.what === 'maps' ? d.maps.length : m.best ? Math.max(d.done[i], count[m.what] || 0) : d.done[i] + (count[m.what] || 0);
    if (d.done[i] >= m.goal) { d.paid[i] = true; lines.push([`Mission: ${m.text.toLowerCase()}`, MISSION]); if (d.paid.every(Boolean)) lines.push(['All three missions', ALL_THREE]); }
  });
  if (special === 'run') {
    if (!d.run) lines.push(['Run of the day', RUN]);
    if (!d.run || time < d.run) d.run = time;
  }
  if (place === 1 && special !== 'ghost') {
    save.crowns = save.crowns || {};
    if (!save.crowns[map]) { save.crowns[map] = d.k; lines.push(['First win on this map', CROWN]); }
  }
  d.races++;
  store();
  return lines;
}
