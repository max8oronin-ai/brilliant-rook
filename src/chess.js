// Silnik szachowy: pełne zasady (roszady, bicie w przelocie, promocja, mat, pat, remisy).
export const FILES = 'abcdefgh';
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const RK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
export const VALUES = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

let nextId = 1;

// Warianty gry. Stan partii ma pole `variant`; zasady różnią się tylko tym, co opisano przy wariancie.
export const VARIANTS = [
  { id: 'standard', name: 'Klasyczne', icon: '♟️', desc: 'Zwykłe szachy.' },
  { id: 'chess960', name: 'Chess960', icon: '🎲', desc: 'Figury w ostatnim rzędzie ustawione losowo (960 ustawień). Koniec z wkuwaniem debiutów.' },
  { id: 'koth', name: 'Król Wzgórza', icon: '⛰️', desc: 'Wygrywa też ten, kto pierwszy wprowadzi króla na środek planszy (d4, e4, d5, e5).' },
  { id: 'threecheck', name: 'Trzy szachy', icon: '3️⃣', desc: 'Wygrywa też ten, kto pierwszy da przeciwnikowi trzy szachy.' },
  { id: 'fog', name: 'Mgła wojny', icon: '🌁', local: true, desc: 'Widzisz tylko pola, na które mogą ruszyć się Twoje bierki. Nie ma szachów ani mata — wygrywa ten, kto zbije króla.' },
];
// Warianty dostępne w grze online (mgła wojny działa tylko na jednym urządzeniu i z komputerem).
export const ONLINE_VARIANTS = VARIANTS.filter((v) => !v.local);
export const variantById = (id) => VARIANTS.find((v) => v.id === id) || VARIANTS[0];
export const HILL = [27, 28, 35, 36]; // d5, e5, d4, e4
const STD_CF = { kf: 4, K: 7, Q: 0 }; // kolumny: król, wieża od strony króla, wieża od strony hetmana

// Ustawienie Chess960 o numerze 0–959 (numeracja Scharnagla; 518 = zwykłe ustawienie).
export function back960(n) {
  const r = Array(8).fill(null);
  const free = () => r.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
  r[2 * (n % 4) + 1] = 'B'; n = Math.floor(n / 4);
  r[2 * (n % 4)] = 'B'; n = Math.floor(n / 4);
  r[free()[n % 6]] = 'Q'; n = Math.floor(n / 6);
  const KN = ['01', '02', '03', '04', '12', '13', '14', '23', '24', '34'][n];
  const f = free();
  r[f[+KN[0]]] = 'N'; r[f[+KN[1]]] = 'N';
  const [a, k, h] = free();
  r[a] = 'R'; r[k] = 'K'; r[h] = 'R';
  return r.join('');
}
export const random960 = () => Math.floor(Math.random() * 960);

// Pole 0 = a8, pole 63 = h1. Każda bierka ma stałe id (potrzebne do animacji).
// variant: id wariantu; pos: numer ustawienia Chess960 (bez niego — losowe).
export function initialState(variant = 'standard', pos) {
  const b = Array(64).fill(null);
  const v = variantById(variant).id;
  const back = v === 'chess960' ? back960(pos == null ? random960() : pos) : 'RNBQKBNR';
  for (let c = 0; c < 8; c++) {
    b[c] = { c: 'b', t: back[c], id: nextId++ };
    b[8 + c] = { c: 'b', t: 'P', id: nextId++ };
    b[48 + c] = { c: 'w', t: 'P', id: nextId++ };
    b[56 + c] = { c: 'w', t: back[c], id: nextId++ };
  }
  const cf = v === 'chess960' ? { kf: back.indexOf('K'), Q: back.indexOf('R'), K: back.lastIndexOf('R') } : STD_CF;
  const s = { board: b, turn: 'w', castle: { wK: true, wQ: true, bK: true, bQ: true }, ep: -1, half: 0, full: 1, variant: v, cf };
  if (v === 'threecheck') s.checks = { w: 0, b: 0 };
  return s;
}

