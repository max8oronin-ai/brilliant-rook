// Animowane, rysowane awatary trenerów (własne rysunki SVG, styl kreskówkowy z cieniowaniem).
// Animacje: oddychanie (lekkie kołysanie), mruganie i ruszanie ustami, gdy postać mówi (talking),
// kiwanie głową przy mówieniu oraz miny i reakcje (mood): happy, shocked, sad, thinking, smug — z emotką w dymku.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Animated, Easing, Platform } from 'react-native';
import Svg, { Path, Circle, Ellipse, Rect, G } from 'react-native-svg';

const NATIVE = Platform.OS !== 'web';

/* --------------------- wspólne części postaci z lasu i kosmosu --------------------- */

// Duże kreskówkowe oczy. xs = środki oczu, lid = kolor powieki (zwykle kolor futra).
function BigEyes({ blink, mood, xs = [40, 60], y = 45, r = 6, iris = '#e0a52e', lid = '#8a5a34', line = '#231a14' }) {
  return (
    <G>
      {xs.map((x) => {
        if (blink) return <Path key={x} d={`M${x - r} ${y} Q${x} ${y + r * 0.6} ${x + r} ${y}`} stroke={line} strokeWidth="2" fill="none" strokeLinecap="round" />;
        if (mood === 'happy') return <Path key={x} d={`M${x - r} ${y + 2} Q${x} ${y - r} ${x + r} ${y + 2}`} stroke={line} strokeWidth="2.4" fill="none" strokeLinecap="round" />;
        const pupil = mood === 'shocked' ? r * 0.28 : r * 0.48;
        const lx = mood === 'thinking' ? r * 0.25 : 0;
        const ly = mood === 'thinking' ? -r * 0.25 : mood === 'sad' ? r * 0.2 : 0;
        return (
          <G key={x}>
            <Circle cx={x} cy={y} r={r} fill="#fffdf6" stroke={line} strokeWidth="1" />
            <Circle cx={x + lx} cy={y + ly} r={r * 0.74} fill={iris} />
            <Circle cx={x + lx} cy={y + ly} r={pupil} fill="#14100d" />
            <Circle cx={x + r * 0.3} cy={y - r * 0.34} r={r * 0.2} fill="#fff" />
            {(mood === 'smug' || mood === 'sad') && (
              <Path d={`M${x - r - 0.6} ${y} Q${x} ${y - r * 0.5} ${x + r + 0.6} ${y} A${r + 0.6} ${r + 0.6} 0 0 0 ${x - r - 0.6} ${y} Z`} fill={lid} stroke={line} strokeWidth="1" />
            )}
          </G>
        );
      })}
      {mood === 'sad' && !blink && <Path d={`M${xs[0] - 3} ${y + r} q-2 3.6 0 5 q2 -1.4 0 -5 Z`} fill="#9fe3ff" />}
    </G>
  );
}

// Pyszczek pod nosem: y = linia ust.
function Snout({ talk, mood, y = 61, line = '#4a2d20', w = 5 }) {
  if (talk || mood === 'shocked') return <Ellipse cx="50" cy={y + 1} rx={w * 0.6} ry={mood === 'shocked' ? 3.4 : 2.6} fill="#5b1f1f" />;
  if (mood === 'sad') return <Path d={`M${50 - w} ${y + 2} Q50 ${y - 2} ${50 + w} ${y + 2}`} stroke={line} strokeWidth="1.6" fill="none" strokeLinecap="round" />;
  if (mood === 'smug' || mood === 'thinking') return <Path d={`M${50 - w} ${y + 1} Q51 ${y + 2} ${50 + w} ${y - 1.5}`} stroke={line} strokeWidth="1.6" fill="none" strokeLinecap="round" />;
  return <Path d={`M${50 - w} ${y - 1} Q50 ${y + (mood === 'happy' ? 6 : 3)} ${50 + w} ${y - 1}`} stroke={line} strokeWidth="1.6" fill="none" strokeLinecap="round" />;
}

/* ------------------------------- postacie ------------------------------- */

