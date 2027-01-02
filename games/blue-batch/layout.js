// Where everything is in the RV, in metres from the middle of its floor: x right, y up, z back (the nose is -z).
// The same numbers are used for walking, for the physics and for the drawing.
import { GOODS, PUMPS, ATM, CLERK, BONES } from './world.js';
export const HX = 1.9, FRONT = -5.7, BACK = 5, TALL = 2.5, ROOF = 2.62, GROUND = -1.2;
const b = (x0, x1, y0, y1, z0, z1, tag) => ({ x0, x1, y0, y1, z0, z1, tag });
export const SOLIDS = [
  b(-2.05, 2.05, ROOF, 3.28, -6.85, -3.5, 'cap'), b(-1.1, 0, ROOF, 3, -2.4, -1, 'ac'), b(-1.45, 0.1, ROOF, 3.05, 2.9, 4.65, 'bags'),
  b(-2.05, 2.05, -0.3, 0, -5.8, 5.12, 'floor'), b(-2.05, 2.05, TALL, ROOF, -5, 5.12, 'roof'),
  b(-2.05, -1.9, 0, TALL, -5.8, 5.12, 'wall'), b(1.9, 2.05, 0, TALL, -5.8, -3.55, 'wall'), b(1.9, 2.05, 0, TALL, -2.45, 5.12, 'wall'), b(1.9, 2.05, 2.1, TALL, -3.55, -2.45, 'wall'),
  b(-1.9, -0.65, 0, TALL, 5, 5.12, 'wall'), b(0.65, 1.9, 0, TALL, 5, 5.12, 'wall'), b(-0.65, 0.65, 2.1, TALL, 5, 5.12, 'wall'),
  b(-0.65, 0.65, 0, 2.1, 5, 5.12, 'back'), b(1.9, 2.05, 0, 2.1, -3.55, -2.45, 'side'),
  b(-1.9, 1.9, 0, 1, -5.8, -5.1, 'dash'), b(-1.9, 1.9, 1, TALL, -5.95, -5.7, 'glass'), b(-1.95, 1.95, -0.7, 0.95, -7.2, -5.8, 'nose'),
  b(-1.4, -0.6, 0, 0.5, -4.5, -3.8, 'seat'), b(-1.4, -0.6, 0.5, 1.35, -3.95, -3.8, 'seat'), b(0.6, 1.4, 0, 0.5, -4.5, -3.8, 'seat'), b(0.6, 1.4, 0.5, 1.35, -3.95, -3.8, 'seat'),
  b(-1.9, -1.25, 0, 0.85, -3.05, -0.75, 'crates'), b(-1.9, -1.15, 0, 0.88, -0.35, 1.35, 'table'), b(-1.9, -0.8, 0, 0.1, 3.4, 4.6, 'spare'),
  b(1.2, 1.9, 0, 0.9, -2.1, -0.75, 'stove'), b(1.2, 1.9, 0, 1, -0.5, 0.7, 'cooler'), b(1.3, 1.9, 0, 1.9, 1.15, 3.05, 'rack'), b(1.25, 1.9, 0, 0.5, 3.4, 4.85, 'sofa'), b(1.75, 1.9, 0.5, 1.05, 3.4, 4.85, 'sofa'),
];
// only for feet: the physics leaves them out, or they would scrape over every bump
export const STEPS = [b(-1.9, 1.9, -0.5, -0.4, 5.12, 5.62, 'step'), b(-0.65, 0.65, -0.9, -0.8, 5.12, 5.95, 'step'), b(2.05, 2.4, -0.5, -0.4, -3.55, -2.45, 'step'), b(2.05, 2.75, -0.9, -0.8, -3.55, -2.45, 'step')];
// windows that can break. ax: 0 = in a side wall, 2 = front or back. u: along that wall, y: height
export const WINDOWS = [[[-5.4, -4.1, 1.08, 2], [-2.95, -0.85, 1.35, 2.02], [-0.25, 1.2, 1.35, 2.02], [3.55, 4.6, 1.3, 2]], [[-5.4, -4.1, 1.08, 2], [-0.4, 0.65, 1.35, 2.02], [3.45, 4.65, 1.1, 2]]];
export const GLASS = [{ ax: 2, at: -5.74, u: [-1.84, 1.84], y: [1.08, 2.42] }, ...WINDOWS.flatMap((l, i) => l.map(([a, c, d, e]) => ({ ax: 0, at: i ? 2 : -2, u: [a, c], y: [d, e] }))), { ax: 2, at: 5.07, u: [-0.39, 0.39], y: [1.18, 1.88], door: 'back' }, { ax: 0, at: 2.01, u: [-3.33, -2.67], y: [1.18, 1.88], door: 'side' }];
export const HATCH = { x: 0.45, z: -2.3, w: 0.36, out: [0.45, ROOF, -1.45] }; // the way to the roof from inside
export const LADDER = { x0: 0.8, x1: 1.75, z0: 5.1, z1: 5.8 };
export const WHEELS = [[-1.72, -4.3], [1.72, -4.3], [-1.72, 3], [1.72, 3]], WHEEL_R = 0.55, FLAT = 2, SIDES = ['front left', 'front right', 'back left', 'back right'], wheelAt = (t) => { const [x, z] = WHEELS[t?.wheel ?? FLAT]; return [Math.sign(x) * 2.02, -0.65, z]; };
export const TEST = 10.5, SHAKE = 4.2, MASKS = 4; // seconds: the test of the bags, the handshake. And how many gas masks there are
export const SEAT = [-1, 0.42, -4.12], WINCH = [0, -0.3, -7.25];
// where the crew can sit: place, which way you look, where you stand up again
export const SEATS = [
  { p: [1, 0.42, -4.12], yaw: 0, off: [0, 0, -3.1], name: 'Sit down in front' },
  { p: [1.42, 0.42, 3.78], yaw: Math.PI / 2, off: [0.6, 0, 3.78], name: 'Sit on the sofa' }, { p: [1.42, 0.42, 4.45], yaw: Math.PI / 2, off: [0.6, 0, 4.45], name: 'Sit on the sofa' },
  { p: [0.95, ROOF + 0.32, 2.35], yaw: 0, off: [0.95, ROOF, 1.3], name: 'Sit in the roof chair', roof: true },
];
export const HOME = { wrench: [-1.8, 1.45, 1.85], ext: [-1.72, 1.05, 2.4], tire: [-1.31, 0.32, 4], water: [-1.68, 0.24, 1.75], gas: [-1.68, 0.24, 2.95], shotgun: [-1.8, 1.86, 2.3], pistol: [-1.8, 1.6, 2.72], revolver: [-1.8, 1.6, 2.28] };
// guns hang on the tool wall. dmg: what one bullet does (an inspector has 180), wait: seconds between shots, mag: shots before you load again
export const GUNS = { pistol: { dmg: 34, n: 1, wait: 0.26, mag: 10, load: 1.3, far: 60 }, revolver: { dmg: 58, n: 1, wait: 0.5, mag: 6, load: 1.7, far: 75 }, shotgun: { dmg: 24, n: 5, wait: 0.8, mag: 5, load: 2.1, far: 24 } };
export const SPOT = { sugar: [-1.55, 1, -2.65], syrup: [-1.55, 1, -1.9], dye: [-1.55, 1, -1.15], pot: [1.55, 1.2, -1.6], knob: [1.2, 0.72, -1.02], cooler: [1.5, 1.05, 0.1], table: [-1.5, 1, 0.5], rack: [1.6, 1.1, 2.1], seat: [-1, 0.95, -4.1], back: [0, 1.2, 5.06], side: [1.97, 1.2, -3], radio: [0.1, 1.08, -5.3], vent: [0.5, 2.85, 0.6], wheel: [-2.02, -0.65, 3], hood: [0, 0.95, -6.6], cap: [-2.05, 0.35, 1.2], fuse: [1.86, 1.45, 3.22], valve: [1.8, 1.62, -0.92], panel: [1.28, 1.5, 1.0], mask: [-1.84, 1.55, -0.55], hook: [0, -0.15, -7.4], push: [0, 0.75, 5.3], scan: [1.05, 1.08, -5.2], hatch: [0.45, 2.36, -2.3], hatchR: [0.45, 2.7, -2.3] };
export const SUP = ['sup0', 'sup1', 'sup2'], EACH = 3; // crates of powder, solvent and catalyst, and how many batches are in one
export const JOBS = { cook: ['COOK', 'mix, stir, open the valve'], pack: ['PACKER', 'smash, weigh, hide the bags'], guard: ['LOOKOUT', 'police radio, roof, repairs, fuel'], drive: ['DRIVER', 'keep it on the road'] };
export const FOOD = ['sugar', 'syrup', 'dye'], TOOLS = Object.keys(HOME);
export const NAMES = { sugar: 'Powder', syrup: 'Solvent', dye: 'Blue catalyst', tray: 'Hot tray', slab: 'Blue slab', box: 'Bag of Blue', sup0: 'Crate of powder', sup1: 'Crate of solvent', sup2: 'Crate of catalyst', rope: 'Winch rope', duffel: 'Duffel bag', wrench: 'Wrench', ext: 'Extinguisher', tire: 'Spare tyre', water: 'Water can', gas: 'Fuel can', flat: 'Flat tyre', money: 'Case of money', nozzle: 'Fuel nozzle', chicken: 'Rubber chicken', pistol: 'Pistol', revolver: 'Revolver', shotgun: 'Shotgun' };
export const inside = (x, y, z) => x > -2.05 && x < 2.05 && y > -0.35 && y < TALL && z > -5.8 && z < 5.12;
export const upon = (x, y, z) => x > -2.1 && x < 2.1 && y > TALL && y < 4.6 && z > -5.1 && z < 5.2;

