// Tryb bez serwera: silnik Stockfish (WebAssembly w Web Workerze), zadania i debiuty liczone w samej grze.
// Działa wszędzie, gdzie gra chodzi jako strona (przeglądarka, telefon z ikoną, APK, wersja na komputer).
// Pliki: /engine/stockfish-19-lite-single.{js,wasm}, /data/puzzles.json, /data/openings.json (folder public/).
import { Platform } from 'react-native';
import * as C from './chess';

export const available = Platform.OS === 'web' && typeof window !== 'undefined' && typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';

// Adres pliku względem strony, żeby gra działała też w podfolderze.
const asset = (p) => new URL(p, document.baseURI).href;

/* ------------------------------- SILNIK ------------------------------- */
class Engine {
  constructor() {
    this.queue = [];
    this.job = null;
    this.start();
  }
  start() {
    this.w = new Worker(asset('engine/stockfish-19-lite-single.js'));
    this.w.onmessage = (e) => this.onLine(String(e.data));
    this.w.onerror = () => {
      if (this.job) { clearTimeout(this.job.timer); clearTimeout(this.job.kill); this.job.reject(new Error('Silnik przestał działać')); }
      this.job = null;
      try { this.w.terminate(); } catch {}
      setTimeout(() => { this.start(); this.next(); }, 300);
    };
    this.send('uci');
    this.send('setoption name Hash value 16');
    this.send('isready');
    // Silnik w ogóle nie wystartował (np. serwer podał plik .wasm ze złym typem) — zamiast kazać każdemu
    // pytaniu czekać na bezpiecznik, od razu oddajemy pracę serwerowi gry.
    if (!this.ok && !this.bootTimer) {
      this.bootTimer = setTimeout(() => {
        if (this.ok) return;
        this.broken = true;
        const all = [this.job, ...this.queue].filter(Boolean);
        this.job = null; this.queue = [];
        for (const j of all) { clearTimeout(j.timer); clearTimeout(j.kill); j.reject(new Error('Silnik nie wystartował')); }
      }, 8000);
    }
  }
  send(cmd) { this.w.postMessage(cmd); }
  onLine(line) {
    if (line.startsWith('uciok')) this.ok = true;
    const job = this.job;
    if (!job) return;
    const pv = line.match(/ multipv (\d+)/);
    if (line.startsWith('info') && line.includes(' score ')) {
      const cp = line.match(/score cp (-?\d+)/), mate = line.match(/score mate (-?\d+)/);
      const sc = cp ? { cp: Number(cp[1]), mate: null } : mate ? { cp: null, mate: Number(mate[1]) } : null;
      if (sc && pv && pv[1] === '2') job.score2 = sc;
      else if (sc) job.score = sc;
    } else if (line.startsWith('bestmove')) {
      const best = line.split(/\s+/)[1];
      this.job = null;
      clearTimeout(job.timer);
      clearTimeout(job.kill);
      job.resolve({ best: best && best !== '(none)' ? best : null, ...(job.score || { cp: 0, mate: null }), second: job.score2 || null });
      this.next();
    }
  }
  run(fen, opts = {}) {
    return new Promise((resolve, reject) => {
      if (this.broken) return reject(new Error('Silnik nie wystartował'));
      this.queue.push({ fen, ...opts, resolve, reject });
      this.next();
    });
  }
  // Silnik nie odpowiedział nawet po „stop” (zawieszony Worker) — restart i jeszcze jedna próba,
  // a potem błąd (wtedy gra spyta serwer albo pokaże „Ponów”). Bez tego kolejka stała na zawsze.
  restart(j) {
    if (this.job !== j) return;
    this.job = null;
    try { this.w.terminate(); } catch {}
    this.start();
    if (!j.retried) { j.retried = true; this.queue.unshift(j); }
    else j.reject(new Error('Silnik nie odpowiada'));
    this.next();
  }
  next() {
    if (this.job || !this.queue.length) return;
    const j = (this.job = this.queue.shift());
    // Bezpiecznik: po czasie „stop”, a gdy i to nie pomoże — restart silnika.
    clearTimeout(j.kill);
    j.timer = setTimeout(() => {
      if (this.job !== j) return;
      this.send('stop');
      j.kill = setTimeout(() => this.restart(j), 4000);
    }, (j.movetime || 0) + 6000);
    if (j.elo) {
      this.send('setoption name UCI_LimitStrength value true');
      this.send(`setoption name UCI_Elo value ${j.elo}`);
    } else {
      this.send('setoption name UCI_LimitStrength value false');
      this.send(`setoption name Skill Level value ${j.skill == null ? 20 : j.skill}`);
    }
    this.send(`setoption name MultiPV value ${j.multipv || 1}`);
    this.send(`setoption name UCI_Chess960 value ${j.chess960 ? 'true' : 'false'}`);
    this.send(`position fen ${j.fen}`);
    this.send(j.movetime ? `go movetime ${j.movetime}` : `go depth ${j.depth || 12}`);
  }
}
let engine = null;
const getEngine = () => (engine ||= new Engine());
// Uruchom silnik zawczasu (pierwsze ładowanie WebAssembly trwa chwilę).
export const warmUp = () => { if (available) getEngine(); };

