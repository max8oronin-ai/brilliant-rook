// „Zgadnij ruch” — słynne partie. Grasz stroną zwycięzcy; przeciwnik gra sam. Komentuje Edmund Crane.
// Punkty: trafienie za pierwszym razem 3, za drugim 1; po dwóch pudłach strzałka, po trzech ruch pokazany.
import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable } from 'react-native';
import Text from './TText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as C from './chess';
import * as S from './sound';
import MoveBoard from './MoveBoard';
import { FAMOUS } from './famousData';
import { coachById, openingLinesFor, pick } from './coaches';
import { setFlag } from './progress';
import { Page, CoachSays, Btn, useBoardSize, styles as T } from './TaskKit';
import { useMood } from './CoachAvatar';
import { UI } from './theme';

const KEY = 'roszada.famous';
const kasjan = coachById('kasjan');
const lines = openingLinesFor(kasjan);

export default function FamousGames({ theme, onBack }) {
  const [best, setBest] = useState({});
  const [game, setGame] = useState(null);
  useEffect(() => { AsyncStorage.getItem(KEY).then((v) => setBest(JSON.parse(v || '{}'))); }, [game]);

  if (game) return <Guess game={game} theme={theme} onBack={() => setGame(null)} />;
  return (
    <Page title="📜 Słynne partie" onBack={onBack}>
      <Text style={T.hero}>Zgadnij ruch</Text>
      <Text style={T.sub}>
        Zagraj ruchy mistrzów w najsłynniejszych partiach w historii. Za trafienie za pierwszym razem dostajesz 3 punkty, za drugim — 1.
        Komentuje Edmund Crane.
      </Text>
      {FAMOUS.map((g) => {
        const myMoves = g.moves.split(' ').filter((_, i) => (i % 2 === 0) === (g.side === 'w')).length;
        const b = best[g.id];
        return (
          <Pressable key={g.id} onPress={() => setGame(g)} style={({ pressed }) => [T.card, pressed && { opacity: 0.7 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={[T.cardTitle, { flex: 1 }]}>{g.title}</Text>
              <Text style={{ color: UI.gold, fontWeight: '800' }}>{g.level}</Text>
            </View>
            <Text style={T.text}>{g.players}</Text>
            <Text style={T.muted}>{g.place} · grasz {g.side === 'w' ? 'białymi' : 'czarnymi'} · {myMoves} ruchów do zgadnięcia</Text>
            <Text style={[T.muted, { color: b ? UI.accent : UI.muted }]}>{b ? `Najlepszy wynik: ${b} / ${myMoves * 3} pkt` : 'Jeszcze nie grane'}</Text>
          </Pressable>
        );
      })}
    </Page>
  );
}

function Guess({ game, theme, onBack }) {
  const size = useBoardSize(340);
  const sans = useRef(game.moves.split(' ')).current;
  const maxPts = sans.filter((_, i) => (i % 2 === 0) === (game.side === 'w')).length * 3;
  const [pos, setPos] = useState(() => C.initialState());
  const [ply, setPly] = useState(0); // ile półruchów już zagrano
  const [last, setLast] = useState(null);
  const [wrongs, setWrongs] = useState(0);
  const [pts, setPts] = useState(0);
  const [hits, setHits] = useState(0);
  const [say, setSay] = useState(game.intro);
  const { mood, moodKey, feel } = useMood();
  const timer = useRef(null);
  const done = ply >= sans.length;
  const myTurn = !done && pos.turn === game.side;
  const expected = !done ? C.moveFromSAN(pos, sans[ply]) : null;

  useEffect(() => () => clearTimeout(timer.current), []);
  const play = (m, s = pos) => {
    const ns = C.applyMove(s, m);
    S.play(C.inCheck(ns) ? 'check' : m.captured ? 'capture' : m.flag === 'K' || m.flag === 'Q' ? 'castle' : 'move');
    setPos(ns);
    setLast(m);
    setPly((p) => p + 1);
    setWrongs(0);
    return ns;
  };

  // Ruch przeciwnika gra się sam.
  useEffect(() => {
    if (done || myTurn || !expected) return;
    timer.current = setTimeout(() => play(expected), ply === 0 ? 1200 : 800);
    return () => clearTimeout(timer.current);
  }, [ply, done, myTurn]);

  // Koniec partii: zapis najlepszego wyniku.
  useEffect(() => {
    if (!done) return;
    setFlag('famousDone');
    AsyncStorage.getItem(KEY).then((v) => {
      const b = JSON.parse(v || '{}');
      if (!b[game.id] || pts > b[game.id]) AsyncStorage.setItem(KEY, JSON.stringify({ ...b, [game.id]: pts }));
    });
    const pct = pts / maxPts;
    setSay(`${game.notes[sans.length] ? game.notes[sans.length] + ' ' : ''}${pct >= 0.7 ? pick(kasjan.lines.tBrilliant) : pick(lines.done, { name: '' })}`);
    feel(pct >= 0.5 ? 'happy' : 'thinking', 0);
  }, [done]);

  function onMove(m) {
    if (!expected) return;
    if (C.toUci(m) === C.toUci(expected)) {
      const gain = wrongs === 0 ? 3 : wrongs === 1 ? 1 : 0;
      setPts((p) => p + gain);
      if (gain) setHits((h) => h + 1);
      const note = game.notes[ply + 1];
      setSay(note || (gain === 3 ? pick(kasjan.lines.tBest) : pick(kasjan.lines.tGood)));
      feel(gain === 3 ? 'happy' : 'neutral');
      play(m);
    } else {
      S.play('move');
      const n = wrongs + 1;
      setWrongs(n);
      if (n >= 3) {
        setSay(`Mistrz zagrał ${sans[ply].replace(/[+#]/g, '')}. ${game.notes[ply + 1] || ''}`);
        feel('sad');
        play(expected);
      } else {
        setSay(n === 2 ? pick(lines.wrong2, { best: '' }) : pick(lines.wrong));
        feel('thinking');
      }
    }
  }

  const arrow = myTurn && wrongs >= 2 && expected ? [{ from: expected.from, to: expected.to }] : null;
  const moveNo = Math.floor(ply / 2) + 1;
  return (
    <Page title={game.title} onBack={onBack} right={<Text style={{ color: UI.gold, fontWeight: '900' }}>{pts} pkt</Text>}>
      <CoachSays coach={kasjan} text={say} mood={mood} moodKey={moodKey} />
      <View style={{ alignItems: 'center' }}>
        <MoveBoard state={pos} color={game.side} size={size} theme={theme} enabled={myTurn} onMove={onMove} lastMove={last} arrows={arrow} expectUci={expected && C.toUci(expected)} />
      </View>
      <View style={[T.card, { flexDirection: 'row', justifyContent: 'space-between' }]}>
        <Text style={T.text}>{done ? 'Koniec partii' : myTurn ? `Ruch ${moveNo}: Twój ruch — zgadnij!` : 'Ruch przeciwnika…'}</Text>
        <Text style={T.muted}>trafienia {hits} · {pts}/{maxPts} pkt</Text>
      </View>
      {done ? (
        <View style={[T.card, { alignItems: 'center' }]}>
          <Text style={{ fontSize: 40 }}>{pts / maxPts >= 0.7 ? '🏆' : pts / maxPts >= 0.4 ? '🥈' : '📚'}</Text>
          <Text style={T.cardTitle}>Wynik: {pts} / {maxPts} pkt ({Math.round((pts / maxPts) * 100)}%)</Text>
          <View style={[T.row, { alignSelf: 'stretch', marginTop: 8 }]}>
            <Btn primary label="Wybierz inną partię" onPress={onBack} />
          </View>
        </View>
      ) : (
        <View style={T.row}>
          <Btn label="💡 Podpowiedź" disabled={!myTurn} onPress={() => setWrongs((w) => Math.max(w, 2))} />
          <Btn label="⏭ Pokaż ruch" disabled={!myTurn} onPress={() => { setSay(`Mistrz zagrał ${sans[ply].replace(/[+#]/g, '')}.`); play(expected); }} />
        </View>
      )}
    </Page>
  );
}
