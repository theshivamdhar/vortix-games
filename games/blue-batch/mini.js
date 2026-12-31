// The small games of skill, drawn on one canvas: stirring the pot, weighing a bag, finding the police on the radio. The score goes from 0 to 1.
export function miniGame(canvas, kind, play, done) {
  const c = canvas.getContext('2d'), W = 420, H = 340, zones = []; let t = 0, angle = 0, hits = [], flash = 0, good = true, grams = 0, pour = false, flow = 0, over = 0, score = 0, ticked = 0, spot = 0.2 + Math.random() * 0.6, tune = 0;
  const TAU = Math.PI * 2, next = () => { zones[0] = (angle + 2 + Math.random() * 2.4) % TAU; }; next();
  const wide = 0.34, off = () => Math.abs(Math.atan2(Math.sin(angle - zones[0]), Math.cos(angle - zones[0])));
  const end = (v) => { score = v; over = 0.75; play(v > 0.5 ? 'good' : 'miss'); };
  const words = (text, y, size = 17, color = '#eef2f5') => { c.fillStyle = color; c.font = `800 ${size}px system-ui`; c.textAlign = 'center'; c.fillText(text, W / 2, y); };
  const g = {
    kind, get angle() { return angle; }, get tune() { return Math.abs(tune - spot); }, get off() { return off(); }, get grams() { return grams; }, get flow() { return flow; },
    down() { if (over || t < 0.25) return; if (kind === 'scan') { const d = Math.abs(tune - spot), v = d < 0.035 ? 1 : d < 0.085 ? 0.75 : 0; hits.push(v); good = v > 0; flash = 0.25; play(v ? 'good' : 'miss'); if (hits.length === 3) end(hits.reduce((a, b) => a + b, 0) / 3); else { const was = spot; do spot = 0.1 + Math.random() * 0.8; while (Math.abs(spot - was) < 0.25); } return; } if (kind === 'weigh') { pour = true; return; } const d = off(), v = d < wide * 0.45 ? 1 : d < wide ? 0.75 : 0; hits.push(v); good = v > 0; flash = 0.25; play(v ? 'good' : 'miss'); if (hits.length === 4) end(hits.reduce((a, b) => a + b, 0) / 4); else next(); },
    up() { if (over || kind !== 'weigh') return; pour = false; if (grams + flow * 0.06 >= 85) { grams += flow * 0.06; end(Math.max(0, Math.min(1, 1.06 - Math.abs(grams - 100) / 16))); } },
    close() { done(null); },
    update(dt) {
      t += dt; flash = Math.max(0, flash - dt); c.clearRect(0, 0, W, H); c.fillStyle = '#10171f'; c.fillRect(0, 0, W, H);
      if (over && (over -= dt) <= 0) return done(score);
      if (kind === 'stir') {
        if (!over) angle = (angle + dt * (2.5 + hits.length * 0.45)) % TAU; const x = W / 2, y = 176, R = 104;
        c.lineWidth = 30; c.strokeStyle = '#3a4652'; c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke();
        c.strokeStyle = '#2fae5d'; c.beginPath(); c.arc(x, y, R, zones[0] - wide, zones[0] + wide); c.stroke(); c.strokeStyle = '#8dffb0'; c.beginPath(); c.arc(x, y, R, zones[0] - wide * 0.45, zones[0] + wide * 0.45); c.stroke();
        c.fillStyle = flash ? (good ? '#7fe4ff' : '#c65a3a') : '#1f9fd6'; c.beginPath(); c.arc(x, y, R - 17, 0, TAU); c.fill(); c.strokeStyle = '#ffffff50'; c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x, y, 22 + i * 21, angle - 2.2 - i * 0.4, angle - 0.2 - i * 0.4); c.stroke(); }
        c.lineCap = 'round'; c.lineWidth = 13; c.strokeStyle = '#d9a566'; c.beginPath(); c.moveTo(x + Math.cos(angle) * 30, y + Math.sin(angle) * 30); c.lineTo(x + Math.cos(angle) * (R + 22), y + Math.sin(angle) * (R + 22)); c.stroke(); c.lineCap = 'butt';
        words('Press E (or click) when the spoon is in the green', 32, 16); for (let i = 0; i < 4; i++) { c.fillStyle = hits[i] === undefined ? '#3a4652' : hits[i] ? '#4ade80' : '#ff5240'; c.beginPath(); c.arc(x - 36 + i * 24, 322, 8, 0, TAU); c.fill(); }
      } else if (kind === 'scan') {
        if (!over) tune = 0.5 - Math.cos(t * (1.5 + hits.length * 0.25)) * 0.5; const X = (v) => 40 + v * 340, close = Math.max(0, 1 - Math.abs(tune - spot) / 0.14);
        c.fillStyle = '#04140a'; c.fillRect(30, 58, 360, 120); c.strokeStyle = close > 0.4 ? '#8dffb0' : '#2fae5d'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= 360; x += 3) c.lineTo(30 + x, 118 + (Math.sin(x * 0.09 + t * 14) * 40 * close + (Math.random() - 0.5) * 46 * (1 - close)) * Math.sin((x / 360) * Math.PI)); c.stroke();
        c.fillStyle = '#d9d2bc'; c.fillRect(30, 198, 360, 58); c.fillStyle = '#2fae5d'; c.fillRect(X(spot) - 29, 198, 58, 58); c.fillStyle = '#8dffb0'; c.fillRect(X(spot) - 12, 198, 24, 58); c.fillStyle = '#17171a'; for (let i = 0; i <= 34; i++) c.fillRect(39 + i * 10, 198, 2, i % 5 ? 11 : 22); c.fillStyle = flash ? (good ? '#ffffff' : '#ff5240') : '#d3222a'; c.fillRect(X(tune) - 3, 190, 6, 74);
        words('Press E when the red line is in the green', 32, 16); for (let i = 0; i < 3; i++) { c.fillStyle = hits[i] === undefined ? '#3a4652' : hits[i] ? '#4ade80' : '#ff5240'; c.beginPath(); c.arc(W / 2 - 24 + i * 24, 300, 8, 0, TAU); c.fill(); }
      } else {
        flow = pour && !over ? Math.min(62, flow + dt * 34) : 0; if (pour && !over) { grams += flow * dt; if (t - ticked > 0.09) { ticked = t; play('tick', 0.6); } if (grams > 130) { pour = false; end(0); } }
        const k = Math.min(1, grams / 130), close = Math.abs(grams - 100) < 3;
        c.fillStyle = '#4a5663'; c.fillRect(110, 262, 200, 16); c.fillStyle = '#cfd8e0'; c.fillRect(140, 278, 140, 46); c.fillStyle = '#0c1a12'; c.fillRect(158, 285, 104, 32); c.fillStyle = close ? '#4ade80' : grams > 103 ? '#ff5240' : '#f2b93b'; c.font = '800 25px ui-monospace, monospace'; c.textAlign = 'center'; c.fillText(`${grams.toFixed(1)}g`, W / 2, 310);
        c.fillStyle = '#ffffff1c'; c.fillRect(150, 120, 120, 142); c.fillStyle = '#35c8ff'; for (let i = 0; i < 90 * k; i++) { const u = ((i * 47) % 108) / 108, v = i / 90; c.save(); c.translate(157 + u * 106, 255 - v * 128); c.rotate(i * 1.7); c.fillRect(-6, -6, 12, 12); c.restore(); }
        c.strokeStyle = '#4ade80'; c.lineWidth = 3; c.beginPath(); c.moveTo(142, 262 - 142 * (100 / 130)); c.lineTo(278, 262 - 142 * (100 / 130)); c.stroke(); words('100 g', 158, 13, '#4ade80');
        c.save(); c.translate(262, 74); c.rotate(pour ? -0.75 : -0.1); c.fillStyle = '#dfe6ec'; c.fillRect(-38, -17, 76, 34); c.fillStyle = '#35c8ff'; c.fillRect(-30, -10, 52, 20); c.restore(); if (pour) for (let i = 0; i < 9; i++) { c.fillStyle = '#7fe4ff'; c.fillRect(214 + ((i * 13) % 22), 95 + ((t * 420 + i * 34) % 160), 7, 7); }
        words('Hold E to pour, let go at 100 g', 32, 16);
      }
      if (over) { c.fillStyle = '#10171fb0'; c.fillRect(0, 128, W, 74); words(score > 0.85 ? 'PERFECT' : score > 0.5 ? 'GOOD' : 'MESSY', 177, 36, score > 0.85 ? '#7fe4ff' : score > 0.5 ? '#4ade80' : '#ff8a70'); }
    },
  };
  return g;
}
