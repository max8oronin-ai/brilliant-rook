// Trening debiutów: postać uczy swojego repertuaru. Grasz jej stroną, aplikacja odpowiada ruchami
// przeciwnika z linii. Zły ruch = postać poprawia (2. pomyłka pokazuje strzałkę). Postęp zapisywany.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, ScrollView, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import Text from './TText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as C from './chess';
import * as S from './sound';
import Board from './Board';
import { COACHES, openingLinesFor } from './coaches';
import { Avatar } from './CoachesScreen';
import { useTalking, useMood } from './CoachAvatar';
import { speak, stop as stopVoice } from './voice';
import { UI } from './theme';

import { TOP_PAD } from './native';
const KEY = 'roszada.openingProgress';
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
const lineKey = (coach, color, line) => `${coach.id}|${color}|${line.moves}`;

const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] || '');

export default function OpeningTrainer({ theme, onBack }) {
  const [coach, setCoach] = useState(COACHES[1]);
  const [color, setColor] = useState('w');
  const [group, setGroup] = useState(null); // nazwa debiutu
  const [progress, setProgress] = useState({});
  useEffect(() => { AsyncStorage.getItem(KEY).then((v) => setProgress(JSON.parse(v || '{}'))); }, []);
  const markLearned = (k) => setProgress((p) => {
    const n = { ...p, [k]: true };
    AsyncStorage.setItem(KEY, JSON.stringify(n));
    return n;
  });

  const groups = useMemo(() => {
    const g = {};
    coach.openings[color].forEach((l) => { (g[l.name] = g[l.name] || []).push(l); });
    return Object.entries(g).map(([name, lines]) => ({ name, lines, learned: lines.filter((l) => progress[lineKey(coach, color, l)]).length }));
  }, [coach, color, progress]);

  if (group) {
    const g = groups.find((x) => x.name === group);
    return (
      <Drill key={coach.id + color + group} coach={coach} color={color} group={g} theme={theme} progress={progress}
        onLearned={markLearned} onBack={() => setGroup(null)} />
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: TOP_PAD }]}>
      <View style={styles.inner}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Menu</Text></Pressable>
        <Text style={styles.hero}>📚 Trening debiutów</Text>
        <Text style={styles.muted}>Wybierz postać i debiut. Grasz jej stroną — ona odpowiada ruchami przeciwnika i poprawia Twoje błędy.</Text>
        <View style={styles.coachRow}>
          {COACHES.map((c) => (
            <Pressable key={c.id} onPress={() => setCoach(c)} style={[styles.coachPick, coach.id === c.id && { borderColor: c.color, backgroundColor: c.color + '22' }]}>
              <Avatar coach={c} size={56} mood={coach.id === c.id ? 'happy' : 'neutral'} />
              <Text style={styles.coachName} numberOfLines={1}>{c.name.split(' ')[0]}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.row}>
          {[['w', '♔ Białymi'], ['b', '♚ Czarnymi']].map(([k, l]) => (
            <Pressable key={k} onPress={() => setColor(k)} style={[styles.chip, { flex: 1 }, color === k && styles.chipOn]}>
              <Text style={[styles.chipText, color === k && { color: UI.bg }]}>{l}</Text>
            </Pressable>
          ))}
        </View>
        {groups.map((g) => (
          <Pressable key={g.name} onPress={() => setGroup(g.name)} style={({ pressed }) => [styles.opCard, { borderColor: coach.color + '66' }, pressed && { opacity: 0.7 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.opName}>{g.name}</Text>
              <Text style={styles.muted}>{g.lines.length} {g.lines.length === 1 ? 'linia' : g.lines.length < 5 ? 'linie' : 'linii'} · opanowane {g.learned}/{g.lines.length}</Text>
              <View style={styles.track}><View style={[styles.fill, { width: `${(g.learned / g.lines.length) * 100}%`, backgroundColor: coach.color }]} /></View>
            </View>
            <Text style={styles.back}>Ucz się ›</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

function Drill({ coach, color, group, theme, progress, onLearned, onBack }) {
  const SAY = openingLinesFor(coach);
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.min(width - 16, height - TOP_PAD - 280, 600));
  // Linia do nauki: najpierw te jeszcze nieopanowane.
  const chooseLine = () => {
    const fresh = group.lines.filter((l) => !progress[lineKey(coach, color, l)]);
    return pickOne(fresh.length ? fresh : group.lines);
  };
  const [line, setLine] = useState(chooseLine);
  const [round, setRound] = useState(0);
  const [pos, setPos] = useState(() => C.initialState());
  const [played, setPlayed] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [sel, setSel] = useState(-1);
  const [wrong, setWrong] = useState(0);
  const [errors, setErrors] = useState(0);
  const [status, setStatus] = useState('play'); // play | opp | done
  const [say, setSay] = useState(() => fill(pickOne(SAY.start), { name: group.name }));
  const { mood, moodKey, feel } = useMood();
  const talking = useTalking(say);
  const timers = useRef([]);
  const selBefore = useRef(-1);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => { timers.current.forEach(clearTimeout); stopVoice(); }, []);
  useEffect(() => { speak(coach.id, say); }, [say]);

  const target = line.moves.split(' ');
  const expected = played.length < target.length ? target[played.length] : null;

  // Start rundy: jeśli uczymy się czarnymi, pierwszy ruch robi „przeciwnik”.
  useEffect(() => {
    if (color === 'b' && played.length === 0) oppMove(C.initialState(), []);
  }, [round]);

  function oppMove(s, pl, tgt = target, ln = line) {
    setStatus('opp');
    later(() => {
      const m = C.moveFromUci(s, tgt[pl.length]);
      const ns = C.applyMove(s, m);
      S.play(m.captured ? 'capture' : C.inCheck(ns) ? 'check' : 'move');
      setPos(ns);
      setLastMove(m);
      const np = [...pl, tgt[pl.length]];
      setPlayed(np);
      if (np.length >= tgt.length) finish(ln);
      else setStatus('play');
    }, 550);
  }

  function finish(ln = line) {
    setStatus('done');
    S.play('end');
    if (errors === 0) {
      onLearned(lineKey(coach, color, ln));
      setSay(fill(pickOne(SAY.done), { name: group.name }));
      feel('happy', 0);
    } else {
      setSay(pickOne(SAY.doneErr));
      feel('thinking', 0);
    }
  }

  function userMove(m) {
    const uci = C.toUci(m);
    setSel(-1);
    // Inna linia tego samego debiutu z tym samym początkiem też jest dobra — przechodzimy na nią.
    const alt = uci === expected ? line : group.lines.find((l) => {
      const mv = l.moves.split(' ');
      return mv[played.length] === uci && played.every((u, i) => mv[i] === u);
    });
    if (alt) {
      const tgt = alt.moves.split(' ');
      if (alt !== line) setLine(alt);
      const ns = C.applyMove(pos, m);
      S.play(m.captured ? 'capture' : C.inCheck(ns) ? 'check' : 'move');
      setPos(ns);
      setLastMove(m);
      setWrong(0);
      const np = [...played, uci];
      setPlayed(np);
      if (Math.random() < 0.3) { setSay(pickOne(SAY.good)); feel('happy'); }
      if (np.length >= tgt.length) finish(alt);
      else oppMove(ns, np, tgt, alt);
    } else {
      const bm = C.moveFromUci(pos, expected);
      const best = bm ? C.toSAN(pos, bm) : expected;
      setErrors((e) => e + 1);
      setWrong((w) => w + 1);
      S.play('move');
      setSay(fill(pickOne(wrong >= 1 ? SAY.wrong2 : SAY.wrong), { best }));
      feel(wrong >= 1 ? 'sad' : 'shocked');
    }
  }

  function restart(newLine) {
    timers.current.forEach(clearTimeout);
    if (newLine) setLine(chooseLine());
    setPos(C.initialState());
    setPlayed([]);
    setLastMove(null);
    setSel(-1);
    setWrong(0);
    setErrors(0);
    setStatus('play');
    feel('neutral');
    setSay(fill(pickOne(SAY.start), { name: group.name }));
    setRound((r) => r + 1);
  }

  const canMove = status === 'play';
  const targets = useMemo(() => (sel >= 0 ? C.legalMoves(pos, sel) : []), [pos, sel]);
  const tryMove = (from, to) => {
    const ms = C.legalMoves(pos, from).filter((m) => m.to === to);
    if (!ms.length) return false;
    userMove(ms.find((x) => C.toUci(x) === expected) || ms.find((x) => !x.promo || x.promo === 'Q'));
    return true;
  };
  const onDown = (sq) => {
    if (!canMove) return false;
    if (sel >= 0 && targets.some((m) => m.to === sq)) return false;
    const p = pos.board[sq];
    if (p && p.c === color) { selBefore.current = sel; setSel(sq); S.tick(); return true; }
    return false;
  };
  const onTap = (sq, picked) => {
    if (!canMove) return;
    if (picked) { if (selBefore.current === sq) setSel(-1); return; }
    if (sel >= 0 && tryMove(sel, sq)) return;
    setSel(-1);
  };
  const onDrop = (from, to) => { if (canMove) tryMove(from, to); };

  const hintMove = canMove && wrong >= 2 && expected ? C.moveFromUci(pos, expected) : null;
  const arrows = hintMove ? [{ from: hintMove.from, to: hintMove.to, color: 'rgba(124,214,122,0.85)' }] : null;
  const myMoves = Math.ceil(target.length / 2);
  const done = Math.floor((played.length + (color === 'w' ? 1 : 0)) / 2);
  const learned = group.lines.filter((l) => progress[lineKey(coach, color, l)]).length;

  return (
    <ScrollView contentContainerStyle={{ paddingTop: TOP_PAD, paddingBottom: 30, alignItems: 'center' }}>
      <View style={[styles.rowBetween, { width: boardSize, marginBottom: 8 }]}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Debiuty</Text></Pressable>
        <Text style={styles.title} numberOfLines={1}>{group.name}</Text>
        <Text style={styles.muted}>{learned}/{group.lines.length} ✓</Text>
      </View>
      <View style={{ width: boardSize, gap: 10 }}>
        <View style={[styles.coachBox, { borderLeftColor: coach.color }]}>
          <Avatar coach={coach} size={56} talking={talking} mood={mood} moodKey={moodKey} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.coachNameBig, { color: coach.color }]}>{coach.name}</Text>
            <Text style={styles.text}>{say}</Text>
          </View>
        </View>
        <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(100, (played.length / target.length) * 100)}%`, backgroundColor: coach.color }]} /></View>
        <Board state={pos} size={boardSize} flipped={color === 'b'} selected={sel} targets={targets} lastMove={lastMove}
          checkSq={C.inCheck(pos) ? C.kingSq(pos.board, pos.turn) : -1} theme={theme} arrows={arrows}
          onDown={onDown} onTap={onTap} onDrop={onDrop} />
        <Text style={[styles.muted, { textAlign: 'center' }]}>
          {status === 'done' ? `Koniec linii · błędy: ${errors}` : `Twój ruch ${Math.min(done + 1, myMoves)} z ${myMoves}${errors ? ` · błędy: ${errors}` : ''}`}
        </Text>
        <View style={styles.row}>
          {status === 'done' ? (
            <>
              <Btn label="↻ Powtórz linię" onPress={() => restart(false)} />
              <Btn label="Następna linia ▶" primary onPress={() => restart(true)} />
            </>
          ) : (
            <>
              <Btn label="💡 Pokaż ruch" onPress={() => { if (canMove) { setWrong(2); setErrors((e) => e + 1); } }} />
              <Btn label="↻ Od początku" onPress={() => restart(false)} />
            </>
          )}
        </View>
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
  page: { padding: 16, paddingBottom: 40, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 760, gap: 12 },
  back: { color: UI.accent, fontSize: 16, fontWeight: '700' },
  hero: { color: UI.text, fontSize: 30, fontWeight: '800', marginTop: 6 },
  title: { color: UI.text, fontSize: 16, fontWeight: '800', flexShrink: 1, marginHorizontal: 8 },
  muted: { color: UI.muted, fontSize: 13, lineHeight: 19 },
  text: { color: UI.text, fontSize: 14, lineHeight: 20 },
  coachRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  coachPick: { alignItems: 'center', padding: 8, borderRadius: 14, borderWidth: 2, borderColor: UI.border, backgroundColor: UI.card, width: 92, gap: 4 },
  coachName: { color: UI.text, fontWeight: '700', fontSize: 12 },
  row: { flexDirection: 'row', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chip: { backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  chipOn: { backgroundColor: UI.accent },
  chipText: { color: UI.text, fontWeight: '800' },
  opCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: UI.card, borderRadius: 16, padding: 14, borderWidth: 2 },
  opName: { color: UI.text, fontSize: 16, fontWeight: '800' },
  track: { height: 6, borderRadius: 3, backgroundColor: UI.card2, overflow: 'hidden', marginTop: 6 },
  fill: { height: 6, borderRadius: 3 },
  coachBox: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: UI.card2, borderRadius: 14, padding: 12, borderLeftWidth: 4 },
  coachNameBig: { fontWeight: '800', fontSize: 14 },
  btn: { flex: 1, backgroundColor: UI.card2, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: UI.text, fontWeight: '800', fontSize: 13 },
});