// Fora: jedna strona zaczyna bez bierki. odds = { color: 'w'|'b', piece: id z ODDS }.
export const ODDS = [
  { id: 'none', name: 'Bez fory', short: '—' },
  { id: 'P', name: 'Bez piona f', short: '−♟', sq: 5 },
  { id: 'N', name: 'Bez skoczka', short: '−♞', sq: 1 },
  { id: 'R', name: 'Bez wieży', short: '−♜', sq: 0 },
  { id: 'Q', name: 'Bez hetmana', short: '−♛', sq: 3 },
];
export const oddsById = (id) => ODDS.find((o) => o.id === id) || ODDS[0];
// Pozycja startowa partii: wariant, ustawienie Chess960 i fora (tylko w zwykłych szachach).
export function startState(start) {
  const s = initialState(start && start.variant, start && start.pos);
  const o = start && start.odds && oddsById(start.odds.piece);
  if (!o || !o.sq || s.variant === 'chess960') return s;
  const col = start.odds.color;
  const row = o.id === 'P' ? (col === 'w' ? 48 : 8) : col === 'w' ? 56 : 0;
  s.board[row + o.sq] = null;
  if (o.id === 'R') s.castle = { ...s.castle, [col + 'Q']: false };
  return s;
}
// Ruch z zapisu SAN (np. "Nf3", "exd5", "O-O", "e8=Q+") — do słynnych partii.
export function moveFromSAN(s, san) {
  const clean = (x) => x.replace(/[+#!?]/g, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O');
  const want = clean(san.trim());
  return allLegal(s).find((m) => clean(toSAN(s, m)) === want) || null;
}

const cfOf = (s) => s.cf || STD_CF;
// Pola końcowe roszady (takie same w Chess960): król na g/c, wieża na f/d.
const castleTargets = (row, side) => ({ king: row + (side === 'K' ? 6 : 2), rook: row + (side === 'K' ? 5 : 3) });

export const opp = (col) => (col === 'w' ? 'b' : 'w');
export const sqName = (i) => FILES[i & 7] + (8 - (i >> 3));
export const kingSq = (b, col) => b.findIndex((p) => p && p.c === col && p.t === 'K');

export function isAttacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const is = (rr, cc, types) => {
    if (!inB(rr, cc)) return false;
    const p = b[rr * 8 + cc];
    return !!p && p.c === by && types.includes(p.t);
  };
  const pr = by === 'w' ? r + 1 : r - 1;
  if (is(pr, c - 1, 'P') || is(pr, c + 1, 'P')) return true;
  for (const [dr, dc] of KN) if (is(r + dr, c + dc, 'N')) return true;
  for (const [dr, dc] of KG) if (is(r + dr, c + dc, 'K')) return true;
  const slide = (dirs, types) => {
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (inB(rr, cc)) {
        const p = b[rr * 8 + cc];
        if (p) {
          if (p.c === by && types.includes(p.t)) return true;
          break;
        }
        rr += dr; cc += dc;
      }
    }
    return false;
  };
  return slide(RK, 'RQ') || slide(BS, 'BQ');
}

// W mgle wojny nie ma szachów (gracz i tak nie wie, czy jego król jest atakowany).
export const inCheck = (s, col = s.turn) => s.variant !== 'fog' && kingSq(s.board, col) >= 0 && isAttacked(s.board, kingSq(s.board, col), opp(col));

