// Emotes: what a car does after the finish, and the words that pop up above it.
import * as THREE from 'three';
import { FACES, LOSE } from './words.js';

// Keys 1-7 are the first seven; the phone button picks any of them.
export const TAUNTS = [['LOL', '#ffd23e'], ['EWWW!', '#9be23c'], ['CHII CHII!', '#ff7ad1'], ['TOO EASY', '#62d0ff'], ['+1000 AURA', '#ffb42e'], ['SKILL ISSUE', '#ff6a4d'], ['BYE BYE', '#ffffff'],
  ['COOKED', '#ff6a4d'], ['STAY MAD', '#ffd23e'], ['WHO ARE YOU?', '#62d0ff'], ['NICE BRAKES', '#9be23c'], ['CRY ABOUT IT', '#ff7ad1'], ['SIDE QUEST', '#ffb42e'], ['BLINK TWICE', '#ffffff'], ['TATA!', '#ffd23e'], ['EAT MY DUST', '#ffb42e']];

const pictures = new Map();
function picture(text, color) {
  const key = text + color;
  if (pictures.has(key)) return pictures.get(key);
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = 512; c.height = 160;
  x.translate(256, 82); x.rotate(-0.05);
  x.font = 'italic 900 92px "Arial Black", Impact, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = 22; x.strokeStyle = '#0b0c10'; x.strokeText(text, 0, 0, 470);
  x.fillStyle = color; x.fillText(text, 0, 0, 470);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  pictures.set(key, t);
  return t;
}

const shown = [];
// words above a car
export function say(r, index, seconds = 2) {
  const [text, color] = TAUNTS[index] || TAUNTS[0];
  for (const b of shown) if (b.r === r) b.life = 0;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture(text, color), transparent: true, depthTest: false, toneMapped: false, fog: false }));
  sprite.renderOrder = 20;
  r.holder.parent?.add(sprite);
  shown.push({ r, sprite, life: seconds, full: seconds });
}
// no floating words during the edit
export const hush = () => { for (const b of shown) b.sprite.visible = false; };
export function updateSay(dt, eye) {
  for (let i = shown.length - 1; i >= 0; i--) {
    const b = shown[i], age = b.full - (b.life -= dt);
    if (b.life <= 0 || !b.r.holder.parent) { b.sprite.removeFromParent(); b.sprite.material.dispose(); shown.splice(i, 1); continue; }
    const pop = age < 0.28 ? 1.25 * Math.sin((age / 0.28) * 1.9) : 1.18 + Math.sin(age * 9) * 0.05, far = Math.max(1, eye.distanceTo(b.r.holder.position) / 11);
    b.sprite.position.copy(b.r.holder.position);
    b.sprite.position.y += 2.1 + far * 0.35;
    b.sprite.scale.set(2.5 * pop * far, 0.78 * pop * far, 1);
    b.sprite.material.opacity = Math.min(1, b.life * 4);
    b.sprite.visible = b.r.holder.visible || b.r.kind !== 'me';
  }
}

const hop = (t, high) => Math.max(0, 4 * t * (1 - t)) * high, smooth = (t) => t * t * (3 - 2 * t), clamp01 = (x) => Math.max(0, Math.min(1, x));
// The show of the winner, second by second: [length, height, turns: front flips, spins, rolls]
const SHOW = [[0.35, 0, 0, 0, 0], [0.95, 3.4, -1, 0, 0], [0.22, 0, 0, 0, 0], [1.05, 4.2, 0, 1, -2], [0.22, 0, 0, 0, 0], [1.25, 5.2, -2, 1, 0], [0.25, 0, 0, 0, 0], [1.1, 0, 0, 2, 0], [0.7, 1.1, 0, 0, 1], [0.3, 0, 0, 0, 0]];
const SHOW_LENGTH = SHOW.reduce((sum, [t]) => sum + t, 0);
// Moves the body of a car that has finished. t = seconds since the finish. Gives true at the moment it lands.
export function emote(r, t, place) {
  const b = r.body;
  let landed = false;
  if (place === 1) {
    let at = t % SHOW_LENGTH, y = 0;
    const [x0, y0, z0] = [0, 0, 0], turn = [x0, y0, z0];
    for (let i = 0; i < SHOW.length; i++) {
      const [long, high, flip, spin, roll] = SHOW[i];
      if (at <= long) {
        const k = at / long;
        if (high) { y = hop(k, high); const q = smooth(clamp01(k * 1.06)); turn[0] = flip * q; turn[1] = spin * q; turn[2] = roll * q; }
        else if (spin) { const q = smooth(k); turn[1] = spin * q; turn[0] = -Math.sin(k * Math.PI) * 0.09; y = Math.sin(k * Math.PI) * 0.45; } // round on the back wheels
        else y = -Math.sin(k * Math.PI) * 0.11; // the springs give way, ready for the next jump
        landed = !high && !spin && k < 0.3 && r.showStep !== i;
        r.showStep = high || spin ? -1 : i;
        break;
      }
      at -= long;
    }
    b.position.y = 0.62 + y;
    b.rotation.set(turn[0] * Math.PI * 2, turn[1] * Math.PI * 2, turn[2] * Math.PI * 2, 'YXZ');
  } else {
    // shame: the car sinks down, shakes its head and hops sadly once in a while
    const sink = clamp01(t * 1.4), shake = Math.sin(t * 11) * 0.13 * (Math.sin(t * 1.7) > 0 ? 1 : 0);
    b.position.y = 0.62 - 0.1 * sink + (t % 2.6 < 0.4 ? hop((t % 2.6) / 0.4, 0.22) : 0);
    b.rotation.set(0.045 * sink, shake * sink, Math.sin(t * 2.3) * 0.02, 'YXZ');
  }
  return landed;
}

// the words of shame over the picture of the loser
export function shame(box) {
  box.replaceChildren();
  const words = [...LOSE].sort(() => Math.random() - 0.5).slice(0, 5), faces = [...FACES].sort(() => Math.random() - 0.5);
  words.forEach((text, i) => {
    const face = faces[i];
    const e = document.createElement('div');
    e.className = 'shame';
    e.append(Object.assign(document.createElement('b'), { textContent: face }), text);
    e.style.cssText = `${['left:6', 'right:5', 'left:20', 'left:6', 'right:7'][i]}%;top:${[24, 26, 66, 46, 62][i]}%;animation-delay:${0.25 + i * 0.75}s;--lean:${[-9, 7, 5, -6, -3][i]}deg`;
    box.append(e);
  });
  for (let i = 0; i < 26; i++) {
    const e = document.createElement('i');
    e.textContent = faces[i % 5];
    e.style.cssText = `left:${Math.random() * 100}%;animation-delay:${Math.random() * 3.5}s;font-size:${22 + Math.random() * 30}px`;
    box.append(e);
  }
  box.hidden = false;
}
