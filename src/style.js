// „Grasz jak…”: styl gracza policzony z historii partii i porównany z profilami postaci.
import * as C from './chess';
import { COACHES } from './coaches';

// Cechy (0..1):
//  agresja   — udział bić i szachów w Twoich ruchach
//  gambity   — jak często grasz gambity (nazwa debiutu z „Gambit”) albo oddajesz piona w debiucie
//  celnosc   — średnia celność z analiz (gdy jest)
//  dlugosc   — jak długie są Twoje partie (lubisz końcówki?)
//  hetman    — wczesne wyjścia hetmanem (w pierwszych 8 ruchach)
//  teoria    — jak długo grasz „po książce” (ruchy z nazwą debiutu)
export const FEATURES = [
  { key: 'agresja', name: 'Agresja' },
  { key: 'gambity', name: 'Gambity' },
  { key: 'celnosc', name: 'Celność' },
  { key: 'dlugosc', name: 'Długie partie' },
  { key: 'hetman', name: 'Wczesny hetman' },
  { key: 'teoria', name: 'Teoria debiutów' },
];

// Profile postaci.
const PROFILES = {
  puchacz: { agresja: 0.5, gambity: 0.35, celnosc: 0.75, dlugosc: 0.45, hetman: 0.2, teoria: 0.7 },
  kosmo: { agresja: 0.75, gambity: 0.95, celnosc: 0.55, dlugosc: 0.3, hetman: 0.35, teoria: 0.45 },
  borzymir: { agresja: 0.4, gambity: 0.15, celnosc: 0.95, dlugosc: 0.85, hetman: 0.1, teoria: 0.5 },
  blysk: { agresja: 0.7, gambity: 0.3, celnosc: 0.85, dlugosc: 0.45, hetman: 0.25, teoria: 0.55 },
  kasjan: { agresja: 0.6, gambity: 0.2, celnosc: 0.9, dlugosc: 0.6, hetman: 0.1, teoria: 0.85 },
  jezynka: { agresja: 0.3, gambity: 0.1, celnosc: 0.7, dlugosc: 0.95, hetman: 0.6, teoria: 0.15 },
  zgrzyt: { agresja: 0.95, gambity: 0.6, celnosc: 0.3, dlugosc: 0.2, hetman: 0.9, teoria: 0.3 },
};

const WHY = {
  agresja: ['grasz ostro — dużo bić i szachów', 'grasz spokojnie, bez pośpiechu'],
  gambity: ['lubisz gambity i poświęcenia w debiucie', 'nie oddajesz materiału za darmo'],
  celnosc: ['grasz bardzo celnie', 'zdarzają Ci się błędy — jak każdemu'],
  dlugosc: ['Twoje partie są długie — lubisz końcówki', 'kończysz partie szybko'],
  hetman: ['wcześnie wyprowadzasz hetmana', 'trzymasz hetmana w odwodzie'],
  teoria: ['znasz teorię debiutów', 'szybko wychodzisz z teorii — grasz po swojemu'],
};

// Cechy jednej partii (tylko Twoje ruchy).
function gameFeatures(g) {
  let s = C.initialState();
  let mine = 0, sharp = 0, queenEarly = 0, lostPawnsEarly = 0;
  g.moves.forEach((mv, i) => {
    const m = mv.illegal ? mv : C.legalMoves(s, mv.from).find((x) => x.to === mv.to && (x.promo || null) === (mv.promo || null));
    if (!m) return;
    const ns = C.applyMove(s, m);
    if (s.turn === g.myColor) {
      mine++;
      if (m.captured || C.inCheck(ns)) sharp++;
      if (m.piece.t === 'Q' && i < 16) queenEarly = 1;
    }
    s = ns;
    if (i === 15) {
      // Bilans materiału po 8 ruchach: mniej pionów niż przeciwnik = gambit.
      const pawns = (c) => s.board.filter((p) => p && p.t === 'P' && p.c === c).length;
      if (pawns(g.myColor) < pawns(C.opp(g.myColor))) lostPawnsEarly = 1;
    }
  });
  if (!mine) return null;
  const gambit = /gambit/i.test(g.opening || '') ? 1 : lostPawnsEarly;
  return {
    agresja: Math.min(1, (sharp / mine) / 0.35),
    gambity: gambit,
    celnosc: g.accuracy != null ? Math.max(0, Math.min(1, (g.accuracy - 50) / 45)) : null,
    dlugosc: Math.min(1, g.moves.length / 2 / 60),
    hetman: queenEarly,
    teoria: g.openingPly != null ? Math.min(1, g.openingPly / 16) : g.opening ? 0.5 : 0.1,
  };
}

// Wynik: null (za mało partii) albo { coach, similarity, mine: {cechy}, why: [zdania], ranking }.
export function playStyle(history) {
  const games = history.filter((g) => g.myColor && g.moves && g.moves.length >= 10);
  if (games.length < 3) return { needed: 3 - games.length };
  const sum = {}, cnt = {};
  for (const g of games.slice(0, 50)) {
    const f = gameFeatures(g);
    if (!f) continue;
    for (const k in f) {
      if (f[k] == null) continue;
      sum[k] = (sum[k] || 0) + f[k];
      cnt[k] = (cnt[k] || 0) + 1;
    }
  }
  const mine = {};
  FEATURES.forEach(({ key }) => { mine[key] = cnt[key] ? sum[key] / cnt[key] : null; });
  const ranking = COACHES.map((c) => {
    const p = PROFILES[c.id];
    let d = 0, n = 0;
    FEATURES.forEach(({ key }) => {
      if (mine[key] == null) return;
      d += (mine[key] - p[key]) ** 2;
      n++;
    });
    const dist = Math.sqrt(d / Math.max(1, n));
    return { coach: c, similarity: Math.round(Math.max(0, 1 - dist / 0.6) * 100) };
  }).sort((a, b) => b.similarity - a.similarity);
  // Dwie najbardziej wyraźne cechy gracza (najdalej od środka).
  const why = FEATURES
    .filter(({ key }) => mine[key] != null)
    .sort((a, b) => Math.abs(mine[b.key] - 0.5) - Math.abs(mine[a.key] - 0.5))
    .slice(0, 2)
    .map(({ key }) => WHY[key][mine[key] >= 0.5 ? 0 : 1]);
  return { ...ranking[0], mine, why, ranking, games: games.length };
}
