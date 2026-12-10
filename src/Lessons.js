// Lekcje od zera z Jeżynką: jak chodzą bierki, bicie, roszada, bicie w przelocie, szach, mat i pat.
// Typy kroków:
//  stars — zbierz gwiazdki swoją bierką (czarne się nie ruszają, cały czas Twój ruch),
//  goal  — zrób ruch spełniający warunek (np. roszada); zły ruch jest cofany,
//  mate  — daj mata w jednym ruchu (pat = remis, trzeba spróbować jeszcze raz).
import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable } from 'react-native';
import Text from './TText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as C from './chess';
import * as S from './sound';
import MoveBoard from './MoveBoard';
import { coachById } from './coaches';
import { setFlag } from './progress';
import { Page, CoachSays, Btn, useBoardSize, pickLine, styles as T } from './TaskKit';
import { useMood } from './CoachAvatar';
import { UI } from './theme';

const KEY = 'roszada.lessons';
const jezynka = coachById('jezynka');
const sq = (n) => (8 - Number(n[1])) * 8 + C.FILES.indexOf(n[0]);
const captureAll = (m, ns) => !ns.board.some((p) => p && p.c === 'b' && p.t !== 'K');

export const LESSONS = [
  {
    id: 'rook', icon: '♜', title: 'Wieża',
    steps: [
      { type: 'stars', fen: '7k/8/8/8/8/8/8/R6K w - - 0 1', stars: ['a6', 'f6', 'f2'],
        text: 'Zaczynamy! To wieża. Jeździ prosto — w górę, w dół i na boki, tak daleko, jak chcesz. Zbierz wszystkie gwiazdki!' },
      { type: 'goal', fen: '7k/8/2p2p2/8/8/8/8/2R4K w - - 0 1', goal: captureAll, multi: true,
        text: 'Bierki bijemy, stając na polu przeciwnika. Zbij oba czarne piony wieżą!', wrong: 'Hmm, tak żadnego piona nie zbijesz. Wieża jeździ prosto!' },
    ],
  },
  {
    id: 'bishop', icon: '♝', title: 'Goniec',
    steps: [
      { type: 'stars', fen: '7k/8/8/8/8/8/8/2B4K w - - 0 1', stars: ['e3', 'g5', 'd8'],
        text: 'Goniec chodzi tylko po skosie. Ten tutaj zawsze zostanie na ciemnych polach — uparty jak jeż. Zbierz gwiazdki!' },
    ],
  },
  {
    id: 'queen', icon: '♛', title: 'Hetman',
    steps: [
      { type: 'stars', fen: '7k/8/8/8/8/8/8/3Q3K w - - 0 1', stars: ['d5', 'a8', 'a2', 'f7'],
        text: 'Hetman to wieża i goniec w jednym — prosto i po skosie. Najsilniejsza bierka na planszy, więc pilnuj jej dobrze.' },
    ],
  },
  {
    id: 'knight', icon: '♞', title: 'Skoczek',
    steps: [
      { type: 'stars', fen: '7k/8/8/8/8/8/8/1N5K w - - 0 1', stars: ['c3', 'e4', 'f6', 'd7'],
        text: 'Skoczek skacze literą L: dwa pola w jedną stronę i jedno w bok. Jako jedyny przeskakuje inne bierki. Hop, hop!' },
    ],
  },
  {
    id: 'king', icon: '♚', title: 'Król',
    steps: [
      { type: 'stars', fen: '7k/8/8/8/8/8/8/4K3 w - - 0 1', stars: ['d2', 'c3', 'c4'],
        text: 'Król chodzi o jedno pole w każdą stronę. Powoli, ale z godnością. Jak jeż przez ogródek.' },
    ],
  },
  {
    id: 'pawn', icon: '♟', title: 'Pion',
    steps: [
      { type: 'stars', fen: '7k/8/8/8/8/8/4P3/7K w - - 0 1', stars: ['e4', 'e6', 'e8'],
        text: 'Pion idzie tylko do przodu, o jedno pole. Z pozycji startowej może skoczyć o dwa. Doprowadź go do końca planszy — zamieni się w hetmana!' },
      { type: 'goal', fen: '7k/8/8/8/3p4/4P3/8/7K w - - 0 1', goal: captureAll,
        text: 'Pion bije inaczej, niż chodzi: na skos, o jedno pole do przodu. Zbij czarnego piona!', wrong: 'Tak pion tylko idzie. Bije na skos — spróbuj jeszcze raz!' },
    ],
  },
  {
    id: 'castle', icon: '🏰', title: 'Roszada',
    steps: [
      { type: 'goal', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', goal: (m) => m.flag === 'K',
        text: 'Roszada chowa króla i wyciąga wieżę do gry. Przesuń króla o dwa pola w prawo, na g1 — wieża sama przeskoczy obok.', wrong: 'To nie była roszada. Kliknij króla i pole g1!' },
      { type: 'goal', fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1', goal: (m) => m.flag === 'Q',
        text: 'Jest też długa roszada — król idzie o dwa pola w lewo, na c1. Roszady nie wolno robić, gdy król jest szachowany albo ktoś już się ruszył królem lub tą wieżą.', wrong: 'Długa roszada: król na c1!' },
    ],
  },
  {
    id: 'ep', icon: '👻', title: 'Bicie w przelocie',
    steps: [
      { type: 'goal', fen: '7k/8/8/3pP3/8/8/8/7K w - d6 0 1', goal: (m) => m.flag === 'ep',
        text: 'Czarny pion właśnie skoczył o dwa pola obok Twojego. Możesz go zbić „w przelocie”: tak jakby poszedł tylko o jedno. Zagraj pionem na d6!', wrong: 'Sprytniej! Pion na d6 zbije czarnego w przelocie.' },
    ],
  },
  {
    id: 'check', icon: '⚠️', title: 'Szach',
    steps: [
      { type: 'goal', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', goal: (m, ns) => C.inCheck(ns),
        text: 'Szach to atak na króla. Zaatakuj czarnego króla wieżą!', wrong: 'Król czarnych dalej spokojnie śpi. Zaatakuj go!' },
      { type: 'goal', fen: '4k3/8/8/8/8/8/8/r3K3 w - - 0 1', goal: () => true,
        text: 'Ojej, teraz Twój król jest w szachu! Trzeba od razu się bronić — ucieknij królem z linii wieży.' },
    ],
  },
  {
    id: 'mate', icon: '🏁', title: 'Pierwszy mat',
    steps: [
      { type: 'mate', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
        text: 'Mat to szach, przed którym nie ma ucieczki — wtedy wygrywasz! Czarny król jest zamknięty własnymi pionami. Daj mata w jednym ruchu.' },
      { type: 'mate', fen: 'k7/8/2K5/8/8/8/8/1Q6 w - - 0 1',
        text: 'Hetman i król razem są groźni. Daj mata — Twój król może pilnować hetmana.' },
      { type: 'mate', fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1',
        text: 'Dwie wieże to drabina: jedna zamyka rząd, druga daje szacha. Mat w jednym!' },
      { type: 'mate', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
        text: 'Mat skoczkiem! Czarny król sam się zastawił swoimi bierkami. Znajdź ten skok.' },
    ],
  },
  {
    id: 'stalemate', icon: '🦔', title: 'Uwaga na pata',
    steps: [
      { type: 'mate', fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1',
        text: 'Pat to pułapka: przeciwnik nie jest w szachu, ale nie ma żadnego ruchu — wtedy jest remis! Daj mata, ale nie zamykaj króla bez szacha.' },
    ],
  },
];

