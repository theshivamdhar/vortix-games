// Aura Road: the long way through the game. Every map is a chapter with six events and a boss at the end, and each event has
// three stars. After that the Legend tour goes over the hardest version of every map. Also the event of the week.
import { save, store } from './garage.js';
import { CIRCUITS, random } from './track.js';

// one boss per map: [name, car, whose character it has (CHARACTER in physics.js), what it says]
export const BOSSES = {
  harbor: ['Dockmaster', 'brute', 'Blaze', 'My harbor. My rules.'], canyon: ['Rattlesnake', 'hotrod', 'Viper', 'You will eat my dust, tourist.'], coast: ['Sundown', 'sanremo', 'Nova', 'Smooth beats fast. Watch.'],
  farm: ['Farmer Zero', 'sialia', 'Zed', 'I farm aura before breakfast.'], gpark: ['The Professor', 'falcon', 'Nova', 'Every corner is a formula.'], downtown: ['Skyline', 'hazer', 'Kairo', 'I own the rooftops.'],
  cloud: ['Halo', 'volt', 'Nova', 'Down there is boring.'], monsoon: ['Kaiju', 'oni', 'Viper', 'The rain is on my side.'], touge: ['Ghost of Touge', 'apex', 'Kairo', 'You will only see my tail lights.'],
  frost: ['Permafrost', 'kaze', 'Nova', 'Brake if you want to. I will not.'], dock: ['Sideways', 'ronin', 'Zed', 'Straight lines are for beginners.'], gnight: ['The Marquess', 'monarch', 'Kairo', 'Try to keep up between the walls.'],
  inferno: ['Lucifer', 'devil', 'Viper', 'Nobody leaves the volcano first.'],
};
export const bossOf = (map) => BOSSES[map] || BOSSES.harbor;

// ---------- goals: [what, how much]. A star is earned once and for all, in any run ----------
const COUNTS = { takedown: 'Wreck {n} cars', flip: 'Land {n} flips', drift: 'Drift for {n} seconds', '+perfect nitro': 'Hit {n} perfect nitros', '+close pass': 'Make {n} close passes', leap: 'Fly over {n} big jumps', '+shockwave': 'Set off {n} shockwaves', '+through the roadblock': 'Smash through {n} roadblocks' };
export function goalText([what, n], mode) {
  if (what === 'place') return mode === 'rush' ? `Reach ${['', 'gold', 'silver', 'bronze'][n]}` : mode === 'chase' ? 'Escape the police' : n === 1 ? (mode === 'duel' ? 'Beat the boss' : 'Win') : `Finish in the top ${n}`;
  if (what === 'clean') return 'Never get wrecked';
  if (what === 'aura') return `Farm ${n.toLocaleString('en')} aura`;
  return n === 1 ? { takedown: 'Wreck one car', leap: 'Fly over a big jump', '+shockwave': 'Set off a shockwave', '+through the roadblock': 'Smash through a roadblock' }[what] || COUNTS[what].replace('{n}', n) : COUNTS[what].replace('{n}', n);
}
const reached = ([what, n], run) => (what === 'place' ? run.place <= n && !run.lost : what === 'clean' ? run.clean && !run.lost : what === 'aura' ? run.aura >= n : (run.earned[what] || 0) >= n);

