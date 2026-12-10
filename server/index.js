// Serwer gry Brilliant Rook: konta, ranking Elo, dobieranie przeciwników i partie online.
// Serwer jest "sędzią": sprawdza każdy ruch i sam liczy czas, więc nie da się oszukać zegara ani zasad.
import express from 'express';
import cors from 'cors';
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { Server } from 'socket.io';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import * as C from '../src/chess.js';
import { analyse } from './engine.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || Number(process.argv[2]) || 3000;
// Wersja web (npm run build:web): obok serwera leży folder ../web ze stroną gry.
const WEB_DIR = path.join(DIR, '..', 'web');
const HAS_WEB = fs.existsSync(path.join(WEB_DIR, 'index.html'));
// Folder na bazę i sekret. Na hostingu ustaw DATA_DIR na trwały dysk (np. /data), inaczej dane znikną przy restarcie.
const DATA_DIR = process.env.DATA_DIR || (HAS_WEB ? path.join(DIR, '..', 'data') : DIR);
fs.mkdirSync(DATA_DIR, { recursive: true });

// Sekret do podpisywania tokenów logowania (tworzony raz, trzymany w pliku).
const secretFile = path.join(DATA_DIR, '.secret');
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(48).toString('hex'));
const SECRET = process.env.JWT_SECRET || fs.readFileSync(secretFile, 'utf8');

/* ------------------------------ BAZA DANYCH ------------------------------ */

const db = new DatabaseSync(path.join(DATA_DIR, 'roszada.db'));
db.exec('PRAGMA journal_mode = WAL;');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE COLLATE NOCASE NOT NULL,
    pass TEXT NOT NULL,
    bullet INTEGER NOT NULL DEFAULT 1200,
    blitz INTEGER NOT NULL DEFAULT 1200,
    rapid INTEGER NOT NULL DEFAULT 1200,
    games INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS games (
    id INTEGER PRIMARY KEY,
    white INTEGER NOT NULL,
    black INTEGER NOT NULL,
    tc TEXT NOT NULL,
    moves TEXT NOT NULL,
    result TEXT NOT NULL,
    reason TEXT NOT NULL,
    created INTEGER NOT NULL
  );
`);

// Migracje: ranking za zadania i historia prób (żeby to samo zadanie nie liczyło się dwa razy).
if (!db.prepare("SELECT 1 FROM pragma_table_info('users') WHERE name = 'puzzle'").get()) {
  db.exec('ALTER TABLE users ADD COLUMN puzzle INTEGER NOT NULL DEFAULT 1000');
}
db.exec(`
  CREATE TABLE IF NOT EXISTS puzzle_attempts (
    user INTEGER NOT NULL,
    puzzle TEXT NOT NULL,
    solved INTEGER NOT NULL,
    created INTEGER NOT NULL,
    PRIMARY KEY (user, puzzle)
  );
