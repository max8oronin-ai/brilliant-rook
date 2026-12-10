// „Twoje błędy”: pozycje z Twoich partii, w których zagrałeś błąd albo podstawkę. Znajdź lepszy ruch.
// Błędy zbierają się same, gdy analizujesz partię (przycisk „Analiza” po partii).
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Text from './TText';
import * as C from './chess';
import * as S from './sound';
import MoveBoard from './MoveBoard';
import { COACHES, coachById, openingLinesFor, pick } from './coaches';
import * as Net from './net';
import { winPct } from './Analysis';
import { loadMistakes, recordMistake, mastered, clearMastered } from './mistakes';
import { Page, CoachSays, Btn, useBoardSize, styles as T } from './TaskKit';
import { useMood } from './CoachAvatar';
import { UI } from './theme';

const ago = (t) => {
  const d = Math.floor((Date.now() - t) / 86400000);
  return d <= 0 ? 'dziś' : d === 1 ? 'wczoraj' : `${d} dni temu`;
};

export default function MistakesScreen({ theme, onBack }) {
  const size = useBoardSize(330);
  const [list, setList] = useState(null);
  const [cur, setCur] = useState(null); // aktualny błąd
  const [pos, setPos] = useState(null);
  const [last, setLast] = useState(null);
  const [status, setStatus] = useState('play'); // play | wrong | solved | shown
  const [wrongs, setWrongs] = useState(0);
  const [say, setSay] = useState('');
  const { mood, moodKey, feel } = useMood();

  const reload = () => loadMistakes().then(setList);
  useEffect(() => { reload(); }, []);
  const todo = useMemo(() => (list || []).filter((m) => !mastered(m)), [list]);
  const coach = cur ? coachById(cur.coachId) || COACHES[0] : COACHES[0];
  const lines = openingLinesFor(coach);

  function open(m) {
    const s = C.fromFEN(m.fen);
    setCur(m);
    setPos(s);
    setLast(null);
    setStatus('play');
    setWrongs(0);
    const lostTxt = m.lost ? ` i straciłeś ${m.lost}` : '';
    setSay(`Pamiętasz? Tu zagrałeś ${m.playedSan}${lostTxt}. Znajdź lepszy ruch!`);
    feel('thinking', 0);
  }
  function next() {
    const rest = todo.filter((m) => !cur || m.id !== cur.id);
    if (rest.length) open(rest[Math.floor(Math.random() * Math.min(rest.length, 10))]);
    else { setCur(null); reload(); }
  }

  // Ruch inny niż najlepszy też się liczy, jeśli silnik ocenia go prawie tak samo (strata ≤ 6% szans).
  async function goodEnough(ns) {
    try {
      const [eb, ea] = await Net.analyze([cur.fen, C.toFEN(ns)], 12);
      const mine = (e) => (pos.turn === 'w' ? winPct(e) : 100 - winPct(e));
      return mine(eb) - mine(ea) <= 6;
    } catch {
      return false;
    }
  }
  async function onMove(m) {
    const uci = C.toUci(m);
    const ns = C.applyMove(pos, m);
    const mate = C.inCheck(ns) && !C.allLegal(ns).length;
    let ok = uci === cur.best || mate;
    let alt = false;
    if (!ok && uci !== cur.played) {
      setStatus('checking');
      ok = alt = await goodEnough(ns);
    }
    if (ok) {
      S.play(m.captured ? 'capture' : 'move');
      setPos(ns);
      setLast(m);
      setStatus('solved');
      setSay(alt ? `Dobry ruch! Silnik najbardziej lubi ${cur.bestSan}, ale Twój też jest w porządku.` : pick(coach.lines.tBest));
      feel('happy');
      recordMistake(cur.id, wrongs === 0).then(reload);
    } else {
      S.play('move');
      const n = wrongs + 1;
      setWrongs(n);
      setStatus('wrong');
      setSay(n >= 2 ? pick(lines.wrong2, { best: cur.bestSan }) : uci === cur.played ? 'To ten sam ruch co w partii! Poszukaj czegoś lepszego.' : pick(lines.wrong));
      feel(n >= 2 ? 'thinking' : 'sad');
      setTimeout(() => setStatus((st) => (st === 'wrong' ? 'play' : st)), 600);
    }
  }
  function showBest() {
    const m = C.moveFromUci(pos, cur.best);
    setPos(C.applyMove(pos, m));
    setLast(m);
    setStatus('shown');
    setSay(`Najlepszy był ruch ${cur.bestSan}. Wrócimy do tej pozycji później.`);
    recordMistake(cur.id, false).then(reload);
  }

  if (!list) return <Page title="🩹 Twoje błędy" onBack={onBack}><Text style={T.muted}>Ładuję…</Text></Page>;

  if (!cur) {
    const done = list.filter(mastered).length;
    return (
      <Page title="🩹 Twoje błędy" onBack={onBack}>
        <Text style={T.hero}>Ucz się na swoich błędach</Text>
        <Text style={T.sub}>
          Gdy przeanalizujesz partię (przycisk „📊 Analiza” po partii), Twoje błędy i podstawki trafiają tutaj jako zadania.
          Rozwiąż każde dwa razy z rzędu — wtedy uznajemy je za opanowane.
        </Text>
        <View style={T.card}>
          <Text style={T.cardTitle}>Do powtórki: {todo.length}</Text>
          <Text style={T.muted}>Opanowane: {done} · wszystkie: {list.length}</Text>
        </View>
        {todo.length ? (
          <Btn primary label="▶ Zacznij powtórkę" onPress={next} />
        ) : (
          <Text style={[T.text, { textAlign: 'center' }]}>
            {list.length ? '🎉 Wszystkie błędy opanowane! Zagraj i przeanalizuj kolejne partie.' : 'Na razie pusto. Zagraj partię i otwórz jej analizę.'}
          </Text>
        )}
        {todo.slice(0, 8).map((m) => (
          <View key={m.id} style={[T.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
            <Text style={{ fontSize: 22 }}>{m.kind === 'blunder' ? '⁉️' : '❓'}</Text>
            <View style={{ flex: 1 }}>
              <Text style={T.text}>Zagrałeś <Text style={{ fontWeight: '900' }}>{m.playedSan}</Text>{m.lost ? ` — strata: ${m.lost}` : ''}</Text>
              <Text style={T.muted}>{ago(m.date)}{m.coachId && coachById(m.coachId) ? ` · partia z: ${coachById(m.coachId).name}` : ''}{m.tries ? ` · prób: ${m.tries}` : ''}</Text>
            </View>
            <Btn label="Rozwiąż" onPress={() => open(m)} style={{ flex: 0 }} />
          </View>
        ))}
        {done > 0 && <Btn label={`🧹 Usuń opanowane (${done})`} onPress={() => clearMastered().then(reload)} />}
      </Page>
    );
  }

  const hint = wrongs >= 2 && status === 'play' ? C.moveFromUci(pos, cur.best) : null;
  const finished = status === 'solved' || status === 'shown';
  return (
    <Page title="🩹 Twoje błędy" onBack={() => { setCur(null); reload(); }} right={<Text style={{ color: UI.gold, fontWeight: '900' }}>{todo.length}</Text>}>
      <CoachSays coach={coach} text={say} mood={mood} moodKey={moodKey} color={status === 'solved' ? UI.accent : status === 'wrong' ? UI.danger : undefined} />
      <View style={{ alignItems: 'center' }}>
        <MoveBoard
          state={pos}
          color={cur.color}
          size={size}
          theme={theme}
          enabled={status === 'play'}
          onMove={onMove}
          lastMove={last}
          expectUci={cur.best}
          arrows={hint ? [{ from: hint.from, to: hint.to }] : null}
        />
      </View>
      <Text style={[T.muted, { textAlign: 'center' }]}>Grasz {cur.color === 'w' ? 'białymi' : 'czarnymi'} · {cur.kind === 'blunder' ? 'podstawka' : 'błąd'} z partii ({ago(cur.date)})</Text>
      <View style={T.row}>
        {finished ? (
          <Btn primary label="Następny błąd ▶" onPress={next} />
        ) : (
          <>
            <Btn label="💡 Podpowiedź" onPress={() => setWrongs((w) => Math.max(w, 2))} />
            <Btn label="👁 Pokaż ruch" onPress={showBest} />
          </>
        )}
      </View>
    </Page>
  );
}