// Everything a player could use right now, with the words for it. The owner of the room checks with the same list.
// S = the state of the trip, me = the player in it. hold: keep the button down. mini: opens a small game of skill.
export function targets(S, me) {
  const buyer = S.buyer || 'The buyer', list = [], hold = S.items.find((i) => i.by === me.id), kind = hold?.kind || (S.hose?.by === me.id ? 'nozzle' : S.rope?.by === me.id ? 'rope' : ''), t = S.trouble, still = Math.abs(S.rv.speed) < 1.2, deal = S.deal;
  const add = (id, text, r = 0.3, more) => list.push({ id, c: SPOT[id] || HOME[id], r, f: 1, text, ...more });
  if (S.driver === me.id) return [{ id: 'seat', c: SPOT.seat, r: 1, f: 1, text: S.solo ? 'Let Jonesy drive' : S.want ? `Give the wheel to ${S.players.find((p) => p.id === S.want.id)?.name}` : 'Leave the wheel', seat: true }];
  const pot = S.pot;
  for (const f of FOOD) if (SUP.includes(kind)) add(f, 'Unpack the crate', 0.3); else if (kind === f) add(f, 'Put it back', 0.27); else if (!kind) add(f, S.stock[f] ? `Take ${NAMES[f].toLowerCase()} (${S.stock[f]} left)` : `${NAMES[f]} is empty. Call a friend for supplies ($150)`, 0.27);
  if (pot.fire) add('pot', kind === 'ext' ? 'Spray the fire!' : 'FIRE! Get the extinguisher', 0.45, { hold: kind === 'ext', info: kind !== 'ext' });
  else if (pot.done) add('pot', kind ? 'Empty your hands first' : 'Pour it into a tray', 0.35, { info: !!kind });
  else if (FOOD.includes(kind)) { const next = S.recipe[pot.has.length], has = pot.has.includes(kind); add('pot', has ? 'Already in the pot' : kind === next ? `Pour in the ${NAMES[kind].toLowerCase()}` : `Pour in the ${NAMES[kind].toLowerCase()} (WRONG ORDER!)`, 0.35, { info: has }); }
  else if (pot.has.length < 3) add('pot', `Next: ${NAMES[S.recipe[pot.has.length]].toLowerCase()} (${pot.has.length + 1} of 3)`, 0.3, { info: true });
  else if (pot.stir) add('pot', kind ? 'Empty your hands to stir' : 'STIR the mix', 0.35, kind ? { info: true } : { mini: 'stir' });
  else add('pot', !pot.heat ? 'The stove is off. Turn the red knob' : pot.temp < 95 ? 'Heating up…' : `Cooking… ${Math.round(pot.cook * 100)}%`, 0.3, { info: true });
  add('knob', pot.heat ? 'Turn the stove OFF' : 'Turn the stove ON', 0.2);
  const has = (f) => !S.feat || S.feat.includes(f);
  if (pot.psi > 0.12) add('valve', `Open the valve · pressure ${Math.round(pot.psi * 100)}%`, 0.22);
  { const left = MASKS - S.players.filter((p) => p.mask).length; add('mask', me.mask ? 'Hang the gas mask back' : left > 0 ? `Put on a gas mask (${left} on the wall)` : 'No mask left', 0.3, { info: !me.mask && left < 1 }); }
  const ready = S.cool.findIndex((c) => c && c.t >= 1), free = S.cool.findIndex((c) => !c), any = S.cool.some(Boolean);
  if (kind === 'tray') add('cooler', free < 0 ? 'The freezer is full' : 'Put the tray in the freezer', 0.42, { info: free < 0 });
  else if (ready >= 0 && !kind) add('cooler', 'Take the frozen slab', 0.42);
  else if (any) add('cooler', ready >= 0 ? 'Slab ready. Empty your hands' : 'Freezing…', 0.42, { info: true });
  if (S.table?.left) add('table', kind ? 'Empty your hands to weigh it' : `Weigh a bag (${S.table.left} left)`, 0.45, kind ? { info: true } : { mini: 'weigh' });
  else if (S.table) add('table', kind ? 'Empty your hands to smash it' : 'SMASH IT!', 0.45, { info: !!kind });
  else if (kind === 'slab') add('table', 'Put the slab on the table', 0.45);
  if (S.panel) add('panel', 'Close the secret shelf', 0.24);
  if (deal?.step === 'load' && !kind && S.rack.length) add('rack', `Take the duffel bag (${S.rack.length} bags)`, 0.65);
  else if (kind === 'box') add('rack', 'Hide the bag behind the bookshelf', 0.75);
  else if (S.panel && S.rack.length) add('rack', `${S.rack.length} of ${S.goal} bags hidden`, 0.5, { info: true });
  if (TOOLS.includes(kind)) add(kind, `Put back the ${NAMES[kind].toLowerCase()}`, 0.3);
  if ((S.solo || S.driver < 0) && deal?.step !== 'hand') add('seat', S.solo ? 'Take the wheel' : 'Drive', 0.45);
  else if (!S.solo && deal?.step === 'come' && !(S.want?.id === me.id)) add('seat', `Ask ${S.players.find((p) => p.id === S.driver)?.name} for the wheel`, 0.4);
  SEATS.forEach((o, i) => { if (me.sit !== i && !S.players.some((p) => p.sit === i)) list.push({ id: `sit${i}`, c: [o.p[0], o.p[1] + 0.35, o.p[2]], r: 0.38, f: 1, text: o.name, roof: o.roof }); });
  add('back', S.doors.back ? 'Close the door' : 'Open the door', 0.6); add('side', S.doors.side ? 'Close the door' : 'Open the door', 0.5);
  add('radio', 'Next song', 0.2);
  if (S.fuse) add('fuse', `Reset the fuses (${S.fuse})`, 0.3);
  if (S.vent) add('vent', 'Pull out the old filter!', 0.45, { hold: true, roof: true });
  add('hatch', kind === 'tire' || kind === 'flat' ? 'Too big for the hatch' : 'Climb up to the roof', 0.4, { info: kind === 'tire' || kind === 'flat' }); add('hatchR', 'Climb down inside', 0.5, { roof: true });
  if (t?.kind === 'tire') {
    const add = (id, text, r, more) => list.push({ id, c: wheelAt(t), r, f: 1, text, ...more });
    if (!still) add('wheel', 'Stop the RV first', 0.6, { info: true });
    else if (t.step === 0) add('wheel', 'Pump the jack up', 0.6, { hold: true });
    else if (t.step === 1) add('wheel', kind === 'wrench' ? 'Unscrew the 5 nuts' : 'Bring the wrench for the nuts', 0.6, { hold: kind === 'wrench', info: kind !== 'wrench' });
    else if (t.step === 2) add('wheel', !kind || kind === 'wrench' ? 'Pull the flat wheel off' : 'Empty your hands first', 0.6, { info: !!kind && kind !== 'wrench' });
    else if (t.step === 3) add('wheel', kind === 'tire' ? 'Push the spare wheel on' : kind === 'flat' ? 'Drop the flat one (G), bring the spare' : 'Bring the spare wheel', 0.6, { info: kind !== 'tire' });
    else if (t.step === 4) add('wheel', kind === 'wrench' ? 'Tighten the 5 nuts' : 'Bring the wrench again', 0.6, { hold: kind === 'wrench', info: kind !== 'wrench' });
    else add('wheel', 'Let the jack down', 0.6, { hold: true });
  }
  if (t?.kind === 'engine') add('hood', kind === 'water' ? 'Pour in the water' : 'Overheated: bring the water can', 0.75, { hold: kind === 'water', info: kind !== 'water' });
  else if (still && (S.dmg >= 30 || t?.kind === 'wreck')) add('hood', kind === 'wrench' ? `Repair the RV · ${Math.round(100 - S.dmg)}%` : 'Damaged: bring the wrench to repair it', 0.75, { hold: kind === 'wrench', info: kind !== 'wrench' });
  // stuck in the mud: the winch at the front, a post up the road, and everybody else pushes at the back
  if (t?.kind === 'mud') {
    if (t.step === 0) { if (kind !== 'rope') add('hook', kind ? 'Empty your hands first' : S.rope ? 'Somebody has the rope' : 'Take the winch rope', 0.6, { info: !!kind || !!S.rope }); else if (S.land) list.push({ id: 'anchor', c: [S.land.mud.post[0], S.land.mud.post[1] + 1, S.land.mud.post[2]], r: 0.7, f: 0, text: 'Hook the rope to the post' }); }
    else { add('hook', 'Run the winch', 0.7, { hold: true }); add('push', 'PUSH!', 0.9, { hold: true }); }
  }
  if (has('police') && !S.raid && deal?.step === 'come') add('scan', S.wild ? 'Police radio: no police up here' : S.scanT > 0 ? `Police radio: quiet for ${Math.ceil(S.scanT)}s` : 'Listen to the police radio', 0.24, S.wild || S.scanT > 0 ? { info: true } : { mini: 'scan' });
  const pct = Math.round(S.fuel * 100);
  if (kind === 'nozzle') add('cap', !still ? 'Stop the RV first' : S.fuel >= 0.995 ? 'The tank is full' : `Fill the tank · ${pct}% · $1 each`, 0.45, { hold: still && S.fuel < 0.995, info: !still || S.fuel >= 0.995 });
  else if (kind === 'gas' && S.can && S.fuel < 0.9) add('cap', 'Pour in the fuel can', 0.4, { hold: true });
  else if (t?.kind === 'fuel') add('cap', S.can ? 'Empty tank: bring the fuel can' : kind ? 'Empty your hands first' : 'Call for fuel (team pays $150)', 0.45, { info: S.can || !!kind });
  for (const i of S.items) if (i.by === null && !kind) list.push({ id: `i${i.id}`, c: i.p, r: i.kind === 'tire' ? 0.4 : 0.26, f: i.f, text: `Take ${NAMES[i.kind].toLowerCase()}` });
  S.crates.forEach((c, i) => c && list.push({ id: `crate${i}`, c: [c[0], c[1] + 0.2, c[2]], r: 0.26, f: 0, text: kind ? 'Empty your hands first' : `Take the ${NAMES[SUP[i % 3]].toLowerCase()}`, info: !!kind }));
  // the agent on his visit
  const v = S.raid?.cop; if (v) { const on = { c: [v.p[0], v.p[1] + 1.3, v.p[2]], r: 0.42, f: 1 };
    if (v.down > 0) list.push({ id: 'cop', ...on, c: [v.p[0], v.p[1] + 0.4, v.p[2]], r: 0.7, text: 'THROW HIM OUT!' });
    else { list.push({ id: 'cop', ...on, text: kind === 'chicken' ? 'Give him the rubber chicken' : v.ask ? (v.ask.papers ? 'Show him the papers' : 'Answer him') : 'Chat with him' }); if ((me.money || 0) >= 100) list.push({ id: 'bribe', ...on, c: [v.p[0], v.p[1] + 0.72, v.p[2]], r: 0.2, text: 'Slip him $100' }); } }
  // the deal, face to face
  if (deal && deal.step !== 'come' && deal.at) {
    const [a, b2] = deal.at;
    if (deal.step === 'hand') list.push({ id: 'buyer', c: a, r: 0.6, f: 0, text: kind === 'duffel' ? 'Hand over the duffel bag' : `${buyer} waits for the duffel bag`, info: kind !== 'duffel' });
    const pays = `$${deal.offer.toLocaleString('en')}`, [, , bagAt, caseAt, duckAt] = deal.at;
    if (deal.step === 'offer') { const gun = !!GUNS[kind]; list.push({ id: 'accept', c: a, r: 0.6, f: 0, text: deal.took ? (kind === 'duffel' ? `Give him the bag: ${pays}` : 'He wants the bag back first') : gun ? 'Put the gun away first (G)' : `Shake hands: ${pays}`, info: (deal.took && kind !== 'duffel') || gun });
      if (!deal.counted && !deal.took) list.push({ id: 'count', c: b2, r: 0.6, f: 0, text: kind ? 'Empty your hands to count' : 'Count the money', info: !!kind }); if (!deal.took && deal.walk < 2) list.push({ id: 'bagback', c: bagAt, r: 0.45, f: 0, text: kind ? 'Empty your hands first' : 'Take the bag back', info: !!kind }); }
    if (['war', 'run'].includes(deal.step)) { if (!deal.grabbed) list.push({ id: 'grab', c: caseAt, r: 0.6, f: 0, text: kind ? 'Empty your hands first (G)' : 'GRAB THE MONEY!', info: !!kind }); if (S.bust?.aim > 0) list.push({ id: 'giveup', c: duckAt, r: 0.8, f: 0, text: `Give up: take $${Math.round(deal.full * 0.4).toLocaleString('en')}` }); }
    if (deal.step === 'case') list.push({ id: 'case', c: b2, r: 0.8, f: 0, text: `Take the money: $${deal.offer.toLocaleString('en')}` });
  }
  // your friends: help them up, give them what you hold, or simply a high five
  if (me.sit === undefined || me.sit < 0) for (const p of S.players) if (p.id !== me.id && p.id !== S.driver && p.f === me.f) {
    const down = p.stun > 0.2, theirs = S.items.some((i) => i.by === p.id), give = kind && kind !== 'nozzle' && kind !== 'rope' && !theirs && !(p.sit >= 0) && p.id !== 99;
    if (kind && !down && !give) continue; list.push({ id: `mate${p.id}`, c: [p.p[0], p.p[1] + (down ? 0.4 : 1.25), p.p[2]], r: 0.26, f: p.f, mate: true, text: down ? `Help ${p.name} up` : give ? `Give ${p.name} the ${NAMES[kind].toLowerCase()}` : `High five, ${p.name}!` });
  }
  // the fuel stop: pumps, and everything in the shop
  const shop = !me.f && me.p && S.land?.yardOf(me.p[0], me.p[2]);
  if (shop) {
    const put = (id, at, text, r, more) => list.push({ id, c: shop.out(...at), r, f: 0, text, ...more });
    PUMPS.forEach(([x, z], i) => { if (kind === 'nozzle') put(`nozzle${i}`, [x, 1.2, z], 'Hang up the nozzle', 0.6); else if (!S.hose) put(`nozzle${i}`, [x, 1.2, z], kind ? 'Empty your hands first' : 'Take the fuel nozzle', 0.6, { info: !!kind }); });
    const money = me.money || 0;
    for (const [k, g] of Object.entries(GOODS)) { const has = S.own?.includes(k); put(`buy_${k}`, g.at, has ? `${g.name}: you have it` : kind && k === 'chicken' ? 'Empty your hands first' : money < g.price ? `${g.name} $${g.price}: you only have $${Math.floor(money)}` : `Buy ${g.name.toLowerCase()} $${g.price}: ${g.does}`, 0.34, { info: has || money < g.price || (!!kind && k === 'chicken') }); }
    put('atm_out', [ATM[0], 1.5, ATM[2]], me.bank >= 1 ? `Take $${Math.min(100, Math.floor(me.bank))} from your account ($${Math.floor(me.bank).toLocaleString('en')})` : 'Your account is empty', 0.2, { info: !(me.bank >= 1) });
    put('atm_in', [ATM[0], 1.0, ATM[2]], money >= 1 ? `Put $${Math.min(100, Math.floor(money))} into your account` : 'Your pocket is empty', 0.2, { info: !(money >= 1) });
    put('bones', [BONES[0], 1.4, BONES[2]], 'Talk to Mick', 0.4);
    put('clerk', [CLERK[0], 1.4, CLERK[2]], 'Say hello', 0.5);
  }
  return list;
}