const DRAW = {
  // Profesor Puchacz: brązowy puchacz z pędzelkami na uszach, biret i zielony szalik.
  puchacz: { bg: '#3f7f78', render: ({ blink, talk, mood }) => (
    <G>
      <Path d="M14 106 C14 84 30 72 50 72 C70 72 86 84 86 106 Z" fill="#7a5234" />
      <Path d="M34 106 C34 90 40 82 50 82 C60 82 66 90 66 106 Z" fill="#d9b98c" />
      <Path d="M42 92 l3 3 l3 -3 M52 92 l3 3 l3 -3 M47 99 l3 3 l3 -3" stroke="#a37a4c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <Path d="M25 34 L20 14 L41 25 Z M75 34 L80 14 L59 25 Z" fill="#5f3d25" />
      <Ellipse cx="50" cy="47" rx="28" ry="26" fill="#8b5f3c" />
      <Circle cx="38.5" cy="46" r="13" fill="#e6cda4" />
      <Circle cx="61.5" cy="46" r="13" fill="#e6cda4" />
      <Path d="M30 32 Q42 30 50 41 Q58 30 70 32" stroke="#5f3d25" strokeWidth="3.4" fill="none" strokeLinecap="round" transform={mood === 'shocked' ? 'translate(0 -3)' : undefined} />
      <BigEyes blink={blink} mood={mood} xs={[38.5, 61.5]} y={46} r={8} iris="#f2a71b" lid="#b98f5f" />
      {talk || mood === 'shocked' ? (
        <G>
          <Path d="M45 53 L55 53 L50 59 Z" fill="#f0b341" />
          <Path d="M46.5 60 L53.5 60 L50 65 Z" fill="#c98a22" />
        </G>
      ) : <Path d="M45 53 L55 53 L50 63 Z" fill="#f0b341" stroke="#c98a22" strokeWidth="0.8" />}
      <Path d="M26 72 Q50 84 74 72 L75 79 Q50 92 25 79 Z" fill="#2f9e62" />
      <Path d="M62 81 L70 79 L73 99 L64 100 Z" fill="#278653" />
      <Path d="M20 21 L50 10 L80 21 L50 31 Z" fill="#20242f" />
      <Path d="M76 22 L77 34" stroke="#f5c451" strokeWidth="1.6" />
      <Circle cx="77" cy="35.5" r="2.2" fill="#f5c451" />
    </G>
  ) },

  // Kosmo: fioletowy, trójoki kosmita-galareta w pomarańczowym skafandrze.
  kosmo: { bg: '#1d2350', render: ({ blink, talk, mood }) => (
    <G>
      <Circle cx="16" cy="24" r="1.2" fill="#fff" /><Circle cx="84" cy="30" r="1.5" fill="#fff" /><Circle cx="80" cy="66" r="1" fill="#fff" />
      <Path d="M12 106 C14 86 30 77 50 77 C70 77 86 86 88 106 Z" fill="#f08a3c" />
      <Ellipse cx="50" cy="78" rx="21" ry="6" fill="#dfe4f2" />
      <Circle cx="66" cy="93" r="4" fill="#4fd0ff" />
      <Path d="M50 22 Q46 13 53 7" stroke="#a26be8" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Circle cx="54" cy="7" r="4" fill="#ff7ac6" />
      <Path d="M22 58 C18 34 32 20 50 20 C68 20 82 34 78 58 C77 72 66 77 50 77 C34 77 23 72 22 58 Z" fill="#a26be8" />
      <Path d="M29 42 Q33 28 45 26" stroke="#cfa8ff" strokeWidth="3.2" fill="none" strokeLinecap="round" opacity="0.8" />
      <Circle cx="29" cy="62" r="2.6" fill="#8650cc" /><Circle cx="72" cy="60" r="3.2" fill="#8650cc" /><Circle cx="67" cy="67" r="1.8" fill="#8650cc" />
      <BigEyes blink={blink} mood={mood} xs={[34, 66]} y={48} r={6.4} iris="#35d0ba" lid="#8650cc" />
      <BigEyes blink={blink} mood={mood === 'sad' ? 'neutral' : mood} xs={[50]} y={37} r={7.2} iris="#ffcf4a" lid="#8650cc" />
      <Snout talk={talk} mood={mood} y={62} line="#4a2386" w={8} />
      {!talk && mood !== 'shocked' && mood !== 'sad' && <Path d="M47 63.6 l2 3.4 l2 -3.2 Z" fill="#fff" />}
    </G>
  ) },

  // Borzymir: ogromny, spokojny żubr w wełnianym szalu.
  borzymir: { bg: '#5d7f4a', render: ({ blink, talk, mood }) => (
    <G>
      <Path d="M2 106 C4 76 24 62 50 62 C76 62 96 76 98 106 Z" fill="#4b2f20" />
      <Path d="M25 36 C12 36 8 24 14 13 C16 23 23 26 31 27 Z M75 36 C88 36 92 24 86 13 C84 23 77 26 69 27 Z" fill="#ded2b8" stroke="#a89b7f" strokeWidth="0.8" />
      <Ellipse cx="22" cy="43" rx="8" ry="4.4" fill="#5d3a27" transform="rotate(18 22 43)" />
      <Ellipse cx="78" cy="43" rx="8" ry="4.4" fill="#5d3a27" transform="rotate(-18 78 43)" />
      <Path d="M27 40 C27 25 37 19 50 19 C63 19 73 25 73 40 C73 56 67 74 50 76 C33 74 27 56 27 40 Z" fill="#6f4830" />
      <Path d="M25 35 C23 20 35 11 50 11 C65 11 77 20 75 35 C71 31 68 38 63 33 C60 39 55 33 50 38 C45 33 40 39 37 33 C32 38 29 31 25 35 Z" fill="#3a2317" />
      <Path d="M34 22 q4 -5 9 -2 M48 18 q5 -4 10 1 M60 25 q4 -3 8 1" stroke="#5d3a27" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <BigEyes blink={blink} mood={mood} xs={[38, 62]} y={45} r={4.8} iris="#7b4a24" lid="#5d3a27" />
      <Ellipse cx="50" cy="62" rx="15" ry="11.5" fill="#c9a888" />
      <Ellipse cx="44" cy="58.5" rx="2.6" ry="1.9" fill="#3a2317" /><Ellipse cx="56" cy="58.5" rx="2.6" ry="1.9" fill="#3a2317" />
      <Snout talk={talk} mood={mood} y={66} w={6} />
      <Path d="M42 73 Q50 92 58 73 Q50 78 42 73 Z" fill="#3a2317" />
      <Path d="M16 80 Q50 98 84 80 L88 90 Q50 110 12 90 Z" fill="#b8433a" />
      <Path d="M24 86 l3 8 M38 92 l1 8 M62 92 l-1 8 M76 86 l-3 8" stroke="#f1d9a6" strokeWidth="2.4" />
    </G>
  ) },

  // Błysk: szary zając w goglach i żółtej kurtce z piorunem.
  blysk: { bg: '#3a6ea8', render: ({ blink, talk, mood }) => (
    <G>
      <Path d="M14 106 C16 85 31 76 50 76 C69 76 84 85 86 106 Z" fill="#f5c431" />
      <Path d="M53 81 L43 94 L49.5 94 L46 105 L58 90 L51.5 90 Z" fill="#2b2d38" />
      <G transform={mood === 'sad' ? 'rotate(-16 38 28)' : undefined}>
        <Path d="M33 30 C25 13 27 -3 34 -3 C41 -2 44 14 43 28 Z" fill="#a9afba" />
        <Path d="M35 25 C30 13 31 3 34.5 3 C38 4 40 14 39.5 25 Z" fill="#efb0ad" />
      </G>
      <G transform={mood === 'shocked' ? undefined : 'rotate(14 60 28)'}>
        <Path d="M67 30 C75 13 73 -3 66 -3 C59 -2 56 14 57 28 Z" fill="#a9afba" />
        <Path d="M65 25 C70 13 69 3 65.5 3 C62 4 60 14 60.5 25 Z" fill="#efb0ad" />
      </G>
      <Path d="M26 50 C26 34 37 25 50 25 C63 25 74 34 74 50 C74 65 64 74 50 74 C36 74 26 65 26 50 Z" fill="#b9bfc9" />
      <Ellipse cx="43" cy="60" rx="9" ry="7.6" fill="#f3f4f6" /><Ellipse cx="57" cy="60" rx="9" ry="7.6" fill="#f3f4f6" />
      <Path d="M26 34 Q50 24 74 34" stroke="#2b2d38" strokeWidth="3.4" fill="none" />
      <Rect x="31" y="25" width="17" height="10.5" rx="5" fill="#ff8a3d" stroke="#2b2d38" strokeWidth="2" />
      <Rect x="52" y="25" width="17" height="10.5" rx="5" fill="#ff8a3d" stroke="#2b2d38" strokeWidth="2" />
      <Path d="M34 31 l5 -4 M55 31 l5 -4" stroke="#ffe0c2" strokeWidth="1.6" strokeLinecap="round" />
      <BigEyes blink={blink} mood={mood} xs={[39, 61]} y={47} r={5.8} iris="#4f9a4a" lid="#98a0ad" />
      <Path d="M46.6 54 L53.4 54 L50 57.6 Z" fill="#e27f86" />
      {!talk && mood !== 'shocked' && <Rect x="47" y="62" width="6" height="5.4" rx="1" fill="#fff" stroke="#b9bfc9" strokeWidth="0.7" />}
      <Snout talk={talk} mood={mood} y={61.4} w={5} />
      <Path d="M36 59 L21 56 M36 62 L21 64 M64 59 L79 56 M64 62 L79 64" stroke="#eef0f4" strokeWidth="0.9" strokeLinecap="round" />
    </G>
  ) },

  // Kasjan: czarny kruk z monoklem i bordowym fularem.
  kasjan: { bg: '#8c7aa8', render: ({ blink, talk, mood }) => (
    <G>
      <Path d="M10 106 C12 84 28 72 50 72 C72 72 88 84 90 106 Z" fill="#1b1d2a" />
      <Path d="M20 106 q4 -14 14 -20 M80 106 q-4 -14 -14 -20" stroke="#3a3f5c" strokeWidth="2" fill="none" />
      <Path d="M36 24 L32 10 L43 18 L46 6 L52 17 L60 8 L61 22 Z" fill="#1b1d2a" />
      <Ellipse cx="50" cy="44" rx="24" ry="26" fill="#252839" />
      <Path d="M30 36 Q36 24 48 22" stroke="#4b5278" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <BigEyes blink={blink} mood={mood} xs={[39, 61]} y={41} r={5.6} iris="#b9c4d6" lid="#3a3f5c" line="#0d0e15" />
      <Path d="M32 34 L45 37 M68 34 L55 37" stroke="#0d0e15" strokeWidth="2.6" strokeLinecap="round" transform={mood === 'shocked' || mood === 'happy' ? 'translate(0 -4)' : undefined} />
      <Circle cx="61" cy="41" r="8.4" fill="rgba(220,235,255,0.14)" stroke="#e2bd5a" strokeWidth="1.8" />
      <Path d="M68 46 Q76 60 70 76" stroke="#e2bd5a" strokeWidth="1" fill="none" />
      {talk || mood === 'shocked' ? (
        <G>
          <Path d="M41 50 Q50 45 59 50 L50 65 Z" fill="#6b7183" />
          <Path d="M44 61 L50 68 L56 61 L50 75 Z" fill="#4d5263" />
        </G>
      ) : (
        <G>
          <Path d="M41 50 Q50 45 59 50 L50 72 Z" fill="#6b7183" />
          <Path d="M44 57 Q50 60 56 57" stroke="#3d4150" strokeWidth="1.2" fill="none" />
        </G>
      )}
      <Path d="M36 76 Q50 84 64 76 L60 88 L50 83 L40 88 Z" fill="#8f2439" />
      <Path d="M45 84 L55 84 L59 102 L50 97 L41 102 Z" fill="#a82c45" />
    </G>
  ) },

  // Jeżynka: mała jeżyca z jeżynami i liściem na kolcach, w niebieskim fartuszku.
  jezynka: { bg: '#e0a3ae', render: ({ blink, talk, mood }) => (
    <G>
      <Path
        d="M50 4 L56 14 L65 6 L68 17 L79 13 L78 25 L90 25 L85 36 L96 41 L87 48 L96 57 L85 60 L90 71 L78 70 L76 80 L24 80 L22 70 L10 71 L15 60 L4 57 L13 48 L4 41 L15 36 L10 25 L22 25 L21 13 L32 17 L35 6 L44 14 Z"
        fill="#6a4a3a" stroke="#4d3429" strokeWidth="1" strokeLinejoin="round"
      />
      <Path d="M30 22 l3 7 M42 16 l2 7 M58 16 l-2 7 M70 22 l-3 7 M20 38 l7 3 M80 38 l-7 3 M18 54 l7 0 M82 54 l-7 0" stroke="#a5836c" strokeWidth="1.8" strokeLinecap="round" />
      <Path d="M22 106 C23 88 34 78 50 78 C66 78 77 88 78 106 Z" fill="#e9cfae" />
      <Path d="M34 106 L36 86 Q50 92 64 86 L66 106 Z" fill="#5b8fd6" />
      <Circle cx="31" cy="36" r="5" fill="#e9cfae" /><Circle cx="69" cy="36" r="5" fill="#e9cfae" />
      <Path d="M27 52 C27 38 36 33 43 34 Q50 40 57 34 C64 33 73 38 73 52 C73 66 63 75 50 75 C37 75 27 66 27 52 Z" fill="#f4dfc2" />
      <Circle cx="33" cy="59" r="3.8" fill="#f2a08f" opacity="0.6" /><Circle cx="67" cy="59" r="3.8" fill="#f2a08f" opacity="0.6" />
      <BigEyes blink={blink} mood={mood} xs={[40, 60]} y={50} r={4.8} iris="#5a3a28" lid="#e0c39f" />
      <Ellipse cx="50" cy="58.4" rx="4" ry="3" fill="#2f211b" /><Circle cx="51.2" cy="57.4" r="0.9" fill="#fff" />
      <Snout talk={talk} mood={mood} y={65} w={4.6} />
      <Path d="M62 14 Q72 6 78 14 Q70 20 62 14 Z" fill="#5fae57" />
      {[[58, 17], [63, 19], [60.5, 23]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r="3.3" fill="#4b2a78" stroke="#7a52b0" strokeWidth="0.8" />)}
    </G>
  ) },

  // Zgrzyt: miedziany automat na korbkę, z jednym okiem-zegarem i obluzowaną śrubą.
  zgrzyt: { bg: '#2c3b45', render: ({ blink, talk, mood }) => (
    <G>
      <Path d="M18 106 L23 82 Q50 72 77 82 L82 106 Z" fill="#a85f34" />
      <Circle cx="50" cy="94" r="7" fill="#f0e4c8" stroke="#6d3a1e" strokeWidth="1.6" />
      <Path d="M50 94 L55 90" stroke="#b8332b" strokeWidth="1.6" strokeLinecap="round" />
      <Rect x="43" y="70" width="14" height="9" fill="#6d7780" />
      <Path d="M79 46 L90 46" stroke="#d8b04a" strokeWidth="3.4" />
      <Circle cx="93" cy="41" r="4" fill="none" stroke="#d8b04a" strokeWidth="2.6" /><Circle cx="93" cy="51" r="4" fill="none" stroke="#d8b04a" strokeWidth="2.6" />
      <Path d="M36 22 L39 10 L61 10 L64 22 Z" fill="#6d7780" />
      <Path d={mood === 'shocked' || mood === 'thinking' ? 'M44 8 q-4 -4 0 -7 M55 8 q4 -4 0 -7' : 'M50 9 q-2 -3 0 -5'} stroke="#e8edf0" strokeWidth="2" fill="none" strokeLinecap="round" />
      <Path d="M22 30 Q22 20 34 20 L66 20 Q78 20 78 30 L75 64 Q74 72 64 72 L36 72 Q26 72 25 64 Z" fill="#c9784a" stroke="#8a4a28" strokeWidth="1.4" />
      {[[28, 26], [72, 26], [31, 66], [69, 66]].map(([x, y]) => <Circle key={x + '-' + y} cx={x} cy={y} r="1.8" fill="#8a4a28" />)}
      <Circle cx="38" cy="41" r="10" fill="#8a4a28" /><Circle cx="62" cy="42" r="8" fill="#6d7780" />
      <BigEyes blink={blink} mood={mood} xs={[38]} y={41} r={7.6} iris="#58d0c0" lid="#c9784a" />
      <BigEyes blink={blink} mood={mood === 'sad' ? 'smug' : mood} xs={[62]} y={42} r={5.6} iris="#ff6b4a" lid="#8d979f" />
      <Rect x="35" y="55" width="30" height={talk || mood === 'shocked' ? 12 : 8} rx="3" fill="#2a1a12" />
      <Path d="M41 55 v8 M47 55 v8 M53 55 v8 M59 55 v8" stroke="#e8c98a" strokeWidth="2.2" />
    </G>
  ) },
};