function pseudo(s, from) {
  const b = s.board, p = b[from];
  if (!p || p.c !== s.turn) return [];
  const col = p.c, enemy = opp(col), r = from >> 3, c = from & 7, out = [];
  const add = (to, x = {}) => out.push({ from, to, piece: p, captured: b[to], ...x });

  if (p.t === 'P') {
    const dir = col === 'w' ? -1 : 1, start = col === 'w' ? 6 : 1, lastR = col === 'w' ? 0 : 7;
    const r1 = r + dir;
    const pawnAdd = (to) => {
      if (to >> 3 === lastR) for (const pr of 'QRBN') add(to, { promo: pr });
      else add(to);
    };
    if (inB(r1, c) && !b[r1 * 8 + c]) {
      pawnAdd(r1 * 8 + c);
      if (r === start && !b[(r + 2 * dir) * 8 + c]) add((r + 2 * dir) * 8 + c, { flag: 'double' });
    }
    for (const dc of [-1, 1]) {
      if (!inB(r1, c + dc)) continue;
      const to = r1 * 8 + c + dc;
      if (b[to] && b[to].c === enemy) pawnAdd(to);
      else if (to === s.ep) add(to, { flag: 'ep', captured: b[r * 8 + c + dc] });
    }
  } else if (p.t === 'N' || p.t === 'K') {
    for (const [dr, dc] of p.t === 'N' ? KN : KG) {
      const rr = r + dr, cc = c + dc;
      if (!inB(rr, cc)) continue;
      const q = b[rr * 8 + cc];
      if (!q || q.c === enemy) add(rr * 8 + cc);
    }
    if (p.t === 'K') {
      // Roszada — ogólnie, także dla Chess960: król kończy na g/c, wieża na f/d; pola na drodze króla
      // i wieży muszą być wolne (poza nimi samymi), a król nie może przechodzić przez szachowane pola.
      // Mgła wojny: nie ma szachów, więc roszada nie sprawdza atakowanych pól.
      const fog = s.variant === 'fog';
      const cf = cfOf(s), row = col === 'w' ? 56 : 0, home = row + cf.kf;
      if (from === home && (fog || !isAttacked(b, home, enemy))) {
        for (const side of ['K', 'Q']) {
          if (!s.castle[col + side]) continue;
          const rookSq = row + cf[side];
          const rk = b[rookSq];
          if (!rk || rk.t !== 'R' || rk.c !== col) continue;
          const t = castleTargets(row, side);
          const span = (a, z) => { const out = []; for (let i = Math.min(a, z); i <= Math.max(a, z); i++) out.push(i); return out; };
          const need = new Set([...span(home, t.king), ...span(rookSq, t.rook)]);
          if ([...need].some((i) => i !== home && i !== rookSq && b[i])) continue;
          if (!fog && span(home, t.king).some((i) => i !== home && isAttacked(b, i, enemy))) continue;
          // W Chess960 ruch roszady to „król bije własną wieżę” (tak zapisuje go też Stockfish).
          add(s.variant === 'chess960' ? rookSq : t.king, { flag: side, captured: null });
        }
      }
    }
  } else {
    const dirs = p.t === 'R' ? RK : p.t === 'B' ? BS : [...RK, ...BS];
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (inB(rr, cc)) {
        const q = b[rr * 8 + cc];
        if (q) { if (q.c === enemy) add(rr * 8 + cc); break; }
        add(rr * 8 + cc);
        rr += dr; cc += dc;
      }
    }
  }
  return out;
}

// Pola dla premove'u (ruch zaplanowany w czasie tury przeciwnika): zasięg bierki bez patrzenia
// na blokujące bierki (przeciwnik zdąży jeszcze coś zmienić). Legalność sprawdzamy dopiero przy wykonaniu.
export function premoveTargets(board, from, variant) {
  const p = board[from];
  if (!p) return [];
  const r = from >> 3, c = from & 7, out = [];
  const add = (rr, cc) => { if (inB(rr, cc)) out.push({ from, to: rr * 8 + cc }); };
  if (p.t === 'P') {
    const dir = p.c === 'w' ? -1 : 1;
    add(r + dir, c);
    if (r === (p.c === 'w' ? 6 : 1)) add(r + 2 * dir, c);
    add(r + dir, c - 1);
    add(r + dir, c + 1);
  } else if (p.t === 'N' || p.t === 'K') {
    for (const [dr, dc] of p.t === 'N' ? KN : KG) add(r + dr, c + dc);
    const home = p.c === 'w' ? 60 : 4;
    if (p.t === 'K' && from === home && variant !== 'chess960') { out.push({ from, to: home + 2 }); out.push({ from, to: home - 2 }); }
    // Chess960: roszada = król na pole własnej wieży (z ostatniego rzędu).
    const row = p.c === 'w' ? 56 : 0;
    if (p.t === 'K' && variant === 'chess960' && from >> 3 === row >> 3) {
      for (let i = row; i < row + 8; i++) if (board[i] && board[i].c === p.c && board[i].t === 'R') out.push({ from, to: i, castle: true });
    }
  } else {
    const dirs = p.t === 'R' ? RK : p.t === 'B' ? BS : [...RK, ...BS];
    for (const [dr, dc] of dirs) for (let k = 1; k < 8; k++) add(r + dr * k, c + dc * k);
  }
  // Na własne bierki też można (mogą zostać zbite albo się ruszyć) — z wyjątkiem króla.
  return out.filter((m) => m.castle || !(board[m.to] && board[m.to].c === p.c && board[m.to].t === 'K'));
}

