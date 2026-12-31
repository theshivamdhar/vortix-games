// Friend rooms: the owner's browser runs the game, the others send their buttons and get the picture back.
import { Peer } from './vendor/peer.js';
const PREFIX = 'blue-batch-room-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function hostRoom({ ready, fail, join, leave, data }) {
  const code = Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const peer = new Peer(PREFIX + code), guests = new Map();
  let next = 1;
  const room = { code, open: true, peer, peers: () => ({ 0: PREFIX + code, ...Object.fromEntries([...guests].map(([id, c]) => [id, c.peer])) }), send: (m) => { for (const c of guests.values()) if (c.open) c.send(m); } };
  peer.on('open', () => ready(code));
  peer.on('error', (e) => fail(`Room problem (${e.type}). Check your internet and try again.`));
  peer.on('connection', (c) => {
    let id;
    c.on('open', () => {
      if (!room.open || guests.size >= 3) { c.send({ type: 'full' }); setTimeout(() => c.close(), 500); return; }
      id = next++;
      guests.set(id, c);
      c.send({ type: 'welcome', id });
    });
    c.on('data', (m) => id && data(id, m, join));
    c.on('close', () => { if (guests.delete(id)) leave(id); });
  });
  return room;
}

export function joinRoom(code, { fail, data, gone }) {
  const peer = new Peer();
  let c, welcomed = false;
  const room = { peer, send: (m) => c?.open && c.send(m) };
  const late = setTimeout(() => !welcomed && fail('No room answered to that code.'), 15000);
  peer.on('open', () => {
    c = peer.connect(PREFIX + code.toUpperCase());
    c.on('data', (m) => {
      if (m.type === 'full') { clearTimeout(late); return fail('That room is full or already driving.'); }
      if (m.type === 'welcome') { welcomed = true; clearTimeout(late); }
      data(m);
    });
    c.on('close', () => welcomed && gone());
  });
  peer.on('error', (e) => { clearTimeout(late); fail(e.type === 'peer-unavailable' ? 'No room has that code.' : `Could not connect (${e.type}).`); });
  return room;
}