`);

const CATS = ['bullet', 'blitz', 'rapid'];
const LB_CATS = [...CATS, 'puzzle'];
const TIME_CONTROLS = {
  '1+0': { label: '1+0', base: 60, inc: 0, cat: 'bullet' },
  '3+2': { label: '3+2', base: 180, inc: 2, cat: 'blitz' },
  '5+0': { label: '5+0', base: 300, inc: 0, cat: 'blitz' },
  '10+0': { label: '10+0', base: 600, inc: 0, cat: 'rapid' },
};

const getUser = (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id);
const publicUser = (u) => ({
  id: u.id, username: u.username, bullet: u.bullet, blitz: u.blitz, rapid: u.rapid, puzzle: u.puzzle, games: u.games, wins: u.wins,
});

/* --------------------------------- API ---------------------------------- */

const app = express();
app.set('trust proxy', 1); // hosting stoi za proxy — potrzebne do poprawnego adresu IP gracza
app.use(cors());
app.use(express.json());

const sign = (u) => jwt.sign({ uid: u.id }, SECRET, { expiresIn: '60d' });
const auth = (req, res, next) => {
  try {
    const t = (req.headers.authorization || '').replace('Bearer ', '');
    req.uid = jwt.verify(t, SECRET).uid;
    next();
  } catch {
    res.status(401).json({ error: 'Zaloguj się ponownie' });
  }
};

// Prosty limit rejestracji z jednego adresu IP — utrudnia zakładanie masowych kont (botów).
const regLimit = new Map();

app.post('/api/register', (req, res) => {
  const { username = '', password = '' } = req.body || {};
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return res.status(400).json({ error: 'Nick: 3–20 znaków, litery, cyfry lub _' });
  if (password.length < 6) return res.status(400).json({ error: 'Hasło musi mieć min. 6 znaków' });
  const ip = req.ip, now = Date.now();
  const hits = (regLimit.get(ip) || []).filter((t) => now - t < 3600_000);
  if (hits.length >= 5) return res.status(429).json({ error: 'Za dużo nowych kont z tego adresu. Spróbuj później.' });
  if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) return res.status(409).json({ error: 'Ten nick jest już zajęty' });
  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare('INSERT INTO users (username, pass, created) VALUES (?, ?, ?)').run(username, hash, now);
  regLimit.set(ip, [...hits, now]);
  const u = getUser(info.lastInsertRowid);
  res.json({ token: sign(u), user: publicUser(u) });
});

app.post('/api/login', (req, res) => {
  const { username = '', password = '' } = req.body || {};
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!u || !bcrypt.compareSync(password, u.pass)) return res.status(401).json({ error: 'Zły nick lub hasło' });
  res.json({ token: sign(u), user: publicUser(u) });
});

app.get('/api/me', auth, (req, res) => {
  const u = getUser(req.uid);
  if (!u) return res.status(401).json({ error: 'Konto nie istnieje' });
  res.json({ user: publicUser(u) });
});

app.get('/api/leaderboard', (req, res) => {
  const cat = LB_CATS.includes(req.query.cat) ? req.query.cat : 'blitz';
  const rows = db.prepare(`SELECT id, username, ${cat} AS rating, games, wins FROM users ORDER BY ${cat} DESC, games DESC LIMIT 50`).all();
  res.json({ cat, players: rows });
});

/* ------------------------- KOMPUTER I TRENER (Stockfish) ------------------------- */

// Poziomy gry z komputerem. "random" = szansa na losowy ruch, żeby najniższe poziomy grały jak początkujący.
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

// Limit zapytań do silnika z jednego adresu (ochrona przed przeciążeniem).
const engineHits = new Map();
function engineLimit(req, res, next) {
  const now = Date.now();
  const hits = (engineHits.get(req.ip) || []).filter((t) => now - t < 60_000);
  if (hits.length >= 240) return res.status(429).json({ error: 'Za dużo zapytań do silnika — odczekaj chwilę' });
  hits.push(now);
  engineHits.set(req.ip, hits);
  next();
}

function parseFen(fen) {
  try {
    const s = C.fromFEN(String(fen || ''));
    if (C.kingSq(s.board, 'w') < 0 || C.kingSq(s.board, 'b') < 0) return null;
    return s;
  } catch {
    return null;
  }
}

app.post('/api/engine/move', engineLimit, async (req, res) => {
  const s = parseFen(req.body && req.body.fen);
  const elo = Number(req.body && req.body.elo);
  let lvl = BOT_LEVELS[Number(req.body && req.body.level)];
  if (elo) {
    // Konkretne Elo: poniżej ~1350 używamy słabszych poziomów (z losowymi błędami), wyżej UCI_Elo Stockfisha.
    if (elo < 1350) lvl = BOT_LEVELS[Math.max(1, Math.min(4, Math.round((elo - 100) / 300)))];
    else if (elo > 3190) lvl = BOT_LEVELS[8]; // powyżej skali UCI_Elo — pełna siła
    else lvl = { elo: Math.min(3190, Math.round(elo)), movetime: 400, random: 0 };
  }
  if (!s || !lvl) return res.status(400).json({ error: 'Zła pozycja lub poziom' });
  const legal = C.allLegal(s);
  if (!legal.length) return res.status(400).json({ error: 'Brak ruchów' });
  if (Math.random() < lvl.random) return res.json({ move: C.toUci(legal[Math.floor(Math.random() * legal.length)]) });
  try {
    const r = await analyse(C.toFEN(s), { ...lvl, chess960: s.variant === 'chess960' });
    res.json({ move: r.best });
  } catch (e) {
    res.status(503).json({ error: e.message });
  }
});

// Ocena wielu pozycji naraz (analiza partii, podpowiedzi). Wynik zawsze z perspektywy BIAŁYCH.
// Baza debiutów (Lichess, CC0): pozycja -> nazwa debiutu. Klucz: plansza, strona na ruchu, roszady.
const OPENINGS = JSON.parse(fs.readFileSync(path.join(DIR, 'openings.json'), 'utf8'));
const bookKey = (fen) => fen.split(' ').slice(0, 3).join(' ');

app.post('/api/engine/analyze', engineLimit, async (req, res) => {
  const fens = Array.isArray(req.body && req.body.fens) ? req.body.fens.slice(0, 30) : [];
  const depth = Math.min(16, Math.max(8, Number(req.body && req.body.depth) || 14));
  const states = fens.map(parseFen);
  if (!fens.length || states.some((s) => !s)) return res.status(400).json({ error: 'Zła pozycja' });
  try {
    const results = await Promise.all(
      states.map(async (s) => {
        if (!C.allLegal(s).length) {
          // Koniec partii w tej pozycji: mat albo pat.
          return C.inCheck(s)
            ? { best: null, cp: null, mate: null, over: s.turn === 'w' ? '0-1' : '1-0', book: null }
            : { best: null, cp: 0, mate: null, over: '½-½', book: null };
        }
        const r = await analyse(C.toFEN(s), { skill: 20, depth, multipv: 2, chess960: s.variant === 'chess960' });
        const sign = s.turn === 'w' ? 1 : -1;
        const flip = (x) => (x == null ? null : x * sign);
        return {
          best: r.best,
          cp: flip(r.cp),
          mate: flip(r.mate),
          // Ocena drugiego najlepszego ruchu (null = tylko jeden legalny ruch).
          second: r.second ? { cp: flip(r.second.cp), mate: flip(r.second.mate) } : null,
          book: OPENINGS[bookKey(C.toFEN(s))] || null,
        };
      })
    );
    res.json({ results });
  } catch (e) {
    res.status(503).json({ error: e.message });
  }
});

// Nazwa debiutu partii: najgłębsza pozycja z bazy debiutów (dla historii i profilu gracza).
app.post('/api/opening', (req, res) => {
  const moves = Array.isArray(req.body && req.body.moves) ? req.body.moves.slice(0, 40) : [];
  let s = C.initialState();
  let name = null, ply = 0;
  for (let i = 0; i < moves.length; i++) {
    const m = C.moveFromUci(s, String(moves[i]));
    if (!m) break;
    s = C.applyMove(s, m);
    const n = OPENINGS[bookKey(C.toFEN(s))];
    if (n) { name = n; ply = i + 1; }
  }
  res.json({ name, ply });
});

/* ----------------------- ZADANIA (baza Lichess, licencja CC0) ----------------------- */

// Format wiersza: [id, fen, ruchy, rating, tematy]. Pierwszy ruch wykonuje przeciwnik, potem rozwiązanie.
const PUZZLES = JSON.parse(fs.readFileSync(path.join(DIR, 'puzzles.json'), 'utf8'));
const PUZZLE_BY_ID = new Map(PUZZLES.map((p) => [p[0], p]));
const puzzleOut = (p) => ({ id: p[0], fen: p[1], moves: p[2].split(' '), rating: p[3], themes: p[4].split(' ') });

// Zalogowanie jest opcjonalne: wtedy pomijamy zadania, które gracz już widział.
const optionalUser = (req) => {
  try {
    return jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET).uid;
  } catch {
    return null;
  }
};

// Puzzle Rush: seria zadań od łatwych do trudnych (bez wpływu na ranking).
app.get('/api/puzzles/rush', (req, res) => {
  const out = [];
  const used = new Set();
  for (let i = 0; i < 60; i++) {
    const target = 500 + i * 35; // 500 → ~2600
    const pool = PUZZLES.filter((p) => Math.abs(p[3] - target) <= 60 && !used.has(p[0]));
    if (!pool.length) continue;
    const p = pool[Math.floor(Math.random() * pool.length)];
    used.add(p[0]);
    out.push(puzzleOut(p));
  }
  res.json({ puzzles: out });
});

// Zadanie dnia: to samo dla wszystkich danego dnia (data z urządzenia gracza, RRRR-MM-DD), średnio trudne.
const DAILY_POOL = PUZZLES.filter((p) => p[3] >= 1200 && p[3] <= 1900);
app.get('/api/puzzles/daily', (req, res) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date)) ? String(req.query.date) : new Date().toISOString().slice(0, 10);
  let h = 2166136261; // FNV-1a — prosty, stały skrót daty
  for (const ch of 'roszada-daily-' + date) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  res.json({ date, ...puzzleOut(DAILY_POOL[h % DAILY_POOL.length]) });
});

app.get('/api/puzzles/next', (req, res) => {
  const uid = optionalUser(req);
  const rating = Math.max(400, Math.min(2900, Number(req.query.rating) || 1000));
  const seen = uid ? new Set(db.prepare('SELECT puzzle FROM puzzle_attempts WHERE user = ?').all(uid).map((r) => r.puzzle)) : new Set();
  // Opcjonalny temat (np. "mateIn1,mateIn2" albo "fork") — zadanie musi mieć choć jeden z nich.
  const themes = String(req.query.theme || '').split(',').filter(Boolean);
  const hasTheme = (p) => !themes.length || themes.some((t) => (' ' + p[4] + ' ').includes(' ' + t + ' '));
  for (const range of [100, 200, 400, 3000]) {
    const pool = PUZZLES.filter((p) => Math.abs(p[3] - rating) <= range && !seen.has(p[0]) && hasTheme(p));
    if (pool.length) return res.json(puzzleOut(pool[Math.floor(Math.random() * pool.length)]));
  }
  res.status(404).json({ error: 'Rozwiązałeś już wszystkie zadania!' });
});

app.post('/api/puzzles/result', auth, (req, res) => {
  const p = PUZZLE_BY_ID.get(String(req.body && req.body.id));
  if (!p) return res.status(400).json({ error: 'Nieznane zadanie' });
  const u = getUser(req.uid);
  if (db.prepare('SELECT 1 FROM puzzle_attempts WHERE user = ? AND puzzle = ?').get(u.id, p[0])) {
    return res.json({ rating: u.puzzle, change: 0, repeated: true }); // liczy się tylko pierwsza próba
  }
  const solved = !!(req.body && req.body.solved);
  const change = Math.round(24 * ((solved ? 1 : 0) - expected(u.puzzle, p[3])));
  db.prepare('UPDATE users SET puzzle = MAX(100, puzzle + ?) WHERE id = ?').run(change, u.id);
  db.prepare('INSERT INTO puzzle_attempts (user, puzzle, solved, created) VALUES (?, ?, ?, ?)').run(u.id, p[0], solved ? 1 : 0, Date.now());
  res.json({ rating: getUser(u.id).puzzle, change });
});

app.get('/api/health', (req, res) => res.json({ ok: true }));
if (HAS_WEB) {
  // Ten sam serwer podaje stronę gry, więc gra i API działają pod jednym adresem.
  // Pliki z hashem w nazwie (skrypty, dźwięki) mogą siedzieć w pamięci przeglądarki; index.html nie —
  // inaczej po przebudowie przeglądarka ładowałaby starą wersję gry.
  const noCache = (res) => res.setHeader('Cache-Control', 'no-cache');
  app.use(express.static(WEB_DIR, {
    index: 'index.html',
    maxAge: '7d',
    setHeaders: (res, file) => { if (file.endsWith('.html') || file.endsWith('.json')) noCache(res); },
  }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) return next();
    noCache(res);
    res.sendFile(path.join(WEB_DIR, 'index.html'));
  });
} else {
  app.get('/', (req, res) => res.type('text').send('Serwer Brilliant Rook działa ♞'));
}

/* ------------------------------- PARTIE ONLINE ------------------------------- */

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const sockets = new Map(); // userId -> Set(socket)
const queues = new Map(); // tc label -> [{ uid, rating, since }]
const games = new Map(); // gameId -> game
const userGame = new Map(); // userId -> gameId
let nextGameId = 1;

const invites = new Map(); // kod -> { code, uid, tc, variant, color, created }
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // bez 0/O i 1/I — łatwiej przepisać
const INVITE_MS = 30 * 60_000;
const EMOTES = ['👏', '😮', '😂', '🤔', '🔥', '😭', 'GG'];
const inviteOut = (inv) => ({ code: inv.code, host: getUser(inv.uid).username, tc: inv.tc, variant: inv.variant, color: inv.color });
setInterval(() => { const now = Date.now(); for (const [k, inv] of invites) if (now - inv.created > INVITE_MS) invites.delete(k); }, 60_000).unref();

const FIRST_MOVE_MS = 30_000; // czas na pierwszy ruch, potem partia jest anulowana
const RECONNECT_MS = 60_000; // czas na powrót po utracie połączenia

const emitUser = (uid, ev, data) => (sockets.get(uid) || []).forEach((s) => s.emit(ev, data));
const colorOf = (g, uid) => (g.white.id === uid ? 'w' : g.black.id === uid ? 'b' : null);

function gamePayload(g) {
  return {
    id: g.id,
    tc: g.tc,
    white: g.white,
    black: g.black,
    moves: g.moves,
    clocks: g.clocks,
    turn: g.state.turn,
    running: !g.result && g.moves.length > 0,
    drawOffer: g.drawOffer,
    away: g.away,
    result: g.result,
    variant: g.variant,
    pos: g.pos,
    casual: g.casual,
  };
}

const broadcast = (g) => io.to('game:' + g.id).emit('game:state', gamePayload(g));

function scheduleTimer(g) {
  clearTimeout(g.timer);
  if (g.result) return;
  if (g.moves.length < 2) {
    g.timer = setTimeout(() => endGame(g, 'aborted', 'Partia anulowana — brak pierwszego ruchu'), FIRST_MOVE_MS);
    return;
  }
  const turn = g.state.turn;
  g.timer = setTimeout(() => flag(g, turn), Math.max(0, g.clocks[turn]) + 50);
}

function flag(g, col) {
  if (g.result) return;
  const now = Date.now();
  g.clocks[col] -= now - g.lastTs;
  g.lastTs = now;
  if (g.clocks[col] > 0) return scheduleTimer(g);
  g.clocks[col] = 0;
  const winner = C.opp(col);
  const canMate = g.state.board.some((p) => p && p.c === winner && p.t !== 'K');
  endGame(g, canMate ? (winner === 'w' ? '1-0' : '0-1') : '½-½', canMate ? 'Koniec czasu' : 'Koniec czasu, brak materiału do mata');
}

const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));

function endGame(g, result, reason) {
  if (g.result) return;
  clearTimeout(g.timer);
  Object.values(g.awayTimers).forEach(clearTimeout);
  const cat = g.tc.cat;
  const change = { w: 0, b: 0 };
  // Partie towarzyskie (ze znajomym z zaproszenia) nie zmieniają rankingu.
  if (result !== 'aborted' && !g.casual) {
    const w = getUser(g.white.id), b = getUser(g.black.id);
    const score = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5;
    const kW = w.games < 30 ? 40 : 20, kB = b.games < 30 ? 40 : 20;
    change.w = Math.round(kW * (score - expected(w[cat], b[cat])));
    change.b = Math.round(kB * (1 - score - expected(b[cat], w[cat])));
    const upd = db.prepare(`UPDATE users SET ${cat} = ${cat} + ?, games = games + 1, wins = wins + ? WHERE id = ?`);
    upd.run(change.w, score === 1 ? 1 : 0, w.id);
    upd.run(change.b, score === 0 ? 1 : 0, b.id);
    db.prepare('INSERT INTO games (white, black, tc, moves, result, reason, created) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      w.id, b.id, g.tc.label, g.moves.map((m) => m.san).join(' '), result, reason, Date.now()
    );
  }
  g.result = { result, reason, change };
  broadcast(g);
  for (const p of [g.white, g.black]) {
    userGame.delete(p.id);
    const u = getUser(p.id);
    emitUser(p.id, 'me', publicUser(u));
  }
  setTimeout(() => games.delete(g.id), 60_000);
}

// opts: { variant, white (uid, który gra białymi), casual } — dla partii z zaproszenia.
function startGame(a, b, tc, opts = {}) {
  const [white, black] = opts.white ? (opts.white === a ? [a, b] : [b, a]) : Math.random() < 0.5 ? [a, b] : [b, a];
  const info = (uid) => {
    const u = getUser(uid);
    return { id: u.id, username: u.username, rating: u[tc.cat] };
  };
  const variant = C.variantById(opts.variant).id;
  const pos = variant === 'chess960' ? C.random960() : null;
  const g = {
    id: nextGameId++,
    tc,
    variant,
    pos,
    casual: !!opts.casual,
    emoteTs: {},
    white: info(white),
    black: info(black),
    state: C.initialState(variant, pos),
    moves: [],
    keys: [],
    clocks: { w: tc.base * 1000, b: tc.base * 1000 },
    lastTs: Date.now(),
    drawOffer: null,
    away: { w: false, b: false },
    awayTimers: {},
    result: null,
    timer: null,
  };
  g.keys.push(C.positionKey(g.state));
  games.set(g.id, g);
  for (const uid of [white, black]) {
    userGame.set(uid, g.id);
    (sockets.get(uid) || []).forEach((s) => s.join('game:' + g.id));
  }
  scheduleTimer(g);
  broadcast(g);
}

function leaveQueues(uid) {
  for (const [k, q] of queues) queues.set(k, q.filter((e) => e.uid !== uid));
}

function joinQueue(uid, tc) {
  leaveQueues(uid);
  const u = getUser(uid);
  const rating = u[tc.cat];
  const q = queues.get(tc.label) || [];
  // Szukamy przeciwnika o podobnym rankingu; im dłużej ktoś czeka, tym szerszy zakres.
  const now = Date.now();
  const idx = q.findIndex((e) => e.uid !== uid && Math.abs(e.rating - rating) <= 200 + (now - e.since) / 100);
  if (idx >= 0) {
    const [opp] = q.splice(idx, 1);
    queues.set(tc.label, q);
    startGame(opp.uid, uid, tc);
  } else {
    q.push({ uid, rating, since: now });
    queues.set(tc.label, q);
  }
}

io.use((socket, next) => {
  try {
    socket.uid = jwt.verify(socket.handshake.auth.token, SECRET).uid;
    if (!getUser(socket.uid)) throw new Error();
    next();
  } catch {
    next(new Error('auth'));
  }
});

io.on('connection', (socket) => {
  const uid = socket.uid;
  if (!sockets.has(uid)) sockets.set(uid, new Set());
  sockets.get(uid).add(socket);

  // Powrót do trwającej partii po rozłączeniu.
  const gid = userGame.get(uid);
  if (gid && games.has(gid)) {
    const g = games.get(gid);
    const col = colorOf(g, uid);
    socket.join('game:' + g.id);
    clearTimeout(g.awayTimers[col]);
    g.away[col] = false;
    broadcast(g);
  }

  socket.on('queue:join', ({ tc } = {}) => {
    const g = games.get(userGame.get(uid));
    if (g && !g.result) return socket.emit('game:state', gamePayload(g));
    const t = TIME_CONTROLS[tc];
    if (!t) return socket.emit('game:error', 'Nieznane tempo gry');
    joinQueue(uid, t);
    socket.emit('queue:waiting', { tc });
  });

  socket.on('queue:leave', () => leaveQueues(uid));

  /* ---- zaproszenia: partia ze znajomym (kod / link), towarzyska — bez rankingu ---- */
  const inGame = (id) => { const g = games.get(userGame.get(id)); return !!g && !g.result; };
  socket.on('invite:create', ({ tc, variant, color } = {}, ack) => {
    if (typeof ack !== 'function') return;
    const t = TIME_CONTROLS[tc];
    if (!t) return ack({ error: 'Nieznane tempo gry' });
    if (inGame(uid)) return ack({ error: 'Najpierw skończ trwającą partię' });
    leaveQueues(uid);
    for (const [k, inv] of invites) if (inv.uid === uid) invites.delete(k);
    let code;
    do code = Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    while (invites.has(code));
    const inv = { code, uid, tc: t.label, variant: C.variantById(variant).id, color: ['w', 'b'].includes(color) ? color : 'random', created: Date.now() };
    invites.set(code, inv);
    ack({ invite: inviteOut(inv) });
  });
  socket.on('invite:cancel', () => { for (const [k, inv] of invites) if (inv.uid === uid) invites.delete(k); });
  socket.on('invite:info', ({ code } = {}, ack) => {
    if (typeof ack !== 'function') return;
    const inv = invites.get(String(code || '').toUpperCase().trim());
    ack(inv ? { invite: inviteOut(inv) } : { error: 'Nie ma takiego zaproszenia (albo już wygasło)' });
  });
  socket.on('invite:join', ({ code } = {}, ack) => {
    if (typeof ack !== 'function') return;
    const inv = invites.get(String(code || '').toUpperCase().trim());
    if (!inv) return ack({ error: 'Nie ma takiego zaproszenia (albo już wygasło)' });
    if (inv.uid === uid) return ack({ error: 'To Twoje zaproszenie — wyślij link znajomemu' });
    if (!sockets.has(inv.uid)) return ack({ error: 'Zapraszający nie jest teraz w grze — poproś go o nowy link' });
    if (inGame(uid) || inGame(inv.uid)) return ack({ error: 'Któryś z graczy ma już trwającą partię' });
    invites.delete(inv.code);
    leaveQueues(uid);
    const white = inv.color === 'w' ? inv.uid : inv.color === 'b' ? uid : null;
    startGame(inv.uid, uid, TIME_CONTROLS[inv.tc], { variant: inv.variant, white, casual: true });
    ack({ ok: true });
  });

  /* ---- reakcje w partii (bez czatu — tylko gotowe emotki) ---- */
  socket.on('game:emote', ({ id, emote } = {}) => {
    const g = games.get(id);
    const col = g && colorOf(g, uid);
    if (!col || !EMOTES.includes(emote)) return;
    const now = Date.now();
    if (now - (g.emoteTs[col] || 0) < 1500) return; // bez spamowania
    g.emoteTs[col] = now;
    io.to('game:' + g.id).emit('game:emote', { id: g.id, color: col, emote });
  });

  const myGame = (id) => {
    const g = games.get(id);
    return g && !g.result && colorOf(g, uid) ? g : null;
  };

  socket.on('game:move', ({ id, from, to, promo } = {}) => {
    const g = myGame(id);
    if (!g) return;
    const col = colorOf(g, uid);
    if (g.state.turn !== col) return socket.emit('game:state', gamePayload(g));
    const m = C.legalMoves(g.state, from).find((x) => x.to === to && (x.promo || null) === (promo || null));
    if (!m) return socket.emit('game:state', gamePayload(g));

    const now = Date.now();
    if (g.moves.length >= 1) g.clocks[col] -= now - g.lastTs;
    if (g.clocks[col] <= 0) return flag(g, col);
    if (g.moves.length >= 1) g.clocks[col] += g.tc.inc * 1000;
    g.lastTs = now;

    const san = C.toSAN(g.state, m);
    g.state = C.applyMove(g.state, m);
    g.moves.push({ from, to, promo: promo || null, san });
    const key = C.positionKey(g.state);
    g.keys.push(key);
    g.drawOffer = null;

    const st = C.gameStatus(g.state, g.keys.filter((k) => k === key).length);
    if (st) return endGame(g, st.result, st.reason);
    scheduleTimer(g);
    broadcast(g);
  });

  socket.on('game:resign', ({ id } = {}) => {
    const g = myGame(id);
    if (!g) return;
    if (g.moves.length < 2) return endGame(g, 'aborted', 'Partia anulowana');
    const col = colorOf(g, uid);
    endGame(g, col === 'w' ? '0-1' : '1-0', (col === 'w' ? 'Białe' : 'Czarne') + ' poddały się');
  });

  socket.on('game:draw', ({ id } = {}) => {
    const g = myGame(id);
    if (!g) return;
    const col = colorOf(g, uid);
    if (g.drawOffer === C.opp(col)) return endGame(g, '½-½', 'Remis za zgodą');
    g.drawOffer = col;
    broadcast(g);
  });

  socket.on('game:drawDecline', ({ id } = {}) => {
    const g = myGame(id);
    if (!g) return;
    g.drawOffer = null;
    broadcast(g);
  });

  socket.on('disconnect', () => {
    const set = sockets.get(uid);
    set.delete(socket);
    if (set.size) return;
    sockets.delete(uid);
    leaveQueues(uid);
    const g = games.get(userGame.get(uid));
    if (!g || g.result) return;
    const col = colorOf(g, uid);
    g.away[col] = true;
    broadcast(g);
    g.awayTimers[col] = setTimeout(() => {
      if (g.moves.length < 2) return endGame(g, 'aborted', 'Partia anulowana — gracz wyszedł');
      endGame(g, col === 'w' ? '0-1' : '1-0', (col === 'w' ? 'Białe' : 'Czarne') + ' opuściły partię');
    }, RECONNECT_MS);
  });
});

server.listen(PORT, () => console.log(`Serwer Brilliant Rook działa: http://localhost:${PORT}`));