export function applyMove(s, m) {
  const b = s.board.slice();
  const p = b[m.from];
  const cf = cfOf(s);
  if (m.flag === 'K' || m.flag === 'Q') {
    const row = p.c === 'w' ? 56 : 0;
    const rookSq = row + cf[m.flag];
    const rook = s.board[rookSq];
    const t = castleTargets(row, m.flag);
    b[m.from] = null;
    b[rookSq] = null;
    b[t.king] = p;
    b[t.rook] = rook;
  } else {
    b[m.from] = null;
    if (m.flag === 'ep') b[(m.from >> 3) * 8 + (m.to & 7)] = null;
    b[m.to] = m.promo ? { ...p, t: m.promo } : p;
  }
  const castle = { ...s.castle };
  if (p.t === 'K') { castle[p.c + 'K'] = false; castle[p.c + 'Q'] = false; }
  for (const sq of [m.from, m.to]) {
    if (sq === 56 + cf.K) castle.wK = false;
    if (sq === 56 + cf.Q) castle.wQ = false;
    if (sq === cf.K) castle.bK = false;
    if (sq === cf.Q) castle.bQ = false;
  }
  const ns = {
    board: b,
    turn: opp(s.turn),
    castle,
    ep: m.flag === 'double' ? (m.from + m.to) / 2 : -1,
    half: p.t === 'P' || m.captured ? 0 : s.half + 1,
    full: s.full + (s.turn === 'b' ? 1 : 0),
    variant: s.variant || 'standard',
    cf,
  };
  if (s.checks) {
    // Trzy szachy: liczymy szachy dane przez stronę, która właśnie się ruszyła.
    const gave = isAttacked(b, kingSq(b, opp(p.c)), p.c);
    ns.checks = gave ? { ...s.checks, [p.c]: s.checks[p.c] + 1 } : s.checks;
  }
  return ns;
}

export function legalMoves(s, from) {
  // Mgła wojny: wolno wszystko, także zostawić króla pod biciem.
  if (s.variant === 'fog') return pseudo(s, from);
  return pseudo(s, from).filter((m) => {
    const ns = applyMove(s, m);
    return !isAttacked(ns.board, kingSq(ns.board, s.turn), ns.turn);
  });
}

export function allLegal(s) {
  let out = [];
  for (let i = 0; i < 64; i++) if (s.board[i] && s.board[i].c === s.turn) out = out.concat(legalMoves(s, i));
  return out;
}

export function toSAN(s, m) {
  let str;
  if (m.flag === 'K') str = 'O-O';
  else if (m.flag === 'Q') str = 'O-O-O';
  else if (m.piece.t === 'P') {
    str = (m.captured ? FILES[m.from & 7] + 'x' : '') + sqName(m.to) + (m.promo ? '=' + m.promo : '');
  } else {
    str = m.piece.t;
    const others = allLegal(s).filter((o) => o.piece.t === m.piece.t && o.to === m.to && o.from !== m.from);
    if (others.length) {
      const sameFile = others.some((o) => (o.from & 7) === (m.from & 7));
      const sameRank = others.some((o) => o.from >> 3 === m.from >> 3);
      if (!sameFile) str += FILES[m.from & 7];
      else if (!sameRank) str += 8 - (m.from >> 3);
      else str += sqName(m.from);
    }
    str += (m.captured ? 'x' : '') + sqName(m.to);
  }
  const ns = applyMove(s, m);
  if (inCheck(ns)) str += allLegal(ns).length ? '+' : '#';
  return str;
}

export const positionKey = (s) =>
  s.board.map((p) => (p ? p.c + p.t : '.')).join('') + s.turn + JSON.stringify(s.castle) + s.ep + (s.checks ? JSON.stringify(s.checks) : '');

export function insufficient(b) {
  const ps = b.filter((p) => p && p.t !== 'K');
  if (ps.length === 0) return true;
  return ps.length === 1 && (ps[0].t === 'B' || ps[0].t === 'N');
}

