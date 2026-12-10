// Historia partii zapisywana na urządzeniu (ostatnie 300 partii).
// Wpis: { id, date, mode: local|bot|coach|trainer|online, opponent, opponentElo, coachId, myColor,
//         result: '1-0'|'0-1'|'½-½', outcome: win|loss|draw|null, reason, tc, cat,
//         moves: [{from,to,promo}], uci: [..], opening, rating (po partii, online), change,
//         accuracy, blunders, mistakes (uzupełniane po analizie) }
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as C from './chess';
import * as Net from './net';

const KEY = 'roszada.history';
const MAX = 300;
let queue = Promise.resolve(); // zapisy po kolei, żeby się nie nadpisywały

export async function loadHistory() {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) || '[]');
  } catch {
    return [];
  }
}

function mutate(fn) {
  queue = queue.then(async () => {
    const all = await loadHistory();
    const next = fn(all);
    await AsyncStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX)));
  }).catch(() => {});
  return queue;
}

// Zapisuje partię i w tle dopisuje nazwę debiutu (z bazy na serwerze). Zwraca id wpisu.
export function addGame(entry) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const moves = entry.moves.map((m) => ({ from: m.from, to: m.to, promo: m.promo || null }));
  const uci = moves.map((m) => C.sqName(m.from) + C.sqName(m.to) + (m.promo ? m.promo.toLowerCase() : ''));
  const full = { ...entry, id, date: Date.now(), moves, uci, opening: null };
  mutate((all) => [full, ...all]);
  // Nazwy debiutów są tylko dla zwykłych szachów (w Chess960 i tak nie ma teorii).
  if (uci.length && entry.variant !== 'chess960') Net.openingOf(uci).then((r) => r.name && updateGame(id, { opening: r.name, openingPly: r.ply })).catch(() => {});
  return id;
}

export const updateGame = (id, patch) => mutate((all) => all.map((g) => (g.id === id ? { ...g, ...patch } : g)));
export const clearHistory = () => mutate(() => []);

// Wynik z perspektywy gracza.
export function outcomeFor(result, myColor) {
  if (!myColor || !result) return null;
  if (result === '½-½') return 'draw';
  return (result === '1-0') === (myColor === 'w') ? 'win' : 'loss';
}
