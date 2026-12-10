// Analiza partii z trenerem: ocena każdego ruchu (Stockfish), celność, błędy i najlepsze ruchy.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, useWindowDimensions, ActivityIndicator, Platform } from 'react-native';
import Text from './TText';
import * as C from './chess';
import * as Net from './net';
import Board from './Board';
import { UI } from './theme';
import { Avatar } from './CoachesScreen';
import { COACHES, coachById } from './coaches';
import { useTalking } from './CoachAvatar';
import { updateGame } from './history';
import { addMistakes } from './mistakes';
import { speak, stop } from './voice';

import { TOP_PAD } from './native';

export const KINDS = {
  brilliant: { label: 'Genialny', icon: '!!', color: '#26c2a3' },
  great: { label: 'Jedyny dobry ruch', icon: '!', color: '#5b9bd5' },
  best: { label: 'Najlepszy', icon: '★', color: '#7cd67a' },
  excellent: { label: 'Świetny', icon: '👍', color: '#8ccf6b' },
  good: { label: 'Dobry', icon: '✓', color: '#9fb59a' },
  book: { label: 'Książkowy', icon: '📖', color: '#a88865' },
  inaccuracy: { label: 'Niedokładność', icon: '?!', color: '#f5c451' },
  mistake: { label: 'Błąd', icon: '?', color: '#ff9f43' },
  blunder: { label: 'Gruby błąd', icon: '??', color: '#ff5c5c' },
  illegal: { label: 'Nielegalny', icon: '🚫', color: '#c77dff' },
};

// Szansa na wygraną białych (0–100) na podstawie oceny silnika.
export function winPct(e) {
  if (!e) return 50;
  if (e.over) return e.over === '1-0' ? 100 : e.over === '0-1' ? 0 : 50;
  if (e.mate != null) return e.mate > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * e.cp)) - 1);
}

function evalText(e) {
  if (!e) return '';
  if (e.over) return e.over;
  if (e.mate != null) return (e.mate > 0 ? '+' : '-') + 'M' + Math.abs(e.mate);
  const v = e.cp / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
}

export function classify(drop, isBest) {
  if (isBest) return 'best';
  // Progi w punktach procentowych szansy na wygraną.
  if (drop < 3) return 'excellent';
  if (drop < 7) return 'good';
  if (drop < 14) return 'inaccuracy';
  if (drop < 30) return 'mistake';
  return 'blunder';
}

// Czy ruch zostawia bierkę (min. lekką) do zbicia: niebroniona albo atakowana przez tańszą bierkę.
function isSacrifice(after, m, mover) {
  const type = m.promo || m.piece.t;
  const val = C.VALUES[type];
  if (val < 3 || type === 'K') return false;
  const gained = m.captured ? C.VALUES[m.captured.t] : 0;
  if (val - gained < 2) return false;
  const attackers = C.allLegal(after).filter((x) => x.to === m.to);
  if (!attackers.length) return false;
  const cheapest = Math.min(...attackers.map((a) => (a.piece.t === 'K' ? 100 : C.VALUES[a.piece.t])));
  const defended = C.isAttacked(after.board, m.to, mover);
  return !defended || cheapest < val;
}

// !! i ! — wspólne dla analizy i komentarzy trenera w trakcie gry (wp = szansa wygranej ruszającego, 0–100).
export function refineKind(kind, { drop, isBest, wpBefore, wpAfter, wpSecond, stateAfter, move, mover }) {
  // Genialny (!!): najlepszy/prawie najlepszy ruch, który poświęca bierkę, a pozycja dalej jest dobra.
  if (drop < 2 && wpAfter >= 50 && wpBefore < 97 && isSacrifice(stateAfter, move, mover)) return 'brilliant';
  // Jedyny dobry ruch (!): zagrany najlepszy ruch, a drugi najlepszy byłby dużo gorszy.
  if (isBest && wpSecond != null && wpAfter >= 40 && wpBefore - wpSecond >= 15) return 'great';
  return kind;
}

const COMMENTS = {
  brilliant: ['Genialne!! Poświęcenie, które naprawdę działa.', 'Brylant!! Silnik bije brawo.'],
  great: ['Świetnie! To był jedyny ruch, który trzyma pozycję.', 'Znalazłeś jedyny dobry ruch!'],
  best: ['Najlepszy ruch! Dokładnie tak zagrałby silnik.', 'Perfekcyjnie.', 'Bez zarzutu — najmocniejszy ruch.'],
  excellent: ['Świetny ruch.', 'Bardzo dobrze, prawie idealnie.'],
  good: ['Dobry ruch.', 'Solidnie.'],
  inaccuracy: ['Niedokładność — było trochę lepiej.', 'Nie najgorzej, ale stracona okazja.'],
  mistake: ['Błąd — to pogarsza Twoją pozycję.', 'Uważaj, ten ruch kosztuje przewagę.'],
  blunder: ['Gruby błąd! Ten ruch mocno zmienia ocenę partii.', 'Auć — to może przegrać partię.'],
};

