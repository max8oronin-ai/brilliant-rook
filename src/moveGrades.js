// Ocena ruchów na bieżąco w trakcie partii (jak w analizie): !!, !, ★, 👍, ✓, 📖, ?!, ?, ??
// oraz ocena aktualnej pozycji do paska przewagi. Liczy silnik w tle, pozycja po pozycji.
import { useEffect, useMemo, useState } from 'react';
import * as C from './chess';
import * as Net from './net';
import { winPct, classify, refineKind } from './Analysis';

const DEPTH = 11;

// history: [{ before, move }], current: aktualna pozycja. Zwraca { grades: [{ kind } | null], ev }.
export function useMoveGrades(history, current, enabled) {
  const [evals, setEvals] = useState({}); // FEN -> ocena silnika
  const fens = useMemo(() => [...history.map((h) => C.toFEN(h.before)), C.toFEN(current)], [history, current]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    // Najpierw aktualna pozycja (pasek), potem wcześniejsze (oceny ruchów).
    const missing = [...new Set(fens)].filter((f) => !(f in evals)).reverse();
    if (!missing.length) return;
    (async () => {
      for (const f of missing) {
        try {
          const [r] = await Net.analyze([f], DEPTH);
          if (cancelled) return;
          setEvals((e) => ({ ...e, [f]: r }));
        } catch {
          return; // ocena to dodatek — bez silnika gra toczy się dalej
        }
      }
    })();
    return () => { cancelled = true; };
  }, [fens, enabled]);

  const grades = useMemo(() => {
    let inBook = true;
    return history.map((h, i) => {
      const before = evals[fens[i]], after = evals[fens[i + 1]];
      if (!before || !after) { inBook = false; return null; }
      if (inBook && after.book) return { kind: 'book' };
      inBook = false;
      if (h.move.illegal) return { kind: 'illegal' };
      const mover = h.before.turn;
      const side = (e) => (mover === 'w' ? winPct(e) : 100 - winPct(e));
      const drop = Math.max(0, side(before) - side(after));
      const isBest = before.best === C.toUci(h.move);
      const stateAfter = i + 1 < history.length ? history[i + 1].before : current;
      const kind = refineKind(classify(drop, isBest), {
        drop, isBest, wpBefore: side(before), wpAfter: side(after), wpSecond: before.second ? side(before.second) : null,
        stateAfter, move: h.move, mover,
      });
      return { kind };
    });
  }, [evals, fens, history, current]);

  return { grades, ev: enabled ? evals[fens[fens.length - 1]] || null : null };
}
