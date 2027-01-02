// The deal, face to face: the buyer has a mood. He asks things while the chemist tests, he may pay too little or too much, and it can all go wrong.
// Nothing here is a menu: you answer with gestures, count the money, take the bag and walk away, or grab the money and run.
import { TEST, SHAKE, GUNS, inside } from './layout.js';
const pick = (l) => l[Math.floor(Math.random() * l.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ten = (n) => Math.round(n / 10) * 10, cash = (n) => `$${Math.round(n).toLocaleString('en')}`;
const TWIST = [, '', 'short', '', 'short', '', 'short', '', 'police', 'ambush', ''];
const ASKS = {
  turbo: [{ q: 'Is it GOOD or is it GOOD?!', want: ['thumb'] }, { q: 'Anybody follow you? WHERE did you come from?', want: ['point'] }, { q: 'You do not even say hello?!', want: ['wave'] }],
  gusto: [{ q: 'Are you content with your work?', want: ['thumb'] }, { q: 'Which way did you come, if I may ask?', want: ['point'] }, { q: 'My men would like to be greeted.', want: ['wave'] }],
};
export const KEYOF = { wave: '1: wave', thumb: '2: thumbs up', point: '3: point' };

export function makeDeal(x) {
  const { s, rv, land, DT, players, mate, trip, plot, buyer, has, OVERTIME, phone, say, sound, alarm, gesture, bubble, make, remove, held, worldOf, startWar, officer, knock, finish, earn } = x, d = s.deal;
  Object.assign(d, { mood: 60, ask: null, took: 0, walk: 0, counted: 0, short: 0, twist: TWIST[trip] ?? pick(['', 'short', 'police', 'ambush', 'short']), talk: null, warn: 0 });
  const tell = (text, t = 3.5) => { d.talk = { text, t }; sound('pop', d.at?.[0]); }, mood = (n) => { d.mood = clamp(d.mood + n, 0, 100); };
  const far = (p) => (p.f ? 99 : Math.hypot(p.p[0] - d.at[0][0], p.p[2] - d.at[0][2])), closest = () => players.filter((p) => !p.f).sort((a, b) => far(a) - far(b))[0];
  const bagOf = () => s.items.find((i) => i.kind === 'duffel'), caseOf = () => s.items.find((i) => i.kind === 'money');
  const shake = (p) => { const q = land.beside(land.length + 11 - 1.38, 2.6); Object.assign(d, { step: 'shake', t: SHAKE, by: p.id, ask: null }); p.f = 0; p.p = [q.x, land.ground(q.x, q.z), q.z]; p.yaw = -q.h; p.sit = -1; p.tele = (p.tele || 0) + 1; };
  function offer() {
    const n = s.sold.length, pc = Math.round(d.q * 100), late = s.left < 0 ? 1 - 0.5 * Math.min(1, -s.left / OVERTIME) : 1, clean = pc >= s.pure, nice = 0.94 + (d.mood - 50) * 0.003; d.late = late;
    d.full = ten(n * 600 * d.q ** 1.4 * late * (clean ? 1 : 0.55)); d.offer = ten(d.full * nice); const half = plot.cheat && clean; if (half) { d.offer = ten(d.offer * 0.5); d.rude = 1; } d.step = 'offer'; d.t = 0; d.ask = null; d.since = 0;
    if (d.twist === 'short' && !half) d.short = ten(d.offer * (0.12 + Math.random() * 0.1));
    phone(plot.buyer, half ? buyer.cheat : !clean ? buyer.low(pc, s.pure) : pc >= 95 ? buyer.top(pc) : buyer.ok(pc)); say(half ? `${pc}% PURE · WORTH ${cash(d.full)} · HE PAYS ONLY HALF!` : `${pc}% PURE · HE OFFERS ${cash(d.offer)}`, 5); sound(half || !clean ? 'fail' : 'cash');
  }
  // the police storm the deal: everybody runs, the money lies on the table
  function raid() {
    d.step = 'run'; d.ask = null; s.run = { t: 30, why: 'police' }; const b = bagOf(); if (b) remove(b); d.took = 0; for (const n of [-4.5, 4.5, 0].slice(0, trip > 7 || players.length > 2 ? 3 : 2)) { const p = land.beside(land.length - 62, n), c = officer('swat', 0, [p.x, land.ground(p.x, p.z), p.z]); c.arrest = 1; s.cops.push(c); }
    phone('swat', 'POLICE! Nobody moves!'); alarm('POLICE! IT IS A TRAP', 'Grab the money, run to the RV, take the wheel', 6); sound('siren'); sound('door', d.at[0]); if (mate) bubble(mate, 'RUN! The money! RUN!', 4);
  }
  function away() { // everybody is in, somebody drives: gone
    const c = caseOf(), got = !!c; if (c) remove(c); s.cops = s.cops.filter((q) => q.dead); s.bust = null; s.run = null; d.step = 'done'; d.offer = got ? d.full : ten(d.full * 0.25); if (!got) s.lost = 1; else s.ran = 1; sound(got ? 'cash' : 'fail'); finish();
  }
  function caught() { const c = caseOf(); if (c) remove(c); s.cops = []; s.bust = s.run = null; d.step = 'done'; d.offer = ten(d.full * 0.2); s.lost = 1; sound('fail'); finish(); }
  return {
    get bagOut() { return d.step === 'offer' && d.took; },
    lost() { d.took = 0; say('The bag is back on the table', 2); },
    gone: caught,
    emote(p, g) {
      if (!d.at || far(p) > 9) return; if (d.ask) { const ok = d.ask.want.includes(g); d.ask = null; mood(ok ? 18 : -14); d.face = ok ? 'thumb' : 'no'; d.faceT = 1.6; tell(ok ? pick(['HA! Good.', 'That is what I wanted to see.', 'We understand each other.']) : pick(['What is THAT supposed to mean?', 'Hm. Strange people.', 'I asked you something else.'])); sound(ok ? 'ding' : 'fail', d.at[0]); if (ok) say('HE LIKES YOU. Better price', 2); return; }
      if (d.step === 'offer' && !d.nice && (g === 'thumb' || g === 'wave')) { d.nice = 1; mood(6); d.face = 'thumb'; d.faceT = 1.4; } else if (d.step === 'offer' && g === 'point') { mood(-8); tell('Do not point at me.'); }
    },
    use(p, id, it, w) {
      if (id === 'buyer') { remove(it); const n = s.sold.length; Object.assign(d, { step: 'test', t: TEST, asked: 0, q: n ? s.sold.reduce((a, b) => a + b, 0) / n : 0 }); gesture(p, 'give', 0.9); sound('drop', w); }
      if (id === 'accept') { if (d.took) { remove(bagOf()); d.took = 0; gesture(p, 'give', 0.9); } if (d.twist === 'ambush' && !d.sprung) { d.sprung = 1; startWar(1); return; } shake(p); }
      if (id === 'count') { d.counted = 1; gesture(p, 'take', 2); sound('cash', w); if (d.short) { d.mood -= 5; d.offer += ten(d.short * 0.25); tell(pick(['What? My man made a… mistake.', 'Too little? He can not count. Sorry.'])); say(`IT WAS ${cash(d.short)} SHORT! Now it is all there, and a tip on top`, 4.5); d.short = 0; d.slap = 1.4; earn(p, 40); } else { mood(-10); d.offer = ten(d.offer * 0.97); tell(pick(['You COUNT it? You do not trust me?', 'It is all there. That was rude.'])); say(`It is all there. He did not like that: ${cash(d.offer)}`, 3.5); } }
      if (id === 'bagback') { d.took = 1; const b = make('duffel'); it = b; b.by = p.id; p.hold = b.id; sound('grab', w); tell(pick(['Where are you going with that?', 'Hey. HEY. What is this?'])); say('Walk away with it. Maybe he pays more', 3.5); }
      if (id === 'grab') { const m = make('money'); m.by = p.id; p.hold = m.id; d.grabbed = 1; sound('cash', w); say(s.solo ? 'YOU HAVE THE MONEY! Run to the RV, take the wheel' : 'THE MONEY! Everybody into the RV, and drive', 4); if (s.bust) s.bust.fight = Math.max(s.bust.fight, 9); if (s.bust?.aim) s.bust.aim = 0; }
      if (id === 'giveup') { for (const q of players) gesture(q, 'up', 3); s.cops = []; s.bust = null; d.step = 'done'; d.offer = ten(d.full * 0.4); s.war = 0; s.robbed = 1; say('You take what they give you', 3); sound('fail'); finish(); }
      if (id === 'case') { s.warWon = 1; d.step = 'done'; gesture(p, 'up', 1.5); sound('cash', w); finish(); }
    },
    step() {
      if (d.talk && (d.talk.t -= DT) <= 0) d.talk = null; if (d.faceT > 0 && (d.faceT -= DT) <= 0) d.face = ''; d.slap = Math.max(0, (d.slap || 0) - DT);
      if (d.step === 'come') return x.arrive();
      if (d.step === 'shake') { const was = d.t; d.t -= DT; if (was > 3 && d.t <= 3) sound('clap', d.at[0]); if (was > 1.1 && d.t <= 1.1) sound('cash', d.at[0]); if (d.t <= 0) { d.step = 'done'; finish(); } return; }
      if (d.step === 'war' || d.step === 'run') {
        if (s.run && (s.run.t -= DT) <= 0) return caught();
        const all = players.length && players.every((p) => p.f && p.stun <= 0 && inside(p.p[0], p.p[1] + 0.1, p.p[2])), wheel = players.some((p) => p.id === s.driver), loose = caseOf(); if (all && wheel && !d.leaving) { d.leaving = 0.01; say(loose ? 'FLOOR IT!' : 'FLOOR IT! ...the money is still on the table', 3); sound('horn', rv.p); }
        if (d.leaving) { if (!all || !wheel) d.leaving = 0; else if ((d.leaving += DT) > 7 || (d.leaving > 1.5 && rv.s > land.length + 16)) away(); }
        return;
      }
      // a gun in your hand is rude. Guards look at it, then at you
      if (['load', 'hand', 'test', 'offer'].includes(d.step) && has('fight') && !s.war) { const p = players.find((q) => !q.f && GUNS[held(q)?.kind] && far(q) < 8); if (p) { d.warn += DT; if (d.warn > 0.8 && !d.warned) { d.warned = 1; tell('No guns at my table. Put it away.'); sound('fail', d.at[0]); } if (d.warned && d.warn > 2) mood(-DT * 5); if (d.warn > 11 || d.mood < 8) { startWar(); return; } } else d.warn = Math.max(0, d.warn - DT); }
      if (d.step === 'hand') { const p = closest(); if (p && far(p) < 7 && !d.met) { d.met = 1; tell(pick(plot.buyer === 'turbo' ? ['My favourite cooks! Show me!', 'You are LATE. Or early. Whatever!'] : ['Good evening. Put it here, please.', 'Ah. Punctual. I like that.'])); } return; }
      if (d.step === 'test') {
        if (Math.abs(d.t - (TEST - 5.9)) < DT * 0.6) sound('plop', d.at[1]); if (d.ask && (d.ask.left -= DT) <= 0) { d.ask = null; mood(-8); tell('No answer. All right.'); }
        if (!d.asked && d.t < TEST - 2.6 && players.some((p) => far(p) < 9)) { d.asked = 1; d.ask = { ...pick(ASKS[plot.buyer]), left: 6.5 }; d.talk = { text: d.ask.q, t: 6.5 }; sound('pop', d.at[0]); }
        if (d.t <= 1 && d.ask) d.ask = null; if ((d.t -= DT) <= 0) offer(); return;
      }
      if (d.step !== 'offer') return; d.since += DT;
      if (d.twist === 'police' && has('police') && d.since > 5) { d.twist = ''; return raid(); }
      const b = d.took && bagOf(), p = b && players.find((q) => q.id === b.by), gap = !b ? 0 : p ? far(p) : Math.hypot(b.wp[0] - d.at[0][0], b.wp[2] - d.at[0][2]);
      if (d.took && !b) d.took = 0; if (gap > 9 && !d.called) { // how much does he want it?
        d.called = 1; d.walk++; const wants = d.mood + d.q * 40 - d.walk * 24 - (d.rude ? 8 : 0), top = d.full * (1.34 - d.walk * 0.02);
        if (wants > 52 && d.offer < top) { d.offer = ten(Math.min(top, d.offer * (d.rude ? 1.45 : 1.14 + Math.random() * 0.1))); d.short = 0; tell(buyer.yes, 5); phone(plot.buyer, pick(['Wait. WAIT! Come back.', 'All right, all right! More money.'])); say(`HE CALLS YOU BACK: ${cash(d.offer)}`, 4.5); sound('cash'); } else if (wants > 22 || !has('fight')) { d.offer = ten(d.offer * 0.93); tell(buyer.no, 5); say(`He does not run after you. Now ${cash(d.offer)}`, 4); sound('fail'); mood(-12); } else { remove(b); d.took = 0; startWar(); return; }
      } else if (gap < 6) d.called = 0;
      if (d.took && !p && b && !b.by && gap > 30) { remove(b); d.took = 0; }
      void knock; void worldOf;
    },
  };
}