// Postać "mówi" przez chwilę po każdej nowej wypowiedzi (dłuższy tekst = dłużej).
export function useTalking(text) {
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (!text) return;
    setTalking(true);
    const t = setTimeout(() => setTalking(false), Math.min(3200, 600 + String(text).length * 45));
    return () => clearTimeout(t);
  }, [text]);
  return talking;
}

// Nastrój postaci: feel('happy') — na ~2.6 s, feel('thinking', 0) — aż do zmiany.
// Zwraca { mood, moodKey, feel }; moodKey rośnie przy każdej reakcji, żeby animacja zagrała ponownie.
export function useMood() {
  const [state, setState] = useState({ mood: 'neutral', key: 0 });
  const timer = useRef(null);
  const feel = useCallback((mood, ms = 2600) => {
    clearTimeout(timer.current);
    setState((s) => ({ mood, key: s.key + 1 }));
    if (ms > 0 && mood !== 'neutral') timer.current = setTimeout(() => setState((s) => ({ mood: 'neutral', key: s.key })), ms);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { mood: state.mood, moodKey: state.key, feel };
}

const EMOTE = { happy: '✨', shocked: '😲', sad: '💧', thinking: '💭', smug: '😎' };

export default function CoachAvatar({ coach, size = 48, talking = false, mood = 'neutral', moodKey = 0 }) {
  const art = DRAW[coach.id];
  const bob = useRef(new Animated.Value(0)).current;
  const jump = useRef(new Animated.Value(0)).current; // podskok / opadnięcie (w ułamku rozmiaru)
  const tilt = useRef(new Animated.Value(0)).current; // przechylenie głowy (stopnie)
  const pop = useRef(new Animated.Value(1)).current; // skala
  const emote = useRef(new Animated.Value(0)).current; // dymek z emotką
  const wobble = useRef(new Animated.Value(0)).current; // kiwanie przy mówieniu
  const [blink, setBlink] = useState(false);
  const [mouth, setMouth] = useState(false);

  // Reakcja na zmianę nastroju.
  useEffect(() => {
    const t = (v, toValue, duration, easing) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE });
    const sp = (v, toValue) => Animated.spring(v, { toValue, friction: 4, tension: 140, useNativeDriver: NATIVE });
    let anim;
    if (mood === 'happy') {
      anim = Animated.parallel([
        Animated.sequence([t(jump, -0.12, 170, Easing.out(Easing.quad)), t(jump, 0, 200, Easing.in(Easing.quad)), t(jump, -0.06, 140, Easing.out(Easing.quad)), t(jump, 0, 160, Easing.in(Easing.quad))]),
        Animated.sequence([t(tilt, -6, 170), t(tilt, 6, 220), t(tilt, 0, 200)]),
        sp(pop, 1),
      ]);
    } else if (mood === 'shocked') {
      pop.setValue(0.9);
      anim = Animated.parallel([
        sp(pop, 1.1),
        t(jump, -0.05, 120),
        Animated.sequence([t(tilt, -8, 60), t(tilt, 8, 70), t(tilt, -6, 70), t(tilt, 5, 70), t(tilt, -3, 70), t(tilt, 0, 70)]),
      ]);
    } else if (mood === 'sad') {
      anim = Animated.parallel([t(jump, 0.06, 600, Easing.out(Easing.quad)), t(tilt, -7, 700, Easing.inOut(Easing.quad)), t(pop, 0.96, 600)]);
    } else if (mood === 'thinking') {
      anim = Animated.parallel([t(tilt, 8, 600, Easing.inOut(Easing.quad)), t(jump, 0, 300), t(pop, 1, 300)]);
    } else if (mood === 'smug') {
      anim = Animated.parallel([t(tilt, -9, 260, Easing.out(Easing.back(2))), sp(pop, 1.05), t(jump, 0, 200)]);
    } else {
      anim = Animated.parallel([t(jump, 0, 350), t(tilt, 0, 350), t(pop, 1, 350)]);
    }
    const em = EMOTE[mood]
      ? Animated.sequence([t(emote, 0, 0), sp(emote, 1)])
      : t(emote, 0, 200);
    anim.start();
    em.start();
    return () => { anim.stop(); em.stop(); };
  }, [mood, moodKey]);

  // Kiwanie głową w rytm mówienia.
  useEffect(() => {
    if (!talking) { Animated.timing(wobble, { toValue: 0, duration: 150, useNativeDriver: NATIVE }).start(); return; }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wobble, { toValue: 1, duration: 260, useNativeDriver: NATIVE }),
        Animated.timing(wobble, { toValue: -1, duration: 260, useNativeDriver: NATIVE }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [talking]);

  // Oddychanie: bardzo lekkie kołysanie w górę i w dół.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1500 + Math.random() * 400, useNativeDriver: NATIVE }),
        Animated.timing(bob, { toValue: 0, duration: 1500 + Math.random() * 400, useNativeDriver: NATIVE }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  // Mruganie co kilka sekund.
  useEffect(() => {
    let t;
    const next = () => {
      t = setTimeout(() => {
        setBlink(true);
        t = setTimeout(() => { setBlink(false); next(); }, 130);
      }, 2000 + Math.random() * 3500);
    };
    next();
    return () => clearTimeout(t);
  }, []);

  // Mówienie: usta otwierają się i zamykają.
  useEffect(() => {
    if (!talking) { setMouth(false); return; }
    const id = setInterval(() => setMouth((m) => !m), 140);
    return () => clearInterval(id);
  }, [talking]);

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.035] });

  const outerY = jump.interpolate({ inputRange: [-1, 1], outputRange: [-size, size] });
  const rotate = Animated.add(tilt, Animated.multiply(wobble, 2.5)).interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] });
  const emoteSize = Math.max(14, size * 0.3);

  if (!art) return null;
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY: outerY }, { rotate }, { scale: pop }] }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: art.bg }}>
        <Animated.View style={{ width: size, height: size, transform: [{ translateY }] }}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Circle cx="50" cy="38" r="38" fill="#ffffff" opacity="0.1" />
            {art.render({ blink: blink && mood !== 'happy', talk: mouth, mood })}
          </Svg>
        </Animated.View>
      </View>
      {EMOTE[mood] && (
        <Animated.Text
          pointerEvents="none"
          style={{
            position: 'absolute', top: -emoteSize * 0.35, right: -emoteSize * 0.35, fontSize: emoteSize,
            opacity: emote, transform: [{ scale: emote }, { translateY: emote.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
          }}
        >
          {EMOTE[mood]}
        </Animated.Text>
      )}
    </Animated.View>
  );
}