const PRAISE = ['Ojej, świetnie!', 'Brawo, na szóstkę!', 'Super! Masz bystre oko.', 'Pięknie! Należy Ci się kawałek szarlotki.', 'Tak jest! Jestem z Ciebie dumna.'];

const freshState = (fen) => C.fromFEN(fen);

export default function Lessons({ theme, onBack }) {
  const [done, setDone] = useState({});
  const [open, setOpen] = useState(null);
  useEffect(() => { AsyncStorage.getItem(KEY).then((v) => setDone(JSON.parse(v || '{}'))).catch(() => {}); }, [open]);
  const finish = async (id) => {
    const nd = { ...done, [id]: true };
    setDone(nd);
    await AsyncStorage.setItem(KEY, JSON.stringify(nd)).catch(() => {});
    if (LESSONS.every((l) => nd[l.id])) setFlag('lessonsDone');
  };

  if (open) {
    const i = LESSONS.findIndex((l) => l.id === open);
    const next = LESSONS[i + 1];
    return (
      <Lesson
        key={open}
        lesson={LESSONS[i]}
        theme={theme}
        onBack={() => setOpen(null)}
        onDone={() => finish(open)}
        onNext={next ? () => setOpen(next.id) : null}
      />
    );
  }
  const count = LESSONS.filter((l) => done[l.id]).length;
  return (
    <Page title="🦔 Lekcje z Jeżynką" onBack={onBack}>
      <CoachSays coach={jezynka} text={count === LESSONS.length ? 'Wszystkie lekcje zaliczone! Teraz możesz zagrać ze mną. Uprzedzam: mam kolce.' : 'Dzień dobry! Nauczę Cię szachów od zera. Zacznij od pierwszej lekcji, krok po kroku i bez pośpiechu.'} />
      <Text style={T.muted}>Ukończone: {count} / {LESSONS.length}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {LESSONS.map((l, i) => (
          <Pressable key={l.id} onPress={() => setOpen(l.id)} style={({ pressed }) => [T.card, { flexGrow: 1, minWidth: 140, flexBasis: 140, alignItems: 'center' }, done[l.id] && { borderColor: UI.accent }, pressed && { opacity: 0.7 }]}>
            <Text style={{ fontSize: 34, color: UI.text }}>{l.icon}</Text>
            <Text style={T.cardTitle}>{i + 1}. {l.title}</Text>
            <Text style={[T.muted, done[l.id] && { color: UI.accent }]}>{done[l.id] ? '✓ zaliczona' : `${l.steps.length} ${l.steps.length === 1 ? 'zadanie' : 'zadania'}`}</Text>
          </Pressable>
        ))}
      </View>
    </Page>
  );
}

