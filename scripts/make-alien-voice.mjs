// „Mowa ufoludka” dla Kosmo: dla każdej kwestii generuje kosmiczny bełkot (piski z wibrato,
// ślizgi tonu, efekty UFO) w rytmie sylab tekstu i z emocją zależną od sytuacji.
// Użycie: node scripts/make-alien-voice.mjs  →  assets/voices/kosmo_<sytuacja>_<n>.wav
// Potem: node scripts/make-voices.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const COACH = 'kosmo';
const SR = 22050;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'assets', 'voices');
fs.mkdirSync(out, { recursive: true });

const tmp = path.join(os.tmpdir(), `roszada-coaches-${process.pid}.mjs`);
fs.copyFileSync(path.join(root, 'src', 'coaches.js'), tmp);
const { COACHES, openingLinesFor } = await import(pathToFileURL(tmp).href);
fs.unlinkSync(tmp);
const coach = COACHES.find((c) => c.id === COACH);

// --- narzędzia ---
const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const rng = (seed) => { let s = seed || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

class Track {
  constructor() { this.data = new Float32Array(SR * 8); this.t = 0; }
  ensure(n) {
    if (n <= this.data.length) return;
    const d = new Float32Array(Math.max(n, this.data.length * 2));
    d.set(this.data); this.data = d;
  }
  // Ton ze ślizgiem f0→f1, wibrato i „metalicznym” pierścieniem; dodaje się w miejscu kursora.
  tone(dur, f0, f1, { vib = 30, depth = 0.06, ring = 2.5, amp = 0.5, trem = 0, square = 0 } = {}) {
    const n = Math.floor(dur * SR), start = Math.floor(this.t * SR);
    this.ensure(start + n + 1);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n, t = i / SR;
      const f = f0 * Math.pow(f1 / f0, x) * (1 + depth * Math.sin(2 * Math.PI * vib * t));
      ph += (2 * Math.PI * f) / SR;
      let s = Math.sin(ph) * (0.65 + 0.35 * Math.sin(ph * ring)) + 0.18 * Math.sin(2 * ph);
      if (square) s = s * (1 - square) + Math.sign(Math.sin(ph)) * 0.6 * square;
      const env = Math.min(1, t / 0.01) * Math.min(1, (dur - t) / 0.035);
      const tr = trem ? 0.6 + 0.4 * Math.sin(2 * Math.PI * trem * t) : 1;
      this.data[start + i] += s * env * tr * amp;
    }
    this.t += dur;
    return this;
  }
  rest(dur) { this.t += dur; return this; }
  wav() {
    const n = Math.ceil(this.t * SR) + Math.floor(0.05 * SR);
    this.ensure(n);
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(this.data[i]));
    const g = peak ? 0.85 / peak : 1;
    const buf = Buffer.alloc(44 + n * 2);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
    buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
    buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, this.data[i] * g)) * 32767), 44 + i * 2);
    return buf;
  }
}

// --- efekty UFO ---
const FX = {
  hum: (tr) => tr.tone(0.35, 120, 260, { vib: 6, depth: 0.15, ring: 1.5, amp: 0.55 }).rest(0.05),
  zap: (tr) => tr.tone(0.16, 300, 2400, { vib: 0, depth: 0, square: 0.5, amp: 0.45 }).rest(0.04),
  beam: (tr) => tr.tone(0.45, 1800, 300, { vib: 0, depth: 0, trem: 18, amp: 0.45 }).rest(0.05),
  arp: (tr) => { for (const f of [523, 659, 784, 1047]) tr.tone(0.085, f, f * 1.02, { vib: 40, depth: 0.03, amp: 0.4 }); return tr.rest(0.05); },
  wahwah: (tr) => tr.tone(0.3, 500, 380, { vib: 5, depth: 0.04 }).tone(0.3, 450, 330, { vib: 5, depth: 0.04 }).tone(0.55, 400, 180, { vib: 7, depth: 0.08 }).rest(0.08),
  laugh: (tr, r) => { for (let k = 0; k < 6; k++) tr.tone(0.06, k % 2 ? 760 : 920, k % 2 ? 700 : 980, { vib: 45, depth: 0.05, amp: 0.45 }).rest(0.03 + r() * 0.02); return tr.rest(0.06); },
  alarm: (tr) => { for (let k = 0; k < 2; k++) tr.tone(0.12, 880, 880, { vib: 0, depth: 0, square: 0.4, amp: 0.35 }).tone(0.12, 660, 660, { vib: 0, depth: 0, square: 0.4, amp: 0.35 }); return tr.rest(0.06); },
  sparkle: (tr, r) => { for (let k = 0; k < 8; k++) { const f = 1200 + r() * 1300; tr.tone(0.045, f, f * 1.2, { vib: 0, depth: 0, amp: 0.3 }); } return tr.rest(0.05); },
  blip: (tr) => tr.tone(0.08, 900, 1400, { vib: 0, depth: 0, amp: 0.35 }).rest(0.04),
  bonk: (tr) => tr.tone(0.18, 300, 160, { vib: 0, depth: 0, amp: 0.45 }).rest(0.05),
};