// Wygrana według zasad wariantu (król na wzgórzu / trzeci szach) — sprawdzana dla strony, która się ruszyła.
export function variantWin(s) {
  const mover = opp(s.turn);
  if (s.variant === 'koth' && HILL.includes(kingSq(s.board, mover))) {
    return { result: mover === 'w' ? '1-0' : '0-1', reason: 'Król na wzgórzu' };
  }
  if (s.variant === 'threecheck' && s.checks && s.checks[mover] >= 3) {
    return { result: mover === 'w' ? '1-0' : '0-1', reason: 'Trzeci szach' };
  }
  if (s.variant === 'fog' && kingSq(s.board, s.turn) < 0) {
    return { result: mover === 'w' ? '1-0' : '0-1', reason: 'Król zbity' };
  }
  return null;
}

// Mgła wojny: pola widoczne dla gracza `col` — jego bierki i wszystkie pola, na które mogą się ruszyć
// (plus pole tuż przed pionem, żeby było widać, co go blokuje).
export function visibleSquares(s, col) {
  const vis = new Set();
  const t = { ...s, turn: col, ep: col === s.turn ? s.ep : -1 };
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p || p.c !== col) continue;
    vis.add(i);
    if (p.t === 'P') {
      const f = i + (col === 'w' ? -8 : 8);
      if (f >= 0 && f < 64) vis.add(f);
    }
    for (const m of pseudo(t, i)) {
      vis.add(m.to);
      if (m.flag === 'ep') vis.add((m.from >> 3) * 8 + (m.to & 7));
    }
  }
  return vis;
}

// Mgła wojny — uczciwy komputer. Widzi tylko to, co widziałby gracz, i pamięta, gdzie ostatnio widział
// bierki przeciwnika (mem: { id: { sq, t } }). Zwraca pozycję „wyobrażoną” (FEN dla Stockfisha) i nową pamięć.
// Na starcie pamięć = ustawienie początkowe przeciwnika (fogMemory).
export const fogMemory = (s, col) => {
  const mem = {};
  s.board.forEach((p, i) => { if (p && p.c !== col) mem[p.id] = { sq: i, t: p.t }; });
  return mem;
};
export function fogBelief(s, col, mem) {
  const enemy = opp(col);
  const vis = visibleSquares(s, col);
  const alive = new Set(s.board.filter((p) => p && p.c === enemy).map((p) => p.id));
  const m = {};
  // Stare wspomnienia zostają, dopóki pole jest niewidoczne (jeśli je widać, a bierki tam nie ma — przeszła gdzie indziej).
  for (const [id, e] of Object.entries(mem)) if (alive.has(Number(id)) && !vis.has(e.sq)) m[id] = e;
  for (const i of vis) { const p = s.board[i]; if (p && p.c === enemy) m[p.id] = { sq: i, t: p.t }; }
  const b = Array(64).fill(null);
  s.board.forEach((p, i) => { if (p && p.c === col) b[i] = p; });
  let king = null;
  for (const [id, e] of Object.entries(m)) {
    if (b[e.sq]) continue;
    if (e.t === 'K') { king = e.sq; continue; }
    b[e.sq] = { c: enemy, t: e.t, id: Number(id) };
  }
  // Król przeciwnika musi być na planszy, nie pod biciem i nie obok naszego króla (inaczej Stockfish nie przyjmie pozycji).
  const myK = kingSq(b, col);
  const near = (a, z) => Math.max(Math.abs((a >> 3) - (z >> 3)), Math.abs((a & 7) - (z & 7))) <= 1;
  const okK = (sq) => sq >= 0 && !b[sq] && !vis.has(sq) && !near(sq, myK) && !isAttacked(b, sq, col);
  if (king == null || !okK(king)) {
    const from = king != null ? king : enemy === 'w' ? 60 : 4;
    const dist = (sq) => Math.max(Math.abs((sq >> 3) - (from >> 3)), Math.abs((sq & 7) - (from & 7)));
    king = [...Array(64).keys()].filter(okK).sort((x, y) => dist(x) - dist(y))[0];
    if (king == null) king = [...Array(64).keys()].find((sq) => !b[sq] && !near(sq, myK));
  }
  b[king] = { c: enemy, t: 'K', id: -1 };
  // Piony przeciwnika nie mogą stać w pierwszym/ostatnim rzędzie.
  for (let i = 0; i < 64; i++) if (b[i] && b[i].c === enemy && b[i].t === 'P' && (i < 8 || i >= 56)) b[i] = null;
  const castle = { wK: false, wQ: false, bK: false, bQ: false };
  castle[col + 'K'] = s.castle[col + 'K'];
  castle[col + 'Q'] = s.castle[col + 'Q'];
  const fen = toFEN({ board: b, turn: col, castle, ep: -1, half: s.half, full: s.full, variant: 'standard', cf: STD_CF });
  return { fen, mem: m };
}

