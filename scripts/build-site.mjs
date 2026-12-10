// Buduje stronę gry bez serwera: folder site/ (gotowy na itch.io, GitHub Pages, Cloudflare Pages…).
// Użycie: npm run build:site   → podgląd: npm run preview
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'site');
const env = { ...process.env };
delete env.EXPO_PUBLIC_SERVER_URL; // bez serwera: konta i gra online są ukryte
fs.rmSync(out, { recursive: true, force: true });
execSync('npx expo export --platform web --output-dir site --clear', { cwd: root, stdio: 'inherit', env });

// Ścieżki względne, żeby gra działała też w podfolderze (np. nazwa.github.io/brilliant-rook/).
const html = path.join(out, 'index.html');
fs.writeFileSync(html, fs.readFileSync(html, 'utf8').replace(/(src|href)="\/(?!\/)/g, '$1="./')
  .replace('</head>', '<link rel="apple-touch-icon" href="./apple-touch-icon.png"/><meta name="theme-color" content="#0f1115"/></head>'));
const jsDir = path.join(out, '_expo', 'static', 'js', 'web');
let changed = 0;
for (const f of fs.readdirSync(jsDir).filter((x) => x.endsWith('.js'))) {
  const p = path.join(jsDir, f);
  const s = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, s.replace(/(["'`])\/(assets|_expo)\//g, (_, q, d) => { changed++; return `${q}./${d}/`; }));
}
fs.writeFileSync(path.join(out, '.nojekyll'), ''); // GitHub Pages: nie pomijaj folderu _expo
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(out, 'LICENSE.txt'));
for (const f of ['data/puzzles.json', 'data/openings.json', 'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm']) {
  if (!fs.existsSync(path.join(out, f))) throw new Error(`Brakuje pliku gry: ${f}`);
}
console.log(`\nGotowe: ${out} (poprawione ścieżki: ${changed})`);
