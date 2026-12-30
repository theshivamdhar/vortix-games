// The settings: tabs full of choices, all built from the lists below.
import { CAMERAS } from './camera.js';
import { reset, save, store } from './garage.js';
import * as Input from './input.js';

const $ = (id) => document.getElementById(id);
const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
const percent = (v) => `${Math.round(v * 100)}%`;
// One press sets everything that moves, flashes or shines.
const COMFORT = {
  calm: ['Easy on the eyes', { blur: 0, shake: 0, zoom: 0.15, shine: 0, rain: 0.35, effects: false }],
  even: ['Balanced', { blur: 0.35, shake: 0.4, zoom: 0.5, shine: 0.12, rain: 0.6, effects: true }],
  full: ['Full intensity', { blur: 1, shake: 1, zoom: 1, shine: 1, rain: 1, effects: true }],
};
const comfortNow = () => Object.keys(COMFORT).find((k) => Object.entries(COMFORT[k][1]).every(([key, v]) => save[key] === v)) || '';

// g: what the game gives us: { drives, setDrive, apply(key), phone, room, note, toast, help, full, racing }
export function createSettings(g) {
  let tab = 'Controls';
  // kinds of rows. Every one gives back an element for the right side
  const choice = (key, list, after) => {
    const box = make('div', { className: 'choice' });
    for (const [value, name] of list) box.append(make('button', { textContent: name, className: save[key] === value ? 'on' : '', onclick: () => { save[key] = value; store(); g.apply(key); after?.(); show(); } }));
    return box;
  };
  const toggle = (key) => choice(key, [[true, 'On'], [false, 'Off']]);
  const slide = (key, min, max, write = percent) => {
    const out = make('output', { textContent: write(save[key]) }), input = make('input', { type: 'range', min: min * 100, max: max * 100, step: 5, value: save[key] * 100 });
    input.dataset.id = key;
    input.oninput = () => { save[key] = input.value / 100; out.textContent = write(save[key]); store(); g.apply(key); };
    return make('div', { className: 'slide' }, input, out);
  };
  const row = (name, control, note = '') => { const label = make('div', {}, make('b', { textContent: name }), ...(note ? [make('small', { textContent: note })] : [])); const r = make('div', { className: 'option' }, label, control); const input = control.querySelector?.('input'); if (input) input.setAttribute('aria-label', name); return r; };
  const head = (text) => make('h3', { textContent: text });
  const button = (text, onclick, className = '') => make('button', { textContent: text, onclick, className });

  function keyTable() {
    const table = make('div', { className: 'keys' }, make('span'), make('small', { textContent: 'Key' }), make('small', { textContent: 'Second key' }), make('small', { textContent: 'Controller' }));
    for (const [id, [name]] of Object.entries(Input.ACTIONS)) {
      table.append(make('span', { textContent: name }));
      const cell = (kind, slot, text) => {
        const b = button(text, () => {
          b.textContent = kind === 'pad' ? 'Press a button' : 'Press a key';
          b.className = 'ask';
          Input.ask(kind, (value) => { if (value === undefined) g.toast('That key has another job. Take a different one.'); else if (value !== null) Input.assign(kind, id, slot, value); show(); focusOn(`${id}${kind}${slot}`); });
        });
        b.dataset.id = `${id}${kind}${slot}`;
        return b;
      };
      const keys = Input.keysOf(id);
      table.append(cell('key', 0, Input.keyName(keys[0])), cell('key', 1, Input.keyName(keys[1])), cell('pad', 0, Input.BUTTONS[Input.buttonOf(id)] || '–'));
    }
    return table;
  }
  const focusOn = (id) => $('tabBody').querySelector(`[data-id="${id}"]`)?.focus();

  const TABS = {
    Controls: () => [
      ...(g.forced() ? [make('p', { className: 'note', textContent: g.forced() })] : []),
      row('Steering', choice('drive', g.drives, () => g.setDrive()), g.driveNote()),
      ...(save.drive === 'touch' ? [] : [row('Acceleration', choice('gas', [['hand', g.phone ? 'Gas button' : `Hold ${Input.keyName(Input.keysOf('gas')[0])}`], ['auto', 'Automatic']]), 'By hand you can lift before a corner. Automatic keeps the gas down for you.')]),
      row('Steering sensitivity', slide('sens', 0.5, 1.5), 'Lower turns the wheel more gently.'),
      head('Controller and handheld'),
      make('p', { className: 'note', textContent: Input.padName() ? `Connected: ${Input.padName()}. Triggers and sticks react to how far you press them.` : 'Plug one in or pair it, then press any button. Works with Xbox, PlayStation and most handhelds. Triggers and sticks react to how far you press them.' }),
      row('Vibration', toggle('vibe')),
      row('Stick dead zone', slide('dead', 0.05, 0.4), 'Raise it if the car drifts to one side by itself.'),
      ...(g.phone ? [] : [
        head('Pressure-sensitive keyboard'),
        make('div', { className: 'option' }, make('div', {}, make('b', { textContent: Input.analogName || 'Not connected' }), make('small', { textContent: Input.canAnalog ? 'A light press gives a little gas or a gentle turn. For analog keyboards such as Wooting, Razer Huntsman Analog, NuPhy, DrunkDeer or Keychron HE.' : 'This browser cannot talk to analog keyboards. Use Chrome or Edge, or switch the keyboard to its controller mode.' })),
          ...(!Input.canAnalog ? [] : [Input.analogName ? button('Disconnect', async () => { await Input.forgetAnalog(); show(); }) : button('Connect', async () => { try { if (!await Input.connectAnalog()) g.toast('No keyboard was chosen.'); } catch { g.toast('The keyboard could not be opened.'); } show(); })])),
        head('Buttons'), keyTable(),
        button('Put all buttons back', () => { save.keys = {}; save.pad = {}; store(); show(); }, 'plain'),
      ]),
    ],
    Camera: () => [
      row('Camera', choice('cam', Object.entries(CAMERAS).map(([id, [name]]) => [id, name])), `${CAMERAS[save.cam][1]} ${g.phone ? 'The camera button in a race changes it too.' : `${Input.keyName(Input.keysOf('camera')[0])} changes it in a race.`}`),
      row('Film before the start', toggle('intro'), 'Your car and your rivals are shown before 3, 2, 1. Space skips it when you play alone.'),
      row('Stunt replays', toggle('shots'), 'Slow motion from the side after big moments. Alone only; Aura farming has its own moves.'),
      row('Speed zoom', slide('zoom', 0, 1), 'How much the view widens when you go fast.'),
      row('Camera shake', slide('shake', 0, 1)),
      row('Field of view', slide('fov', -0.1, 0.15, (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}°`), 'More shows more road, less brings the car closer.'),
    ],
    Picture: () => {
      const now = comfortNow(), box = make('div', { className: 'choice' });
      for (const [id, [name, values]] of Object.entries(COMFORT)) box.append(button(name, () => { Object.assign(save, values); store(); for (const k of Object.keys(values)) g.apply(k); show(); }, id === now ? 'on' : ''));
      return [
        row('Eye comfort', box, 'Sets everything below in one go. Dizzy or tired eyes? Take the first one.'),
        row('Speed blur', slide('blur', 0, 1)),
        row('Shine of wet roads', slide('shine', 0, 1), 'How strongly rain and night roads mirror the city.'),
        row('Rain and snow', slide('rain', 0.2, 1)),
        row('Flashes', toggle('effects'), 'White flashes, strong lightning and hard cuts.'),
        row('Brightness', slide('bright', 0.7, 1.4)),
        head('Graphics'),
        row('Quality', choice('graphics', ['auto', 'low', 'medium', 'high'].map((x) => [x, x[0].toUpperCase() + x.slice(1)])), g.graphicsNote()),
        ...(document.fullscreenEnabled || g.phone ? [row('Full screen', button(document.fullscreenElement ? 'Leave' : 'Turn on', g.full))] : []),
      ];
    },
    Sound: () => [row('Music', slide('music', 0, 1)), row('Car sounds', slide('sound', 0, 1)), row('Horns and voices', slide('dj', 0, 1), 'The DJ: impacts, scratches and laughs.'), make('p', { className: 'note', textContent: 'The radio station is chosen in the music player.' })],
    Game: () => [
      row('Speed in', choice('miles', [[false, 'km/h'], [true, 'mph']])),
      row('List of rivals', toggle('list')),
      row('Small map', toggle('radar')),
      row('Tips in the race', toggle('tips')),
      make('div', { className: 'row small' }, button('How to play', g.help), make('a', { href: 'credits.html', target: '_blank', textContent: 'Credits and privacy' })),
      ...(g.racing() || g.inRoom() ? [] : [head('Start over'), button('Reset progress', (e) => { if (e.target.dataset.sure) { reset(); location.reload(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to erase everything'; } }, 'plain')]),
    ],
  };
  function show() {
    Input.ask(null);
    const at = document.activeElement?.dataset?.id, top = $('tabBody').scrollTop;
    $('tabs').replaceChildren(...Object.keys(TABS).map((name) => { const b = button(name, () => { tab = name; $('tabBody').scrollTop = 0; show(); $('tabs').querySelector('.on').focus(); }, name === tab ? 'on' : ''); return b; }));
    $('tabBody').replaceChildren(...TABS[tab]());
    $('tabBody').scrollTop = top;
    if (at) focusOn(at);
  }
  // LB and RB of a controller, Q and E on the keyboard
  const turn = (d) => { const all = Object.keys(TABS); tab = all[(all.indexOf(tab) + d + all.length) % all.length]; $('tabBody').scrollTop = 0; show(); $('tabs').querySelector('.on').focus(); };
  return { show, turn, open(name) { if (TABS[name]) tab = name; show(); } };
}