// Mgła wojny: ruch zbijający króla przeciwnika (jeśli jest).
export const kingCapture = (s) => (s.variant === 'fog' ? allLegal(s).find((m) => m.captured && m.captured.t === 'K') || null : null);

export function gameStatus(s, repetitions) {
  const vw = variantWin(s);
  if (vw) return vw;
  if (!allLegal(s).length) {
    return inCheck(s)
      ? { result: s.turn === 'w' ? '0-1' : '1-0', reason: 'Szach-mat' }
      : { result: '½-½', reason: 'Pat' };
  }
  if (s.half >= 100) return { result: '½-½', reason: 'Zasada 50 ruchów' };
  // W Królu Wzgórza sam król może jeszcze wygrać, a w Trzech szachach skoczek czy goniec dają szachy.
  const canWinBare = s.variant === 'koth' || s.variant === 'threecheck';
  if (!canWinBare && insufficient(s.board)) return { result: '½-½', reason: 'Niewystarczający materiał' };
  if (canWinBare && s.board.every((p) => !p || p.t === 'K') && s.variant === 'threecheck') return { result: '½-½', reason: 'Niewystarczający materiał' };
  if (repetitions >= 3) return { result: '½-½', reason: 'Trzykrotne powtórzenie' };
  return null;
}

// Bierki danego koloru, które zostały zbite.
export function capturedOf(board, col) {
  const start = { Q: 1, R: 2, B: 2, N: 2, P: 8 };
  for (const p of board) if (p && p.c === col && start[p.t] !== undefined) start[p.t]--;
  const out = [];
  for (const t of 'QRBNP') for (let i = 0; i < Math.max(0, start[t]); i++) out.push(t);
  return out;
}

// Zapis pozycji w standardzie FEN (potrzebny silnikowi Stockfish).
export function toFEN(s) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let row = '', empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = s.board[r * 8 + c];
      if (!p) { empty++; continue; }
      if (empty) { row += empty; empty = 0; }
      row += p.c === 'w' ? p.t : p.t.toLowerCase();
    }
    rows.push(row + (empty || ''));
  }
  let cs;
  if (s.variant === 'chess960') {
    // Shredder-FEN: zamiast KQkq litery kolumn wież (np. HAha) — tak rozumie to Stockfish w trybie Chess960.
    const cf = cfOf(s), F = FILES.toUpperCase();
    cs = (s.castle.wK ? F[cf.K] : '') + (s.castle.wQ ? F[cf.Q] : '') + (s.castle.bK ? FILES[cf.K] : '') + (s.castle.bQ ? FILES[cf.Q] : '');
  } else {
    cs = (s.castle.wK ? 'K' : '') + (s.castle.wQ ? 'Q' : '') + (s.castle.bK ? 'k' : '') + (s.castle.bQ ? 'q' : '');
  }
  return `${rows.join('/')} ${s.turn} ${cs || '-'} ${s.ep >= 0 ? sqName(s.ep) : '-'} ${s.half} ${s.full}`;
}

