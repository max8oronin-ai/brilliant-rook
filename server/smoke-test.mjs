// Test serwera: dwóch graczy testowych, dobranie w parę, mat szewski, zmiana rankingu.
// Uruchom (przy działającym serwerze): node server/smoke-test.mjs [adres serwera]
import { io } from 'socket.io-client';

const API = process.argv[2] || 'http://localhost:3000';
const sfx = Date.now().toString(36).slice(-5);

async function account(name) {
  const body = JSON.stringify({ username: name + sfx, password: 'test-haslo-123' });
  const r = await fetch(API + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}

const A = await account('testA_');
const B = await account('testB_');
const sa = io(API, { auth: { token: A.token }, transports: ['websocket'] });
const sb = io(API, { auth: { token: B.token }, transports: ['websocket'] });
await Promise.all([sa, sb].map((s) => new Promise((r) => s.on('connect', r))));

const SQ = (n) => (8 - Number(n[1])) * 8 + 'abcdefgh'.indexOf(n[0]);
const line = [['e2', 'e4'], ['e7', 'e5'], ['f1', 'c4'], ['b8', 'c6'], ['d1', 'h5'], ['g8', 'f6'], ['h5', 'f7']];

let done;
const finished = new Promise((r) => (done = r));
const byUser = new Map([[A.user.id, sa], [B.user.id, sb]]);
let last = -1;
sa.on('game:state', (g) => {
  if (g.result) return done(g);
  if (g.moves.length === last) return;
  last = g.moves.length;
  const mover = g.turn === 'w' ? g.white.id : g.black.id;
  const [f, t] = line[g.moves.length];
  byUser.get(mover).emit('game:move', { id: g.id, from: SQ(f), to: SQ(t) });
});

sa.emit('queue:join', { tc: '3+2' });
sb.emit('queue:join', { tc: '3+2' });

const g = await Promise.race([finished, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]);
console.log('Ruchy:', g.moves.map((m) => m.san).join(' '));
console.log('Wynik:', g.result.result, '-', g.result.reason, '| ranking:', g.result.change);
const lb = await (await fetch(API + '/api/leaderboard?cat=blitz')).json();
console.log('Ranking blitz (top 3):', lb.players.slice(0, 3).map((p) => `${p.username} ${p.rating}`).join(', '));
sa.close();
sb.close();
