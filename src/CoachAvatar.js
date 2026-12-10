// Animowane, rysowane awatary trenerów (własne rysunki SVG, portrety ze światłem z lewej strony).
// Animacje: oddychanie (lekkie kołysanie), mruganie i ruszanie ustami, gdy postać mówi (talking),
// kiwanie głową przy mówieniu oraz miny i reakcje (mood): happy, shocked, sad, thinking, smug — z emotką w dymku.
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { View, Animated, Easing, Platform } from 'react-native';
import Svg, { Path, Circle, Ellipse, Rect, Line, G, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';

const NATIVE = Platform.OS !== 'web';

/* ------------------------------- wspólne części twarzy ------------------------------- */

const FACE = {
  oval: 'M33 40 C33 26 41 20 50 20 C59 20 67 26 67 40 C67 54 61 66 50 71 C39 66 33 54 33 40 Z',
  square: 'M31 38 C31 25 39 19 50 19 C61 19 69 25 69 38 L68 54 C67 63 59 71 50 72 C41 71 33 63 32 54 Z',
  long: 'M34 38 C34 25 41 18 50 18 C59 18 66 25 66 38 C66 54 61 68 50 74 C39 68 34 54 34 38 Z',
  soft: 'M34 40 C34 27 41 21 50 21 C59 21 66 27 66 40 C66 53 59 63 50 69 C41 63 34 53 34 40 Z',
};

// Jaśniejszy (k > 0) albo ciemniejszy (k < 0) odcień koloru.
const tint = (hex, k) => '#' + [1, 3, 5].map((i) => {
  const v = parseInt(hex.slice(i, i + 2), 16);
  return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0');
}).join('');

// Głowa z szyją: światło z lewej, cień po prawej, pod brodą i w oczodołach.
function Head({ g, face = 'oval', skin, shade, neck = 8 }) {
  const light = tint(skin, 0.45);
  return (
    <G>
      <Path d={`M${50 - neck} 58 L${50 - neck} 80 Q50 90 ${50 + neck} 80 L${50 + neck} 58 Z`} fill={g(skin)} />
      <Path d={`M${50 - neck} 64 Q50 80 ${50 + neck} 62 L${50 + neck} 74 Q50 86 ${50 - neck} 73 Z`} fill={tint(shade, -0.25)} opacity="0.6" />
      <Ellipse cx="33" cy="47" rx="3" ry="5.4" fill={g(skin)} /><Ellipse cx="67" cy="47" rx="3" ry="5.4" fill={g(shade)} />
      <Path d="M32.4 44.6 Q34 47 32.8 50" stroke={shade} strokeWidth="0.8" fill="none" />
      <Path d={FACE[face]} fill={g(skin)} />
      <Path d="M60 23 C67 30 67 52 53 70 C62 65 67 54 67 40 C67 31 64 26 60 23 Z" fill={shade} opacity="0.4" />
      <Path d="M62 30 C65 40 63 54 56 66 C63 61 67 52 67 40 C67 35 65 32 62 30 Z" fill={tint(shade, -0.2)} opacity="0.3" />
      <Ellipse cx="42" cy="44.6" rx="6.2" ry="4.2" fill={shade} opacity="0.4" /><Ellipse cx="58" cy="44.6" rx="6.2" ry="4.2" fill={shade} opacity="0.5" />
      <Ellipse cx="39" cy="54" rx="5" ry="3" fill="#e0664f" opacity="0.13" /><Ellipse cx="61" cy="54" rx="5" ry="3" fill="#c9503c" opacity="0.15" />
      <Ellipse cx="45" cy="32" rx="8" ry="5" fill={light} opacity="0.28" />
      <Ellipse cx="38.6" cy="51.4" rx="3.8" ry="1.5" fill={light} opacity="0.4" transform="rotate(-18 38.6 51.4)" />
      <Ellipse cx="49" cy="67.4" rx="3.6" ry="1.6" fill={light} opacity="0.3" />
    </G>
  );
}

// Oczy, brwi, nos i usta. brow = grubość brwi, lash = rzęsy, lips = kolor ust.
function Features({ blink, talk, mood, iris = '#5a3d28', hair = '#2b211c', shade, brow = 1.8, lash = false, lips = '#9c5548', mouthY = 60 }) {
  const up = mood === 'shocked' ? -2.6 : mood === 'happy' ? -1 : 0;
  const inner = mood === 'sad' ? -2 : mood === 'smug' || mood === 'thinking' ? 0.8 : 0.2;
  const open = mood === 'shocked' ? 3.2 : mood === 'smug' ? 1.5 : mood === 'happy' ? 1.8 : 2.3;
  const look = mood === 'thinking' ? [1, -0.7] : [0, 0];
  return (
    <G>
      {[42, 58].map((x) => {
        const s = x < 50 ? 1 : -1;
        return (
          <G key={x}>
            <Path d={`M${x - 5 * s} ${40.6 + up} Q${x - s} ${38 + up} ${x + 4.4 * s} ${40 + up + inner}`} stroke={hair} strokeWidth={brow} fill="none" strokeLinecap="round" />
            {blink ? <Path d={`M${x - 4} 46 Q${x} 47.6 ${x + 4} 46`} stroke="#2a1c18" strokeWidth="1.2" fill="none" strokeLinecap="round" /> : (
              <G>
                <Path d={`M${x - 4.2} 46 Q${x} ${46 - open * 1.7} ${x + 4.2} 46 Q${x} ${46 + open * 1.3} ${x - 4.2} 46 Z`} fill="#f6f1ea" />
                <Path d={`M${x - 4} 45.8 Q${x} ${46 - open * 1.7} ${x + 4} 45.8 Q${x} ${45.6 - open * 0.5} ${x - 4} 45.8 Z`} fill="#8d7f78" opacity="0.5" />
                <Circle cx={x + look[0]} cy={45.8 + look[1]} r={Math.min(2.1, open)} fill={tint(iris, -0.45)} />
                <Circle cx={x + look[0]} cy={46 + look[1]} r={Math.min(1.7, open)} fill={tint(iris, 0.15)} />
                <Circle cx={x + look[0]} cy={45.8 + look[1]} r={mood === 'shocked' ? 0.7 : 1} fill="#120d0b" />
                <Circle cx={x + look[0] - 0.7} cy={45 + look[1]} r="0.5" fill="#fff" />
                <Path d={`M${x - 4.4} 46 Q${x} ${46 - open * 1.8} ${x + 4.4} 46`} stroke="#2a1c18" strokeWidth={lash ? 1.5 : 1} fill="none" strokeLinecap="round" />
                {lash && <Path d={`M${x - 4.2 * s} 45.8 l${-1.8 * s} -1.5`} stroke="#2a1c18" strokeWidth="1.1" strokeLinecap="round" />}
              </G>
            )}
          </G>
        );
      })}
      <Path d="M51 43 Q52 50 54 53 Q53.4 55.8 50.4 55.6 Q51.4 50 51 43 Z" fill={shade} opacity="0.75" />
      <Path d="M49.4 42 Q49 49 49.2 52.6" stroke="#fff" strokeWidth="1.3" opacity="0.28" fill="none" strokeLinecap="round" />
      <Path d="M46.4 54.2 Q47.4 55.6 48.8 55 M51.4 55 Q52.8 55.6 53.8 54" stroke={tint(shade, -0.45)} strokeWidth="0.9" fill="none" strokeLinecap="round" />
      <Path d={`M47 ${mouthY + 3.6} Q50 ${mouthY + 4.8} 53 ${mouthY + 3.6}`} stroke={shade} strokeWidth="0.9" fill="none" opacity="0.7" strokeLinecap="round" />
      <HumanMouth talk={talk} mood={mood} y={mouthY} color={lips} full={lash} />
    </G>
  );
}

function HumanMouth({ talk, mood, y, color, full }) {
  if (talk || mood === 'shocked') {
    return (
      <G>
        <Ellipse cx="50" cy={y + 0.6} rx={mood === 'shocked' ? 2.8 : 4} ry={mood === 'shocked' ? 3 : 2.3} fill="#4b1a1a" stroke={color} strokeWidth="1" />
        {mood !== 'shocked' && <Path d={`M47 ${y - 0.7} L53 ${y - 0.7}`} stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />}
      </G>
    );
  }
  if (mood === 'happy') return <Path d={`M43.6 ${y - 1} Q50 ${y + 0.6} 56.4 ${y - 1} Q50 ${y + 6} 43.6 ${y - 1} Z`} fill="#fff" stroke={color} strokeWidth="1.1" strokeLinejoin="round" />;
  const d = mood === 'sad' ? `M45 ${y + 1.4} Q50 ${y - 1.4} 55 ${y + 1.4}` : mood === 'smug' ? `M45 ${y + 0.6} Q51 ${y + 1.6} 56 ${y - 1.6}` : `M44.8 ${y} Q50 ${y + 1.5} 55.2 ${y - 0.2}`;
  return (
    <G>
      {full && <Path d={`M45 ${y} Q48 ${y - 2} 50 ${y - 1.1} Q52 ${y - 2} 55 ${y} Q50 ${y + 3.6} 45 ${y} Z`} fill={color} />}
      <Path d={d} stroke={full ? '#5f2430' : color} strokeWidth={full ? 0.9 : 1.5} fill="none" strokeLinecap="round" />
    </G>
  );
}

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

/* ------------------------------- postacie (własne, fikcyjne osoby) ------------------------------- */

const DRAW = {
  // Tom: siwiejący wykładowca po pięćdziesiątce, broda, tweed i kamizelka.
  puchacz: { bg: '#2f5f5a', render: (p) => (
    <G>
      <Path d="M10 106 C12 88 28 80 42 77 L58 77 C72 80 88 88 90 106 Z" fill={p.g('#6b5a48')} />
      <Path d="M39 77 L50 96 L61 77 L58 106 L42 106 Z" fill={p.g('#e9e6df')} />
      <Path d="M47.4 86 L52.6 86 L54 106 L46 106 Z" fill={p.g('#27655d')} />
      <Path d="M41 76 L30 84 L44 106 L49 95 Z M59 76 L70 84 L56 106 L51 95 Z" fill={p.g('#584938')} />
      <Head g={p.g} face="square" skin={p.t('#e3b594')} shade={p.t('#c08a69')} neck={9} />
      <Path d="M32 46 C30 64 38 78 50 79 C62 78 70 64 68 46 C66 54 62 56 57 55.6 Q50 53.6 43 55.6 C38 56 34 54 32 46 Z" fill={p.g('#8d8780')} />
      <Path d="M38 64 Q44 75 50 76 M62 64 Q57 74 53 76 M44 67 Q47 73 50 73" stroke="#b9b4ac" strokeWidth="1" fill="none" strokeLinecap="round" />
      <Ellipse cx="50" cy="60.4" rx="6.4" ry="2.8" fill={p.g('#c99074')} />
      <Features {...p} iris="#4c6b70" hair="#6d6660" shade="#b57e5e" brow={2.4} lips="#8a4a40" />
      <Path d="M31 44 C28 26 36 13 52 13 C66 13 73 24 69 44 C67 36 65 31 60 28 C52 31 42 30 37 28 C34 32 32 37 31 44 Z" fill={p.g('#79736c')} />
      <Path d="M37 25 Q46 16 58 18 M41 27 Q51 21 63 25" stroke="#a7a199" strokeWidth="1.1" fill="none" strokeLinecap="round" />
    </G>
  ) },

  // Cosmo: fioletowy, trójoki kosmita w pomarańczowym skafandrze.
  kosmo: { bg: '#1d2350', render: ({ blink, talk, mood, g }) => (
    <G>
      <Circle cx="16" cy="24" r="1.2" fill="#fff" /><Circle cx="84" cy="30" r="1.5" fill="#fff" /><Circle cx="80" cy="66" r="1" fill="#fff" />
      <Path d="M12 106 C14 86 30 77 50 77 C70 77 86 86 88 106 Z" fill={g('#f08a3c')} />
      <Ellipse cx="50" cy="78" rx="21" ry="6" fill={g('#dfe4f2')} />
      <Circle cx="66" cy="93" r="4" fill={g('#4fd0ff')} />
      <Path d="M50 22 Q46 13 53 7" stroke="#a26be8" strokeWidth="3" fill="none" strokeLinecap="round" />
      <Circle cx="54" cy="7" r="4" fill={g('#ff7ac6')} />
      <Path d="M22 58 C18 34 32 20 50 20 C68 20 82 34 78 58 C77 72 66 77 50 77 C34 77 23 72 22 58 Z" fill={g('#a26be8')} />
      <Path d="M29 42 Q33 28 45 26" stroke="#cfa8ff" strokeWidth="3.2" fill="none" strokeLinecap="round" opacity="0.8" />
      <Circle cx="29" cy="62" r="2.6" fill={g('#8650cc')} /><Circle cx="72" cy="60" r="3.2" fill={g('#8650cc')} /><Circle cx="67" cy="67" r="1.8" fill={g('#8650cc')} />
      <BigEyes blink={blink} mood={mood} xs={[34, 66]} y={48} r={6.4} iris="#35d0ba" lid="#8650cc" />
      <BigEyes blink={blink} mood={mood === 'sad' ? 'neutral' : mood} xs={[50]} y={37} r={7.2} iris="#ffcf4a" lid="#8650cc" />
      <Snout talk={talk} mood={mood} y={62} line="#4a2386" w={8} />
      {!talk && mood !== 'shocked' && mood !== 'sad' && <Path d="M47 63.6 l2 3.4 l2 -3.2 Z" fill="#fff" />}
    </G>
  ) },

  // Ben: potężny były himalaista, ogolona głowa, gęsta ruda broda, golf.
  borzymir: { bg: '#465c43', render: (p) => (
    <G>
      <Path d="M2 106 C5 86 24 79 40 75 L60 75 C76 79 95 86 98 106 Z" fill={p.g('#2f3b45')} />
      <Path d="M37 71 Q50 80 63 71 L65 83 Q50 92 35 83 Z" fill={p.g('#3d4c58')} />
      <Path d="M40 78 l1 7 M46 80 l0 7 M54 80 l0 7 M60 78 l-1 7" stroke="#2f3b45" strokeWidth="1" />
      <Head g={p.g} face="square" skin={p.t('#d9a27e')} shade={p.t('#b07552')} neck={12} />
      <Path d="M31 38 C30 22 39 15 50 15 C61 15 70 22 69 38 C67 28 60 23 50 23 C40 23 33 28 31 38 Z" fill={p.g('#a8704f')} opacity="0.55" />
      <Path d="M40 20 Q46 17 52 18" stroke="#f3cdb0" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
      <Path d="M31.4 46 C28 68 38 86 50 87 C62 86 72 68 68.6 46 C66 55 62 56 57 55.4 Q50 53 43 55.4 C38 56 34 55 31.4 46 Z" fill={p.g('#7d4023')} />
      <Path d="M37 64 Q42 79 49 83 M63 64 Q59 78 52 83 M43 68 Q46 78 50 79 M57 68 Q55 76 52 79" stroke="#a96238" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <Ellipse cx="50" cy="60.4" rx="6.2" ry="2.6" fill={p.g('#b87957')} />
      <Features {...p} iris="#4d6a86" hair="#6b361d" shade="#a66b49" brow={2.8} lips="#7b3d30" />
      <Path d="M61 33 L65.6 38.6" stroke="#f0c4a8" strokeWidth="1.2" strokeLinecap="round" />
    </G>
  ) },

  // Nina: kurierka rowerowa, krótkie platynowe włosy, czarna skórzana kurtka.
  blysk: { bg: '#8a6a24', render: (p) => (
    <G>
      <Path d="M14 106 C16 89 30 82 43 78 L57 78 C70 82 84 89 86 106 Z" fill={p.g('#1d1f27')} />
      <Path d="M42 79 L50 93 L58 79 L58 106 L42 106 Z" fill={p.g('#f0c23c')} />
      <Path d="M41 77 L32 84 L43 99 L47 89 Z M59 77 L68 84 L57 99 L53 89 Z" fill={p.g('#343845')} />
      <Path d="M46 92 L44 106 M54 92 L56 106" stroke="#c5cad6" strokeWidth="1" strokeDasharray="1.4 1" />
      <Head g={p.g} face="soft" skin={p.t('#8f5b3e')} shade={p.t('#6b3f29')} neck={6.6} />
      <Features {...p} iris="#3a2417" hair="#3a2a22" shade="#643a26" brow={1.6} lash lips="#a8434c" mouthY={59.4} />
      <Path d="M33 45 C29 25 37 12 53 12 C67 12 73 25 68 43 C67 37 66 33 63 30 C53 35 42 33 41 27 C40 34 35 38 33 45 Z" fill={p.g('#e9e2cf')} />
      <Path d="M41 26 C45 18 57 14 66 22 M46 30 Q57 28 64 26 M38 30 Q38 21 46 16" stroke="#bfb495" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <Circle cx="32.8" cy="53" r="1.3" fill={p.g('#f0c23c')} /><Circle cx="67.2" cy="53" r="1.3" fill={p.g('#f0c23c')} />
    </G>
  ) },

  // Henry: surowy archiwista, zaczesane do tyłu siwe włosy, wąsy, okulary i trzyczęściowy garnitur.
  kasjan: { bg: '#4b4059', render: (p) => (
    <G>
      <Path d="M12 106 C14 89 29 82 42 78 L58 78 C71 82 86 89 88 106 Z" fill={p.g('#22242e')} />
      <Path d="M41 78 L50 93 L59 78 L57 106 L43 106 Z" fill={p.g('#f1efe9')} />
      <Path d="M47 87 L53 87 L55 106 L45 106 Z" fill={p.g('#7c2136')} />
      <Path d="M42 77 L33 83 L45 106 L49 94 Z M58 77 L67 83 L55 106 L51 94 Z" fill={p.g('#30333f')} />
      <Head g={p.g} face="long" skin={p.t('#e8c8b0')} shade={p.t('#bd9379')} neck={7} />
      <Path d="M39 53 Q40 60 43 64 M61 53 Q60 60 57 64" stroke="#bd9379" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <Features {...p} iris="#6e7f8f" hair="#85878d" shade="#b1866c" brow={1.8} lips="#94594e" mouthY={62} />
      <Path d="M42.6 59.6 Q46 56 50 57.6 Q54 56 57.4 59.6 Q53 59.4 50 59 Q47 59.4 42.6 59.6 Z" fill={p.g('#8c8e94')} />
      <Path d="M33 45 C28 25 37 11 51 11 C65 11 72 25 67 45 C66 36 64 29 58 23 C51 20 44 21 41 24 C36 29 34 36 33 45 Z" fill={p.g('#aeb0b6')} />
      <Path d="M42 22 Q44 14 52 12 M49 20 Q52 14 58 14 M56 21 Q60 17 64 20" stroke="#7d8087" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <Rect x="35.6" y="42" width="12.6" height="8.6" rx="3.4" fill="rgba(220,235,255,0.14)" stroke="#2a2c35" strokeWidth="1.1" />
      <Rect x="51.8" y="42" width="12.6" height="8.6" rx="3.4" fill="rgba(220,235,255,0.14)" stroke="#2a2c35" strokeWidth="1.1" />
      <Path d="M48.2 45 Q50 44 51.8 45" stroke="#2a2c35" strokeWidth="1.1" fill="none" />
    </G>
  ) },

  // Redragon: czerwony smok z rogami, łuskami i dymem z nozdrzy.
  jezynka: { bg: '#4a1c22', render: ({ blink, talk, mood, g }) => {
    const open = mood === 'shocked' ? 5 : mood === 'smug' || mood === 'happy' ? 2.4 : 3.6;
    const jaw = talk || mood === 'shocked' ? 5 : 0;
    const brow = mood === 'shocked' ? -2.5 : mood === 'sad' ? 1.5 : 0;
    return (
      <G>
        <Path d="M-4 106 C0 80 8 60 2 34 C16 44 24 58 28 78 Z M104 106 C100 80 92 60 98 34 C84 44 76 58 72 78 Z" fill={g('#5d141b')} />
        <Path d="M4 40 Q14 62 18 92 M96 40 Q86 62 82 92" stroke="#8f2a2c" strokeWidth="1.4" fill="none" />
        <Path d="M22 106 C24 84 32 72 36 58 L64 58 C68 72 76 84 78 106 Z" fill={g('#9c1f24')} />
        <Path d="M38 106 C38 90 41 80 44 72 L56 72 C59 80 62 90 62 106 Z" fill={g('#e0a457')} />
        <Path d="M42 82 Q50 86 58 82 M40 90 Q50 95 60 90 M39 98 Q50 104 61 98" stroke="#a86a2c" strokeWidth="1.3" fill="none" />
        <Path d="M36 30 C26 26 20 16 23 1 C29 12 36 16 45 22 Z M64 30 C74 26 80 16 77 1 C71 12 64 16 55 22 Z" fill={g('#d8c49c')} />
        <Path d="M25 11 q4 1 6 -1 M28 18 q5 0 7 -3 M75 11 q-4 1 -6 -1 M72 18 q-5 0 -7 -3" stroke="#8f7850" strokeWidth="1" fill="none" />
        <Path d="M31 40 L15 33 L23 45 L14 49 L27 54 L22 62 L35 58 Z M69 40 L85 33 L77 45 L86 49 L73 54 L78 62 L65 58 Z" fill={g('#7c171d')} />
        <G transform={`translate(0 ${jaw})`}>
          <Path d="M37 60 Q50 66 63 60 L59 73 Q50 80 41 73 Z" fill={g('#8f1b20')} />
          {jaw > 0 && <Path d="M40 58 Q50 62 60 58 L57 68 Q50 72 43 68 Z" fill="#3a0a0c" />}
          {jaw > 0 && <Path d="M45 67 Q50 61 55 67 Q50 70 45 67 Z" fill="#e2574c" />}
        </G>
        <Path d="M50 14 C60 15 70 25 70 39 C70 48 65 52 63 60 C61 67 56 69 50 69 C44 69 39 67 37 60 C35 52 30 48 30 39 C30 25 40 15 50 14 Z" fill={g('#c8282b')} />
        <Path d="M60 18 C70 26 70 38 66 48 C62 54 62 66 51 69 C58 69 62 66 63 60 C65 52 70 48 70 39 C70 29 66 22 60 18 Z" fill="#5d0f14" opacity="0.5" />
        <Path d="M50 10 L54 19 L50 26 L46 19 Z M50 23 L53.4 30 L50 37 L46.6 30 Z" fill={g('#7c171d')} />
        <Path d="M36 27 q3 -3 6 0 M58 27 q3 -3 6 0 M33.6 33 q2.6 -2.6 5 0 M61.4 33 q2.6 -2.6 5 0 M45 47 q5 -3 10 0 M45.6 51 q4.4 -2.6 8.8 0" stroke="#7c171d" strokeWidth="1.1" fill="none" strokeLinecap="round" />
        {[40, 60].map((x) => {
          const s = x < 50 ? 1 : -1;
          return (
            <G key={x}>
              <Ellipse cx={x} cy="41" rx="6.6" ry="5" fill="#4a0b10" opacity="0.7" />
              {blink ? <Path d={`M${x - 5 * s} 39.6 Q${x} 43 ${x + 5 * s} 43`} stroke="#2a0508" strokeWidth="1.8" fill="none" strokeLinecap="round" /> : (
                <G>
                  <Path d={`M${x - 5.4 * s} 39.4 Q${x} ${41 - open} ${x + 5 * s} 43 Q${x - s} ${42 + open} ${x - 5.4 * s} 39.4 Z`} fill={g('#ffc531')} />
                  <Ellipse cx={x + (mood === 'thinking' ? 1 : 0)} cy="41.2" rx={mood === 'shocked' ? 0.7 : 1.1} ry={Math.min(3, open * 0.8)} fill="#1a0507" />
                  <Circle cx={x - 1.6} cy="40" r="0.7" fill="#fff" />
                </G>
              )}
              <Path d={`M${x - 8 * s} ${34.6 + brow} L${x + 6.4 * s} ${39.4 + brow} L${x + 4 * s} ${35 + brow} Z`} fill={g('#7c171d')} />
            </G>
          );
        })}
        <Path d="M41.6 56.6 Q44 53.6 46.6 57 Q44 58.6 41.6 56.6 Z M58.4 56.6 Q56 53.6 53.4 57 Q56 58.6 58.4 56.6 Z" fill="#2a0508" />
        <Path d={mood === 'sad' ? 'M39 66 Q50 60 61 66' : mood === 'smug' ? 'M39 62 Q50 67 62 60' : 'M38.6 62 Q50 67.6 61.4 62'} stroke="#4a0b10" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <Path d="M41 63.4 l1.6 5 l2 -3.8 Z M59 63.4 l-1.6 5 l-2 -3.8 Z" fill="#fff6e2" />
        {(mood === 'smug' || mood === 'happy' || mood === 'thinking') && <Path d="M40 54 q-6 -3 -4 -8 q-5 -3 -2 -8 M60 54 q6 -3 4 -8 q5 -3 2 -8" stroke="#e8e0dc" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.45" />}
      </G>
    );
  } },

  // Claude: robot-czatbot z ekranem zamiast twarzy.
  zgrzyt: { bg: '#33415a', render: ({ blink, talk, mood, g }) => {
    const accent = '#e8834f', dark = '#171314', glow = '#ffc79a';
    const eyeY = mood === 'sad' ? 47 : 45;
    return (
      <G>
        {/* bierki w tle — jedna stoi na złym polu */}
        <Path d="M6 30 a6 6 0 1 1 12 0 l2 12 h-16 Z" fill={g('#43536f')} />
        <Path d="M82 60 l4 -14 l6 6 l2 -8 l4 16 Z" fill={g('#43536f')} />
        {/* tułów */}
        <Path d="M20 106 C21 88 33 79 50 79 C67 79 79 88 80 106 Z" fill={g('#d5dde2')} />
        <Rect x="40" y="86" width="20" height="12" rx="3" fill={dark} />
        <Path d="M43 92 h4 M49 92 h8" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        <Rect x="45" y="70" width="10" height="10" fill={g('#9fb3ab')} />
        {/* antena */}
        <Line x1="50" y1="22" x2="50" y2="12" stroke="#9fb3ab" strokeWidth="2.2" />
        <Circle cx="50" cy="10" r="3.6" fill={mood === 'thinking' ? '#ffd166' : accent} />
        {/* uszy-głośniki */}
        <Rect x="19" y="38" width="8" height="18" rx="3" fill={g('#9fb3ab')} />
        <Rect x="73" y="38" width="8" height="18" rx="3" fill={g('#9fb3ab')} />
        {/* głowa i ekran */}
        <Rect x="24" y="22" width="52" height="50" rx="14" fill={g('#d5dde2')} />
        <Rect x="30" y="30" width="40" height="34" rx="9" fill={dark} />
        {blink ? (
          <Path d="M36 46 h9 M55 46 h9" stroke={glow} strokeWidth="2.6" strokeLinecap="round" />
        ) : mood === 'happy' || mood === 'smug' ? (
          <Path d="M36 47 Q40.5 40 45 47 M55 47 Q59.5 40 64 47" stroke={glow} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        ) : mood === 'shocked' ? (
          <G>
            <Circle cx="40.5" cy="45" r="4.4" fill="none" stroke={glow} strokeWidth="2.2" />
            <Circle cx="59.5" cy="45" r="4.4" fill="none" stroke={glow} strokeWidth="2.2" />
          </G>
        ) : (
          <G>
            <Rect x="37" y={eyeY - 4} width="7" height="8" rx="2" fill={glow} />
            <Rect x="56" y={eyeY - 4} width="7" height="8" rx="2" fill={glow} />
          </G>
        )}
        {mood === 'sad' && <Path d="M36 40 l8 2.5 M64 40 l-8 2.5" stroke={glow} strokeWidth="1.8" strokeLinecap="round" />}
        {talk ? (
          <Rect x="44" y="53" width="12" height="6" rx="2" fill={glow} />
        ) : mood === 'thinking' ? (
          <Path d="M43 56 h2 M49 56 h2 M55 56 h2" stroke={glow} strokeWidth="2.4" strokeLinecap="round" />
        ) : (
          <Path d="M43 55 Q50 59 57 55" stroke={glow} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        )}
      </G>
    );
  } },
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

  const uid = 'av' + useId().replace(/[^a-zA-Z0-9]/g, '');
  if (!art) return null;
  // Każdy kolor postaci dostaje gradient: jaśniej z lewej u góry, ciemniej z prawej u dołu.
  const tones = new Set();
  const t = (c) => { tones.add(c); return c; }; // sam kolor (Head rysuje się później, więc zgłasza go tutaj)
  const g = (c) => `url(#${uid}${t(c).slice(1)})`;
  const portrait = (
    <G>
      <Rect x="-5" y="-10" width="110" height="120" fill={`url(#${uid}bg)`} />
      {art.render({ blink: blink && mood !== 'happy', talk: mouth, mood, g, t })}
      <Rect x="-5" y="-10" width="110" height="120" fill={`url(#${uid}vg)`} />
    </G>
  );
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY: outerY }, { rotate }, { scale: pop }] }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: art.bg }}>
        <Animated.View style={{ width: size, height: size, transform: [{ translateY }] }}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            {portrait}
            <Defs>
              <RadialGradient id={uid + 'bg'} cx="0.34" cy="0.28" r="0.85">
                <Stop offset="0" stopColor={tint(art.bg, 0.42)} /><Stop offset="0.5" stopColor={art.bg} /><Stop offset="1" stopColor={tint(art.bg, -0.65)} />
              </RadialGradient>
              <RadialGradient id={uid + 'vg'} cx="0.42" cy="0.38" r="0.68">
                <Stop offset="0.6" stopColor="#000" stopOpacity="0" /><Stop offset="1" stopColor="#000" stopOpacity="0.42" />
              </RadialGradient>
              {[...tones].map((c) => (
                <LinearGradient key={c} id={uid + c.slice(1)} x1="0.1" y1="0" x2="0.9" y2="1">
                  <Stop offset="0" stopColor={tint(c, 0.2)} /><Stop offset="0.45" stopColor={c} /><Stop offset="1" stopColor={tint(c, -0.34)} />
                </LinearGradient>
              ))}
            </Defs>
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