function Lesson({ lesson, theme, onBack, onDone, onNext }) {
  const size = useBoardSize(330, 520);
  const [step, setStep] = useState(0);
  const st = lesson.steps[step];
  const [pos, setPos] = useState(() => freshState(st.fen));
  const [stars, setStars] = useState(() => new Set((st.stars || []).map(sq)));
  const [last, setLast] = useState(null);
  const [say, setSay] = useState(st.text);
  const [solved, setSolved] = useState(false);
  const [finished, setFinished] = useState(false);
  const { mood, moodKey, feel } = useMood();
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const reset = (k = step) => {
    clearTimeout(timer.current);
    const s = lesson.steps[k];
    setPos(freshState(s.fen));
    setStars(new Set((s.stars || []).map(sq)));
    setLast(null);
    setSolved(false);
    setSay(s.text);
  };
  const nextStep = () => {
    if (step + 1 < lesson.steps.length) { setStep(step + 1); reset(step + 1); return; }
    setFinished(true);
    setSay(`Lekcja „${lesson.title}” zaliczona! ${pickLine(PRAISE)}`);
    feel('happy', 0);
    onDone();
  };
  const win = (text) => { setSolved(true); setSay(text || pickLine(PRAISE)); feel('happy'); S.play('end'); };

  function onMove(m) {
    const prev = pos;
    const ns = C.applyMove(pos, m);
    S.play(C.inCheck(ns) ? 'check' : m.captured ? 'capture' : m.flag === 'K' || m.flag === 'Q' ? 'castle' : 'move');
    setLast(m);
    if (st.type === 'stars') {
      // Czarne stoją — znowu ruch białych.
      const keep = { ...ns, turn: 'w', ep: -1 };
      setPos(keep);
      if (stars.has(m.to)) {
        const left = new Set(stars);
        left.delete(m.to);
        setStars(left);
        if (!left.size) win(m.promo ? 'Pion doszedł do końca i został hetmanem! ' + pickLine(PRAISE) : null);
        else if (m.promo) setSay('Promocja! Pion zamienił się w hetmana.');
      }
      return;
    }
    if (st.type === 'goal') {
      if (st.goal(m, ns)) {
        if (st.multi && !captureAll(m, ns)) return;
        setPos(st.multi ? { ...ns, turn: 'w', ep: -1 } : ns);
        win();
        return;
      }
      if (st.multi && m.captured) { setPos({ ...ns, turn: 'w', ep: -1 }); setSay('Jest! Jeszcze jeden.'); return; }
      setPos(ns);
      setSay(st.wrong || 'Nie tym razem — spróbuj jeszcze raz.');
      feel('thinking');
      timer.current = setTimeout(() => { setPos(prev); setLast(null); }, 900);
      return;
    }
    // mate
    setPos(ns);
    const status = C.gameStatus(ns, 1);
    if (status && status.reason === 'Szach-mat') { win('Szach-mat! ' + pickLine(PRAISE)); return; }
    setSay(status && status.reason === 'Pat'
      ? 'Ups, pat! Czarny król nie ma ruchu, ale nie jest w szachu — to remis. Spróbuj jeszcze raz.'
      : C.inCheck(ns) ? 'To szach, ale król jeszcze może uciec. Szukaj dalej!' : 'To nie mat. Szukaj ruchu z szachem, przed którym nie ma ucieczki!');
    feel(status ? 'shocked' : 'thinking');
    timer.current = setTimeout(() => { setPos(prev); setLast(null); }, 1100);
  }

  const marks = st.type === 'stars' ? Array.from({ length: 64 }, (_, i) => (stars.has(i) ? '⭐' : null)) : null;
  return (
    <Page title={`${lesson.icon} ${lesson.title}`} onBack={onBack} right={<Text style={T.muted}>{Math.min(step + 1, lesson.steps.length)}/{lesson.steps.length}</Text>}>
      <CoachSays coach={jezynka} text={say} mood={mood} moodKey={moodKey} />
      <View style={{ alignItems: 'center' }}>
        <MoveBoard state={pos} color="w" size={size} theme={theme} enabled={!solved && !finished && pos.turn === 'w'} onMove={onMove} lastMove={last} marks={marks} />
      </View>
      {finished ? (
        <View style={T.row}>
          <Btn label="↺ Jeszcze raz" onPress={() => { setFinished(false); setStep(0); reset(0); }} />
          {onNext ? <Btn primary label="Następna lekcja ›" onPress={onNext} /> : <Btn primary label="Wszystkie lekcje" onPress={onBack} />}
        </View>
      ) : (
        <View style={T.row}>
          <Btn label="↺ Od nowa" onPress={() => reset()} />
          {solved && <Btn primary label={step + 1 < lesson.steps.length ? 'Dalej ›' : 'Zakończ lekcję ✓'} onPress={nextStep} />}
        </View>
      )}
    </Page>
  );
}
