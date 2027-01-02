// A police visit. The agent walks through the RV, searches, asks questions and gets suspicious by what is really in front of his eyes.
// You can talk to him, answer with a gesture, stand in his way, give him something, pay him, throw him out, or clean up behind his back.
import { SPOT, GUNS, inside } from './layout.js';

const IN = [[3.3, -1.25, -5], [2.55, -0.8, -3], [1.4, 0, -3], [0.1, 0, -2.7]];
const pick = (l) => l[Math.floor(Math.random() * l.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bend = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// where he goes and what he does there. dig: how long he searches before he finds something
const PLACES = {
  shelf: { at: [0.3, 2.1], look: SPOT.rack, dig: 7.5, say: ['Nice books. Do you read?', 'So many cook books…', 'This shelf sounds hollow.'] },
  stove: { at: [0.35, -1.55], look: SPOT.pot, dig: 5.5, say: ['What is in that pot?', 'Smells… creative.'] },
  freezer: { at: [0.3, 0.15], look: SPOT.cooler, dig: 5.5, say: ['Any ice cream in here?', 'I only look. And touch.'] },
  table: { at: [-0.3, 0.5], look: SPOT.table, dig: 5, say: ['What do you do on this table?', 'Is that a hammer?'] },
};
const ASKS = [
  { q: 'Everything all right in here?', want: ['thumb'], hint: 'Thumbs up (2), or talk to him (E)' },
  { q: 'Which way to the highway?', want: ['point'], hint: 'Point somewhere (3), or talk to him (E)' },
  { q: 'Hello? You in the back?', want: ['wave'], hint: 'Wave at him (1), or talk to him (E)' },
  { q: 'Papers, please.', want: [], papers: 1, hint: 'Show him the papers (E)' },
];
const CHAT = [['Do you sell any food?', 'Only the smell, officer.'], ['How is the family?', 'My brother in law is strange.'], ['Nice weather, yo.', 'I do not trust weather.'], ['Is that a new hat?', 'You like it? Really?'], ['We are on holiday.', 'In THIS thing?'], ['Did you see the game?', 'Do NOT tell me the score!'], ['My cousin is a cop too.', 'Which one? Be careful now.']];
// money: what he does when you slip him a hundred
const TEMPER = { plum: { bribe: 0, eye: 1 }, prune: { bribe: 1, eye: 0.85 }, quince: { bribe: 0.5, eye: 1.25 } };
export const PRICE = 100;

export function makeVisit(x) {
  const { s, rv, DT, toRV, fromRV, worldOf, players, everyone, held, phone, bubble, gesture, sound, say, mate, MATE, trip, earn, bust, leave } = x;
  let c = null;
  const talk = (text, t = 3.2) => { c.say = { text, t }; sound('pop', fromRV(c.p)); };
  const facing = (at, wide = 0.1) => { const d = [at[0] - c.p[0], at[2] - c.p[2]], n = Math.hypot(...d) || 1; return (-Math.sin(c.yaw) * d[0] - Math.cos(c.yaw) * d[1]) / n > wide; };
  const near = (at) => Math.hypot(at[0] - c.p[0], at[2] - c.p[2]);
  const up = (n, why) => { c.sus = clamp(c.sus + n, 0, 100); if (n > 0 && why) c.why = why; if (n >= 8) c.jump = 1; };
  function begin(who) {
    const all = ['stove', 'freezer', 'table', ...(trip > 2 ? ['ask2'] : [])].sort(() => Math.random() - 0.5), n = trip < 4 ? 1 : trip < 7 ? 2 : 3;
    c = { who, p: [...IN[0]], yaw: Math.PI / 2, move: 0, gest: '', sus: clamp(x.trouble() * 0.3, 0, 30), why: '', say: null, way: IN.slice(1).map((q) => [...q]), plan: ['ask', ...all.slice(0, n), 'shelf'], beat: '', t: 0, dig: 0, chat: 0, chats: 0, bored: 0, block: 0, down: 0, mad: 0, ask: null, out: 0, seen: [], jump: 0, age: 0 };
    s.raid.cop = c; s.raid.look = 1; talk(pick(['Evening, folks. Just a look.', 'Do not get up. Or do.', 'Mind the boots.']));
  }
  // what he can see right now: [words, how fast it makes him suspicious, what it is when he draws his gun]
  function sights() {
    const l = [], see = (at, far, wide) => near(at) < far && facing(at, wide), P = s.pot;
    if (P.fire) l.push(['FIRE', 30, 'Stove off']); else if (P.heat && see(SPOT.pot, 3.4)) l.push(['The stove is on', 11, 'Stove off']);
    if (s.panel && see(SPOT.rack, 4.2, -0.1)) l.push(['The bookshelf is open', s.rack.length ? 42 : 20, 'Bookshelf closed']);
    if (s.table && see(SPOT.table, 2)) l.push(['Blue stuff on the table', 13, 'Blue']);
    if (s.fumes > 0.3) l.push(['The air is green', 5, 'Stove off']);
    for (const p of everyone()) {
      if (p.id === s.driver || !p.f || !inside(p.p[0], p.p[1] + 0.1, p.p[2])) continue; const kind = held(p)?.kind;
      if (!see([p.p[0], 1, p.p[2]], 5.5, 0)) continue;
      if (GUNS[kind]) l.push([`${p.name} holds a gun`, 75, 'Guns on the wall']); else if (['box', 'slab', 'tray'].includes(kind)) l.push([`${p.name} carries the blue stuff`, 34, 'Blue']);
      if (p.mask) l.push([`${p.name} wears a gas mask`, 13, 'Gas masks off']);
    }
    for (const it of s.items) if (it.by === null && !it.home && it.f && it.p) { if (GUNS[it.kind] && see(it.p, 3)) l.push(['A gun on the floor', 22, 'Guns on the wall']); if (['box', 'slab', 'tray'].includes(it.kind) && see(it.p, 3)) l.push(['Blue on the floor', 18, 'Blue']); }
    return l;
  }
  function finish() {
    const k = c.sus, who = c.who; leave();
    if (k < 35) { s.bonus += 150; s.heat = Math.max(0, s.heat - 50); say('HE BELIEVES YOU! +$150 for the good act', 3.5); phone(who, pick(['Nice people. Drive safely.', 'You remind me of my family. Poor you.'])); sound('cash'); }
    else if (k < 70) { s.bonus -= 50; s.heat = Math.max(20, s.heat - 20); say('HE IS NOT SURE. -$50', 3.5); phone(who, 'Something is strange here. I write down your number.'); sound('fail'); }
    else { s.bonus -= 100; s.heat = Math.max(s.heat, 70); say('HE KNOWS SOMETHING. -$100, and he watches you', 4); phone(who, 'I will be right behind you. Always.'); sound('fail'); }
    c = null;
  }
  // he falls over: a push, something thrown, or the RV jumps
  function fall(t, mad) { if (!c || c.down > 0.3) return; c.down = t; c.fell = (c.fell || 0) + 1; c.gest = ''; c.ask = null; if (mad) { c.mad = 1; c.sus = 100; c.why = 'fight'; x.say('HE IS DOWN! Throw him out (E), or he gets up angry', 3.5); } else { up(12, 'fight'); talk('WHOA!', 2); } sound('bonk', fromRV(c.p)); }
  function out(p) { // out of the side door he goes
    const who = c.who; leave(); c = null; s.heat = Math.min(100, s.heat + 35); gesture(p, 'give', 1); bubble(p, pick(['And stay out!', 'Mind the step!', 'Visiting time is over!']), 3); p.stats.fixes++; earn(p, 50); say('OUT HE GOES! Drive, before his friends come', 4); phone(who, 'MY HAT! You will pay for this!'); sound('throw'); sound('door'); x.later(who);
  }
  const answer = (ok, p) => { const a = c.ask; c.ask = null; c.beat = ''; c.gest = ok ? 'thumb' : 'no'; c.gt = 1.4; if (ok) { up(-16); talk(pick(['Good, good.', 'Fine. I like you.', 'Hm. All right.'])); sound('ding'); if (p) p.stats.fixes++; } else { up(a?.papers ? 24 : 15, 'fight'); talk(pick(['That is not an answer.', 'Strange people.', 'Hm. I write that down.'])); sound('fail'); } };
  return {
    get on() { return !!c; }, get cop() { return c; }, begin, fall,
    hit: (at) => c && c.down <= 0.3 && Math.hypot(at[0] - c.p[0], at[2] - c.p[2]) < 0.75 && at[1] > -0.2 && at[1] < 2.1,
    emote(p, g) { if (!c?.ask || c.down) return; if (c.ask.want.includes(g)) answer(true, p); else if (!c.ask.papers) answer(false, p); },
    use(p, id, it) {
      if (!c) return;
      if (c.down > 0) return out(p);
      if (id === 'bribe') { if (p.money < PRICE) return; const yes = Math.random() < TEMPER[c.who].bribe; gesture(p, 'give', 1); if (yes) { earn(p, -PRICE); talk('I saw nothing. I was never here.'); c.sus = Math.min(c.sus, 20); c.plan = []; c.beat = ''; c.ask = null; c.gest = 'take'; c.gt = 1.4; sound('cash', fromRV(c.p)); } else { up(38, 'fight'); talk('MONEY? For ME? Do I look like that?!'); c.gest = 'no'; c.gt = 1.5; sound('fail'); } return; }
      if (it?.kind === 'chicken') { x.remove(it); up(-45); talk('HA! It squeaks! My kid will love it.'); c.gest = 'take'; c.gt = 1.6; c.chat = 4; c.dig = 0; sound('ding', fromRV(c.p)); return; }
      if (c.ask) return answer(true, p);
      // small talk: he turns around to you, and everything behind him is out of sight. But he gets tired of it
      c.chats++; c.bored++; const [a, b] = pick(CHAT), good = c.bored < 4; gesture(p, 'wave', 1); bubble(p, a, 2.6); c.chat = good ? 4.2 : 1.4; c.chatAt = p.id; c.dig = Math.max(0, c.dig - 0.5); talk(good ? b : 'You talk too much. Why?', 3); up(good ? -7 : 7);
      if (c.beat && good && (c.skip = (c.skip || 0) + 1) > 1) { c.beat = ''; c.skip = 0; }
    },
    step() {
      if (!c) return; c.age += DT; c.t += DT; c.move = 0; c.jump = Math.max(0, c.jump - DT); if (c.say && (c.say.t -= DT) <= 0) c.say = null; if (c.gt > 0 && (c.gt -= DT) <= 0) c.gest = '';
      if (c.down > 0) { if ((c.down -= DT) <= 0 && c.mad) return bust('fight'); return; }
      const shove = Math.hypot(rv.a[0], rv.a[2]); if (c.age > 2 && shove > 8.5) return fall(2.6, 0);
      if (Math.abs(rv.speed) > 2.5) { up(DT * 13, 'RV stands still'); if (!c.stopT || c.t > c.stopT) { c.stopT = c.t + 4; talk('STOP THIS THING!'); } }
      c.bored = Math.max(0, c.bored - DT * 0.12);
      const list = sights(), eye = TEMPER[c.who].eye * (trip < 3 ? 0.7 : trip > 7 ? 1.15 : 1) * (c.chat > 0 ? 0.15 : 1); c.seen = list.map((q) => q[0]);
      for (const [words, n, why] of list) { if (!c[`w${why}`]) { c[`w${why}`] = 1; if (c.chat <= 0) { talk({ 'Stove off': 'Is something cooking here?', 'Bookshelf closed': 'What is behind that shelf?', 'Gas masks off': 'Why the mask? WHY the mask?', Blue: 'What is THAT?', 'Guns on the wall': 'Is that a GUN?' }[why]); c.gest = 'point'; c.gt = 1.3; sound('tick', fromRV(c.p)); } } up(n * eye * DT, why); void words; }
      if (!list.length && c.chat > 0) up(-DT * 3);
      if (c.sus >= 100) return bust(c.why || 'fight');
      const goTo = (q, v) => { const d = [q[0] - c.p[0], q[2] - c.p[2]], far = Math.hypot(...d); if (far < 0.06) return true; const k = Math.min(far, v * DT) / far; c.p = [c.p[0] + d[0] * k, c.p[1] + (q[1] - c.p[1]) * Math.min(1, k * 1.2), c.p[2] + d[1] * k]; c.move = v; turnTo([q[0], 0, q[2]]); return false; };
      const turnTo = (at) => { c.yaw += bend(Math.atan2(-(at[0] - c.p[0]), -(at[2] - c.p[2])) - c.yaw) * Math.min(1, DT * 7); };
      if (c.chat > 0) { c.chat -= DT; const p = x.who(c.chatAt); if (p?.f) turnTo(p.p); if (!c.gest) c.gest = 'think'; if (c.chat <= 0) c.gest = ''; return; }
      if (c.way.length) { // somebody stands in his way
        const q = c.way[0], dir = [q[0] - c.p[0], q[2] - c.p[2]], n = Math.hypot(...dir) || 1, wall = players.find((p) => p.f && p.id !== s.driver && p.stun <= 0 && p.sit < 0 && inside(p.p[0], p.p[1] + 0.1, p.p[2]) && near(p.p) < 0.85 && ((p.p[0] - c.p[0]) * dir[0] + (p.p[2] - c.p[2]) * dir[1]) / n > 0.25);
        if (wall) { c.block += DT; turnTo(wall.p); if (c.block > 0.6 && !c.beg) { c.beg = 1; talk('Excuse me.'); } if (c.block > 3.2) { c.block = 0; c.beg = 0; up(7, 'fight'); if (c.out) c.way = [IN[2], IN[1], IN[0]].map((v) => [...v]); else { c.way = []; c.beat = ''; talk(pick(['Fine. I look somewhere else.', 'Do not stand so close.'])); } } return; }
        c.block = Math.max(0, c.block - DT); if (goTo(q, c.p[1] < -0.2 ? 1.3 : 1.55)) c.way.shift(); return;
      }
      if (c.out) return finish();
      if (!c.beat) { // the next thing on his list
        const b = c.plan.shift(); c.t = 0; c.dig = 0; c.skip = 0; if (!b) { c.out = 1; c.way = [IN[3], IN[2], IN[1], IN[0]].map((v) => [...v]); talk(c.sus < 35 ? 'All good. Bye bye.' : 'Hmmm.'); return; }
        c.beat = b; c.told = 0; const P = PLACES[b]; if (P) c.way = [[P.at[0], 0, P.at[1]]]; return;
      }
      const P = PLACES[c.beat];
      if (!P) { // a question
        if (!c.ask && !c.told) { c.told = 1; c.ask = { ...pick(ASKS), left: 9 }; talk(c.ask.q, 9); c.gest = 'offer'; c.gt = 2; sound('ding', fromRV(c.p)); }
        const p = players.find((q) => q.f && q.id !== s.driver && inside(q.p[0], q.p[1] + 0.1, q.p[2])) || mate; if (p?.f) turnTo(p.id === s.driver ? [-1, 0, -4] : p.p);
        if (!c.ask) { c.beat = ''; return; } if ((c.ask.left -= DT) <= 0) answer(false); return;
      }
      turnTo(P.look); if (!c.told) { c.told = 1; talk(pick(P.say)); } if (!c.gest && c.t > 1) c.gest = 'search';
      c.dig += DT / P.dig; up(DT * 2.4); if (c.dig < 1) return;
      const found = { shelf: s.rack.length > 0, stove: s.pot.has.length > 0, freezer: s.cool.some(Boolean), table: !!s.table }[c.beat], b = c.beat; c.beat = ''; c.gest = '';
      if (!found) { up(-6); talk({ shelf: 'Only books. Boring books.', stove: 'Empty. And clean. Strange.', freezer: 'No ice cream. Pity.', table: 'A clean table. Good.' }[b]); return; }
      if (b === 'shelf') { if (c.sus > 45) { s.panel = 1; sound('door', fromRV(SPOT.rack)); up(60, 'Bookshelf closed'); talk('It OPENS?!'); } else { up(18, 'Bookshelf closed'); talk('Something moved back there…'); } } else { up({ stove: 22, freezer: 26, table: 30 }[b], b === 'stove' ? 'Stove off' : 'Blue'); talk({ stove: 'That is no soup.', freezer: 'Why is the ice BLUE?', table: 'Blue sugar? BLUE sugar?' }[b]); sound('fail'); }
    },
    // the cousin helps: he talks when it gets hot
    mate() { if (!c || !mate || c.down > 0 || c.out || s.driver === MATE) return false; if (c.ask && c.ask.left < 4.5) { this.use(mate, 'cop'); return true; } if ((c.beat && c.dig > 0.55 || c.seen.length) && c.chat <= 0 && c.bored < 2.5) { this.use(mate, 'cop'); return true; } return false; },
    end() { c = null; }, worldOf, toRV,
  };
}
