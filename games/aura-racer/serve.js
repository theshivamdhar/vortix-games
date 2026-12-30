// Tiny local server (YouTube's player does not work from a double-clicked file).
// It also answers in your own Wi-Fi, so you can play on a phone: open the second address there.
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const PORT = Number(process.env.PORT) || 8090;
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(__dirname, url === '/' ? 'index.html' : url);
  if (!file.startsWith(__dirname + path.sep) || /\.(bat|md)$|serve\.js$/i.test(file)) return res.writeHead(403).end();
  fs.readFile(file, (error, data) => {
    if (error) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, () => {
  console.log(`\n  AURA RACER is running. Leave this window open while you play.\n\n  On this computer:   http://localhost:${PORT}`);
  // real network cards first, not the virtual ones of Docker, WSL or a VPN
  const cards = Object.entries(os.networkInterfaces()).filter(([name]) => !/vethernet|docker|wsl|virtual|vmware|loopback|vpn|tailscale|zerotier/i.test(name)).flatMap(([name, list]) => list.filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254')).map((a) => [name, a.address]));
  for (const [name, address] of cards) console.log(`  On your phone:      http://${address}:${PORT}      (${name})`);
  console.log('\n  The phone must be in the same Wi-Fi. If Windows asks about the firewall, allow private networks.\n');
}).on('error', (e) => { console.log(e.code === 'EADDRINUSE' ? `The game is already running: http://localhost:${PORT}` : e.message); });
