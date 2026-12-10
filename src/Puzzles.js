// Zadania szachowe (taktyki) z bazy Lichess, z własnym rankingiem.
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Pressable, ScrollView, StyleSheet, useWindowDimensions, ActivityIndicator, Platform } from 'react-native';
import Text from './TText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as C from './chess';
import * as Net from './net';
import * as S from './sound';
import Board from './Board';
import { UI } from './theme';
import { dayStr, loadDaily, recordDaily } from './progress';

import { TOP_PAD } from './native';
const LOCAL_KEY = 'roszada.puzzleRating';

const THEMES_PL = {
  mateIn1: 'Mat w 1', mateIn2: 'Mat w 2', mateIn3: 'Mat w 3', mateIn4: 'Mat w 4', mateIn5: 'Mat w 5+',
  fork: 'Widełki', pin: 'Związanie', skewer: 'Przeszycie', hangingPiece: 'Wisząca bierka',
  discoveredAttack: 'Odsłona', doubleCheck: 'Podwójny szach', sacrifice: 'Poświęcenie',
  backRankMate: 'Mat na ostatniej linii', smotheredMate: 'Mat zduszony', promotion: 'Promocja',
  deflection: 'Odciągnięcie', attraction: 'Przyciąganie', trappedPiece: 'Złapana bierka',
  quietMove: 'Cichy ruch', zugzwang: 'Zugzwang', defensiveMove: 'Ruch obronny',
  kingsideAttack: 'Atak na króla', queensideAttack: 'Atak na skrzydle hetmańskim', exposedKing: 'Odsłonięty król',
  capturingDefender: 'Zbicie obrońcy', intermezzo: 'Ruch pośredni', xRayAttack: 'Rentgen', clearance: 'Oczyszczenie linii',
  interference: 'Przesłonięcie', enPassant: 'Bicie w przelocie', underPromotion: 'Słabsza promocja',
  endgame: 'Końcówka', middlegame: 'Gra środkowa', opening: 'Debiut',
  rookEndgame: 'Końcówka wieżowa', pawnEndgame: 'Końcówka pionowa', queenEndgame: 'Końcówka hetmańska',
  bishopEndgame: 'Końcówka gońcowa', knightEndgame: 'Końcówka skoczkowa',
  anastasiaMate: 'Mat Anastazji', arabianMate: 'Mat arabski', bodenMate: 'Mat Bodena', hookMate: 'Mat hakowy',
  dovetailMate: 'Mat jaskółczy ogon', operaMate: 'Mat operowy',
};

const sideName = (c) => (c === 'w' ? 'białych' : 'czarnych');

// Tematy do wyboru (wartość = tagi Lichess, wystarczy jeden z nich).
export const TOPICS = [
  ['', 'Wszystkie'],
  ['mateIn1,mateIn2,mateIn3,mateIn4,mateIn5', 'Tylko maty'],
  ['mateIn1', 'Mat w 1'],
  ['mateIn2', 'Mat w 2'],
  ['fork', 'Widełki'],
  ['pin', 'Związania'],
  ['skewer', 'Przeszycia'],
  ['discoveredAttack', 'Odsłony'],
  ['sacrifice', 'Poświęcenia'],
  ['hangingPiece', 'Wiszące bierki'],
  ['deflection,attraction', 'Odciąganie'],
  ['backRankMate', 'Ostatnia linia'],
  ['endgame', 'Końcówki'],
];

