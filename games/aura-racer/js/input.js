// Everything a hand can hold: keyboard, analog keyboard, controller, handheld. The game asks for actions, never for keys.
import { save, store } from './garage.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// [name, keys, button of a controller (numbers of the standard layout)]
export const ACTIONS = {
  gas: ['Accelerate', ['KeyW', 'ArrowUp'], 7],
  brake: ['Brake', ['KeyB', 'ControlLeft'], 6],
  left: ['Steer left', ['KeyA', 'ArrowLeft'], 14],
  right: ['Steer right', ['KeyD', 'ArrowRight'], 15],
  drift: ['Drift', ['KeyS', 'ArrowDown'], 2],
  nitro: ['Nitro', ['Space', 'ShiftLeft'], 0],
  spin: ['360', ['KeyQ', 'KeyX'], 1],
  aura: ['Aura Mode', ['KeyE', 'Enter'], 3],
  camera: ['Change camera', ['KeyC', ''], 8],
  back: ['Look back', ['KeyV', 'KeyR'], 11],
  taunt: ['Taunt', ['KeyT', ''], 12],
  pause: ['Pause', ['KeyP', ''], 9],
  full: ['Full screen', ['KeyF', ''], null],
  music: ['Music on or off', ['KeyM', ''], null],
  song: ['Next song', ['KeyN', 'Period'], 13],
  before: ['Previous song', ['KeyZ', 'Comma'], null],
};
export const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →', 'Home'];
export const keysOf = (id) => save.keys[id] || ACTIONS[id][1];
export const buttonOf = (id) => (save.pad[id] !== undefined ? save.pad[id] : ACTIONS[id][2]);