export function fromFEN(fen) {
  const [placement, turn, csRaw = '-', ep, half, full] = fen.trim().split(/\s+/);
  const b = Array(64).fill(null);
  const rows = placement.split('/');
  if (rows.length !== 8) throw new Error('Zły FEN');
  rows.forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) c += Number(ch);
      else {
        const t = ch.toUpperCase();
        if (!'KQRBNP'.includes(t) || c > 7) throw new Error('Zły FEN');
        b[r * 8 + c++] = { c: ch === t ? 'w' : 'b', t, id: nextId++ };
      }
    }
  });
  const epSq = ep && ep !== '-' ? (8 - Number(ep[1])) * 8 + FILES.indexOf(ep[0]) : -1;
  const base = { board: b, turn: turn === 'b' ? 'b' : 'w', ep: epSq, half: Number(half) || 0, full: Number(full) || 1 };
  if (/[A-Ha-h]/.test(csRaw)) {
    // Shredder-FEN → Chess960: kolumny wież z liter, kolumna króla z planszy.
    // Kolumnę króla bierzemy od strony, która ma jeszcze prawo do roszady (jej król stoi w swoim rzędzie).
    const wk = kingSq(b, 'w'), bk = kingSq(b, 'b');
    const kf = /[A-H]/.test(csRaw) ? wk & 7 : bk & 7;
    const cf = { kf, K: 7, Q: 0 };
    const castle = { wK: false, wQ: false, bK: false, bQ: false };
    for (const ch of csRaw) {
      const f = FILES.indexOf(ch.toLowerCase());
      if (f < 0) continue;
      const side = f > kf ? 'K' : 'Q';
      cf[side] = f;
      castle[(ch === ch.toUpperCase() ? 'w' : 'b') + side] = true;
    }
    return { ...base, castle, variant: 'chess960', cf };
  }
  const castle = { wK: csRaw.includes('K'), wQ: csRaw.includes('Q'), bK: csRaw.includes('k'), bQ: csRaw.includes('q') };
  return { ...base, castle, variant: 'standard', cf: STD_CF };
}

// Ruch komputera w Królu Wzgórza / Trzech szachach. Stockfish zna tylko zwykłe szachy, więc:
// 1) jeśli jest ruch wygrywający od razu według zasad wariantu — gramy go,
// 2) jeśli ruch silnika pozwala przeciwnikowi wygrać w następnym ruchu — wybieramy bezpieczny ruch.
export function variantBotMove(s, engineMove) {
  if (s.variant === 'fog') {
    // Mgła wojny: zbicie króla zawsze; gdy silnik nie dał ruchu (np. „mat” w zwykłych zasadach) — najlepsze bicie.
    const kill = kingCapture(s);
    if (kill) return kill;
    if (engineMove) return engineMove;
    const legal = allLegal(s);
    const score = (m) => (m.captured ? VALUES[m.captured.t] * 2 : 0) + Math.random();
    return legal.sort((a, b) => score(b) - score(a))[0] || null;
  }
  if (s.variant !== 'koth' && s.variant !== 'threecheck') return engineMove;
  const legal = allLegal(s);
  const win = legal.find((m) => variantWin(applyMove(s, m)));
  if (win) return win;
  const losesNext = (m) => {
    const ns = applyMove(s, m);
    return allLegal(ns).some((r) => variantWin(applyMove(ns, r)));
  };
  if (engineMove && !losesNext(engineMove)) return engineMove;
  const safe = legal.filter((m) => !losesNext(m));
  if (!safe.length) return engineMove || legal[0];
  // Wśród bezpiecznych: najpierw bicia i szachy, potem cokolwiek.
  const score = (m) => (m.captured ? VALUES[m.captured.t] * 2 : 0) + (inCheck(applyMove(s, m)) ? 1.5 : 0) + Math.random();
  return safe.sort((a, b) => score(b) - score(a))[0];
}

