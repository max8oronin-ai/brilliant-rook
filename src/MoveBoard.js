// Plansza do zadań: gracz wybiera ruch (klik albo przeciągnięcie), a rodzic decyduje, co dalej (onMove).
// Promocja: jeśli wśród ruchów jest oczekiwany (expectUci) — ten, inaczej hetman.
import React, { useMemo, useRef, useState } from 'react';
import Board from './Board';
import * as C from './chess';
import * as S from './sound';

export default function MoveBoard({ state, color, size, theme, enabled = true, onMove, lastMove = null, arrows = null, hintSq = -1, expectUci = null, marks = null }) {
  const [sel, setSel] = useState(-1);
  const before = useRef(-1);
  const targets = useMemo(() => (state && sel >= 0 ? C.legalMoves(state, sel) : []), [state, sel]);

  const tryMove = (from, to) => {
    const ms = C.legalMoves(state, from).filter((m) => m.to === to);
    if (!ms.length) return false;
    const m = ms.find((x) => expectUci && C.toUci(x) === expectUci) || ms.find((x) => !x.promo || x.promo === 'Q');
    setSel(-1);
    onMove(m);
    return true;
  };
  const onDown = (sq) => {
    if (!enabled) return false;
    if (sel >= 0 && targets.some((m) => m.to === sq)) return false;
    const p = state.board[sq];
    if (p && p.c === (color || state.turn)) { before.current = sel; setSel(sq); S.tick(); return true; }
    return false;
  };
  const onTap = (sq, picked) => {
    if (!enabled) return;
    if (picked) { if (before.current === sq) setSel(-1); return; }
    if (sel >= 0 && tryMove(sel, sq)) return;
    setSel(-1);
  };
  const onDrop = (from, to) => { if (enabled) tryMove(from, to); };
  const checkSq = C.inCheck(state) ? C.kingSq(state.board, state.turn) : -1;

  return (
    <Board
      state={state}
      size={size}
      flipped={(color || 'w') === 'b'}
      selected={hintSq >= 0 ? hintSq : sel}
      targets={targets}
      lastMove={lastMove}
      checkSq={checkSq}
      theme={theme}
      arrows={arrows}
      marks={marks}
      onDown={onDown}
      onTap={onTap}
      onDrop={onDrop}
    />
  );
}
