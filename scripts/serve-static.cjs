// Prosty serwer samych plików strony (bez serwera gry) — do sprawdzenia, czy gra działa bez serwera.
// Użycie: node scripts/serve-static.cjs release/Roszada-Web/web 3200
const http = require('http'), fs = require('fs'), path = require('path');
const WEB = path.resolve(process.argv[2] || 'release/Roszada-Web/web');
const PORT = Number(process.argv[3]) || 3200;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
};
http.createServer((req, res) => {
  let file = path.normalize(path.join(WEB, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!file.startsWith(WEB)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    if (path.extname(file)) { res.writeHead(404); return res.end(); }
    file = path.join(WEB, 'index.html');
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Strona bez serwera gry: http://localhost:${PORT}`));