// what is printed on the key, also on French or German keyboards
let printed = null;
navigator.keyboard?.getLayoutMap?.().then((m) => { printed = m; }).catch(() => {});
const SHORT = { Space: 'Space', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', Enter: 'Enter', Backspace: '⌫', Tab: 'Tab' };
export const keyName = (code) => (!code ? '–' : SHORT[code] || (/^Key|^Digit|^[A-Z][a-z]+$/.test(code) && printed?.get(code)?.toUpperCase()) || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '));
export const nameOf = (id) => (device === 'pad' ? BUTTONS[buttonOf(id)] ?? keyName(keysOf(id)[0]) : keyName(keysOf(id)[0]));

export let device = 'keys'; // what was used last: keys, pad or touch. The hints on the screen follow it
let asking = null; // the settings wait for a new key or button
export function ask(kind, answer) { asking = kind ? { kind, answer } : null; }
export function assign(kind, id, slot, value) {
  // one key does one thing: whoever had it before loses it
  if (value !== '' && value !== null) for (const other of Object.keys(ACTIONS)) {
    if (kind === 'pad') { if (buttonOf(other) === value) save.pad[other] = null; } else if (keysOf(other).includes(value)) save.keys[other] = keysOf(other).map((k) => (k === value ? '' : k));
  }
  if (kind === 'pad') save.pad[id] = value; else { const list = [...keysOf(id)]; list[slot] = value; save.keys[id] = list; }
  store();
}

// ---------- keyboard ----------
const held = new Set();
export const heldKeys = held;
export const actionOf = (code) => Object.keys(ACTIONS).find((id) => keysOf(id).includes(code));
addEventListener('keydown', (e) => {
  device = 'keys';
  if (asking?.kind === 'key') {
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    const { answer } = asking;
    asking = null;
    answer(e.code === 'Escape' ? null : /^(Digit[1-7]|F\d+|Meta.*)$/.test(e.code) ? undefined : e.code);
  }
}, true);
addEventListener('keyup', (e) => held.delete(e.code));
export function release() { held.clear(); for (const k of Object.keys(depth)) delete depth[k]; }

// ---------- keyboards that feel how deep a key is pressed (AnalogSense.js, loaded only when one is connected) ----------
const depth = {};
export let analogName = '';
const HID = { 0x2c: 'Space', 0x28: 'Enter', 0x4f: 'ArrowRight', 0x50: 'ArrowLeft', 0x51: 'ArrowDown', 0x52: 'ArrowUp', 0xe0: 'ControlLeft', 0xe1: 'ShiftLeft', 0xe2: 'AltLeft', 0xe4: 'ControlRight', 0xe5: 'ShiftRight', 0xe6: 'AltRight', 0x36: 'Comma', 0x37: 'Period', 0x38: 'Slash', 0x33: 'Semicolon', 0x34: 'Quote', 0x2b: 'Tab', 0x39: 'CapsLock' };
for (let i = 0; i < 26; i++) HID[4 + i] = `Key${String.fromCharCode(65 + i)}`;
for (let i = 0; i < 10; i++) HID[0x1e + i] = `Digit${(i + 1) % 10}`;
export const canAnalog = 'hid' in navigator;
export function feel(list) { // [{ scancode, value 0..1 }] = every key that is down right now
  for (const k of Object.keys(depth)) delete depth[k];
  for (const { scancode, value } of list) if (HID[scancode]) depth[HID[scancode]] = clamp((value - 0.06) / 0.86, 0, 1);
}
const script = () => (globalThis.analogsense ? Promise.resolve() : new Promise((ok, no) => { const s = Object.assign(document.createElement('script'), { src: 'vendor/analogsense.js', onload: ok, onerror: no }); document.head.append(s); }));
let board = null;
function listen(found) {
  if (!found) return false;
  board?.stopListening();
  board = found;
  analogName = found.getProductName() || 'Analog keyboard';
  found.startListening(feel);
  save.analog = true;
  store();
  return true;
}
export async function connectAnalog() { await script(); return listen(await globalThis.analogsense.requestDevice()); }
export async function forgetAnalog() { board?.forget(); board = null; analogName = ''; save.analog = false; store(); feel([]); }
if (save.analog && canAnalog) script().then(() => globalThis.analogsense.getDevices()).then((list) => listen(list[0])).catch(() => {}); // allowed earlier: it comes back by itself

// ---------- controllers and handhelds ----------
let pad = null, before = [], axisWas = '', again = 0, stamp = 0;
export const padName = () => (pad ? pad.id.replace(/\s*\(.*$/, '') || 'Controller' : '');
const button = (i) => { const b = pad?.buttons[i]; return b ? Math.max(b.value || 0, b.pressed ? 1 : 0) : 0; };
const stick = (x) => { const a = Math.abs(x || 0), d = save.dead; return a < d ? 0 : Math.sign(x) * clamp((a - d) / (0.96 - d), 0, 1) ** 1.35; };
// Once per picture. press(action) for a race, menu(code) for lists and buttons: a controller speaks the language of the arrow keys there.
export function poll(now, racing, press, menu) {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p?.connected && p.buttons.length > 5) : [];
  const busy = pads.find((p) => p.buttons.some((b) => b.pressed || b.value > 0.4) || p.axes.some((a) => Math.abs(a) > 0.5));
  if (busy) { device = 'pad'; if (busy.index !== pad?.index) before = []; pad = busy; } else pad = pads.find((p) => p.index === pad?.index) || pads[0] || null;
  if (!pad) return;
  const nowDown = pad.buttons.map((b) => b.pressed || b.value > 0.5), edge = (i) => nowDown[i] && !before[i];
  const fresh = nowDown.map((_, i) => i).filter(edge);
  before = nowDown;
  if (asking?.kind === 'pad') { if (fresh.length) { const { answer } = asking; asking = null; answer(fresh[0]); } return; }
  if (racing) { for (const i of fresh) for (const id of Object.keys(ACTIONS)) if (buttonOf(id) === i) press(id); return; }
  const code = { 0: 'Enter', 1: 'Escape', 2: 'KeyL', 3: 'KeyG', 4: 'TabLeft', 5: 'TabRight', 6: 'KeyK', 8: 'KeyV', 9: 'Start' };
  for (const i of fresh) if (code[i]) menu(code[i]);
  const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
  const way = nowDown[14] || x < -0.6 ? 'ArrowLeft' : nowDown[15] || x > 0.6 ? 'ArrowRight' : nowDown[12] || y < -0.6 ? 'ArrowUp' : nowDown[13] || y > 0.6 ? 'ArrowDown' : '';
  if (way && (way !== axisWas || now > again)) { again = now + (way === axisWas ? 130 : 420); menu(way); }
  axisWas = way;
}
export function rumble(strong, ms = 160) {
  if (!save.vibe) return;
  const now = performance.now();
  if (device === 'pad' && pad) { if (now < stamp && strong < 0.7) return; stamp = now + ms; pad.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(strong * 0.8, 0, 1) })?.catch?.(() => {}); } else if (device === 'touch' && strong > 0.55) navigator.vibrate?.(Math.round(ms * 0.5));
}
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') device = 'touch'; });

// ---------- what the game asks ----------
// how far an action is pressed, 0..1. An ordinary key is all or nothing
export const amount = (id) => Math.max(...keysOf(id).map((k) => (k ? depth[k] ?? (held.has(k) ? 1 : 0) : 0)), buttonOf(id) === null ? 0 : button(buttonOf(id)));
export const down = (id) => amount(id) > 0.35;
let wheel = 0;
export function steering(dt) {
  const keys = amount('right') - amount('left'), s = stick(pad?.axes[0]);
  if (s) { wheel = s; return clamp(Math.sign(s) * Math.abs(s) ** (1 / save.sens), -1, 1); }
  // keys: with a low sensitivity the wheel is turned instead of thrown over
  const rate = save.sens >= 1 ? 1e3 : 3 + (save.sens - 0.5) * 18;
  wheel += clamp(keys - wheel, -rate * dt, rate * dt);
  return clamp(wheel * Math.max(1, Math.abs(keys) < 1 ? save.sens : 1), -1, 1);
}
export const around = () => stick(pad?.axes[2]); // right stick: look to the side
