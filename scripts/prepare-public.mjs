// Kopiuje do public/ pliki potrzebne grze bez serwera (src/local.js):
//   public/engine/stockfish-19-lite-single.{js,wasm}  — silnik (WebAssembly, jeden wątek)
//   public/data/puzzles.json, public/data/openings.json — zadania i nazwy debiutów
// Wywoływane automatycznie przez build-web, build-desktop i build-android.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const sf = path.join(root, 'server', 'node_modules', 'stockfish', 'bin');
fs.mkdirSync(path.join(pub, 'engine'), { recursive: true });
fs.mkdirSync(path.join(pub, 'data'), { recursive: true });
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) fs.copyFileSync(path.join(sf, f), path.join(pub, 'engine', f));
for (const f of ['puzzles.json', 'openings.json']) fs.copyFileSync(path.join(root, 'server', f), path.join(pub, 'data', f));
console.log('public/: silnik i dane gotowe');
