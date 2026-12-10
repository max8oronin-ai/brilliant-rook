// Wybiera zadania z bazy Lichess (licencja CC0) do server/puzzles.json.
// Użycie: node scripts/pick-puzzles.mjs <ścieżka do lichess_db_puzzle.csv.zst> [na przedział ratingu]
// Baza do pobrania: https://database.lichess.org/#puzzles
import fs from 'node:fs';
import zlib from 'node:zlib';
import readline from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
const PER_BUCKET = Number(process.argv[3]) || 250;
if (!src) throw new Error('Podaj ścieżkę do lichess_db_puzzle.csv.zst');

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server', 'puzzles.json');
const buckets = new Map(); // przedział ratingu (co 100) -> zadania
let seen = 0;

const rl = readline.createInterface({ input: fs.createReadStream(src).pipe(zlib.createZstdDecompress()), crlfDelay: Infinity });
for await (const line of rl) {
  if (seen++ === 0) continue; // nagłówek
  // PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
  const f = line.split(',');
  const rating = Number(f[3]), dev = Number(f[4]), pop = Number(f[5]), plays = Number(f[6]);
  if (dev > 90 || pop < 85 || plays < 500) continue;
  const b = Math.floor(rating / 100);
  if (b < 4 || b > 28) continue;
  const list = buckets.get(b) || [];
  if (list.length >= PER_BUCKET) continue;
  list.push([f[0], f[1], f[2], rating, f[7]]);
  buckets.set(b, list);
  if (buckets.size === 25 && [...buckets.values()].every((l) => l.length >= PER_BUCKET)) break;
}
rl.close();

const all = [...buckets.values()].flat().sort((a, b) => a[3] - b[3]);
fs.writeFileSync(out, JSON.stringify(all));
console.log(`Przejrzano ${seen} wierszy, wybrano ${all.length} zadań -> ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
