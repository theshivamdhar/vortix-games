// Friend rooms. The host's browser passes messages between players (no server of our own).
import { Peer } from '../vendor/peer.js';

const PREFIX = 'aura-racer-room-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const MAX_PLAYERS = 4;
// Once friends are connected they talk directly. Losing the meeting server is no reason to end a race: just call it again.
const harmless = (e) => ['network', 'disconnected', 'server-error', 'socket-error', 'socket-closed'].includes(e.type);
const stayInTouch = (peer) => peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000));

export function createRoom(handlers) {
  const code = Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const guests = new Map();
  let nextId = 1, open = true, ready = false;
  const peer = new Peer(PREFIX + code);
  stayInTouch(peer);
  const everyone = () => [0, ...guests.keys()];
  const send = (message, except) => { for (const [id, c] of guests) if (id !== except && c.open) c.send(message); };
  const roster = () => { send({ type: 'roster', ids: everyone() }); handlers.roster(everyone()); };

  peer.on('open', () => { if (!ready) { ready = true; handlers.ready(code); } });
  peer.on('error', (e) => (ready ? console.warn('Room:', e.type) : handlers.fail(`Could not create the room (${e.type}). Check your internet and try again.`)));
  peer.on('connection', (connection) => {
    let id;
    connection.on('open', () => {
      if (!open || guests.size >= MAX_PLAYERS - 1) {
        connection.send({ type: 'full' });
        setTimeout(() => connection.close(), 500);
        return;
      }
      id = nextId++;
      guests.set(id, connection);
      connection.send({ type: 'welcome', id });
      roster();
    });
    connection.on('data', (m) => {
      if (id === undefined || !m || typeof m !== 'object') return;
      m.from = id; // never trust the sender's own claim
      send(m, id);
      handlers.message(m);
    });
    connection.on('close', () => {
      if (id === undefined) return;
      guests.delete(id);
      send({ type: 'gone', from: id });
      handlers.message({ type: 'gone', from: id });
      roster();
    });
  });

  return {
    host: true,
    id: 0,
    ids: everyone,
    send(message) { send({ ...message, from: 0 }); },
    lock(locked) { open = !locked; },
    leave() { peer.destroy(); },
  };
}

export function joinRoom(code, handlers) {
  const peer = new Peer();
  let connection, ids = [], done = false;
  stayInTouch(peer);
  const fail = (text) => { if (!done) { done = true; handlers.fail(text); peer.destroy(); } };
  const timer = setTimeout(() => fail('No answer. Check the code and try again.'), 12000);
  const room = {
    host: false,
    id: null,
    ids: () => ids,
    send(message) { if (connection?.open) connection.send(message); },
    lock() {},
    leave() { done = true; clearTimeout(timer); peer.destroy(); },
  };
  peer.on('error', (e) => (room.id !== null && harmless(e)) || fail(e.type === 'peer-unavailable' ? 'No room with that code.' : `Connection failed (${e.type}).`));
  peer.on('open', () => {
    if (connection) return; // only the meeting server came back
    connection = peer.connect(PREFIX + code, { reliable: true });
    connection.on('data', (m) => {
      if (!m || typeof m !== 'object') return;
      if (m.type === 'welcome') { room.id = m.id; clearTimeout(timer); handlers.ready(code); }
      else if (m.type === 'roster') { ids = m.ids; handlers.roster(ids); }
      else if (m.type === 'full') fail('That room is full or already racing.');
      else handlers.message(m);
    });
    connection.on('close', () => fail('The host left the room.'));
  });
  return room;
}
