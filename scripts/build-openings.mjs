// Buduje server/openings.json z bazy debiutów Lichess (github.com/lichess-org/chess-openings, CC0).
// Użycie: node scripts/build-openings.mjs <folder z a.tsv … e.tsv>
// Wynik: { "<pozycja>": "Nazwa debiutu" } dla każdej pozycji z teorii (także pośrednich).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = await import('file:///' + path.join(root, 'src', 'chess.js').replace(/\\/g, '/'));
const dir = process.argv[2];
if (!dir) throw new Error('Podaj folder z plikami TSV');

export const bookKey = (fen) => fen.split(' ').slice(0, 3).join(' ');
const clean = (s) => s.replace(/[+#!?]/g, '');

const book = {};
let lines = 0, bad = 0;
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const rows = fs.readFileSync(path.join(dir, f + '.tsv'), 'utf8').trim().split('\n').slice(1);
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t');
    const sans = pgn.split(/\s+/).filter((t) => t && !/^\d+\.+$/.test(t));
    let s = C.initialState();
    let ok = true;
    for (const san of sans) {
      const m = C.allLegal(s).find((x) => clean(C.toSAN(s, x)) === clean(san));
      if (!m) { ok = false; bad++; break; }
      s = C.applyMove(s, m);
      const k = bookKey(C.toFEN(s));
      // Pozycja pośrednia dostaje nazwę najkrótszej linii, która do niej prowadzi.
      if (!book[k]) book[k] = { name, len: sans.length };
    }
    if (ok) {
      const k = bookKey(C.toFEN(s));
      if (book[k].len > sans.length || book[k].name !== name) book[k] = { name, len: sans.length };
    }
    lines++;
  }
}
const out = Object.fromEntries(Object.entries(book).map(([k, v]) => [k, v.name]));
fs.writeFileSync(path.join(root, 'server', 'openings.json'), JSON.stringify(out));
console.log(`linii: ${lines}, nieprzeczytanych: ${bad}, pozycji: ${Object.keys(out).length}`);
