// Auto-debiut: aplikacja gra za gracza ruchy wybranego debiutu.
//  • system (kind 'system') — własne ustawienie, grane niezależnie od przeciwnika (ruchy tylko naszej strony);
//    zatrzymuje się przy szachu, zbiciu, zagrożeniu bierki albo gdy ruch postawiłby bierkę pod bicie.
//  • linia (kind 'line') — teoria: całe sekwencje ruchów obu stron (kilka wariantów odpowiedzi przeciwnika);
//    gramy dalej, dopóki partia zgadza się z którąś linią. Gambity i wymiany są w teorii, więc bez kontroli bić.
// Ruchy w zapisie UCI. Które debiuty są w menu partii, wybiera się w Ustawieniach.
import * as C from './chess';

const sys = (id, name, color, moves) => ({ id, name, color, kind: 'system', moves: moves.split(' ') });
const line = (id, name, color, ...lines) => ({ id, name, color, kind: 'line', lines: lines.map((l) => l.split(' ')) });

export const OPENINGS = [
  // ---------- białe: systemy ----------
  sys('london', 'London System', 'w', 'd2d4 c1f4 e2e3 g1f3 c2c3 f1d3 b1d2 e1g1 h2h3'),
  sys('jobava', 'Jobava London', 'w', 'd2d4 b1c3 c1f4 e2e3 g1f3 f1d3 h2h3 e1g1'),
  sys('kia', "King's Indian Attack", 'w', 'g1f3 g2g3 f1g2 e1g1 d2d3 b1d2 e2e4'),
  sys('colle', 'Colle System', 'w', 'd2d4 g1f3 e2e3 f1d3 c2c3 b1d2 e1g1'),
  sys('stonewall', 'Stonewall Attack', 'w', 'd2d4 e2e3 f1d3 f2f4 g1f3 c2c3 b1d2 e1g1'),
  sys('english', 'English: Botvinnik setup', 'w', 'c2c4 b1c3 g2g3 f1g2 e2e4 d2d3 g1e2 e1g1'),
  sys('reti', 'Réti Opening', 'w', 'g1f3 c2c4 g2g3 f1g2 e1g1 b2b3 c1b2'),
  sys('bird', "Bird's Opening", 'w', 'f2f4 g1f3 e2e3 b2b3 c1b2 f1e2 e1g1'),
  sys('larsen', "Nimzo-Larsen Attack", 'w', 'b2b3 c1b2 e2e3 g1f3 f1e2 e1g1'),
  sys('bongcloud', 'Bongcloud Attack', 'w', 'e2e4 e1e2'),
  // ---------- białe: linie ----------
  line('italian', 'Italian Game', 'w',
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8 f1e1',
    'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c2c3 d7d6 e1g1 e8g8',
    'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8 f1e1',
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8e7 d2d4 d7d6 d4d5'),
  line('friedliver', 'Fried Liver Attack', 'w',
    'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 f6d5 g5f7 e8f7 d1f3 f7e6 b1c3',
    'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 c6a5 c4b5 c7c6 d5c6 b7c6 b5e2'),
  line('evans', 'Evans Gambit', 'w',
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4 c5b4 c2c3 b4a5 d2d4 e5d4 e1g1',
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 b2b4 c5b6 a2a4 a7a6 b1c3'),
  line('ruy', 'Ruy Lopez', 'w',
    'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8 h2h3',
    'e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 e1g1 f6e4 d2d4 e4d6 b5c6 d7c6 d4e5 d6f5 d1d8 e8d8',
    'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6 d7c6 e1g1 f7f6 d2d4',
    'e2e4 e7e5 g1f3 b8c6 f1b5 d7d6 d2d4 c8d7 b1c3 g8f6 e1g1'),
  line('scotch', 'Scotch Game', 'w',
    'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6 e4e5 d8e7 d1e2 f6d5 c2c4',
    'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 f8c5 d4b3 c5b6 a2a4 a7a6 b1c3'),
  line('vienna', 'Vienna Game', 'w',
    'e2e4 e7e5 b1c3 g8f6 f2f4 d7d5 f4e5 f6e4 g1f3 f8e7 d2d4',
    'e2e4 e7e5 b1c3 b8c6 f1c4 g8f6 d2d3 f8c5 f2f4',
    'e2e4 e7e5 b1c3 f8c5 g1f3 d7d6 d2d4'),
  line('kingsgambit', "King's Gambit", 'w',
    'e2e4 e7e5 f2f4 e5f4 g1f3 g7g5 h2h4 g5g4 f3e5',
    'e2e4 e7e5 f2f4 e5f4 g1f3 d7d6 d2d4 g7g5 h2h4',
    'e2e4 e7e5 f2f4 d7d5 e4d5 e5f4 g1f3'),
  line('danish', 'Danish Gambit', 'w',
    'e2e4 e7e5 d2d4 e5d4 c2c3 d4c3 f1c4 c3b2 c1b2',
    'e2e4 e7e5 d2d4 e5d4 c2c3 d7d5 e4d5 d8d5 c3d4'),
  line('opensicilian', 'Open Sicilian', 'w',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1e3 e7e5 d4b3',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6 c1e3 f8g7 f2f3',
    'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5 d4b5 d7d6 c1g5',
    'e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 a7a6 f1d3',
    'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g7g6 b1c3 f8g7 c1e3'),
  line('smithmorra', 'Smith-Morra Gambit', 'w',
    'e2e4 c7c5 d2d4 c5d4 c2c3 d4c3 b1c3 b8c6 g1f3 d7d6 f1c4 e7e6 e1g1',
    'e2e4 c7c5 d2d4 c5d4 c2c3 g8f6 e4e5 f6d5 g1f3'),
  line('qg', "Queen's Gambit", 'w',
    'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3',
    'd2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5 e1g1',
    'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4',
    'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 e7e6 e2e3'),
  line('catalan', 'Catalan Opening', 'w',
    'd2d4 g8f6 c2c4 e7e6 g2g3 d7d5 f1g2 f8e7 g1f3 e8g8 e1g1',
    'd2d4 g8f6 c2c4 e7e6 g2g3 d7d5 f1g2 d5c4 g1f3'),
  line('trompowsky', 'Trompowsky Attack', 'w',
    'd2d4 g8f6 c1g5 f6e4 g5f4 d7d5 e2e3',
    'd2d4 g8f6 c1g5 e7e6 e2e4 h7h6 g5f6 d8f6',
    'd2d4 g8f6 c1g5 d7d5 g5f6 e7f6 e2e3'),
  line('advancecaro', 'Caro-Kann: Advance', 'w',
    'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5 c1e3'),
  line('advancefrench', 'French: Advance', 'w',
    'e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6 a2a3'),

  // ---------- czarne: systemy ----------
  sys('kid', "King's Indian Defense", 'b', 'g8f6 g7g6 f8g7 e8g8 d7d6'),
  sys('hippo', 'Hippopotamus', 'b', 'g7g6 f8g7 e7e6 d7d6 b7b6 c8b7 g8e7 b8d7 a7a6 h7h6'),
  sys('modern', 'Modern Defense', 'b', 'g7g6 f8g7 d7d6 g8f6 e8g8 c7c6'),
  sys('dutchstone', 'Dutch: Stonewall', 'b', 'f7f5 e7e6 g8f6 d7d5 c7c6 f8d6 e8g8'),
  sys('blacklondon', 'London for Black', 'b', 'd7d5 g8f6 c8f5 e7e6 f8d6 c7c6 b8d7 e8g8'),
  sys('owen', "Owen's Defense", 'b', 'b7b6 c8b7 e7e6 g8f6 f8e7 e8g8'),
  // ---------- czarne: linie ----------
  line('najdorf', 'Sicilian: Najdorf', 'b',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1e3 e7e5 d4b3 c8e6',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1g5 e7e6',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 f1e2 e7e5',
    'e2e4 c7c5 g1f3 d7d6 f1b5 c8d7 b5d7 d8d7',
    'e2e4 c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7 d2d3 d7d6',
    'e2e4 c7c5 c2c3 g8f6 e4e5 f6d5 d2d4 c5d4 g1f3 b8c6'),
  line('dragon', 'Sicilian: Dragon', 'b',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6 c1e3 f8g7 f2f3 e8g8 d1d2 b8c6',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6 f1e2 f8g7 e1g1 e8g8'),
  line('french', 'French Defense', 'b',
    'e2e4 e7e6 d2d4 d7d5 b1c3 f8b4 e4e5 c7c5 a2a3 b4c3 b2c3 g8e7',
    'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7 e4e5 f6d7',
    'e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6',
    'e2e4 e7e6 d2d4 d7d5 e4d5 e6d5 g1f3 g8f6',
    'e2e4 e7e6 d2d4 d7d5 b1d2 c7c5 g1f3 b8c6'),
  line('caro', 'Caro-Kann Defense', 'b',
    'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 h2h4 h7h6',
    'e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5',
    'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 f1d3 b8c6 c2c3 g8f6',
    'e2e4 c7c6 d2d4 d7d5 b1d2 d5e4 d2e4 c8f5',
    'e2e4 c7c6 b1c3 d7d5 g1f3 c8g4'),
  line('scandi', 'Scandinavian Defense', 'b',
    'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3 c8f5',
    'e2e4 d7d5 e4d5 d8d5 g1f3 g8f6 d2d4 c8g4',
    'e2e4 d7d5 e4e5 c8f5 d2d4 e7e6'),
  line('alekhine', "Alekhine's Defense", 'b',
    'e2e4 g8f6 e4e5 f6d5 d2d4 d7d6 g1f3 c8g4 f1e2 e7e6',
    'e2e4 g8f6 b1c3 d7d5 e4d5 f6d5'),
  line('pirc', 'Pirc Defense', 'b',
    'e2e4 d7d6 d2d4 g8f6 b1c3 g7g6 g1f3 f8g7 f1e2 e8g8',
    'e2e4 d7d6 d2d4 g8f6 b1c3 g7g6 f2f4 f8g7 g1f3 e8g8'),
  line('berlin', 'Berlin Defense', 'b',
    'e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 e1g1 f6e4 d2d4 e4d6 b5c6 d7c6 d4e5 d6f5 d1d8 e8d8',
    'e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 d2d3 f8c5',
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6',
    'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6'),
  line('twoknights', 'Two Knights Defense', 'b',
    'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 f3g5 d7d5 e4d5 c6a5 c4b5 c7c6 d5c6 b7c6',
    'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8',
    'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d4 e5d4 e1g1 f6e4'),
  line('petrov', 'Petrov Defense', 'b',
    'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5 f1d3',
    'e2e4 e7e5 g1f3 g8f6 d2d4 f6e4 f1d3 d7d5'),
  line('stafford', 'Stafford Gambit', 'b',
    'e2e4 e7e5 g1f3 g8f6 f3e5 b8c6 e5c6 d7c6 d2d3 f8c5',
    'e2e4 e7e5 g1f3 g8f6 f3e5 b8c6 e5c6 d7c6 b1c3 f8c5'),
  line('qgd', "Queen's Gambit Declined", 'b',
    'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3 h7h6',
    'd2d4 d7d5 c2c4 e7e6 g1f3 g8f6 b1c3 f8e7',
    'd2d4 d7d5 g1f3 g8f6 c2c4 e7e6',
    'd2d4 d7d5 c1f4 g8f6 e2e3 e7e6 g1f3 c7c5'),
  line('slav', 'Slav Defense', 'b',
    'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5',
    'd2d4 d7d5 c2c4 c7c6 b1c3 g8f6 e2e3 e7e6',
    'd2d4 d7d5 c2c4 c7c6 c4d5 c6d5 b1c3 g8f6'),
  line('nimzo', 'Nimzo-Indian Defense', 'b',
    'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5',
    'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 d1c2 e8g8 a2a3 b4c3 c2c3',
    'd2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8a6'),
  line('grunfeld', 'Grünfeld Defense', 'b',
    'd2d4 g8f6 c2c4 g7g6 b1c3 d7d5 c4d5 f6d5 e2e4 d5c3 b2c3 f8g7',
    'd2d4 g8f6 c2c4 g7g6 g1f3 f8g7 g2g3 d7d5'),
  line('benoni', 'Modern Benoni', 'b',
    'd2d4 g8f6 c2c4 c7c5 d4d5 e7e6 b1c3 e6d5 c4d5 d7d6 e2e4 g7g6'),
  line('budapest', 'Budapest Gambit', 'b',
    'd2d4 g8f6 c2c4 e7e5 d4e5 f6g4 g1f3 f8c5 e2e3 b8c6',
    'd2d4 g8f6 c2c4 e7e5 d4e5 f6g4 c1f4 b8c6 g1f3 f8b4'),
  line('dutchleningrad', 'Dutch: Leningrad', 'b',
    'd2d4 f7f5 g2g3 g8f6 f1g2 g7g6 g1f3 f8g7 e1g1 e8g8',
    'd2d4 f7f5 c2c4 g8f6 g2g3 g7g6 f1g2 f8g7'),
  line('englund', 'Englund Gambit', 'b',
    'd2d4 e7e5 d4e5 b8c6 g1f3 d8e7 c1f4 e7b4 f4d2 b4b2',
    'd2d4 e7e5 d4e5 b8c6 g1f3 d8e7 d1d5 f7f6'),
];

// Domyślnie w menu partii (zanim ktoś zmieni w Ustawieniach).
export const DEFAULT_AUTO = ['london', 'kia', 'italian', 'qg', 'kid', 'hippo', 'najdorf', 'caro'];
// Wybór z Ustawień (App ustawia go przy każdej zmianie ustawień).
let chosen = null;
export const setAutoOpenings = (ids) => { chosen = ids || null; };
export const enabledOpenings = () => {
  const set = new Set(chosen || DEFAULT_AUTO);
  return OPENINGS.filter((o) => set.has(o.id));
};

const sqIdx = (n) => (8 - Number(n[1])) * 8 + 'abcdefgh'.indexOf(n[0]);

// Następny ruch auto-debiutu: { move } | { stop: 'check'|'capture'|'threat'|'unsafe'|'blocked'|'offbook' } | { done: true }.
// played = ruchy partii w UCI (od początku), oppCaptured = przeciwnik właśnie coś zbił.
export function autoMove(s, op, played, oppCaptured) {
  const col = s.turn;
  if (op.kind === 'line') {
    let next = null, matched = false;
    for (const l of op.lines) {
      if (played.length > l.length || !played.every((u, i) => u === l[i])) continue;
      matched = true;
      if (played.length < l.length) { next = l[played.length]; break; }
    }
    if (!matched) return { stop: 'offbook' };
    if (!next) return { done: true };
    const m = C.moveFromUci(s, next);
    return m ? { move: m } : { stop: 'blocked' };
  }
  // System: przeciwnik właśnie coś zbił — trzeba odbić albo pomyśleć.
  if (oppCaptured) return { stop: 'capture' };
  if (C.inCheck(s)) return { stop: 'check' };
  if (C.hangingPieces(s, col).length) return { stop: 'threat' };
  const init = C.initialState().board;
  for (const uci of op.moves) {
    const from = sqIdx(uci.slice(0, 2)), to = sqIdx(uci.slice(2, 4));
    const t = init[from].t, there = s.board[to];
    if (there && there.c === col && there.t === t) continue; // już zagrany
    const here = s.board[from];
    if (!here || here.c !== col || here.t !== t) continue; // tej bierki już tu nie ma (wymieniona) — pomijamy
    const m = C.moveFromUci(s, uci);
    if (!m) return { stop: 'blocked' };
    if (C.hangingPieces(C.applyMove(s, m), col).length) return { stop: 'unsafe' };
    return { move: m };
  }
  return { done: true };
}
