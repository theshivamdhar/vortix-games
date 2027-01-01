// Local preview: node serve.js  →  http://localhost:8096 (also from a phone on the same Wi-Fi)
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const PORT = Number(process.env.PORT) || 8096;
http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(__dirname, url === '/' ? 'index.html' : url);
  if (!file.startsWith(__dirname + path.sep) || /serve\.js$|\.bat$/.test(file)) return res.writeHead(403).end();
  fs.readFile(file, (e, data) => {
    if (e) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, () => {
  console.log(`Blue Batch: http://localhost:${PORT}`);
  for (const list of Object.values(os.networkInterfaces())) for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log(`On a phone:  http://${a.address}:${PORT}`);
});