// Wybór postaci, która omawia partię (albo zwykły trener bez postaci).
function CoachPicker({ value, onChange }) {
  return (
    <ScrollView horizontal style={{ flexGrow: 0, alignSelf: 'stretch' }} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
      <Text style={{ color: UI.muted, fontWeight: '700', marginRight: 2 }}>Analizuje:</Text>
      <Pressable onPress={() => onChange(null)} style={[styles.pick, !value && styles.pickOn]}>
        <Text style={{ fontSize: 22 }}>🎓</Text>
        <Text style={[styles.pickName, !value && { color: UI.bg }]}>Trener</Text>
      </Pressable>
      {COACHES.map((c) => (
        <Pressable key={c.id} onPress={() => onChange(c.id)} style={[styles.pick, value === c.id && styles.pickOn]}>
          <Avatar coach={c} size={30} />
          <Text noTr style={[styles.pickName, value === c.id && { color: UI.bg }]}>{c.name}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// start = { variant, pos } — wariant i ustawienie początkowe (Chess960); brak = zwykłe szachy.
// coach — postać z partii; prefCoach / onPickCoach — ostatnio wybrana postać do analizy (zapamiętywana).
export default function Analysis({ moves, myColor, theme, onBack, coach: gameCoach, gameId, start, prefCoach, onPickCoach }) {
  const [coachId, setCoachId] = useState(gameCoach ? gameCoach.id : prefCoach || null);
  const coach = coachId ? coachById(coachId) : null;
  const pickCoach = (id) => { setCoachId(id); if (onPickCoach) onPickCoach(id); };
  // Mgła wojny: bez silnika (pozycje z królem pod biciem są dla niego niepoprawne) — sama powtórka,
  // z możliwością spojrzenia na planszę oczami białych lub czarnych.
  const fog = !!start && start.variant === 'fog';
  const [fogView, setFogView] = useState(null);
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const boardSize = Math.floor(wide ? Math.min(height - 170, width - 500, 720) : Math.min(width - 48, height - TOP_PAD - 330, 600));

  // Odtworzenie wszystkich pozycji partii.
  const game = useMemo(() => {
    const states = [C.startState(start)];
    const played = [];
    for (const mv of moves) {
      const s = states[states.length - 1];
      // Nielegalny ruch Zgrzyt zostaje w partii takim, jaki był.
      const m = mv.illegal ? mv : C.legalMoves(s, mv.from).find((x) => x.to === mv.to && (x.promo || null) === (mv.promo || null));
      if (!m) break;
      played.push({ move: m, san: C.toSAN(s, m) });
      states.push(C.applyMove(s, m));
    }
    return { states, played };
  }, [moves]);

  const [evals, setEvals] = useState([]);
  const [error, setError] = useState(null);
  const [cur, setCur] = useState(game.played.length);
  const listRef = useRef(null);

  useEffect(() => {
    if (fog) return;
    let cancelled = false;
    (async () => {
      const fens = game.states.map(C.toFEN);
      const out = [];
      try {
        for (let i = 0; i < fens.length; i += 10) {
          const part = await Net.analyze(fens.slice(i, i + 10), 14);
          if (cancelled) return;
          out.push(...part);
          setEvals([...out]);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    })();
    return () => { cancelled = true; };
  }, [game]);

  const done = evals.length === game.states.length;

  // Ocena każdego ruchu: o ile spadła szansa na wygraną gracza, który go wykonał.
  const report = useMemo(() => {
    let inBook = true; // książkowe są tylko ruchy od początku partii, bez wyjścia z teorii
    return game.played.map((p, i) => {
      const before = evals[i], after = evals[i + 1];
      if (!before || !after) return null;
      if (inBook && after.book) {
        return { kind: 'book', accuracy: 100, mover: game.states[i].turn, bestMove: null, bestSan: null, opening: after.book };
      }
      inBook = false;
      const mover = game.states[i].turn;
      if (p.move.illegal) {
        const bm = before.best ? C.moveFromUci(game.states[i], before.best) : null;
        return { kind: 'illegal', accuracy: 0, mover, bestMove: bm, bestSan: bm ? C.toSAN(game.states[i], bm) : null };
      }
      const sideWp = (e) => (mover === 'w' ? winPct(e) : 100 - winPct(e));
      const drop = Math.max(0, sideWp(before) - sideWp(after));
      const isBest = before.best === C.toUci(p.move);
      const kind = refineKind(classify(drop, isBest), {
        drop, isBest, wpBefore: sideWp(before), wpAfter: sideWp(after), wpSecond: before.second ? sideWp(before.second) : null,
        stateAfter: game.states[i + 1], move: p.move, mover,
      });
      const accuracy = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
      const bestMove = before.best ? C.moveFromUci(game.states[i], before.best) : null;
      return { kind, accuracy, mover, bestMove, bestSan: bestMove ? C.toSAN(game.states[i], bestMove) : null };
    });
  }, [evals, game]);

  const summary = useMemo(() => {
    const sum = { w: { acc: [], brilliant: 0, great: 0, inaccuracy: 0, mistake: 0, blunder: 0 }, b: { acc: [], brilliant: 0, great: 0, inaccuracy: 0, mistake: 0, blunder: 0 } };
    report.forEach((r) => {
      if (!r) return;
      if (r.kind !== 'book') sum[r.mover].acc.push(r.accuracy); // teoria nie liczy się do celności
      if (sum[r.mover][r.kind] !== undefined) sum[r.mover][r.kind]++;
    });
    const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
    return { w: { ...sum.w, accuracy: avg(sum.w.acc) }, b: { ...sum.b, accuracy: avg(sum.b.acc) } };
  }, [report]);

  // Po skończonej analizie zapisujemy celność i błędy gracza w historii (do profilu i „Grasz jak…”).
  useEffect(() => {
    if (!done || !myColor) return;
    if (gameId) {
      const s = summary[myColor];
      updateGame(gameId, { accuracy: s.accuracy, blunders: s.blunder, mistakes: s.mistake });
    }
    // Błędy i podstawki gracza → zadania „Twoje błędy” (tylko zwykłe szachy bez fory).
    if (start && ((start.variant && start.variant !== 'standard') || start.odds)) return;
    const NAMES = { P: 'piona', N: 'skoczka', B: 'gońca', R: 'wieżę', Q: 'hetmana' };
    const items = [];
    report.forEach((r, i) => {
      if (!r || r.mover !== myColor || !r.bestMove || !['mistake', 'blunder'].includes(r.kind)) return;
      const p = game.played[i], reply = game.played[i + 1];
      const lost = reply && reply.move.captured && reply.move.captured.t !== 'P' ? NAMES[reply.move.captured.t] : null;
      items.push({
        id: `${gameId || 'g' + game.played.length}-${i}`,
        fen: C.toFEN(game.states[i]),
        best: C.toUci(r.bestMove), bestSan: r.bestSan,
        played: C.toUci(p.move), playedSan: p.san,
        lost, color: myColor, kind: r.kind,
        coachId: coach ? coach.id : null,
        date: Date.now(),
      });
    });
    addMistakes(items).catch(() => {});
  }, [done]);

  const flipped = fog && fogView ? fogView === 'b' : myColor === 'b';
  const state = game.states[cur];
  const last = cur > 0 ? game.played[cur - 1] : null;
  const rep = cur > 0 ? report[cur - 1] : null;
  const showBest = rep && rep.bestMove && ['inaccuracy', 'mistake', 'blunder'].includes(rep.kind);
  const arrows = showBest ? [{ from: rep.bestMove.from, to: rep.bestMove.to, color: 'rgba(124,214,122,0.85)' }] : null;
  const ev = evals[cur];
  const wp = winPct(ev);
  const checkSq = C.inCheck(state) ? C.kingSq(state.board, state.turn) : -1;

  let comment;
  if (fog) comment = last ? `${last.san}${last.move.captured && last.move.captured.t === 'K' ? ' — król zbity!' : ''}` : 'Powtórka partii we mgle. Wybierz, czyimi oczami patrzysz, i przechodź przez ruchy strzałkami ▶.';
  else if (!done && !error) comment = `${coach ? coach.name : 'Trener'} analizuje partię… ${Math.round((evals.length / game.states.length) * 100)}%`;
  else if (error) comment = '⚠️ ' + error;
  else if (!last) comment = 'Pozycja początkowa. Przejdź przez partię strzałkami ▶ albo klikaj w ruchy.';
  else if (rep && rep.kind === 'book') {
    comment = `${last.san}: ruch z teorii — ${rep.opening}.`;
  } else if (rep && rep.kind === 'illegal') {
    comment = coach
      ? `${last.san}: Wait… that's illegal! But nobody stopped it, so it stays on the board.`
      : `${last.san}: nielegalny ruch! Ale sędzia patrzył w drugą stronę, więc został na planszy.`;
  } else if (rep) {
    if (coach) {
      const key = { brilliant: 'tBrilliant', great: 'tGreat', best: 'tBest', excellent: 'tGood', good: 'tGood', inaccuracy: 'tInaccuracy', mistake: 'tMistake', blunder: 'tBlunder' }[rep.kind];
      const list = coach.lines[key] || coach.lines.tBest;
      comment = `${last.san}: ${list[cur % list.length].replace(/\{best\}/g, rep.bestSan || '?')}`;
      if (showBest) comment += ' (green arrow)';
    } else {
      const list = COMMENTS[rep.kind];
      comment = `${last.san}: ${list[cur % list.length]}`;
      if (showBest) comment += ` Lepiej było ${rep.bestSan} (zielona strzałka).`;
    }
  }

  const talking = useTalking(coach && done ? comment : null);
  // Postać czyta komentarz na głos (bez zapisu ruchu na początku).
  useEffect(() => {
    if (coach && done && rep) speak(coach.id, comment.replace(/^[^:]+:\s*/, '').replace(/\(green arrow\)/, ''));
  }, [cur, done]);
  useEffect(() => () => stop(), []);
  // Mina trenera przy ocenianym ruchu (zostaje, dopóki patrzysz na ten ruch).
  const mood = !done || !rep ? (done ? 'neutral' : 'thinking')
    : { brilliant: 'shocked', great: 'happy', best: 'happy', inaccuracy: 'thinking', mistake: 'sad', blunder: 'shocked', book: 'smug' }[rep.kind] || 'neutral';
  const go = (i) => setCur(Math.max(0, Math.min(game.played.length, i)));

  const evalBar = (
    <View style={[styles.evalBar, { height: boardSize }]}>
      <View style={{ flex: 1, justifyContent: flipped ? 'flex-start' : 'flex-end' }}>
        <View style={{ height: `${wp}%`, backgroundColor: '#f2efe8' }} />
      </View>
      <Text style={[styles.evalText, wp >= 50 ? { bottom: 4, color: '#222' } : { top: 4, color: '#eee' }, flipped && (wp >= 50 ? { top: 4, bottom: undefined } : { bottom: 4, top: undefined })]}>
        {evalText(ev)}
      </Text>
    </View>
  );

  const sumCol = (col, name) => {
    const s = summary[col];
    return (
      <View style={styles.sumCol}>
        <Text style={styles.sumName}>{name}</Text>
        <Text style={styles.sumAcc}>{s.accuracy == null ? '–' : s.accuracy + '%'}</Text>
        <Text style={styles.sumLabel}>celność</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          {['brilliant', 'great', 'inaccuracy', 'mistake', 'blunder'].map((k) => (
            <Text key={k} style={{ color: KINDS[k].color, fontWeight: '800' }}>{KINDS[k].icon} {s[k]}</Text>
          ))}
        </View>
      </View>
    );
  };

  const moveList = (
    <ScrollView ref={listRef} style={{ flex: 1 }} contentContainerStyle={{ gap: 2 }}>
      {Array.from({ length: Math.ceil(game.played.length / 2) }, (_, row) => (
        <View key={row} style={styles.moveRow}>
          <Text style={styles.moveNum}>{row + 1}.</Text>
          {[row * 2, row * 2 + 1].map((i) => {
            if (i >= game.played.length) return <View key={i} style={{ flex: 1 }} />;
            const r = report[i];
            const k = r && KINDS[r.kind];
            return (
              <Pressable key={i} onPress={() => go(i + 1)} style={[styles.moveCell, cur === i + 1 && { backgroundColor: UI.border }]}>
                <Text style={styles.moveSan}>{game.played[i].san}</Text>
                {k && <Text style={[styles.badge, { color: k.color }]}>{k.icon}</Text>}
              </Pressable>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );

  const nav = (
    <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
      {[['⏮', 0], ['◀', cur - 1], ['▶', cur + 1], ['⏭', game.played.length]].map(([l, i]) => (
        <Pressable key={l} onPress={() => go(i)} style={({ pressed }) => [styles.navBtn, pressed && { opacity: 0.6 }]}>
          <Text style={styles.navText}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );

  const coachBox = fog ? (
    <View style={{ gap: 8, alignSelf: 'stretch' }}>
      <View style={styles.coach}><Text style={styles.coachText}>🌁 {comment}</Text></View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[[null, 'Wszystko'], ['w', 'Oczami białych'], ['b', 'Oczami czarnych']].map(([v, l]) => (
          <Pressable key={l} onPress={() => setFogView(v)} style={[styles.pick, { flex: 1, justifyContent: 'center' }, fogView === v && styles.pickOn]}>
            <Text style={[styles.pickName, fogView === v && { color: UI.bg }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  ) : (
    <View style={{ gap: 8, alignSelf: 'stretch' }}>
    <CoachPicker value={coachId} onChange={pickCoach} />
    <View style={[styles.coach, rep && { borderLeftColor: KINDS[rep.kind].color }]}>
      {!done && !error && <ActivityIndicator color={UI.blue} />}
      {coach && <Avatar coach={coach} size={52} talking={talking} mood={mood} moodKey={cur} />}
      <Text style={styles.coachText}>{coach ? '' : '🎓 '}{comment}</Text>
    </View>
    </View>
  );

  const boardBlock = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {!fog && evalBar}
      <Board
        fog={fog && fogView ? C.visibleSquares(state, fogView) : null}
        state={state}
        size={boardSize}
        flipped={flipped}
        selected={-1}
        targets={[]}
        lastMove={last && last.move}
        checkSq={checkSq}
        theme={theme}
        arrows={arrows}
        badge={rep && last ? { sq: last.move.to, icon: KINDS[rep.kind].icon, color: KINDS[rep.kind].color } : null}
        readOnly
      />
    </View>
  );

  return (
    <View style={{ flex: 1, paddingTop: TOP_PAD }}>
      <View style={[styles.rowBetween, { paddingHorizontal: 16, marginBottom: 10 }]}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Menu</Text></Pressable>
        <Text style={styles.title}>{fog ? '🌁 Powtórka partii we mgle' : coach ? `📊 Analiza z: ${coach.name} · bez limitu` : '📊 Analiza partii'}</Text>
        <View style={{ width: 60 }} />
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 20, paddingHorizontal: 16 }}>
          <View style={{ gap: 10 }}>{boardBlock}{nav}</View>
          <View style={[styles.card, { width: 380, marginBottom: 16, gap: 12 }]}>
            {!fog && <View style={{ flexDirection: 'row', gap: 10 }}>{sumCol('w', 'Białe')}{sumCol('b', 'Czarne')}</View>}
            {coachBox}
            {moveList}
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ alignItems: 'center', gap: 10, paddingBottom: 30, paddingHorizontal: 12 }}>
          {coachBox}
          {boardBlock}
          <View style={{ width: boardSize + 30 }}>{nav}</View>
          {!fog && <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>{sumCol('w', 'Białe')}{sumCol('b', 'Czarne')}</View>}
          <View style={[styles.card, { alignSelf: 'stretch', maxHeight: 320 }]}>{moveList}</View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  title: { color: UI.text, fontSize: 16, fontWeight: '800' },
  card: { backgroundColor: UI.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: UI.border },
  evalBar: { width: 22, borderRadius: 6, overflow: 'hidden', backgroundColor: '#2b2826' },
  evalText: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: 9, fontWeight: '900' },
  sumCol: { flex: 1, backgroundColor: UI.card2, borderRadius: 12, padding: 12, alignItems: 'center' },
  sumName: { color: UI.muted, fontWeight: '700' },
  sumAcc: { color: UI.text, fontSize: 28, fontWeight: '900' },
  sumLabel: { color: UI.muted, fontSize: 11 },
  coach: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: UI.card2, borderRadius: 12, padding: 12, borderLeftWidth: 4, borderLeftColor: UI.blue, alignSelf: 'stretch' },
  coachText: { color: UI.text, flex: 1, fontWeight: '600' },
  moveRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  moveNum: { color: UI.muted, width: 32 },
  moveCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 6 },
  moveSan: { color: UI.text, fontWeight: '700' },
  badge: { fontWeight: '900', fontSize: 12 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: UI.card2, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10, borderWidth: 1, borderColor: UI.border },
  pickOn: { backgroundColor: UI.accent, borderColor: UI.accent },
  pickName: { color: UI.text, fontWeight: '700', fontSize: 13 },
  navBtn: { flex: 1, backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  navText: { color: UI.text, fontSize: 18, fontWeight: '800' },
});
