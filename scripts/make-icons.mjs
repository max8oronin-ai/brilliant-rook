// Generuje ikony gry (PNG) z assets/logo.svg. Rysuje je zainstalowany Chrome bez okna.
// Użycie: node scripts/make-icons.mjs   (inna ścieżka do Chrome: zmienna CHROME)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const assets = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && fs.existsSync(p));
if (!chrome) throw new Error('Nie znaleziono Chrome. Ustaw zmienną CHROME.');
const svg = fs.readFileSync(path.join(assets, 'logo.svg'), 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'br-icons-'));

// view = kadr logo (układ 0..512), bare = bez tła, radius = zaokrąglenie rogów w %.
function render(file, size, { view = '0 0 512 512', bare = false, radius = 0 } = {}) {
  let s = svg.replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${view}" width="${size}" height="${size}" style="display:block;border-radius:${radius}%"`);
  if (bare) s = s.replace(/<rect width="512" height="512"[^>]*\/>/, '');
  const html = path.join(tmp, 'i.html');
  fs.writeFileSync(html, `<body style="margin:0;background:transparent">${s}`);
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000',
    `--user-data-dir=${path.join(tmp, 'profil')}`, `--window-size=${size},${size}`, `--screenshot=${path.join(assets, file)}`, pathToFileURL(html).href], { stdio: 'ignore' });
  const b = fs.readFileSync(path.join(assets, file));
  console.log(file, `${b.readUInt32BE(16)}×${b.readUInt32BE(20)}`);
}

const CLOSE = '64 50 408 408';
render('icon.png', 1024);
render('adaptive-icon.png', 1024, { view: '-90 -110 720 720', bare: true });
render('splash.png', 1024, { bare: true });
render('favicon.png', 256, { view: CLOSE, radius: 22 });
render('../public/apple-touch-icon.png', 180); // ekran początkowy iPhone'a
render('logo.png', 256, { view: CLOSE, radius: 26 });