// daily — tryb „Zadanie dnia”: jedno zadanie na dzień (to samo dla wszystkich), liczy się seria dni.
export default function Puzzles({ user, theme, onBack, onRush, daily }) {
  const [dailyInfo, setDailyInfo] = useState(null);
  const [topic, setTopic] = useState('');
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.min(width - 16, height - TOP_PAD - 300, 640));

  const [rating, setRating] = useState(user && user.puzzle != null ? user.puzzle : null);
  const [lastChange, setLastChange] = useState(null);
  const [streak, setStreak] = useState(0);
  const [puzzle, setPuzzle] = useState(null);
  const [pos, setPos] = useState(null);
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState('loading'); // loading | intro | play | wrong | solved | failed | error
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState(-1);
  const [lastMove, setLastMove] = useState(null);
  const [hint, setHint] = useState(0);
  const [error, setError] = useState(null);
  const counted = useRef(false);
  const timers = useRef([]);
  const selBeforeDown = useRef(-1);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Ranking: z konta (zalogowany) albo zapisany na urządzeniu.
  useEffect(() => {
    if (daily) { loadDaily().then(setDailyInfo); load(); return; }
    if (rating != null) return;
    AsyncStorage.getItem(LOCAL_KEY).then((v) => setRating(Number(v) || 1000));
  }, []);
  useEffect(() => {
    if (!daily && rating != null) load();
  }, [rating != null, topic]);

  const playerColor = pos && puzzle ? C.fromFEN(puzzle.fen).turn === 'w' ? 'b' : 'w' : 'w';

  function apply(s, uci) {
    const m = C.moveFromUci(s, uci);
    const ns = C.applyMove(s, m);
    S.play(C.inCheck(ns) ? 'check' : m.captured ? 'capture' : m.flag === 'K' || m.flag === 'Q' ? 'castle' : 'move');
    return { ns, m };
  }

  async function load() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStatus('loading');
    setError(null);
    try {
      const p = daily ? await Net.puzzleDaily(dayStr()) : await Net.puzzleNext(rating || 1000, topic);
      const s = C.fromFEN(p.fen);
      counted.current = false;
      setPuzzle(p);
      setPos(s);
      setStep(0);
      setSel(-1);
      setHint(0);
      setFailed(false);
      setLastMove(null);
      setLastChange(null);
      setStatus('intro');
      // Pierwszy ruch wykonuje przeciwnik — dopiero po nim zaczyna się zadanie.
      later(() => {
        const { ns, m } = apply(s, p.moves[0]);
        setPos(ns);
        setLastMove(m);
        setStep(1);
        setStatus('play');
      }, 700);
    } catch (e) {
      setError(e.message);
      setStatus('error');
    }
  }

  async function report(solved) {
    if (counted.current) return;
    counted.current = true;
    if (daily) { recordDaily(puzzle.date || dayStr(), solved).then(setDailyInfo); return; }
    setStreak((x) => (solved ? x + 1 : 0));
    try {
      if (user) {
        const r = await Net.puzzleResult(puzzle.id, solved);
        setRating(r.rating);
        setLastChange(r.change);
      } else {
        const exp = 1 / (1 + 10 ** ((puzzle.rating - rating) / 400));
        const change = Math.round(24 * ((solved ? 1 : 0) - exp));
        const nr = Math.max(100, rating + change);
        setRating(nr);
        setLastChange(change);
        AsyncStorage.setItem(LOCAL_KEY, String(nr));
      }
    } catch (e) {
      setError(e.message);
    }
  }

  function onPlayerMove(m) {
    const expected = puzzle.moves[step];
    const ns = C.applyMove(pos, m);
    const isMate = C.inCheck(ns) && !C.allLegal(ns).length;
    setSel(-1);
    setHint(0);
    if (C.toUci(m) === expected || isMate) {
      S.play(C.inCheck(ns) ? 'check' : m.captured ? 'capture' : 'move');
      setPos(ns);
      setLastMove(m);
      if (step + 1 >= puzzle.moves.length || isMate) {
        setStatus(failed ? 'failed' : 'solved');
        if (!failed) { S.play('end'); report(true); }
        return;
      }
      setStatus('intro');
      later(() => {
        const r = apply(ns, puzzle.moves[step + 1]);
        setPos(r.ns);
        setLastMove(r.m);
        setStep(step + 2);
        setStatus('play');
      }, 450);
    } else {
      // Zły ruch: pokazujemy go na chwilę i cofamy — można spróbować jeszcze raz (ale ranking już spada).
      const before = pos, beforeLast = lastMove;
      S.play('move');
      setPos(ns);
      setLastMove(m);
      setStatus('wrong');
      setFailed(true);
      report(false);
      later(() => {
        setPos(before);
        setLastMove(beforeLast);
        setStatus('play');
      }, 900);
    }
  }

  function showSolution() {
    if (!puzzle || !['play', 'wrong'].includes(status)) return;
    setFailed(true);
    report(false);
    setStatus('intro');
    let s = pos, i = step, delay = 300;
    for (; i < puzzle.moves.length; i++) {
      const uci = puzzle.moves[i];
      const cur = s;
      const m = C.moveFromUci(cur, uci);
      s = C.applyMove(cur, m);
      const snap = s;
      later(() => { S.play(m.captured ? 'capture' : 'move'); setPos(snap); setLastMove(m); }, delay);
      delay += 650;
    }
    later(() => setStatus('failed'), delay);
  }

  const targets = useMemo(() => (pos && sel >= 0 ? C.legalMoves(pos, sel) : []), [pos, sel]);
  const canMove = status === 'play';

  function tryMove(from, to) {
    const ms = C.legalMoves(pos, from).filter((m) => m.to === to);
    if (!ms.length) return false;
    const expected = puzzle.moves[step];
    const m = ms.find((x) => C.toUci(x) === expected) || ms.find((x) => !x.promo || x.promo === 'Q');
    onPlayerMove(m);
    return true;
  }
  function onDown(sq) {
    if (!canMove) return false;
    if (sel >= 0 && targets.some((m) => m.to === sq)) return false;
    const p = pos.board[sq];
    if (p && p.c === playerColor) { selBeforeDown.current = sel; setSel(sq); S.tick(); return true; }
    return false;
  }
  function onTap(sq, picked) {
    if (!canMove) return;
    if (picked) { if (selBeforeDown.current === sq) setSel(-1); return; }
    if (sel >= 0 && tryMove(sel, sq)) return;
    setSel(-1);
  }
  function onDrop(from, to) {
    if (canMove) tryMove(from, to);
  }

  const expectedMove = puzzle && pos && status === 'play' && puzzle.moves[step] ? C.moveFromUci(pos, puzzle.moves[step]) : null;
  const arrows = hint >= 2 && expectedMove ? [{ from: expectedMove.from, to: expectedMove.to }] : null;
  const selected = hint === 1 && expectedMove ? expectedMove.from : sel;
  const done = status === 'solved' || status === 'failed';
  const checkSq = pos && C.inCheck(pos) ? C.kingSq(pos.board, pos.turn) : -1;

  let msg, color = UI.blue;
  if (status === 'loading') msg = 'Ładuję zadanie…';
  else if (status === 'error') { msg = '⚠️ ' + error; color = UI.danger; }
  else if (status === 'intro') msg = 'Ruch przeciwnika…';
  else if (status === 'play') msg = failed ? 'Spróbuj jeszcze raz — znajdź najlepszy ruch.' : `Twój ruch — znajdź najlepszy ruch dla ${sideName(playerColor)}.`;
  else if (status === 'wrong') { msg = '✗ To nie ten ruch.'; color = UI.danger; }
  else if (status === 'solved') { msg = '✓ Brawo! Zadanie rozwiązane.'; color = UI.accent; }
  else if (status === 'failed') { msg = 'Tak wyglądało rozwiązanie. Następnym razem się uda!'; color = UI.gold; }

  const themes = puzzle ? puzzle.themes.filter((t) => THEMES_PL[t]).map((t) => THEMES_PL[t]) : [];

  return (
    <ScrollView contentContainerStyle={{ paddingTop: TOP_PAD, paddingBottom: 30, alignItems: 'center' }}>
      <View style={[styles.rowBetween, { paddingHorizontal: 16, marginBottom: 10, alignSelf: 'stretch' }]}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Menu</Text></Pressable>
        <Text style={styles.title}>{daily ? '📅 Zadanie dnia' : '🧩 Zadania'}</Text>
        <Text style={styles.streak}>{streak > 1 ? `🔥 ${streak}` : ' '}</Text>
      </View>

      <View style={{ width: boardSize, gap: 10 }}>
        {daily ? (
          <View style={styles.ratingRow}>
            <View>
              <Text style={styles.muted}>Seria dni</Text>
              <Text style={styles.rating}>{dailyInfo ? dailyInfo.streak : '…'} 🔥</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.muted}>Rekord: {dailyInfo ? dailyInfo.best : '…'}</Text>
              <Text style={[styles.muted, { marginTop: 4 }]}>
                {dailyInfo && dailyInfo.today === 'solved' ? '✅ Dzisiejsze rozwiązane' : dailyInfo && dailyInfo.today === 'failed' ? '❌ Dziś się nie udało' : 'Liczy się pierwsza próba!'}
              </Text>
            </View>
          </View>
        ) : (<>
        <Pressable onPress={onRush} style={({ pressed }) => [styles.rushBtn, pressed && { opacity: 0.7 }]}>
          <Text style={styles.rushTitle}>⚡ Puzzle Rush</Text>
          <Text style={styles.rushSub}>3 minuty, 3 pomyłki — ile zadań rozwiążesz?</Text>
        </Pressable>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {TOPICS.map(([k, l]) => (
            <Pressable key={l} onPress={() => setTopic(k)} style={[styles.topic, topic === k && { backgroundColor: UI.accent }]}>
              <Text style={[styles.topicText, topic === k && { color: UI.bg }]}>{l}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.ratingRow}>
          <View>
            <Text style={styles.muted}>Twój ranking zadań{user ? '' : ' (na tym urządzeniu)'}</Text>
            <Text style={styles.rating}>
              {rating == null ? '…' : rating}
              {lastChange != null && (
                <Text style={{ color: lastChange >= 0 ? UI.accent : UI.danger, fontSize: 18 }}>  {lastChange >= 0 ? '+' : ''}{lastChange}</Text>
              )}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.muted}>Zadanie</Text>
            <Text style={styles.puzzleRating}>{done && puzzle ? puzzle.rating : '?'}</Text>
          </View>
        </View>
        </>)}

        <View style={[styles.coach, { borderLeftColor: color }]}>
          {(status === 'loading' || status === 'intro') && <ActivityIndicator color={UI.blue} />}
          {pos && status !== 'loading' && (
            <View style={[styles.turnDot, { backgroundColor: playerColor === 'w' ? '#f2efe8' : '#1b1816' }]} />
          )}
          <Text style={styles.coachText}>{msg}</Text>
        </View>

        {pos ? (
          <Board
            state={pos}
            size={boardSize}
            flipped={playerColor === 'b'}
            selected={selected}
            targets={targets}
            lastMove={lastMove}
            checkSq={checkSq}
            theme={theme}
            arrows={arrows}
            onDown={onDown}
            onTap={onTap}
            onDrop={onDrop}
          />
        ) : (
          <View style={{ width: boardSize, height: boardSize, borderRadius: 10, backgroundColor: UI.card }} />
        )}

        {done && themes.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {themes.map((t) => <View key={t} style={styles.tag}><Text style={styles.tagText}>{t}</Text></View>)}
          </View>
        )}

        <View style={styles.actions}>
          {daily && done ? (
            <Btn label="‹ Wróć — kolejne zadanie jutro" primary onPress={onBack} />
          ) : done || status === 'error' ? (
            <Btn label="Następne zadanie ▶" primary onPress={load} />
          ) : (
            <>
              <Btn label={hint === 0 ? '💡 Podpowiedź' : hint === 1 ? '💡 Pokaż ruch' : '💡 Podpowiedź'} onPress={() => canMove && setHint((h) => Math.min(2, h + 1))} />
              <Btn label="👁 Rozwiązanie" onPress={showSolution} />
              <Btn label="⏭ Pomiń" onPress={() => { if (status === 'play' || status === 'wrong') { report(false); load(); } }} />
            </>
          )}
        </View>
        {Net.ONLINE && !user && !daily && (
          <Text style={[styles.muted, { textAlign: 'center' }]}>Zaloguj się, żeby ranking zadań był zapisany na koncie i widoczny w tabeli.</Text>
        )}
      </View>
    </ScrollView>
  );
}

