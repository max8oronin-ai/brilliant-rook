// Silnik Stockfish uruchomiony jako osobne procesy (nie blokuje serwera gry).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ENGINE_PATH = require('stockfish').findEngine('lite-single');

class Engine {
  constructor() {
    this.queue = [];
    this.job = null;
    this.start();
  }

  start() {
    this.proc = spawn(process.execPath, [ENGINE_PATH], { stdio: 'pipe' });
    this.buf = '';
    this.proc.stdout.on('data', (d) => this.onData(String(d)));
    this.proc.on('exit', () => {
      // Silnik padł — kończymy bieżące zadanie błędem i uruchamiamy go ponownie.
      if (this.job) this.job.reject(new Error('Silnik przestał działać'));
      this.job = null;
      setTimeout(() => this.start(), 500);
    });
    this.send('uci');
    this.send('setoption name Hash value 32');
    this.send('isready');
    if (this.queue.length) this.next();
  }

  send(cmd) {
    if (this.proc.stdin.writable) this.proc.stdin.write(cmd + '\n');
  }

  onData(chunk) {
    this.buf += chunk;
    let i;
    while ((i = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, i).trim();
      this.buf = this.buf.slice(i + 1);
      if (!this.job) continue;
      const pv = line.match(/ multipv (\d+)/);
      if (line.startsWith('info') && line.includes(' score ') && pv && pv[1] === '2') {
        // Drugi najlepszy ruch (MultiPV 2) — do oceny "jedyny dobry ruch".
        const cp = line.match(/score cp (-?\d+)/);
        const mate = line.match(/score mate (-?\d+)/);
        if (cp) this.job.score2 = { cp: Number(cp[1]), mate: null };
        if (mate) this.job.score2 = { cp: null, mate: Number(mate[1]) };
      } else if (line.startsWith('info') && line.includes(' score ') && (!pv || pv[1] === '1')) {
        const cp = line.match(/score cp (-?\d+)/);
        const mate = line.match(/score mate (-?\d+)/);
        if (cp) this.job.score = { cp: Number(cp[1]), mate: null };
        if (mate) this.job.score = { cp: null, mate: Number(mate[1]) };
      } else if (line.startsWith('bestmove')) {
        const best = line.split(/\s+/)[1];
        const job = this.job;
        this.job = null;
        clearTimeout(job.timer);
        job.resolve({ best: best && best !== '(none)' ? best : null, ...(job.score || { cp: 0, mate: null }), second: job.score2 || null });
        this.next();
      }
    }
  }

  run(fen, { skill = 20, depth = null, movetime = null, elo = null, multipv = 1, chess960 = false } = {}) {
    return new Promise((resolve, reject) => {
      this.queue.push({ fen, skill, depth, movetime, elo, multipv, chess960, resolve, reject });
      if (!this.job) this.next();
    });
  }

  next() {
    if (this.job || !this.queue.length) return;
    const job = (this.job = this.queue.shift());
    job.timer = setTimeout(() => this.send('stop'), 5000); // bezpiecznik
    if (job.elo) {
      // Stockfish gra "jak człowiek o danym rankingu" (UCI_Elo, zakres 1320–3190).
      this.send('setoption name UCI_LimitStrength value true');
      this.send(`setoption name UCI_Elo value ${job.elo}`);
    } else {
      this.send('setoption name UCI_LimitStrength value false');
      this.send(`setoption name Skill Level value ${job.skill}`);
    }
    this.send(`setoption name MultiPV value ${job.multipv}`);
    // Chess960: inna roszada i zapis FEN (Shredder-FEN, np. HAha).
    this.send(`setoption name UCI_Chess960 value ${job.chess960 ? 'true' : 'false'}`);
    this.send(`position fen ${job.fen}`);
    this.send(job.movetime ? `go movetime ${job.movetime}` : `go depth ${job.depth || 12}`);
  }

  get load() {
    return this.queue.length + (this.job ? 1 : 0);
  }
}

const POOL_SIZE = Number(process.env.ENGINES) || 2;
const pool = Array.from({ length: POOL_SIZE }, () => new Engine());

// Wynik: { best: "e2e4", cp: liczba w setnych piona | null, mate: ruchy do mata | null } z perspektywy strony na ruchu.
export function analyse(fen, opts) {
  const engine = pool.reduce((a, b) => (b.load < a.load ? b : a));
  return engine.run(fen, opts);
}
