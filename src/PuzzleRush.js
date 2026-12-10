// Puzzle Rush: 3 minuty, 3 pomyłki. Zadania coraz trudniejsze, liczy się liczba rozwiązanych.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform, useWindowDimensions, ActivityIndicator } from 'react-native';
import Text from './TText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as C from './chess';
import * as Net from './net';
import * as S from './sound';
import Board from './Board';
import { UI } from './theme';

import { TOP_PAD } from './native';
const BEST_KEY = 'roszada.rushBest';
const TIME = 180;
const LIVES = 3;

export default function PuzzleRush({ theme, onBack }) {
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.min(width - 16, height - TOP_PAD - 250, 620));
  const [phase, setPhase] = useState('start'); // start | loading | play | over
  const [best, setBest] = useState(0);
  const [list, setList] = useState([]);
  const [idx, setIdx] = useState(0);
  const [pos, setPos] = useState(null);
  const [step, setStep] = useState(0);
  const [lastMove, setLastMove] = useState(null);
  const [sel, setSel] = useState(-1);
  const [busy, setBusy] = useState(true);
  const [results, setResults] = useState([]); // true/false dla każdego zadania
  const [left, setLeft] = useState(TIME);
  const [error, setError] = useState(null);
  const timers = useRef([]);
  const selBefore = useRef(-1);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => { AsyncStorage.getItem(BEST_KEY).then((v) => setBest(Number(v) || 0)); }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const score = results.filter(Boolean).length;
  const strikes = results.filter((r) => !r).length;
  const puzzle = list[idx];
  const myColor = puzzle ? (C.fromFEN(puzzle.fen).turn === 'w' ? 'b' : 'w') : 'w';

  // Zegar.
  useEffect(() => {
    if (phase !== 'play') return;
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => { if (phase === 'play' && (left === 0 || strikes >= LIVES)) end(); }, [left, strikes]);

  async function start() {
    setPhase('loading');
    setError(null);
    try {
      const ps = await Net.puzzleRush();
      setList(ps);
      setResults([]);
      setLeft(TIME);
      setPhase('play');
      showPuzzle(ps[0]);
      setIdx(0);
    } catch (e) {
      setError(e.message);
      setPhase('start');
    }
  }

  function end() {
    timers.current.forEach(clearTimeout);
    setPhase('over');
    S.play('end');
  }
  // Rekord zapisujemy po zakończeniu (wtedy wynik jest już pełny).
  const [prevBest, setPrevBest] = useState(0);
  useEffect(() => {
    if (phase === 'play') setPrevBest(best);
    if (phase === 'over' && score > best) { setBest(score); AsyncStorage.setItem(BEST_KEY, String(score)); }
  }, [phase, score]);

  function showPuzzle(p) {
    const s = C.fromFEN(p.fen);
    setPos(s);
    setStep(0);
    setSel(-1);
    setLastMove(null);
    setBusy(true);
    later(() => {
      const m = C.moveFromUci(s, p.moves[0]);
      const ns = C.applyMove(s, m);
      S.play(m.captured ? 'capture' : 'move');
      setPos(ns);
      setLastMove(m);
      setStep(1);
      setBusy(false);
    }, 350);
  }

  function next(ok) {
    setResults((r) => [...r, ok]);
    const n = idx + 1;
    if (n >= list.length) { later(end, 400); return; }
    setIdx(n);
    later(() => showPuzzle(list[n]), ok ? 300 : 700);
  }

  function userMove(m) {
    setSel(-1);
    const ns = C.applyMove(pos, m);
    const mate = C.inCheck(ns) && !C.allLegal(ns).length;
    setPos(ns);
    setLastMove(m);
    if (C.toUci(m) !== puzzle.moves[step] && !mate) {
      S.play('move');
      setBusy(true);
      next(false);
      return;
    }
    S.play(m.captured ? 'capture' : C.inCheck(ns) ? 'check' : 'move');
    if (mate || step + 1 >= puzzle.moves.length) {
      setBusy(true);
      next(true);
      return;
    }
    setBusy(true);
    later(() => {
      const r = C.moveFromUci(ns, puzzle.moves[step + 1]);
      setPos(C.applyMove(ns, r));
      setLastMove(r);
      setStep(step + 2);
      setBusy(false);
    }, 300);
  }

  const canMove = phase === 'play' && !busy;
  const targets = useMemo(() => (pos && sel >= 0 ? C.legalMoves(pos, sel) : []), [pos, sel]);
  const tryMove = (from, to) => {
    const ms = C.legalMoves(pos, from).filter((m) => m.to === to);
    if (!ms.length) return false;
    userMove(ms.find((x) => C.toUci(x) === puzzle.moves[step]) || ms.find((x) => !x.promo || x.promo === 'Q'));
    return true;
  };
  const onDown = (sq) => {
    if (!canMove) return false;
    if (sel >= 0 && targets.some((m) => m.to === sq)) return false;
    const p = pos.board[sq];
    if (p && p.c === myColor) { selBefore.current = sel; setSel(sq); S.tick(); return true; }
    return false;
  };
  const onTap = (sq, picked) => {
    if (!canMove) return;
    if (picked) { if (selBefore.current === sq) setSel(-1); return; }
    if (sel >= 0 && tryMove(sel, sq)) return;
    setSel(-1);
  };
  const onDrop = (from, to) => { if (canMove) tryMove(from, to); };

  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');

  if (phase === 'start' || phase === 'loading' || phase === 'over') {
    return (
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
        <View style={styles.inner}>
          <Pressable onPress={onBack}><Text style={styles.back}>‹ Zadania</Text></Pressable>
          <Text style={styles.hero}>⚡ Puzzle Rush</Text>
          <View style={styles.box}>
            {phase === 'over' ? (
              <>
                <Text style={styles.muted}>Twój wynik</Text>
                <Text style={styles.big}>{score}</Text>
                <Text style={[styles.text, { color: score > prevBest ? UI.gold : UI.muted }]}>
                  {score > prevBest ? '🏆 Nowy rekord!' : `Rekord: ${best}`}
                </Text>
                <View style={styles.dots}>
                  {results.map((r, i) => <View key={i} style={[styles.dot, { backgroundColor: r ? UI.accent : UI.danger }]}><Text style={styles.dotText}>{r ? '✓' : '✗'}</Text></View>)}
                </View>
              </>
            ) : (
              <>
                <Text style={styles.text}>Masz {TIME / 60} minuty. Każde zadanie jest trochę trudniejsze od poprzedniego. Trzy pomyłki kończą serię.</Text>
                <Text style={[styles.text, { marginTop: 8 }]}>Rekord: <Text style={{ color: UI.gold, fontWeight: '900' }}>{best}</Text></Text>
              </>
            )}
            {error && <Text style={{ color: UI.danger, marginTop: 8 }}>⚠️ {error}</Text>}
            <Pressable onPress={start} disabled={phase === 'loading'} style={[styles.startBtn, phase === 'loading' && { opacity: 0.6 }]}>
              {phase === 'loading' ? <ActivityIndicator color={UI.bg} /> : <Text style={styles.startText}>{phase === 'over' ? '↻ Jeszcze raz' : '⚡ Start'}</Text>}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ paddingTop: TOP_PAD, paddingBottom: 30, alignItems: 'center' }}>
      <View style={{ width: boardSize, gap: 10 }}>
        <View style={styles.hud}>
          <Text style={[styles.clock, left <= 20 && { color: UI.danger }]}>⏱ {mm}:{ss}</Text>
          <Text style={styles.score}>{score}</Text>
          <Text style={styles.lives}>{'❤️'.repeat(LIVES - strikes)}{'🖤'.repeat(Math.min(LIVES, strikes))}</Text>
        </View>
        <Text style={[styles.muted, { textAlign: 'center' }]}>
          Zadanie {idx + 1} · ruch {myColor === 'w' ? 'białych' : 'czarnych'}{puzzle ? ` · ~${puzzle.rating}` : ''}
        </Text>
        {pos && (
          <Board state={pos} size={boardSize} flipped={myColor === 'b'} selected={sel} targets={targets} lastMove={lastMove}
            checkSq={C.inCheck(pos) ? C.kingSq(pos.board, pos.turn) : -1} theme={theme}
            onDown={onDown} onTap={onTap} onDrop={onDrop} />
        )}
        <View style={styles.dots}>
          {results.map((r, i) => <View key={i} style={[styles.dot, { backgroundColor: r ? UI.accent : UI.danger }]}><Text style={styles.dotText}>{r ? '✓' : '✗'}</Text></View>)}
        </View>
        <Pressable onPress={end} style={styles.quit}><Text style={styles.text}>Zakończ</Text></Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 560, gap: 12 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 6 },
  box: { backgroundColor: UI.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: UI.gold + '88', alignItems: 'center', gap: 4 },
  text: { color: UI.text, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  muted: { color: UI.muted, fontSize: 13 },
  big: { color: UI.gold, fontSize: 64, fontWeight: '900' },
  startBtn: { backgroundColor: UI.gold, borderRadius: 14, paddingVertical: 14, alignSelf: 'stretch', alignItems: 'center', marginTop: 14 },
  startText: { color: UI.bg, fontSize: 18, fontWeight: '900' },
  hud: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: UI.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: UI.border },
  clock: { color: UI.text, fontSize: 20, fontWeight: '900', width: 100 },
  score: { color: UI.gold, fontSize: 30, fontWeight: '900' },
  lives: { fontSize: 18, width: 100, textAlign: 'right' },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'center', marginTop: 6 },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  dotText: { color: UI.bg, fontWeight: '900', fontSize: 12 },
  quit: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 10, backgroundColor: UI.card2 },
});