// Poziomy komputera — te same co na serwerze.
const BOT_LEVELS = [
  null,
  { skill: 0, depth: 1, random: 0.5 },
  { skill: 0, depth: 1, random: 0.25 },
  { skill: 3, depth: 2, random: 0.1 },
  { skill: 6, depth: 4, random: 0 },
  { skill: 10, depth: 6, random: 0 },
  { skill: 14, depth: 9, random: 0 },
  { skill: 18, depth: 12, random: 0 },
  { skill: 20, movetime: 1000, random: 0 },
];

export async function engineMove(fen, { level, elo } = {}) {
  const s = C.fromFEN(fen);
  let lvl = BOT_LEVELS[Number(level)];
  if (elo) {
    if (elo < 1350) lvl = BOT_LEVELS[Math.max(1, Math.min(4, Math.round((elo - 100) / 300)))];
    else if (elo > 3190) lvl = BOT_LEVELS[8]; // powyżej skali UCI_Elo — pełna siła
    else lvl = { elo: Math.min(3190, Math.round(elo)), movetime: 400, random: 0 };
  }
  const legal = C.allLegal(s);
  if (!lvl || !legal.length) throw new Error('Zła pozycja lub poziom');
  if (Math.random() < lvl.random) return C.toUci(legal[Math.floor(Math.random() * legal.length)]);
  const r = await getEngine().run(C.toFEN(s), { ...lvl, chess960: s.variant === 'chess960' });
  return r.best;
}

/* ------------------------------- DANE ------------------------------- */
const cache = {};
const load = (name) => (cache[name] ||= fetch(asset(`data/${name}.json`)).then((r) => {
  if (!r.ok) throw new Error('Brak danych gry');
  return r.json();
}).catch((e) => { delete cache[name]; throw e; }));
const bookKey = (fen) => fen.split(' ').slice(0, 3).join(' ');
const evalCache = new Map();

export async function analyze(fens, depth = 14) {
  const OPENINGS = await load('openings');
  depth = Math.min(16, Math.max(8, Number(depth) || 14));
  const out = [];
  for (const fen of fens.slice(0, 30)) {
    // Ta sama pozycja bywa liczona kilka razy (ocena ruchów w partii, komentarz postaci) — pamiętamy wyniki.
    const key = fen + '|' + depth;
    if (evalCache.has(key)) { out.push(evalCache.get(key)); continue; }
    const s = C.fromFEN(fen);
    if (!C.allLegal(s).length) {
      out.push(C.inCheck(s)
        ? { best: null, cp: null, mate: null, over: s.turn === 'w' ? '0-1' : '1-0', book: null }
        : { best: null, cp: 0, mate: null, over: '½-½', book: null });
      continue;
    }
    const r = await getEngine().run(C.toFEN(s), { skill: 20, depth, multipv: 2, chess960: s.variant === 'chess960' });
    const sign = s.turn === 'w' ? 1 : -1;
    const flip = (x) => (x == null ? null : x * sign);
    const res = {
      best: r.best, cp: flip(r.cp), mate: flip(r.mate),
      second: r.second ? { cp: flip(r.second.cp), mate: flip(r.second.mate) } : null,
      book: OPENINGS[bookKey(C.toFEN(s))] || null,
    };
    if (evalCache.size > 400) evalCache.delete(evalCache.keys().next().value);
    evalCache.set(key, res);
    out.push(res);
  }
  return out;
}

export async function openingOf(moves) {
  const OPENINGS = await load('openings');
  let s = C.initialState(), name = null, ply = 0;
  const list = moves.slice(0, 40);
  for (let i = 0; i < list.length; i++) {
    const m = C.moveFromUci(s, String(list[i]));
    if (!m) break;
    s = C.applyMove(s, m);
    const n = OPENINGS[bookKey(C.toFEN(s))];
    if (n) { name = n; ply = i + 1; }
  }
  return { name, ply };
}

// Zadania: [id, fen, ruchy, rating, tematy] — pierwszy ruch wykonuje przeciwnik.
const puzzleOut = (p) => ({ id: p[0], fen: p[1], moves: p[2].split(' '), rating: p[3], themes: p[4].split(' ') });
const rand = (a) => a[Math.floor(Math.random() * a.length)];

export async function puzzleNext(rating, theme) {
  const P = await load('puzzles');
  rating = Math.max(400, Math.min(2900, Number(rating) || 1000));
  const themes = String(theme || '').split(',').filter(Boolean);
  const hasTheme = (p) => !themes.length || themes.some((t) => (' ' + p[4] + ' ').includes(' ' + t + ' '));
  for (const range of [100, 200, 400, 3000]) {
    const pool = P.filter((p) => Math.abs(p[3] - rating) <= range && hasTheme(p));
    if (pool.length) return puzzleOut(rand(pool));
  }
  throw new Error('Brak zadań');
}

export async function puzzleRush() {
  const P = await load('puzzles');
  const out = [], used = new Set();
  for (let i = 0; i < 60; i++) {
    const target = 500 + i * 35;
    const pool = P.filter((p) => Math.abs(p[3] - target) <= 60 && !used.has(p[0]));
    if (!pool.length) continue;
    const p = rand(pool);
    used.add(p[0]);
    out.push(puzzleOut(p));
  }
  return out;
}

// Zadanie dnia — ten sam wzór co na serwerze, więc wszyscy dostają to samo zadanie.
export async function puzzleDaily(date) {
  const P = await load('puzzles');
  const pool = P.filter((p) => p[3] >= 1200 && p[3] <= 1900);
  let h = 2166136261;
  for (const ch of 'roszada-daily-' + date) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return { date, ...puzzleOut(pool[h % pool.length]) };
}