// Emocja i efekt dla każdej sytuacji.
const MOODS = {
  excited: { base: 720, spread: 0.6, vib: 38, depth: 0.08, syl: [0.06, 0.06], drift: 1.0 },
  neutral: { base: 520, spread: 0.4, vib: 28, depth: 0.05, syl: [0.08, 0.06], drift: 1.0 },
  sly: { base: 460, spread: 0.5, vib: 22, depth: 0.09, syl: [0.09, 0.07], drift: 1.0 },
  sad: { base: 430, spread: 0.25, vib: 16, depth: 0.07, syl: [0.11, 0.07], drift: 0.95 },
};
const SITUATION = {
  greet: ['excited', 'hum'], opening: ['excited', 'blip'], userBlunder: ['excited', 'laugh'], userMistake: ['sly', null],
  userGood: ['excited', 'blip'], capture: ['excited', 'beam'], check: ['excited', 'zap'], win: ['excited', 'arp', 'arp'],
  lose: ['sad', 'wahwah'], draw: ['sad', null, 'bonk'], tBrilliant: ['excited', 'sparkle', 'arp'], tGreat: ['excited', 'sparkle'],
  tBest: ['excited', 'arp'], tGood: ['neutral', null], tInaccuracy: ['neutral', null], tMistake: ['sad', 'bonk'],
  tBlunder: ['sad', 'alarm'],
  openingStart: ['excited', 'hum'], openingGood: ['excited', 'blip'], openingWrong: ['sly', 'bonk'], openingWrong2: ['neutral', 'blip'],
  openingDone: ['excited', 'arp', 'sparkle'], openingDoneErr: ['neutral', null],
};

function speech(tr, text, mood, r) {
  const M = MOODS[mood];
  const clean = text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  let base = M.base, syls = 0;
  words.forEach((w, wi) => {
    const letters = w.replace(/[^A-Za-z']/g, '');
    if (!letters) return;
    const caps = letters.length > 1 && letters === letters.toUpperCase();
    const n = Math.min(3, Math.max(1, (letters.toLowerCase().match(/[aeiouy]+/g) || []).length));
    for (let k = 0; k < n && syls < 18; k++, syls++) {
      const lastOfLine = wi === words.length - 1 && k === n - 1;
      const f0 = base * (1 + (r() - 0.5) * M.spread) * (caps ? 1.3 : 1);
      let f1 = f0 * (1 + (r() - 0.5) * 0.5);
      if (lastOfLine && /!\W*$/.test(w)) f1 = f0 * 1.6;
      if (lastOfLine && /\?\W*$/.test(w)) f1 = f0 * 1.4;
      if (mood === 'sad' && lastOfLine) f1 = f0 * 0.7;
      const dur = M.syl[0] + r() * M.syl[1] + (lastOfLine ? 0.06 : 0);
      tr.tone(dur, f0, f1, { vib: M.vib + r() * 8, depth: M.depth, ring: 2 + r() * 1.5, amp: caps ? 0.6 : 0.45 }).rest(0.022);
      base *= M.drift;
    }
    tr.rest(/[.…,:;]$/.test(w) ? (/…$/.test(w) ? 0.22 : 0.13) : 0.05);
  });
}

const groups = { ...coach.lines };
for (const [k, v] of Object.entries(openingLinesFor(coach))) groups['opening' + k[0].toUpperCase() + k.slice(1)] = v;

let count = 0;
for (const [key, arr] of Object.entries(groups)) {
  const [mood, pre, post] = SITUATION[key] || ['neutral', null];
  arr.forEach((text, i) => {
    const r = rng(hash(`${COACH}|${key}|${i}|${text}`));
    const tr = new Track();
    tr.rest(0.02);
    if (pre) FX[pre](tr, r);
    speech(tr, text, mood, r);
    if (post) FX[post](tr, r);
    fs.writeFileSync(path.join(out, `${COACH}_${key}_${i + 1}.wav`), tr.wav());
    count++;
  });
}
console.log(`Zapisano ${count} plików ${COACH}_*.wav — teraz uruchom: node scripts/make-voices.mjs`);
