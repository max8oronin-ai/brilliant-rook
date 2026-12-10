// Animowane, rysowane awatary trenerów (własne rysunki SVG, portrety ze światłem z lewej strony).
// Animacje: oddychanie (lekkie kołysanie), mruganie i ruszanie ustami, gdy postać mówi (talking),
// kiwanie głową przy mówieniu oraz miny i reakcje (mood): happy, shocked, sad, thinking, smug — z emotką w dymku.
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { View, Animated, Easing, Platform } from 'react-native';
import Svg, { Path, Circle, Ellipse, Rect, G, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';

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

/* ------------------------------- postacie (własne, fikcyjne osoby) ------------------------------- */

const DRAW = {
  // Victor Hale: siwiejący wykładowca po pięćdziesiątce, broda, tweed i kamizelka.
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

  // Cosmo Reyes: łowca UFO, kręcone włosy z fioletowymi końcami, słuchawki i pomarańczowa kurtka lotnicza.
  kosmo: { bg: '#2a2550', render: (p) => (
    <G>
      <Path d="M10 106 C12 88 28 81 42 77 L58 77 C72 81 88 88 90 106 Z" fill={p.g('#c8662c')} />
      <Path d="M40 78 L50 92 L60 78 L60 106 L40 106 Z" fill={p.g('#20222e')} />
      <Path d="M38 77 L33 86 L43 100 L46 88 Z M62 77 L67 86 L57 100 L54 88 Z" fill={p.g('#8c4219')} />
      <Ellipse cx="74" cy="95" rx="6" ry="2.2" fill={p.g('#7de0c8')} /><Path d="M71 94 Q74 89 77 94 Z" fill={p.g('#d7fff4')} />
      <Path d="M29 50 C22 30 32 10 50 10 C68 10 78 30 71 50 L66 52 L34 52 Z" fill={p.g('#33223f')} />
      <Head g={p.g} face="oval" skin={p.t('#c98f66')} shade={p.t('#9d6543')} />
      <Path d="M40 65 Q50 73 60 65 Q56 72 50 73 Q44 72 40 65 Z" fill={p.g('#3b2730')} opacity="0.8" />
      <Features {...p} iris="#4a7d4e" hair="#2c1c2c" shade="#99603f" brow={2} lips="#7d3d35" />
      {[[34, 30, 6], [39, 23, 7], [47, 19, 7.4], [56, 20, 7.4], [63, 26, 6.6], [67, 34, 5], [31, 38, 4.6]].map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill={p.g('#3d2850')} />)}
      {[[36, 20, 3.6], [45, 13.5, 4], [56, 14, 4], [65, 21, 3.6]].map(([x, y, r]) => <Circle key={x} cx={x} cy={y} r={r} fill={p.g('#8a58d0')} />)}
      <Path d="M29 44 C26 18 38 8 50 8 C62 8 74 18 71 44" stroke="#d9dce6" strokeWidth="2.8" fill="none" />
      <Rect x="26" y="40" width="7" height="14" rx="3.4" fill={p.g('#49d3b4')} /><Rect x="67" y="40" width="7" height="14" rx="3.4" fill={p.g('#2fa88e')} />
    </G>
  ) },

  // Gregor Stone: potężny były himalaista, ogolona głowa, gęsta ruda broda, golf.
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

  // Nina Volt: kurierka rowerowa, krótkie platynowe włosy, czarna skórzana kurtka.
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

  // Edmund Crane: surowy archiwista, zaczesane do tyłu siwe włosy, wąsy, okulary i trzyczęściowy garnitur.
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

  // Ivy Blackwood: opanowana nauczycielka, długie czarne włosy, ciemnozielona marynarka.
  jezynka: { bg: '#6d4656', render: (p) => (
    <G>
      <Path d="M29 92 C24 64 24 12 50 12 C76 12 76 64 71 92 Z" fill={p.g('#17151c')} />
      <Path d="M16 106 C18 90 31 83 43 79 L57 79 C69 83 82 90 84 106 Z" fill={p.g('#1f4a40')} />
      <Path d="M43 78 L50 97 L57 78 Z" fill={p.g('#f0d3c2')} />
      <Path d="M42 78 L34 84 L47 106 L50 97 Z M58 78 L66 84 L53 106 L50 97 Z" fill={p.g('#2b6154')} />
      <Head g={p.g} face="soft" skin={p.t('#f3d7c7')} shade={p.t('#d0a492')} neck={6.2} />
      <Features {...p} iris="#3f8f6c" hair="#1f1a20" shade="#c49684" brow={1.5} lash lips="#a52f45" mouthY={59.4} />
      <Path d="M50 15 C37 15 29 27 30 48 C30 66 31 78 27 92 C35 90 37 78 35.4 62 C34 48 40 36 50 23 Z M50 15 C63 15 71 27 70 48 C70 66 69 78 73 92 C65 90 63 78 64.6 62 C66 48 60 36 50 23 Z" fill={p.g('#221f29')} />
      <Path d="M46 20 Q34 31 33 50 M54 20 Q66 31 67 50" stroke="#4c475c" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <Path d="M44.6 84 Q50 89 55.4 84" stroke="#d9b65a" strokeWidth="0.8" fill="none" /><Circle cx="50" cy="87.6" r="1.4" fill={p.g('#49b58c')} />
    </G>
  ) },

  // Rex Bluff: uliczny gracz i kanciarz, kapelusz, kilkudniowy zarost, złoty ząb, koszula w karty.
  zgrzyt: { bg: '#5c2f27', render: (p) => (
    <G>
      <Path d="M10 106 C12 88 28 81 42 77 L58 77 C72 81 88 88 90 106 Z" fill={p.g('#8f1f2b')} />
      <Path d="M42 77 L50 99 L58 77 Z" fill={p.g('#d6a179')} />
      <Path d="M42 76 L32 83 L46 97 L50 97 Z M58 76 L68 83 L54 97 L50 97 Z" fill={p.g('#b02c39')} />
      <Path d="M22 95 l3 -4 l3 4 l-3 4 Z M74 92 l3 -4 l3 4 l-3 4 Z M33 102 l2 -3 l2 3 l-2 3 Z" fill={p.g('#f2d9a0')} />
      <Path d="M44 80 Q50 95 56 80" stroke="#e3b94b" strokeWidth="1.6" fill="none" />
      <Path d="M32 34 L31 49 L35 47 L35 32 Z M68 34 L69 49 L65 47 L65 32 Z" fill={p.g('#2a1b15')} />
      <Head g={p.g} face="oval" skin={p.t('#dca981')} shade={p.t('#b27a55')} />
      <Path d="M33.6 50 C36 64 43 70 50 71 C57 70 64 64 66.4 50 C63 57 58 56.6 50 56.4 C42 56.6 37 57 33.6 50 Z" fill={p.g('#4a3026')} opacity="0.38" />
      <Features {...p} iris="#6a4a26" hair="#2a1b15" shade="#a56f4c" brow={2.3} lips="#86463a" />
      {p.mood === 'happy' && <Rect x="51.6" y="60" width="2" height="2.2" fill={p.g('#e8b93a')} />}
      <Path d="M34 32 C32 12 40 9 46 11 Q50 13 54 11 C61 9 69 12 66 32 Z" fill={p.g('#3a3430')} />
      <Path d="M33.6 27 Q50 33 66.4 27 L66.6 32 Q50 38 33.4 32 Z" fill={p.g('#b02c39')} />
      <Path d="M20 33 Q34 29 50 33 Q66 29 80 33 Q68 41 50 38 Q32 41 20 33 Z" fill={p.g('#2c2724')} />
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