// „Rex Bluff”: nielegalny ruch, który i tak przechodzi. Dwa rodzaje:
//  • skok — wieża/goniec/hetman przelatuje przez inne bierki, a figura (nie skoczek) skacze jak skoczek;
//  • zjadanie własnej bierki — figura „bije” swoją bierkę (to osłabia Rexa, jak w filmikach).
// Bez promocji i bez dalekich teleportów. Nie bije króla, nie zostawia własnego króla pod szachem,
// pionki się nie ruszają (poza zjedzeniem swojej bierki po skosie do przodu).
// Ruchy mają flagę illegal (analiza i oceny je przepuszczają). Zwraca { jumps, own }: [{ m, score }].
function chaosPool(s) {
  const col = s.turn, b = s.board;
  const legal = new Set(allLegal(s).map((m) => m.from * 64 + m.to));
  const jumps = [], own = [];
  const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  for (let from = 0; from < 64; from++) {
    const p = b[from];
    if (!p || p.c !== col || p.t === 'K') continue;
    const r = from >> 3, c = from & 7;
    const targets = new Set();
    if (p.t === 'P') {
      const dr = col === 'w' ? -1 : 1;
      for (const dc of [-1, 1]) if (on(r + dr, c + dc) && r + dr > 0 && r + dr < 7) targets.add((r + dr) * 8 + c + dc);
    } else {
      // Skok jak skoczek (dla figur, które tak nie chodzą).
      if (p.t !== 'N') for (const [dr, dc] of KN) if (on(r + dr, c + dc)) targets.add((r + dr) * 8 + c + dc);
      // Przelot przez bierki po własnych liniach (najwyżej jedna przeszkoda po drodze).
      const dirs = p.t === 'R' ? RK : p.t === 'B' ? BS : p.t === 'Q' ? KG : [];
      for (const [dr, dc] of dirs) {
        let blocks = 0;
        for (let k = 1; k < 8 && on(r + dr * k, c + dc * k) && blocks < 2; k++) {
          const sq = (r + dr * k) * 8 + c + dc * k;
          if (blocks === 1 || (b[sq] && b[sq].c === col)) targets.add(sq);
          if (b[sq]) blocks++;
        }
      }
      // Skoczek: krok jak król albo zjedzenie sąsiedniej własnej bierki.
      if (p.t === 'N') for (const [dr, dc] of KG) if (on(r + dr, c + dc)) targets.add((r + dr) * 8 + c + dc);
    }
    for (const to of targets) {
      const t = b[to];
      if ((t && t.t === 'K') || legal.has(from * 64 + to)) continue;
      if (p.t === 'P' && !(t && t.c === col)) continue;
      const m = { from, to, piece: p, captured: t || null, illegal: true };
      const ns = applyMove(s, m);
      if (isAttacked(ns.board, kingSq(ns.board, col), ns.turn)) continue;
      // Skoki: bicie co najwyżej lekkiej figury, żeby nie było nie do pokonania.
      if (t && t.c !== col && VALUES[t.t] > 3) continue;
      // Szybka ocena sensu ruchu: zysk materiału, szach, czy bierka nie stoi potem „za darmo”.
      const val = VALUES[p.t];
      let score = t ? (t.c === col ? -VALUES[t.t] : VALUES[t.t]) : 0;
      if (inCheck(ns)) score += 0.8;
      if (isAttacked(ns.board, to, ns.turn)) score -= isAttacked(ns.board, to, col) ? Math.max(0, val - 3) : val;
      (t && t.c === col ? own : jumps).push({ m, score });
    }
  }
  return { jumps, own };
}

// Kandydaci do nielegalnego ruchu, od najsensowniejszych (ostateczny wybór robi silnik).
export function chaosCandidates(s, n = 8) {
  const { jumps, own } = chaosPool(s);
  const all = [...jumps, ...own].map((c) => ({ ...c, score: c.score + Math.random() * 0.4 }));
  return all.sort((a, c) => c.score - a.score).slice(0, n).map((c) => c.m);
}

// Losowy (bez silnika) — awaryjnie i do testów.
export function chaosMove(s) {
  const list = chaosCandidates(s, 3);
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}

// Bierki koloru col, które przeciwnik może zbić z zyskiem: nieobronione albo atakowane przez tańszą bierkę.
export function hangingPieces(s, col) {
  const them = { ...s, turn: opp(col), ep: -1 };
  const cheapest = {};
  for (const m of allLegal(them)) {
    if (!m.captured || m.captured.c !== col) continue;
    const v = m.piece.t === 'K' ? 100 : VALUES[m.piece.t];
    cheapest[m.to] = Math.min(cheapest[m.to] ?? 999, v);
  }
  return Object.keys(cheapest).map(Number).filter((sq) => {
    const p = s.board[sq];
    return !isAttacked(s.board, sq, col) || cheapest[sq] < VALUES[p.t];
  });
}

export const toUci = (m) =>sqName(m.from) + sqName(m.to) + (m.promo ? m.promo.toLowerCase() : '');

// Zamiana ruchu silnika (np. "e2e4", "e7e8q") na ruch w naszym formacie.
export function moveFromUci(s, uci) {
  if (!uci || uci.length < 4) return null;
  const sq = (n) => (8 - Number(n[1])) * 8 + FILES.indexOf(n[0]);
  const from = sq(uci.slice(0, 2)), to = sq(uci.slice(2, 4));
  const promo = uci[4] ? uci[4].toUpperCase() : null;
  return legalMoves(s, from).find((m) => m.to === to && (m.promo || null) === promo) || null;
}

export const material = (board, col) =>
  board.reduce((sum, p) => sum + (p && p.c === col ? VALUES[p.t] : 0), 0);
