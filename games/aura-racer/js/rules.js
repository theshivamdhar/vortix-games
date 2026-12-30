// How a race is played. The same few choices for a race alone and for a room, where the owner decides for everybody.
import { LEVELS, WEATHER } from './track.js';

export const MODES = {
  race: ['Classic', 'First over the line wins.'],
  chase: ['Police chase', 'Waves of police ram you. Wreck them or lose them before you are busted.'],
  crown: ['Golden crown', 'Touch whoever wears the crown to steal it. First to fill the crown bar wins.'],
  bomb: ['Time bomb', 'Ram somebody to pass the bomb on. When it blows up on you, you are out. Last car wins.'],
  rush: ['Beat the clock', 'Aim for the green gates. Each one buys seconds, and a chain buys more.'],
  knockout: ['Knockout', 'When the timer hits zero, the last car explodes. Again and again, until one is left.'],
  aura: ['Aura battle', 'A new trick counts three times every 15 seconds. Takedowns steal aura. Most aura wins.'],
  duel: ['Boss duel', 'One boss, three hearts. Wreck the boss or throw its shockwave back with a 360.'],
};
// shown before the start: the goal, how to do it, and what ends it
export const BRIEF = {
  chase: ['ESCAPE THE POLICE', 'Wreck every unit with nitro or a 360, or leave it 90 m behind', 'Every hit fills the BUSTED bar'],
  crown: ['FILL THE CROWN BAR FIRST', 'Touch the car with the crown to steal it', 'The crown costs you your nitro, and everybody hunts you'],
  bomb: ['BE THE LAST CAR LEFT', 'Got the bomb? Ram the car under the arrow', 'At zero, whoever holds it is out'],
  rush: ['KEEP THE CLOCK ALIVE', 'Drive through the green gates: left, middle or right', 'A missed gate gives you no time'],
  knockout: ['DO NOT BE LAST', 'Watch the timer and pass at least one car', 'At zero, the last car explodes'],
  aura: ['MOST AURA WINS', 'Do the trick that counts ×3', 'Get wrecked and you lose aura'],
  duel: ['BEAT THE BOSS', 'Take all three hearts, or cross the line first', 'Shockwave coming? 360 throws it back, drifting dodges it'],
};
export const ALONE = new Set(['rush', 'duel']); // these make no sense in a room
export const ROOM_TEXT = { chase: 'One friend is the police, the others run. Three wrecks and you are arrested.' };
// played against the clock instead of over laps
export const timed = (mode) => mode === 'aura';
// neither laps nor a clock: the mode itself says when it is over
export const endless = (mode, room) => ['rush', 'crown', 'bomb', 'knockout'].includes(mode) || (mode === 'chase' && !room);
export const MOST_LAPS = 5;
// [name, what is written on the choices, what it means]. Only rooms have these; alone you set your own car up in the settings.
export const ROOM_RULES = {
  touch: ['TouchDrive', { true: 'Allowed', false: 'Off for all' }, 'Off: nobody is steered by the car, everyone drives by hand.'],
  auto: ['Automatic gas', { true: 'Allowed', false: 'Off for all' }, 'Off: everyone holds the gas on their own.'],
  hits: ['Takedowns', { true: 'On', false: 'Off' }, 'Off: cars only bump, nobody gets wrecked by a friend.'],
  equal: ['Cars', { true: 'Almost equal', false: 'As they are' }, 'Almost equal: a stronger car helps only a little.'],
  boost: ['Nitro', { normal: 'Normal', endless: 'Endless' }, 'Endless: the bar fills up all the time.'],
  catchup: ['Catch-up', { false: 'Off', true: 'On' }, 'On: whoever is behind gets a little faster.'],
};
export const PLAIN = { mode: 'race', laps: 2, hard: 1, sky: '', touch: true, auto: true, hits: true, equal: true, boost: 'normal', catchup: false };
// rules can come from another computer or an old save, so only known values pass
export function cleanRules(x) {
  const r = { ...PLAIN };
  if (!x || typeof x !== 'object') return r;
  if (Object.hasOwn(MODES, x.mode)) r.mode = x.mode;
  if (Number.isInteger(x.laps) && x.laps >= 1 && x.laps <= MOST_LAPS) r.laps = x.laps;
  if (LEVELS[x.hard]) r.hard = +x.hard;
  if (Object.hasOwn(WEATHER, x.sky)) r.sky = x.sky;
  for (const k of ['touch', 'auto', 'hits', 'equal', 'catchup']) if (typeof x[k] === 'boolean') r[k] = x[k];
  if (['normal', 'endless'].includes(x.boost)) r.boost = x.boost;
  return r;
}
export const longText = (r, room) => ({ rush: 'Endless', bomb: 'Last car wins', crown: `First to ${10 + r.laps * 10} s`, knockout: `Out every ${13 + r.laps * 4 - (r.hard ?? 1)} s`, aura: `${r.laps} min`, chase: room ? '' : `${r.laps + 1} waves` }[r.mode] || `${r.laps} ${r.laps === 1 ? 'lap' : 'laps'}`);
export const LONG_PAY = [0, 0.6, 1, 1.35, 1.65, 1.9]; // a longer race pays more for the place, but not double for double the way
