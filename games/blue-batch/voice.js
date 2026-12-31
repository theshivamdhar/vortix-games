// Talking to each other. Whoever switches the microphone on calls everybody in the room directly; the sound goes from browser to browser.
export function makeVoice(changed = () => {}) {
  let peer = null, me = 0, ids = {}, mic = null, ctx = null, state = 'off'; const out = new Map(), heard = new Map(); // id -> what I send, id -> what I hear
  const who = (p) => +Object.keys(ids).find((k) => ids[k] === p);
  const level = (o) => { if (!o.an) return 0; o.an.getByteTimeDomainData(o.buf); let m = 0; for (const v of o.buf) m = Math.max(m, Math.abs(v - 128)); return m / 128; };
  const listen = (stream) => { try { ctx ||= new AudioContext(); ctx.resume?.(); const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an); return { an, buf: new Uint8Array(512) }; } catch { return {}; } };
  const drop = (p) => { const o = heard.get(p); if (!o) return; o.el.srcObject = null; o.el.remove(); heard.delete(p); changed(); };
  const answer = (call) => { call.answer(); call.on('stream', (stream) => { drop(call.peer); const el = new Audio(); el.srcObject = stream; el.autoplay = true; el.play().catch(() => {}); heard.set(call.peer, { el, call, loud: 1, ...listen(stream) }); changed(); }); for (const e of ['close', 'error']) call.on(e, () => { if (heard.get(call.peer)?.call === call) drop(call.peer); }); };
  const dial = () => { if (!mic || !peer) return; for (const [id, p] of Object.entries(ids)) if (+id !== me && !out.has(p)) { const c = peer.call(p, mic); if (!c) continue; out.set(p, c); for (const e of ['close', 'error']) c.on(e, () => { if (out.get(p) === c) out.delete(p); }); } for (const [p, c] of out) if (!Object.values(ids).includes(p)) { c.close(); out.delete(p); } };
  const off = () => { for (const c of out.values()) c.close(); out.clear(); mic?.getTracks().forEach((t) => t.stop()); mic = null; state = 'off'; changed(); };
  return {
    get state() { return state; }, get on() { return !!mic; }, get heard() { return [...heard.keys()].map(who); }, get mine() { return mic ? level(mic.meter) : 0; },
    link(p, id) { if (peer !== p) { off(); peer = p; p.on('call', answer); } me = id; },
    room(list) { ids = list || {}; for (const p of [...heard.keys()]) if (!Object.values(ids).includes(p)) drop(p); dial(); },
    async toggle() { if (state === 'asking') return; if (mic) return off(); if (!navigator.mediaDevices?.getUserMedia) { state = 'blocked'; return changed(); } state = 'asking'; changed(); try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); mic.meter = listen(mic); state = 'on'; dial(); } catch { mic = null; state = 'blocked'; } changed(); },
    loud(id, v) { const o = heard.get(ids[id]); if (o) o.el.volume = Math.max(0, Math.min(1, v)); }, // far away is quiet, but never silent
    talks(id) { const o = heard.get(ids[id]); return !!o && level(o) > 0.05; }, has: (id) => heard.has(ids[id]), off,
  };
}
