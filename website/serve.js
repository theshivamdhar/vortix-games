// Local preview: the site at /, the game at /aura-racer/.  node serve.js
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const inFolder = path.join(__dirname, '..', 'games', 'aura-racer'), game = fs.existsSync(path.join(inFolder, 'index.html')) ? inFolder : path.join(__dirname, '..', 'aura-racer'), PORT = Number(process.env.PORT) || 8095;
http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/aura-racer') return res.writeHead(301, { Location: '/aura-racer/' }).end();
  const inGame = url.startsWith('/aura-racer/'), root = inGame ? game : __dirname;
  if (inGame) url = url.slice('/aura-racer'.length);
  if (url.endsWith('/')) url += 'index.html';
  const file = path.join(root, url);
  if (!file.startsWith(root + path.sep) || /\.(bat|md|py)$|serve\.js$/i.test(file)) return res.writeHead(403).end();
  fs.readFile(file, (error, data) => {
    if (error) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(PORT, () => console.log(`Vortix Games: http://localhost:${PORT}`));
