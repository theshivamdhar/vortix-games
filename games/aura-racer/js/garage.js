// Aura, bought cars, upgrades and paint, saved in this browser.
import { CARS } from './carmodels.js';

const KEY = 'auraRacer';
export function design(id) { return CARS.find((c) => c.id === id) || CARS[0]; }
export const PAINTS = [0xf2f0ea, 0x8f1218, 0xe2570e, 0xd9b400, 0x1f6b3a, 0x1d4fb8, 0x5b2a8c, 0x8d9298, 0x15171b];

// aura = everything you ever earned (your title), spent = what cars and upgrades have cost
const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // people who asked their computer for less movement
const SETTINGS = { drive: '', gas: matchMedia('(pointer: coarse)').matches ? 'auto' : 'hand', sens: 1, vibe: true, dead: 0.12, keys: {}, pad: {}, analog: false, cam: 'chase', shots: true, intro: true, zoom: still ? 0.15 : 0.5, shake: still ? 0 : 0.4, fov: 0, blur: still ? 0 : 0.35, shine: still ? 0 : 0.12, rain: still ? 0.35 : 0.6, effects: !still, bright: 1, dj: 1, miles: false, list: true, radar: true, tips: true, rules: null };
const fresh = () => ({ ...SETTINGS,  owned: ['kumo', 'corsa'], car: 'kumo', formula: 'corsa', paint: {}, tune: {}, level: 0, graphics: 'auto', map: 'harbor', name: '', music: 1, sound: 1, aura: 0, spent: 0, look: 'none', looks: ['none'], races: 0 });
export const cleanName = (x) => String(x ?? '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 12);
export const save = (() => {
  try {
    const found = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) };
    found.owned = found.owned.filter((id) => CARS.some((c) => c.id === id));
    for (const id of ['corsa', 'kumo']) if (!found.owned.includes(id)) found.owned.unshift(id);
    if (!found.owned.includes(found.car) || design(found.car).formula) found.car = 'kumo';
    if (!found.owned.includes(found.formula) || !design(found.formula).formula) found.formula = 'corsa';
    for (const k of ['music', 'sound']) if (!(found[k] >= 0 && found[k] <= 1)) found[k] = 1;
    // a broken or strange setting goes back to normal
    for (const [k, v] of Object.entries(SETTINGS)) if (v !== null && (typeof found[k] !== typeof v || !found[k] && typeof v === 'object' || (typeof v === 'number' && !Number.isFinite(found[k])))) found[k] = v;
    if (!(found.sens >= 0.5 && found.sens <= 1.5)) found.sens = 1;
    if (!(found.aura >= 0)) found.aura = 0;
    if (found.credits > 0) found.aura += found.credits; // from the time when cars cost credits
    delete found.credits;
    if (!(found.spent >= 0 && found.spent <= found.aura)) found.spent = 0;
    if (typeof found.tune !== 'object' || !found.tune) found.tune = {};
    if (!Array.isArray(found.looks)) found.looks = ['none'];
    found.name = cleanName(found.name);
    return found;
  } catch { return fresh(); }
})();
export function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }
export function reset() { try { localStorage.removeItem(KEY); } catch {} }
export const paintsFor = (id) => (design(id).fixed ? [design(id).paint] : [design(id).paint, ...PAINTS]);
export const paintOf = (id) => (design(id).fixed ? design(id).paint : save.paint[id] ?? design(id).paint);

// ---------- money ----------
export const wallet = () => save.aura - save.spent;
export function pay(price) {
  if (price > wallet()) return false;
  save.spent += price;
  return true;
}
export function buyCar(id) {
  if (save.owned.includes(id) || !pay(design(id).price)) return false;
  save.owned.push(id);
  store();
  return true;
}

// ---------- upgrades: five steps for each of the four values ----------
export const STEPS = 5;
const GROWTH = { top: 0.013, accel: 0.04, grip: 0.028, nitro: 0.018 }; // per step
export const tuneOf = (id, key) => Math.max(0, Math.min(STEPS, save.tune[id]?.[key] | 0));
export const statsOf = (id) => Object.fromEntries(Object.entries(design(id).stats).map(([k, v]) => [k, v * (1 + GROWTH[k] * tuneOf(id, k))]));
export const tuneList = (id) => Object.keys(GROWTH).map((k) => tuneOf(id, k));
export const statsWith = (id, list) => Object.fromEntries(Object.keys(GROWTH).map((k, i) => [k, design(id).stats[k] * (1 + GROWTH[k] * list[i])]));
export const tunePrice = (id, key) => Math.round((1200 + design(id).price * 0.035) * (1 + tuneOf(id, key) * 0.7) / 100) * 100;
export function tuneUp(id, key) {
  if (!save.owned.includes(id) || tuneOf(id, key) >= STEPS || !pay(tunePrice(id, key))) return false;
  (save.tune[id] ||= {})[key] = tuneOf(id, key) + 1;
  store();
  return true;
}
// one number for how strong a car is
export const rankOf = (s) => Math.round(200 + 1800 * (((s.top - 66) / 48) * 0.4 + ((s.accel - 14) / 32) * 0.2 + ((s.grip - 26) / 32) * 0.2 + ((s.nitro - 0.9) / 0.55) * 0.2));
export const BONUS = { F: 1.6, D: 1, C: 1.3, B: 1.6, A: 2, S: 2.5 }; // higher classes pay more for a place

// Rivals for a car: the cars closest to its strength, never clearly stronger, and none of them faster than yours.
export function rivalsFor(id, ready, count, level, mine = statsOf(id), strength = 0.9) {
  const rank = rankOf(mine);
  const near = ready.filter((c) => !!c.formula === !!design(id).formula).filter((c) => rankOf(c.stats) <= rank + 130 || c.rank === design(id).rank).sort((a, b) => Math.abs(rankOf(a.stats) - rank) - Math.abs(rankOf(b.stats) - rank)).slice(0, 4).sort(() => Math.random() - 0.5);
  const pace = strength + Math.min(12, level) * 0.003;
  return Array.from({ length: count }, (_, i) => {
    const car = near[i % near.length], stats = {};
    // each keeps the character of its car, but the differences are small
    for (const k of Object.keys(mine)) stats[k] = mine[k] * Math.max(0.93, Math.min(k === 'top' ? 1 : 1.05, 1 + (car.stats[k] / mine[k] - 1) * 0.4));
    stats.top = Math.min(mine.top, stats.top * 0.4 + mine.top * 0.6) * Math.min(1, pace + i * 0.007);
    return { car, stats };
  });
}