// ---------- the chapters ----------
const SKY = ['', 'night', 'storm', 'sunset', 'dusk', 'day'];
const TOURS = CIRCUITS.length;
export const CHAPTERS = [...CIRCUITS, ...CIRCUITS].map((map, i) => {
  const legend = i >= TOURS, k = i % TOURS, base = legend ? 3 : k < 2 ? 0 : k < 8 ? 1 : 2, up = Math.min(legend ? 3 : 2, base + 1), much = 1 + Math.floor(k / 4) + (legend ? 2 : 0), aura = 3000 + k * 450 + (legend ? 4000 : 0), jumps = map.leaps.length > 0, race = !!map.formula;
  const level = (mode, hard, laps, sky, ...goals) => ({ map: map.id, mode, hard, laps, sky, goals, boss: mode === 'duel' });
  const third = race ? ['+perfect nitro', 2 + much] : k % 3 === 0 ? ['takedown', 1 + much] : k % 3 === 1 ? ['drift', 12 + much * 6] : ['flip', 1 + much];
  const levels = legend ? [
    level('race', 3, 2, '', ['place', 3], ['place', 1], ['clean']),
    level(k % 2 ? 'crown' : 'bomb', 3, 3, SKY[(k + 1) % 6], ['place', 2], ['place', 1], ['aura', aura]),
    race ? level('rush', 3, 2, '', ['place', 3], ['place', 2], ['place', 1]) : level('chase', 3, 4, SKY[(k + 2) % 6], ['place', 1], ['takedown', 5], ['clean']),
    level('duel', 3, 3, '', ['place', 1], ['clean'], third),
  ] : [
    level('race', base, 2, '', ['place', 3], ['place', 1], third),
    level('rush', base, 2, SKY[(k + 1) % 6], ['place', 3], ['place', 2], ['place', 1]),
    level(k % 2 ? 'aura' : 'knockout', base, 2, '', ['place', 3], ['place', 1], ['aura', aura]),
    level(k % 2 ? 'bomb' : 'crown', base, 2, SKY[(k + 3) % 6], ['place', 3], ['place', 1], race ? ['+close pass', 3 + much] : jumps ? ['leap', 1] : ['+shockwave', 1]),
    race ? level('race', up, 3, 'storm', ['place', 3], ['place', 1], ['clean']) : level('chase', base, 2, SKY[(k + 1) % 6], ['place', 1], ['takedown', 1 + Math.min(3, much)], k % 2 ? ['clean'] : ['+through the roadblock', 1]),
    level('duel', up, 2, '', ['place', 1], ['clean'], ['aura', aura + 500]),
  ];
  levels.forEach((l, j) => Object.assign(l, { id: `${map.id}${legend ? '+' : ''}${j}`, chapter: i, nr: j + 1 }));
  return { map, legend, nr: i + 1, name: map.name, levels, need: legend ? 100 + k * 10 : Math.round(k * 8) };
});
const bits = (x) => [1, 2, 4].filter((b) => x & b).length;
export const starsOf = (id) => save.road?.[id] || 0;
export const starCount = (id) => bits(starsOf(id));
export const allStars = () => Object.values(save.road || {}).reduce((sum, x) => sum + bits(x), 0);
export const MOST_STARS = CHAPTERS.reduce((sum, c) => sum + c.levels.length * 3, 0);
// cars that come with the stars, for free
export const GIFTS = [[60, 'punk'], [150, 'hornet'], [320, 'devil']];
export const chapterOpen = (c) => allStars() >= c.need;
export const levelOpen = (l) => chapterOpen(CHAPTERS[l.chapter]) && (l.nr === 1 || starsOf(CHAPTERS[l.chapter].levels[l.nr - 2].id) > 0);
export const nextLevel = (l) => { const c = CHAPTERS[l.chapter], n = c.levels[l.nr] || CHAPTERS[l.chapter + 1]?.levels[0]; return n && levelOpen(n) ? n : null; };
// where you are: the first event that still has no star, else the first with a star missing
export function current() { const all = CHAPTERS.flatMap((c) => c.levels).filter(levelOpen); return all.find((l) => !starsOf(l.id)) || all.find((l) => starCount(l.id) < 3) || all[0]; }

// ---------- the event of the week: the same for everybody, from Monday to Sunday ----------
export const weekKey = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export const daysLeft = () => 7 - ((new Date().getDay() + 6) % 7);
export function weekly() {
  const k = weekKey(), next = random([...k].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 11) % 1e6 + 1), choose = (list) => list[Math.floor(next() * list.length)];
  next();
  const map = choose(CIRCUITS.filter((c) => !c.formula)), mode = choose(['chase', 'crown', 'bomb', 'rush', 'knockout', 'aura', 'duel']), solo = ['chase', 'duel'].includes(mode);
  return { id: `week${k}`, week: k, map: map.id, mode, hard: choose([1, 2, 2, 3]), laps: mode === 'chase' ? 3 : 2, sky: choose(SKY), boss: mode === 'duel', goals: mode === 'rush' ? [['place', 3], ['place', 2], ['place', 1]] : [['place', solo ? 1 : 3], solo ? choose([['takedown', 3], ['clean']]) : ['place', 1], choose([['aura', 7000], ['drift', 30], ['flip', 4], ['+perfect nitro', 5]])] };
}
const weekStars = () => (save.week?.k === weekKey() ? save.week.got : 0);
export const gotOf = (l) => (l.week ? weekStars() : starsOf(l.id));

// ---------- after a run ----------
export const starPay = (l) => (l.week ? 10000 : 1500 + CHAPTERS[l.chapter].nr * 250);
export function finishLevel(l, run) {
  const had = gotOf(l), now = l.goals.reduce((sum, g, i) => sum | (reached(g, run) ? 1 << i : 0), 0), got = had | now, fresh = bits(got & ~had), lines = [], before = allStars();
  if (l.week) save.week = { k: l.week, got }; else (save.road ||= {})[l.id] = got;
  if (fresh) lines.push([`${fresh} new ${fresh === 1 ? 'star' : 'stars'}`, fresh * starPay(l)]);
  if (l.boss && !l.week && now & 1 && !(had & 1)) lines.push([`Boss beaten: ${bossOf(l.map)[0]}`, 6000 + CHAPTERS[l.chapter].nr * 1000]);
  if (!l.week && fresh && CHAPTERS[l.chapter].levels.every((x) => starsOf(x.id) === 7)) lines.push(['Every star of this chapter', 25000]);
  const opened = l.week ? null : CHAPTERS.find((c) => c.need > before && c.need <= allStars()) || null;
  const gifts = GIFTS.filter(([n, id]) => allStars() >= n && !save.owned.includes(id)).map(([, id]) => id);
  save.owned.push(...gifts);
  store();
  return { lines, now, got, had, opened, gifts };
}
