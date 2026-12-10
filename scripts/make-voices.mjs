// Nagrane głosy postaci.
// 1) Wrzuć pliki do assets/voices/ z nazwami: <postać>_<sytuacja>_<numer>.mp3, np. jezynka_greet_1.mp3
//    (postacie: puchacz, kosmo, borzymir, blysk, kasjan, jezynka, zgrzyt; obsługiwane też .wav .m4a .ogg)
// 2) Uruchom: node scripts/make-voices.mjs
//    → src/voiceClips.js (lista plików dla aplikacji) i assets/voices/<postać>-lines.txt (co nagrać).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'assets', 'voices');
fs.mkdirSync(dir, { recursive: true });

// coaches.js to moduł ES bez importów — wczytujemy kopię jako .mjs.
const tmp = path.join(os.tmpdir(), `roszada-coaches-${process.pid}.mjs`);
fs.copyFileSync(path.join(root, 'src', 'coaches.js'), tmp);
const { COACHES, openingLinesFor } = await import(pathToFileURL(tmp).href);
fs.unlinkSync(tmp);

const ids = new Set(COACHES.map((c) => c.id));
const openingKey = (k) => 'opening' + k[0].toUpperCase() + k.slice(1);
const groupsFor = (c) => ({ ...c.lines, ...Object.fromEntries(Object.entries(openingLinesFor(c)).map(([k, v]) => [openingKey(k), v])) });

// --- pliki → src/voiceClips.js ---
const RE = /^([a-z]+)_([A-Za-z0-9]+)_(\d+)\.(mp3|wav|m4a|ogg)$/;
const clips = {};
const skipped = [];
for (const f of fs.readdirSync(dir).sort()) {
  if (f.endsWith('.txt')) continue;
  const m = f.match(RE);
  if (!m || !ids.has(m[1])) { skipped.push(f); continue; }
  const [, coach, key, n] = m;
  ((clips[coach] ||= {})[key] ||= []).push([Number(n), f]);
}
let js = '// Wygenerowane przez: node scripts/make-voices.mjs — nie edytuj ręcznie.\n';
js += '// { postać: { sytuacja: { numer: plik } } }\nexport default {\n';
for (const coach of Object.keys(clips)) {
  js += `  ${coach}: {\n`;
  for (const [key, list] of Object.entries(clips[coach])) {
    js += `    ${key}: {\n`;
    for (const [n, f] of list.sort((a, b) => a[0] - b[0])) js += `      ${n}: require('../assets/voices/${f}'),\n`;
    js += '    },\n';
  }
  js += '  },\n';
}
js += '};\n';
fs.writeFileSync(path.join(root, 'src', 'voiceClips.js'), js);

// --- listy kwestii do nagrania ---
const speakable = (t) => t.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/~(?=\s)/g, ',').replace(/~/g, '').replace(/\s+/g, ' ').trim();
for (const c of COACHES) {
  const g = groupsFor(c);
  let txt = `${c.name} — lines to record (file name → text)\n`;
  txt += '{name} = opening name, {best} = best move. Record a version without it, or skip.\n\n';
  for (const [key, arr] of Object.entries(g)) {
    arr.forEach((t, i) => {
      const f = `${c.id}_${key}_${i + 1}.mp3`;
      const have = clips[c.id]?.[key]?.some(([n]) => n === i + 1) ? '✓ ' : '  ';
      txt += `${have}${f.padEnd(34)} ${speakable(t)}\n`;
    });
  }
  fs.writeFileSync(path.join(dir, `${c.id}-lines.txt`), txt);
}

for (const c of COACHES) {
  const n = Object.values(clips[c.id] || {}).reduce((s, l) => s + l.length, 0);
  if (n) console.log(`${c.name}: ${n} nagrań`);
}
if (!Object.keys(clips).length) console.log('Brak nagrań w assets/voices/ — postacie mówią syntezatorem.');
if (skipped.length) console.log('Pominięte (zła nazwa):', skipped.join(', '));
console.log('Zapisano src/voiceClips.js i listy kwestii w assets/voices/');
