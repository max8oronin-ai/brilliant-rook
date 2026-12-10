// Pojedynek postaci: dwie postacie grają ze sobą (każda na swoim Elo i swoimi debiutami) i komentują na żywo.
import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import Text from './TText';
import * as C from './chess';
import * as Net from './net';
import * as S from './sound';
import Board from './Board';
import { COACHES, coachById, pick, bookMove } from './coaches';
import { Avatar } from './CoachesScreen';
import { useTalking, useMood } from './CoachAvatar';
import { speak, stop as stopVoice } from './voice';
import { ChoiceRow, ActionBtn } from './components';
import { setFlag } from './progress';
import { UI } from './theme';

import { TOP_PAD } from './native';
const SPEEDS = [['slow', '🐢 Wolno', 2600], ['normal', '▶ Normalnie', 1400], ['fast', '⚡ Szybko', 500]];
const MAX_PLIES = 300;

export default function BotDuel({ theme, onBack, onAnalyze }) {
  const [white, setWhite] = useState('blysk');
  const [black, setBlack] = useState('borzymir');
  const [speed, setSpeed] = useState('normal');
  const [match, setMatch] = useState(null); // { white, black, key }

  if (match) {
    return (
      <Duel
        key={match.key}
        w={coachById(match.white)}
        b={coachById(match.black)}
        speed={speed}
        setSpeed={setSpeed}
        theme={theme}
        onQuit={() => setMatch(null)}
        onRematch={() => setMatch((m) => ({ white: m.black, black: m.white, key: m.key + 1 }))}
        onAnalyze={onAnalyze}
      />
    );
  }

  const picker = (label, value, set, other) => (
    <View style={styles.box}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.grid}>
        {COACHES.map((c) => (
          <Pressable key={c.id} onPress={() => set(c.id)} style={[styles.pick, value === c.id && { borderColor: c.color, backgroundColor: c.color + '22' }]}>
            <Avatar coach={c} size={52} />
            <Text style={styles.pickName} numberOfLines={1}>{c.name}</Text>
            <Text style={[styles.pickElo, { color: c.color }]}>{c.elo}</Text>
            {other === c.id && <Text style={styles.small}>(lustro)</Text>}
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.inner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wróć</Text></Pressable>
        <Text style={styles.hero}>🍿 Pojedynek postaci</Text>
        <Text style={styles.sub}>Wybierz dwie postacie i patrz, jak grają ze sobą — każda na swoim prawdziwym Elo, swoimi debiutami i z komentarzem na żywo.</Text>
        {picker('♔ Białe', white, setWhite, black)}
        {picker('♚ Czarne', black, setBlack, white)}
        <Text style={styles.label}>Tempo oglądania</Text>
        <ChoiceRow options={SPEEDS.map(([k, l]) => [k, l])} value={speed} onChange={setSpeed} minWidth={110} />
        <Pressable onPress={() => setMatch({ white, black, key: 1 })} style={styles.bigBtn}>
          <Text style={styles.bigBtnText}>Start: {coachById(white).name} vs {coachById(black).name}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function Duel({ w, b, speed, setSpeed, theme, onQuit, onRematch, onAnalyze }) {
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.min(width - 16, height - TOP_PAD - 330, 620));
  const coach = { w, b };
  const [state, setState] = useState(() => C.initialState());
  const [moves, setMoves] = useState([]); // { move, san }
  const [result, setResult] = useState(null);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  const [say, setSay] = useState({ w: pick(w.lines.greet), b: null });
  const keys = useRef([C.positionKey(state)]);
  const announced = useRef({ w: false, b: false });
  const lastSpoke = useRef(null);
  const talkW = useTalking(say.w), talkB = useTalking(say.b);
  const moodW = useMood(), moodB = useMood();
  const mood = { w: moodW, b: moodB };
  const moveScroll = useRef(null);
  const delay = SPEEDS.find((s) => s[0] === speed)[2];

  // Mówi ten, kto odezwał się ostatnio (głosy się nie nakładają).
  const talk = (col, text, feeling) => {
    if (!text) return;
    lastSpoke.current = col;
    setSay((s) => ({ ...s, [col]: text }));
    speak(coach[col].id, text);
    if (feeling) mood[col].feel(feeling);
  };
  useEffect(() => {
    speak(w.id, say.w);
    const t = setTimeout(() => talk('b', pick(b.lines.greet)), 1800);
    return () => { clearTimeout(t); stopVoice(); };
  }, []);

  // Kolejny ruch: książka debiutów postaci, potem Stockfish na jej Elo.
  useEffect(() => {
    if (result || paused) return;
    let cancelled = false;
    const col = state.turn, me = coach[col];
    const started = Date.now();
    const book = bookMove(me, moves.map((m) => C.toUci(m.move)), col);
    const ask = book ? Promise.resolve(book.uci) : Net.engineMove(C.toFEN(state), { elo: me.elo });
    mood[col].feel('thinking', 0);
    ask
      .then((uci) => {
        const wait = Math.max(150, delay - (Date.now() - started));
        setTimeout(() => {
          if (cancelled) return;
          const m = C.moveFromUci(state, uci);
          if (!m) return setError('Silnik nie znalazł ruchu');
          mood[col].feel('neutral');
          play(m, book);
        }, moves.length < 2 ? Math.max(wait, 2200) : wait);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [state, paused, retry]);

  function play(m, book) {
    const col = state.turn, opp = C.opp(col);
    const san = C.toSAN(state, m);
    const ns = C.applyMove(state, m);
    const key = C.positionKey(ns);
    keys.current.push(key);
    const reps = keys.current.filter((k) => k === key).length;
    let st = C.gameStatus(ns, reps);
    if (!st && moves.length + 1 >= MAX_PLIES) st = { result: '½-½', reason: 'Limit ruchów' };
    setMoves((h) => [...h, { move: m, san }]);
    setState(ns);
    S.play(st ? 'end' : C.inCheck(ns) ? 'check' : m.captured ? 'capture' : m.flag === 'K' || m.flag === 'Q' ? 'castle' : 'move');
    if (st) return finish(st);
    // Komentarze: debiut, duże bicie, szach, zwykłe bicie.
    const me = coach[col];
    if (book && book.sure && !announced.current[col] && moves.length >= 2) {
      announced.current[col] = true;
      talk(col, pick(me.lines.opening, { name: book.name }), 'happy');
    } else if (m.captured && C.VALUES[m.captured.t] >= 5) {
      talk(col, pick(me.lines.userBlunder), 'happy');
      mood[opp].feel('shocked');
    } else if (C.inCheck(ns) && Math.random() < 0.45) {
      talk(col, pick(me.lines.check), 'smug');
    } else if (m.captured && Math.random() < 0.25) {
      talk(col, pick(me.lines.capture), 'happy');
    }
  }

  function finish(st) {
    setResult(st);
    setFlag('duelWatched');
    if (st.result === '½-½') {
      talk('w', pick(w.lines.draw), 'thinking');
      setTimeout(() => talk('b', pick(b.lines.draw), 'thinking'), 2200);
      return;
    }
    const win = st.result === '1-0' ? 'w' : 'b', lose = C.opp(win);
    talk(win, pick(coach[win].lines.win), 'happy');
    mood[lose].feel('sad', 0);
    setTimeout(() => talk(lose, pick(coach[lose].lines.lose), 'sad'), 2400);
  }

  const lastMove = moves.length ? moves[moves.length - 1].move : null;
  const checkSq = C.inCheck(state) ? C.kingSq(state.board, state.turn) : -1;
  const pairs = [];
  for (let i = 0; i < moves.length; i += 2) pairs.push([moves[i].san, moves[i + 1] && moves[i + 1].san]);
  const winnerText = result && (result.result === '½-½' ? 'Remis' : `Wygrywa ${coach[result.result === '1-0' ? 'w' : 'b'].name}!`);

  const panel = (col) => {
    const c = coach[col];
    const thinking = !result && !paused && state.turn === col;
    return (
      <View style={[styles.panel, { borderLeftColor: c.color }, lastSpoke.current === col && { backgroundColor: UI.card2 }]}>
        <Avatar coach={c} size={52} talking={col === 'w' ? talkW : talkB} mood={mood[col].mood} moodKey={mood[col].moodKey} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.panelName, { color: c.color }]} numberOfLines={1}>
            {col === 'w' ? '♔' : '♚'} {c.name} <Text style={styles.small}>({c.elo})</Text>{thinking ? <Text style={styles.small}>  · myśli…</Text> : null}
          </Text>
          <Text style={styles.panelText} numberOfLines={3}>{say[col] || ' '}</Text>
        </View>
      </View>
    );
  };

  return (
    <ScrollView contentContainerStyle={{ paddingTop: TOP_PAD, paddingBottom: 30, alignItems: 'center' }}>
      <View style={[styles.rowBetween, { width: boardSize, marginBottom: 8 }]}>
        <Pressable onPress={onQuit}><Text style={styles.back}>‹ Wybór postaci</Text></Pressable>
        <Text style={styles.title}>🍿 {w.name} vs {b.name}</Text>
      </View>
      <View style={{ width: boardSize, gap: 8 }}>
        {panel('b')}
        <Board state={state} size={boardSize} flipped={false} selected={-1} targets={[]} lastMove={lastMove} checkSq={checkSq} theme={theme} onDown={() => false} onTap={() => {}} onDrop={() => {}} readOnly />
        {panel('w')}
        <ScrollView horizontal ref={moveScroll} onContentSizeChange={() => moveScroll.current && moveScroll.current.scrollToEnd()} contentContainerStyle={{ gap: 10, alignItems: 'center', minHeight: 26 }}>
          {pairs.map(([x, y], i) => (
            <Text key={i} style={styles.moveInline}><Text style={{ color: UI.muted }}>{i + 1}. </Text>{x} {y || ''}</Text>
          ))}
        </ScrollView>
        {error && (
          <View style={styles.rowBetween}>
            <Text style={{ color: UI.danger, flex: 1 }}>⚠️ {error}</Text>
            <ActionBtn label="↻ Ponów" onPress={() => { setError(null); setRetry((x) => x + 1); }} />
          </View>
        )}
        {result ? (
          <>
            <View style={styles.resultBox}>
              <Text style={styles.resultScore}>{result.result}</Text>
              <Text style={styles.resultText}>{winnerText} · {result.reason}</Text>
            </View>
            <View style={styles.actions}>
              <ActionBtn label="📊 Analiza" highlight onPress={() => onAnalyze(moves.map((m) => m.move), null, null, null, 'duel')} />
              <ActionBtn label="↻ Rewanż (zamiana kolorów)" onPress={onRematch} />
            </View>
          </>
        ) : (
          <>
            <ChoiceRow options={SPEEDS.map(([k, l]) => [k, l])} value={speed} onChange={setSpeed} minWidth={100} />
            <View style={styles.actions}>
              <ActionBtn label={paused ? '▶ Wznów' : '⏸ Pauza'} highlight onPress={() => setPaused((p) => !p)} />
              <ActionBtn label="⏹ Zakończ" onPress={onQuit} />
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 760, gap: 12 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 10 },
  title: { color: UI.text, fontSize: 15, fontWeight: '800' },
  sub: { color: UI.muted, fontSize: 14, lineHeight: 20 },
  label: { color: UI.text, fontWeight: '800', fontSize: 16, marginBottom: 8 },
  box: { backgroundColor: UI.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: UI.border },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pick: { width: 104, alignItems: 'center', padding: 8, borderRadius: 14, borderWidth: 2, borderColor: 'transparent', backgroundColor: UI.card2 },
  pickName: { color: UI.text, fontWeight: '700', fontSize: 12, marginTop: 4 },
  pickElo: { fontWeight: '900', fontSize: 12 },
  small: { color: UI.muted, fontSize: 11, fontWeight: '600' },
  bigBtn: { backgroundColor: UI.accent, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 6 },
  bigBtnText: { color: UI.bg, fontSize: 16, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  panel: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: UI.card, borderRadius: 12, padding: 10, borderLeftWidth: 4, minHeight: 74 },
  panelName: { fontWeight: '900', fontSize: 14 },
  panelText: { color: UI.text, fontSize: 13, marginTop: 2 },
  moveInline: { color: UI.text, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8 },
  resultBox: { backgroundColor: UI.card, borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: UI.gold },
  resultScore: { color: UI.gold, fontSize: 30, fontWeight: '900' },
  resultText: { color: UI.text, fontWeight: '700', textAlign: 'center' },
});