function Btn({ label, onPress, primary }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.btn, primary && { backgroundColor: UI.accent }, pressed && { opacity: 0.6 }]}>
      <Text style={[styles.btnText, primary && { color: UI.bg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  title: { color: UI.text, fontSize: 16, fontWeight: '800' },
  streak: { color: UI.gold, fontWeight: '900', width: 60, textAlign: 'right' },
  ratingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', backgroundColor: UI.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: UI.border },
  muted: { color: UI.muted, fontSize: 12 },
  rating: { color: UI.text, fontSize: 28, fontWeight: '900' },
  puzzleRating: { color: UI.text, fontSize: 22, fontWeight: '800' },
  coach: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: UI.card2, borderRadius: 12, padding: 12, borderLeftWidth: 4 },
  coachText: { color: UI.text, flex: 1, fontWeight: '700' },
  turnDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: UI.muted },
  tag: { backgroundColor: UI.accentDark, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  tagText: { color: UI.accent, fontWeight: '700', fontSize: 12 },
  actions: { flexDirection: 'row', gap: 8 },
  rushBtn: { backgroundColor: '#3a2a10', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: UI.gold },
  rushTitle: { color: UI.gold, fontWeight: '900', fontSize: 16 },
  rushSub: { color: UI.text, fontSize: 12, marginTop: 2 },
  topic: { backgroundColor: UI.card2, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  topicText: { color: UI.text, fontWeight: '700', fontSize: 12 },
  btn: { flex: 1, backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: UI.text, fontWeight: '800', fontSize: 13 },
});
